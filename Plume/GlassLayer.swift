import SwiftUI

/// Une bulle en verre de la page (barre d'outils, menu, bouton rond…), en points, depuis le coin haut-gauche de la page.
struct GlassItem: Identifiable, Equatable {
    let id: Int
    let rect: CGRect
    let radius: CGFloat
    let opacity: Double
    let clip: CGRect?   // partie visible quand la bulle est coupée (barre qui défile)

    /// [id, x, y, w, h, arrondi, opacité, (clip x, y, w, h)]
    init?(_ a: [Double]) {
        guard a.count >= 7 else { return nil }
        id = Int(a[0])
        rect = CGRect(x: a[1], y: a[2], width: a[3], height: a[4])
        radius = a[5]
        opacity = a[6]
        clip = a.count >= 11 ? CGRect(x: a[7], y: a[8], width: a[9], height: a[10]) : nil
    }
}

@MainActor
final class GlassStore: ObservableObject {
    @Published var items: [GlassItem] = []
}

/// Le vrai Liquid Glass d'Apple posé sur chaque bulle de la page (iOS 26 / macOS 26).
/// Verre « clair » : il réfracte et fait briller ce qui est dessous, y compris les icônes de la bulle,
/// sans les flouter. Il ne prend aucune touche : tout passe à la page.
struct GlassLayer: View {
    @ObservedObject var store: GlassStore

    var body: some View {
        if #available(iOS 26.0, macOS 26.0, *) {
            ZStack(alignment: .topLeading) {
                Color.clear
                ForEach(store.items) { it in
                    piece(it)
                }
            }
            .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
            .ignoresSafeArea()
            .allowsHitTesting(false)
            .accessibilityHidden(true)
        }
    }

    @available(iOS 26.0, macOS 26.0, *)
    @ViewBuilder private func piece(_ it: GlassItem) -> some View {
        let shape = RoundedRectangle(cornerRadius: it.radius, style: .continuous)
        let glass = Color.clear
            .frame(width: it.rect.width, height: it.rect.height)
            .glassEffect(.clear, in: shape)
        if let c = it.clip {
            glass
                .mask(alignment: .topLeading) {
                    Rectangle()
                        .frame(width: c.width, height: c.height)
                        .offset(x: c.minX - it.rect.minX, y: c.minY - it.rect.minY)
                }
                .opacity(it.opacity)
                .offset(x: it.rect.minX, y: it.rect.minY)
        } else {
            glass
                .opacity(it.opacity)
                .offset(x: it.rect.minX, y: it.rect.minY)
        }
    }
}
