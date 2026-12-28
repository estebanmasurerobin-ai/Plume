import SwiftUI

/// Couleur de fond de la page, remontée par la page elle-même (variable CSS --bg).
/// Elle remplit tout ce qui n'est pas la page : jamais de bande noire derrière l'heure ou la batterie.
@MainActor
final class PlumeModel: ObservableObject {
    @Published var pageColor: Color = PlumeModel.defaultColor
    /// Page sombre ? (la barre native prend alors l'aspect sombre)
    @Published var isDark = false
    /// Barre des sections native : visible, section choisie, couleurs (PDF, Documents, Code, Carnets)
    @Published var libOpen = false
    @Published var libKind = "docs"
    /// iPad, barre latérale masquée : la barre des sections est en haut de l'écran
    @Published var barTop = false
    /// Milieu de la barre du haut, depuis le haut de la page
    @Published var barY: CGFloat = 61
    @Published var barW: CGFloat = 420     // Mac : largeur de la barre du haut
    @Published var sideFits = true         // assez de place pour la barre latérale
    /// Barre latérale ouverte : la barre du haut part vers elle
    @Published var sideOpen = false
    /// Choix fait dans la barre, que la page n'a pas encore confirmé : ses messages en retard ne ramènent pas
    /// la bulle en arrière quand on change vite de section.
    private var pickedKind: (kind: String, until: Date)?
    func pick(kind: String) {
        pickedKind = (kind, Date().addingTimeInterval(1))
        libKind = kind
        runJS?("window.__plumeSection && window.__plumeSection('\(kind)')")
    }
    func pageSays(kind: String) {
        if let p = pickedKind {
            if kind != p.kind && Date() < p.until { return }
            pickedKind = nil
        }
        if libKind != kind { libKind = kind }
    }
    @Published var tabColors: [Color] = [.red, .orange, .green, .cyan]
    /// Bulles en verre de la page, sur lesquelles l'app pose le vrai Liquid Glass (GlassLayer)
    /// (objet à part : ses mises à jour, jusqu'à 60 par seconde, ne redessinent ni la page ni la barre des sections)
    let glass = GlassStore()
    /// Exécute du JavaScript dans la page (branché par PlumeBridge)
    var runJS: ((String) -> Void)?

    static var defaultColor: Color {
        #if os(iOS)
        Color(UIColor { $0.userInterfaceStyle == .dark
            ? .black
            : .white })
        #else
        Color(NSColor(name: nil) { appearance in
            appearance.bestMatch(from: [.darkAqua, .aqua]) == .darkAqua
                ? .black
                : .white
        })
        #endif
    }

    /// Lit « rgb(28, 28, 30) » ou « rgba(…) ».
    func setColor(css: String, dark: Bool? = nil) {
        guard let c = PlumeModel.rgb(css) else { return }
        pageColor = Color(.sRGB, red: c.r, green: c.g, blue: c.b, opacity: 1)
        let d = dark ?? (0.299 * c.r + 0.587 * c.g + 0.114 * c.b < 0.5)
        if d != isDark { isDark = d }
    }

    static func color(css: String) -> Color? {
        guard let c = rgb(css) else { return nil }
        return Color(.sRGB, red: c.r, green: c.g, blue: c.b, opacity: 1)
    }

    static func rgb(_ css: String) -> (r: Double, g: Double, b: Double)? {
        let nums = css
            .replacingOccurrences(of: "rgba(", with: "")
            .replacingOccurrences(of: "rgb(", with: "")
            .replacingOccurrences(of: ")", with: "")
            .split(whereSeparator: { $0 == "," || $0 == " " || $0 == "/" })
            .compactMap { Double($0) }
        guard nums.count >= 3 else { return nil }
        return (nums[0] / 255, nums[1] / 255, nums[2] / 255)
    }
}

struct ContentView: View {
    @StateObject private var model = PlumeModel()

