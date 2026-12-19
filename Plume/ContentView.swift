import SwiftUI

/// Couleur de fond de la page, remontée par la page elle-même (variable CSS --bg).
/// Elle remplit tout ce qui n'est pas la page : jamais de bande noire derrière l'heure ou la batterie.
@MainActor
final class PlumeModel: ObservableObject {
    @Published var pageColor: Color = PlumeModel.defaultColor

    static var defaultColor: Color {
        #if os(iOS)
        Color(UIColor { $0.userInterfaceStyle == .dark
            ? UIColor(red: 0x1C / 255, green: 0x1C / 255, blue: 0x1E / 255, alpha: 1)
            : .white })
        #else
        Color(NSColor(name: nil) { appearance in
            appearance.bestMatch(from: [.darkAqua, .aqua]) == .darkAqua
                ? NSColor(red: 0x1C / 255, green: 0x1C / 255, blue: 0x1E / 255, alpha: 1)
                : .white
        })
        #endif
    }

    /// Lit « rgb(28, 28, 30) » ou « rgba(…) ».
    func setColor(css: String) {
        let nums = css
            .replacingOccurrences(of: "rgba(", with: "")
            .replacingOccurrences(of: "rgb(", with: "")
            .replacingOccurrences(of: ")", with: "")
            .split(whereSeparator: { $0 == "," || $0 == " " || $0 == "/" })
            .compactMap { Double($0) }
        guard nums.count >= 3 else { return }
        pageColor = Color(.sRGB, red: nums[0] / 255, green: nums[1] / 255, blue: nums[2] / 255, opacity: 1)
    }
}

struct ContentView: View {
    @StateObject private var model = PlumeModel()

    var body: some View {
        ZStack(alignment: .top) {
            model.pageColor.ignoresSafeArea()
            #if os(macOS)
            // Mac : la page va jusqu'en haut, sous les boutons rouge/orange/vert (barre de titre transparente).
            // Elle descend ses barres de 20 pt (juste sous les boutons) grâce à --app-sat (voir plume-bridge.js).
            PlumeWebView(model: model)
                .ignoresSafeArea()
            .background(WindowStyler(color: model.pageColor))
            #else
            // iPhone/iPad : la page va d'un bord à l'autre ; elle place elle-même ses barres
            // avec env(safe-area-inset-*) (encoche, Dynamic Island, coins arrondis, barre d'accueil).
            PlumeWebView(model: model)
                .ignoresSafeArea()
                // iPad : pas de barre d'heure/batterie au-dessus de Plume, la page monte tout en haut (pas de bande)
                .statusBarHidden(UIDevice.current.userInterfaceIdiom == .pad)
            #endif
        }
        #if os(macOS)
        .frame(minWidth: 520, minHeight: 420)
        #endif
    }
}

#if os(macOS)
/// Barre de titre du Mac transparente, sur la couleur du haut de la page (jamais de bande noire).
private struct WindowStyler: NSViewRepresentable {
    let color: Color

    func makeNSView(context: Context) -> NSView {
        let v = NSView()
        DispatchQueue.main.async { apply(to: v.window) }
        return v
    }

    func updateNSView(_ v: NSView, context: Context) {
        DispatchQueue.main.async { apply(to: v.window) }
    }

    private func apply(to window: NSWindow?) {
        guard let w = window else { return }
        w.titlebarAppearsTransparent = true
        w.titleVisibility = .hidden
        w.styleMask.insert(.fullSizeContentView)
        w.isOpaque = true
        w.backgroundColor = NSColor(color)
        w.titlebarSeparatorStyle = .none
    }
}
#endif
