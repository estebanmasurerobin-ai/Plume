import SwiftUI
#if os(iOS)
import UIKit
typealias PlatformImage = UIImage
#else
import AppKit
typealias PlatformImage = NSImage
#endif

/// Une bulle de la page (barre d'outils, menu, bouton rond…), en points, depuis le coin haut-gauche de la page.
/// L'app la dessine elle-même : le vrai verre d'Apple, puis par-dessus l'image de ses icônes et textes
/// (dessinée par la page, sans fond). La bulle de la page est alors invisible mais reste touchable.
struct GlassItem: Identifiable, Equatable {
    let id: Int
    let rect: CGRect
    let radius: CGFloat
    let opacity: Double
    let version: Int          // version de l'image des icônes
    let imageSize: CGSize     // taille de l'image en points (celle de la bulle quand elle a été dessinée)
    let holes: [CGRect]       // champs de texte, dessinés par la page : pas de verre devant
    let holeRadii: [CGFloat]
    let clip: CGRect?         // partie visible quand la bulle est coupée (barre qui défile)
    let z: Int

    init?(_ d: [String: Any]) {
        func n(_ k: String) -> Double? { (d[k] as? NSNumber)?.doubleValue }
        guard let id = n("id"), let x = n("x"), let y = n("y"), let w = n("w"), let h = n("h") else { return nil }
        self.id = Int(id)
        rect = CGRect(x: x, y: y, width: w, height: h)
        radius = n("r") ?? 0
        opacity = n("o") ?? 1
        version = Int(n("v") ?? 0)
        imageSize = CGSize(width: n("iw") ?? w, height: n("ih") ?? h)
        var hs: [CGRect] = [], rs: [CGFloat] = []
        for a in d["holes"] as? [[NSNumber]] ?? [] where a.count >= 4 {
            hs.append(CGRect(x: a[0].doubleValue, y: a[1].doubleValue, width: a[2].doubleValue, height: a[3].doubleValue))
            rs.append(a.count > 4 ? a[4].doubleValue : 0)
        }
        holes = hs; holeRadii = rs
        if let c = d["clip"] as? [NSNumber], c.count == 4 {
            clip = CGRect(x: c[0].doubleValue, y: c[1].doubleValue, width: c[2].doubleValue, height: c[3].doubleValue)
        } else { clip = nil }
        z = Int(n("z") ?? 0)
    }
}

@MainActor
final class GlassStore: ObservableObject {
    @Published var items: [GlassItem] = []
    /// Teinte du verre : couleur des panneaux + force (réglage d'opacité des barres : 0 = verre seul)
    @Published var tint: [Double] = [1, 1, 1, 0]
    /// Image des icônes et textes de chaque bulle (id → version, image)
    @Published var images: [Int: (v: Int, img: PlatformImage)] = [:]

    func update(_ json: String) {
        guard let d = json.data(using: .utf8),
              let obj = try? JSONSerialization.jsonObject(with: d) as? [String: Any] else { return }
        let its = (obj["items"] as? [[String: Any]] ?? []).compactMap(GlassItem.init)
        if let t = obj["tint"] as? [NSNumber], t.count == 4 {
            let tv = t.map(\.doubleValue)
            if tv != tint { tint = tv }
        }
        if its != items { items = its }
        // images des bulles disparues : la page les renverra si elles reviennent
        let live = Set(its.map(\.id))
        if images.keys.contains(where: { !live.contains($0) }) {
            images = images.filter { live.contains($0.key) }
        }
    }

    /// Décodage hors du fil principal (une grande image de menu prend quelques millisecondes)
    private static let decodeQueue = DispatchQueue(label: "plume.glass.decode", qos: .userInteractive)

    func setImage(id: Int, v: Int, png: String) {
        Self.decodeQueue.async {
            guard let data = Data(base64Encoded: png), let img = PlatformImage(data: data) else { return }
            #if os(iOS)
            let ready = img.preparingForDisplay() ?? img
            #else
            let ready = img
            #endif
            DispatchQueue.main.async { [weak self] in
                guard let self else { return }
                if let cur = self.images[id], cur.v >= v { return }
                self.images[id] = (v, ready)
            }
        }
    }
}

/// Le vrai Liquid Glass d'Apple sur chaque bulle de la page (iOS 26 / macOS 26) :
/// le verre, puis par-dessus les icônes et textes de la bulle (jamais dessous : rien ne se reflète à l'envers).
/// Il ne prend aucune touche : tout passe à la page, aux mêmes boutons.
struct GlassLayer: View {
    @ObservedObject var store: GlassStore

    private var levels: [Int] { Array(Set(store.items.map(\.z))).sorted() }