    var body: some View {
        ZStack(alignment: .top) {
            model.pageColor.ignoresSafeArea()
            #if os(macOS)
            // Mac : la page va jusqu'en haut, sous les boutons rouge/orange/vert (barre de titre transparente).
            // Ses barres sont sur la même ligne qu'eux (52 pt de haut, --mac-l dans plume-bridge.js).
            PlumeWebView(model: model)
                .ignoresSafeArea()
            .background(WindowStyler(color: model.pageColor))
            #else
            // iPhone/iPad : la page va d'un bord à l'autre ; elle place elle-même ses barres
            // avec env(safe-area-inset-*) (encoche, Dynamic Island, coins arrondis, barre d'accueil).
            PlumeWebView(model: model)
                .ignoresSafeArea()
            #endif
            // Vrai Liquid Glass d'Apple sur toutes les bulles de la page (barres, menus, accueil)
            GlassLayer(store: model.glass, runJS: { model.runJS?($0) })
                .environment(\.colorScheme, model.isDark ? .dark : .light)
            // Barre des sections : vrai Liquid Glass d'Apple, par-dessus la page
            SectionBar(model: model)
        }
        #if os(macOS)
        .frame(minWidth: 640, minHeight: 420)
        #endif
    }
}

#if os(macOS)
/// Barre de titre du Mac transparente, sur la couleur du haut de la page (jamais de bande noire).
private struct WindowStyler: NSViewRepresentable {
    let color: Color

    func makeCoordinator() -> WindowButtons { WindowButtons() }

    func makeNSView(context: Context) -> NSView {
        let v = NSView()
        DispatchQueue.main.async { apply(to: v.window); context.coordinator.attach(v.window) }
        return v
    }

    func updateNSView(_ v: NSView, context: Context) {
        DispatchQueue.main.async { apply(to: v.window); context.coordinator.attach(v.window) }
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

/// Boutons rouge/orange/vert au milieu de la barre du haut (52 pt), comme dans les apps Mac à barre d'outils.
/// AppKit les remet à leur place à chaque changement de taille de la fenêtre : on les replace aussitôt.
@MainActor
private final class WindowButtons: NSObject {
    private static let barHeight: CGFloat = 52, left: CGFloat = 18
    private weak var window: NSWindow?
    private var placing = false

    func attach(_ w: NSWindow?) {
        guard let w, w !== window else { return }
        window = w
        let nc = NotificationCenter.default
        nc.removeObserver(self)
        for n in [NSWindow.didResizeNotification, NSWindow.didExitFullScreenNotification, NSWindow.didBecomeKeyNotification, NSWindow.didResignKeyNotification] {
            nc.addObserver(self, selector: #selector(place), name: n, object: w)
        }
        if let bar = w.standardWindowButton(.closeButton)?.superview?.superview {
            bar.postsFrameChangedNotifications = true
            nc.addObserver(self, selector: #selector(place), name: NSView.frameDidChangeNotification, object: bar)
        }
        place()
    }

    @objc private func place() {
        guard !placing, let w = window, !w.styleMask.contains(.fullScreen) else { return }
        let buttons = [NSWindow.ButtonType.closeButton, .miniaturizeButton, .zoomButton].compactMap { w.standardWindowButton($0) }
        guard buttons.count == 3, let titlebar = buttons[0].superview, let bar = titlebar.superview, let root = bar.superview else { return }
        placing = true
        defer { placing = false }
        let step = buttons[1].frame.minX - buttons[0].frame.minX
        let f = NSRect(x: 0, y: root.bounds.height - Self.barHeight, width: root.bounds.width, height: Self.barHeight)
        if bar.frame != f { bar.frame = f }
        for (i, b) in buttons.enumerated() {
            let o = NSPoint(x: Self.left + CGFloat(i) * step, y: ((titlebar.bounds.height - b.frame.height) / 2).rounded())
            if b.frame.origin != o { b.setFrameOrigin(o) }
        }
    }
}
#endif
