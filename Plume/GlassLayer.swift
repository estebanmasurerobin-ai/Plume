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

/// Anneau le long du bord d'une forme arrondie : le verre d'Apple n'est gardé QUE là.
/// Le verre réfracte surtout près de son bord ; si son bord passe sur des icônes ou du texte, il les
/// reflète à l'envers. En ne gardant qu'un anneau fin (sur la marge vide de la bulle), on garde le bord,
/// les reflets et la déformation de ce qui passe autour, et l'intérieur reste net.
struct GlassRing: Shape {
    var cornerRadius: CGFloat
    var width: CGFloat

    static func width(for size: CGSize) -> CGFloat {
        max(3, min(6, min(size.width, size.height) * 0.13))
    }

    func path(in rect: CGRect) -> Path {
        let r = min(cornerRadius, rect.width / 2, rect.height / 2)
        var p = Path(roundedRect: rect, cornerRadius: r, style: .continuous)
        let inner = rect.insetBy(dx: width, dy: width)
        if inner.width > 0 && inner.height > 0 {
            p.addPath(Path(roundedRect: inner, cornerRadius: max(0, r - width), style: .continuous))
        }
        return p
    }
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
        let ring = GlassRing(cornerRadius: it.radius, width: GlassRing.width(for: it.rect.size))
        let glass = Color.clear
            .frame(width: it.rect.width, height: it.rect.height)
            .glassEffect(.clear, in: shape)
            .mask { ring.fill(style: FillStyle(eoFill: true)) }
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