    var body: some View {
        if #available(iOS 26.0, macOS 26.0, *) {
            // Par étage (une bulle posée sur une autre est un étage au-dessus) : d'abord le verre de l'étage, réuni
            // dans un conteneur de verre (Apple le rend plus vite), puis PAR-DESSUS, hors du conteneur, les icônes
            // et textes : jamais derrière le verre (sinon gris et flous).
            ZStack(alignment: .topLeading) {
                Color.clear
                ForEach(levels, id: \.self) { z in
                    let its = store.items.filter { $0.z == z }
                    GlassEffectContainer(spacing: 0) {
                        ZStack(alignment: .topLeading) {
                            Color.clear
                            ForEach(its) { it in
                                GlassPiece(item: it, tint: store.tint).equatable()
                            }
                        }
                        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
                    }
                    ZStack(alignment: .topLeading) {
                        Color.clear
                        ForEach(its) { it in
                            let entry = store.images[it.id]
                            GlassIcons(item: it, imageVersion: entry?.v ?? 0, image: entry?.img).equatable()
                        }
                    }
                    .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
                }
            }
            .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
            .ignoresSafeArea()
            .allowsHitTesting(false)
            .accessibilityHidden(true)
        }
    }
}

/// Le verre d'une bulle. Redessiné seulement si la bulle a changé.
@available(iOS 26.0, macOS 26.0, *)
private struct GlassPiece: View, Equatable {
    let item: GlassItem
    let tint: [Double]

    private var glass: Glass {
        // grands menus et fenêtres : un peu plus mats pour lire sans effort
        let big = min(item.rect.width, item.rect.height) > 120
        let a = big ? max(tint[3], 0.45) : tint[3]
        if a <= 0.01 { return .regular }
        return .regular.tint(Color(.sRGB, red: tint[0], green: tint[1], blue: tint[2], opacity: a))
    }

    var body: some View {
        let it = item
        let shape = RoundedRectangle(cornerRadius: it.radius, style: .continuous)
        Group {
            if it.holes.isEmpty {
                Color.clear
                    .frame(width: it.rect.width, height: it.rect.height)
                    .glassEffect(glass, in: shape)
            } else {
                Color.clear
                    .frame(width: it.rect.width, height: it.rect.height)
                    .glassEffect(glass, in: shape)
                    .mask {
                        HoleMask(holes: it.holes, radii: it.holeRadii)
                            .fill(style: FillStyle(eoFill: true))
                    }
            }
        }
        .modifier(Placed(item: it))
    }
}

/// Les icônes et textes d'une bulle, nets et à leur vraie couleur, posés sur le verre.
private struct GlassIcons: View, Equatable {
    let item: GlassItem
    let imageVersion: Int
    let image: PlatformImage?

    static func == (a: GlassIcons, b: GlassIcons) -> Bool {
        a.item == b.item && a.imageVersion == b.imageVersion
    }

    var body: some View {
        Group {
            if let im = image {
                picture(im)
                    .resizable()
                    .interpolation(.high)
                    .antialiased(true)
                    .frame(width: item.imageSize.width, height: item.imageSize.height)
            } else {
                Color.clear
            }
        }
        .frame(width: item.rect.width, height: item.rect.height, alignment: .topLeading)
        .modifier(Placed(item: item))
    }

    private func picture(_ im: PlatformImage) -> Image {
        #if os(iOS)
        Image(uiImage: im)
        #else
        Image(nsImage: im)
        #endif
    }
}

/// Place une bulle à sa position, coupée si besoin (barre qui défile), avec son opacité.
private struct Placed: ViewModifier {
    let item: GlassItem
    func body(content: Content) -> some View {
        let it = item, w = it.rect.width, h = it.rect.height
        content
            .frame(width: w, height: h, alignment: .topLeading)
            .mask(alignment: .topLeading) {
                if let c = it.clip {
                    Rectangle()
                        .frame(width: max(0, c.width), height: max(0, c.height))
                        .offset(x: c.minX - it.rect.minX, y: c.minY - it.rect.minY)
                } else {
                    Rectangle().frame(width: w + 80, height: h + 80).offset(x: -40, y: -40)
                }
            }
            .opacity(it.opacity)
            .offset(x: it.rect.minX, y: it.rect.minY)
    }
}

/// Toute la bulle, moins les champs de texte (remplissage pair-impair)
private struct HoleMask: Shape {
    let holes: [CGRect]
    let radii: [CGFloat]

    func path(in rect: CGRect) -> Path {
        var p = Path(rect.insetBy(dx: -40, dy: -40))
        for (i, r) in holes.enumerated() {
            p.addPath(Path(roundedRect: r, cornerRadius: min(radii[i], r.width / 2, r.height / 2), style: .continuous))
        }
        return p
    }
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
