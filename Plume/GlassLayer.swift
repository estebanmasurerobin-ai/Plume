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
    let scroll: CGFloat?      // menu dont le contenu défile : l'image glisse d'autant dans la bulle
    let head: CGFloat         // haut de la bulle qui ne défile pas (titre du plan, bouton de la barre latérale)
    let kind: Int             // 1 = menu, 2 = barre latérale : l'app anime leur arrivée et leur départ
    var menu: Bool { kind == 1 }   // menu : toujours assez opaque pour qu'on lise ses lignes
    let anchor: UnitPoint     // d'où sort le menu (le bouton touché), dans la bulle
    let sideButton: CGPoint?  // milieu du bouton standard d'Apple, dans la barre latérale
    let segs: [Seg]           // choix glissants d'un menu, tenus par le vrai sélecteur d'Apple
    let tracks: [Track]       // barres des choix glissants posés dans un menu : en verre, sous la bulle
    let thumbs: [Thumb]       // bulles des choix glissants, dessinées par l'app (comme la barre du bas)

    struct Seg: Equatable, Identifiable {
        let id: String, rect: CGRect, labels: [String], widths: [CGFloat], selected: Int, color: String, font: CGFloat
        init?(_ d: [String: Any]) {
            func n(_ k: String) -> CGFloat? { (d[k] as? NSNumber).map { CGFloat($0.doubleValue) } }
            guard let id = d["k"] as? String, let l = d["l"] as? [String], let x = n("x"), let y = n("y"), let w = n("w"), let h = n("h") else { return nil }
            self.id = id; rect = CGRect(x: x, y: y, width: w, height: h); labels = l
            let ws = (d["ws"] as? [NSNumber] ?? []).map { CGFloat($0.doubleValue) }
            widths = ws.count == l.count ? ws : l.map { _ in 1 }
            let s = Int(n("s") ?? -1); selected = s < l.count ? s : -1
            color = d["c"] as? String ?? ""; font = n("f") ?? 16
        }
    }

    struct Track: Equatable { let rect: CGRect; let radius: CGFloat }

    struct Thumb: Equatable {
        let rect: CGRect      // dans la bulle
        let hold: Bool        // touchée ou glissée : devient une goutte de verre, plus large
    }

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
        scroll = imageSize.height > rect.height + 1 ? CGFloat(n("sy") ?? 0) : nil
        head = CGFloat(n("fh") ?? 0)
        kind = Int(n("m") ?? 0)
        anchor = UnitPoint(x: n("ax") ?? 0.5, y: n("ay") ?? 0)
        sideButton = (d["sb"] as? [NSNumber]).flatMap { $0.count == 2 ? CGPoint(x: $0[0].doubleValue, y: $0[1].doubleValue) : nil }
        segs = (d["sg"] as? [[String: Any]] ?? []).compactMap(Seg.init)
        tracks = (d["tk"] as? [[NSNumber]] ?? []).compactMap { a in
            a.count >= 5 ? Track(rect: CGRect(x: a[0].doubleValue, y: a[1].doubleValue, width: a[2].doubleValue, height: a[3].doubleValue),
                                 radius: a[4].doubleValue) : nil
        }
        thumbs = (d["th"] as? [[NSNumber]] ?? []).compactMap { a in
            a.count >= 5 ? Thumb(rect: CGRect(x: a[0].doubleValue, y: a[1].doubleValue, width: a[2].doubleValue, height: a[3].doubleValue),
                                 hold: a[4].intValue != 0) : nil
        }
    }

    /// Même verre (position, forme, trous) : le verre n'a pas à être redessiné
    func sameGlass(_ o: GlassItem) -> Bool {
        rect == o.rect && radius == o.radius && opacity == o.opacity && holes == o.holes && holeRadii == o.holeRadii && clip == o.clip && menu == o.menu
    }
}

/// Défilement des menus, tenu par l'app : seul ce qui glisse est redessiné, jamais tout le calque
@MainActor
final class LiveScroll: ObservableObject {
    @Published private(set) var y: [Int: CGFloat] = [:]
    private var page: [Int: CGFloat] = [:]   // dernière position dite par la page
    var driving: Int?                        // menu que le doigt ou l'élan fait avancer

    func move(_ id: Int, to v: CGFloat) { if y[id] != v { y[id] = v } }

    /// La page a déplacé elle-même le contenu (autre menu ouvert dans la même bulle, sélection…) : on la suit
    func follow(_ items: [GlassItem], was: [GlassItem]) {
        let before = Set(was.lazy.filter { $0.scroll != nil }.map(\.id))
        for it in items {
            guard let s = it.scroll else { if page[it.id] != nil { page[it.id] = nil; y[it.id] = nil }; continue }
            let new = !before.contains(it.id)
            if new || page[it.id] != s {
                if new || (driving != it.id && abs((y[it.id] ?? 0) - s) > 1) { move(it.id, to: s) }
                page[it.id] = s
            }
        }
    }
    func reset() { y = [:]; page = [:]; driving = nil }
}

@MainActor
final class GlassStore: ObservableObject {
    let live = LiveScroll()
    /// La bibliothèque, un carnet ou le code couvre le document : il ne doit pas défiler derrière
    var covered = false { didSet { if covered != oldValue { onLock?() } } }
    var menuOpen: Bool { items.contains { $0.kind == 1 } }
    var onLock: (() -> Void)?
    @Published var items: [GlassItem] = []
    /// Teinte du verre : couleur des panneaux + force (réglage d'opacité des barres : 0 = verre seul)
    @Published var tint: [Double] = [1, 1, 1, 0]
    /// Image des icônes et textes de chaque bulle (id → version, image)
    @Published var images: [Int: (v: Int, img: PlatformImage, accent: PlatformImage?)] = [:]

    private var decoding = 0, waiting: String?, generation = 0

    /// Page rechargée : on oublie toutes ses bulles
    func reset() {
        generation += 1; decoding = 0; waiting = nil
        images = [:]; items = []; live.reset()
    }

    func update(_ json: String) {
        FrameRate.shared.boost()
        // une grande image se prépare : la bulle arrive avec elle, jamais avant
        if decoding > 0 { waiting = json; return }
        guard let d = json.data(using: .utf8),
              let obj = try? JSONSerialization.jsonObject(with: d) as? [String: Any] else { return }
        let its = (obj["items"] as? [[String: Any]] ?? []).compactMap(GlassItem.init)
        if let t = obj["tint"] as? [NSNumber], t.count == 4 {
            let tv = t.map(\.doubleValue)
            if tv != tint { tint = tv }
        }
        live.follow(its, was: items)
        if its != items {
            // un menu ou la barre latérale arrive, part ou change de taille : une seule animation de l'app, sur l'image finie
            func moving(_ l: [GlassItem], _ k: Int) -> [Int: CGSize] { Dictionary(l.filter { $0.kind == k }.map { ($0.id, $0.rect.size) }, uniquingKeysWith: { a, _ in a }) }
            if moving(its, 2).keys != moving(items, 2).keys {
                withAnimation(.spring(response: 0.42, dampingFraction: 0.9)) { items = its }
            } else if moving(its, 1) != moving(items, 1) {
                let closing = moving(its, 1).count < moving(items, 1).count
                withAnimation(closing ? .easeOut(duration: 0.18) : .spring(response: 0.34, dampingFraction: 0.84)) { items = its }
            } else {
                items = its
            }
        }
        onLock?()
        // images gardées même quand la bulle sort de l'écran (elle revient sans clignoter) ; ménage seulement
        // s'il y en a beaucoup
        if images.count > 160 {
            let live = Set(its.map(\.id))
            images = images.filter { live.contains($0.key) }
        }
    }

    /// Décodage hors du fil principal (une grande image de menu prend quelques millisecondes)
    private static let decodeQueue = DispatchQueue(label: "plume.glass.decode", qos: .userInteractive)

    func setImage(id: Int, v: Int, png: String, png2: String) {
        func decode(_ b64: String) -> PlatformImage? {
            guard !b64.isEmpty, let data = Data(base64Encoded: b64), let img = PlatformImage(data: data) else { return nil }
            #if os(iOS)
            return img.preparingForDisplay() ?? img
            #else
            return img
            #endif
        }
        // petite image (boutons, barres) : décodée tout de suite, elle est prête AVANT que la bulle change
        // (jamais l'ancienne image, ex. la couleur de l'onglet précédent, montrée avec la nouvelle bulle)
        if png.count + png2.count < 60_000 {
            guard let ready = decode(png) else { return }
            if let cur = images[id], cur.v >= v { return }
            images[id] = (v, ready, decode(png2))
            return
        }
        decoding += 1
        let gen = generation
        Self.decodeQueue.async { [weak self] in
            func decode(_ b64: String) -> PlatformImage? {
                guard !b64.isEmpty, let data = Data(base64Encoded: b64), let img = PlatformImage(data: data) else { return nil }
                #if os(iOS)
                return img.preparingForDisplay() ?? img
                #else
                return img
                #endif
            }
            let ready = decode(png), accent = decode(png2)
            DispatchQueue.main.async { [weak self] in
                guard let self, self.generation == gen else { return }
                self.decoding -= 1
                if let ready, (self.images[id]?.v ?? 0) < v { self.images[id] = (v, ready, accent) }
                if self.decoding == 0, let j = self.waiting { self.waiting = nil; self.update(j) }
            }
        }
    }
}

/// Le vrai Liquid Glass d'Apple sur chaque bulle de la page (iOS 26 / macOS 26) :
/// le verre, puis par-dessus les icônes et textes de la bulle (jamais dessous : rien ne se reflète à l'envers).
/// Il ne prend aucune touche : tout passe à la page, aux mêmes boutons.
struct GlassLayer: View {
    @ObservedObject var store: GlassStore
    /// Dit à la page quel choix a été touché dans un sélecteur d'Apple
    var runJS: (String) -> Void = { _ in }

    /// Étages fixes : un menu qui s'ouvre s'ajoute à un étage déjà là, c'est ce qui permet de l'animer
    private static let levels = [-1, 0, 1, 2, 3, 4]

    var body: some View {
        if #available(iOS 26.0, macOS 26.0, *) {
            // (minWidth/minHeight 0 : une bulle plus large que l'écran n'élargit pas le calque, sinon toutes les bulles
            // se décalaient vers la gauche sur l'iPhone)
            // Par étage (une bulle posée sur une autre est un étage au-dessus) : d'abord le verre de l'étage,
            // puis PAR-DESSUS les icônes et textes : jamais derrière le verre (sinon gris).
            // Rien ici ne prend les touches (elles passent à la page), sauf les sélecteurs d'Apple des menus.
            ZStack(alignment: .topLeading) {
                Color.clear.allowsHitTesting(false)
                ForEach(Self.levels, id: \.self) { z in
                    let its = store.items.filter { min(max($0.z, -1), 4) == z }
                    // (pas de conteneur de verre : il fondait deux bulles voisines en une seule, trop large)
                    ZStack(alignment: .topLeading) {
                        Color.clear
                        ForEach(its) { it in
                            GlassPiece(item: it, tint: store.tint).equatable().transition(it.entrance)
                        }
                    }
                    .frame(minWidth: 0, maxWidth: .infinity, minHeight: 0, maxHeight: .infinity, alignment: .topLeading)
                    .allowsHitTesting(false)
                    ZStack(alignment: .topLeading) {
                        Color.clear
                        ForEach(its) { it in
                            let entry = store.images[it.id]
                            GlassIcons(item: it, live: store.live, imageVersion: entry?.v ?? 0, image: entry?.img, accent: entry?.accent).equatable().transition(it.entrance)
                        }
                    }
                    .frame(minWidth: 0, maxWidth: .infinity, minHeight: 0, maxHeight: .infinity, alignment: .topLeading)
                    .allowsHitTesting(false)
                    #if os(iOS)
                    ForEach(its.filter { !$0.segs.isEmpty }) { it in
                        AppleSegments(item: it, live: store.live, runJS: runJS).transition(it.entrance)
                    }
                    #endif
                }
            }
            .frame(minWidth: 0, maxWidth: .infinity, minHeight: 0, maxHeight: .infinity, alignment: .topLeading)
            .ignoresSafeArea()
            .accessibilityHidden(true)
        }
    }
}

/// Ouverture et fermeture jouées par l'app sur l'image déjà finie : un menu sort du bouton touché,
/// la barre latérale glisse depuis le bord. Les autres bulles apparaissent sans effet.
private struct Entrance: ViewModifier, Animatable {
    var scale: CGFloat
    let anchor: UnitPoint
    let origin: CGPoint     // place de la bulle : l'agrandissement se fait autour du point touché
    var slide: CGFloat
    var opacity: Double
    var animatableData: AnimatablePair<CGFloat, AnimatablePair<CGFloat, Double>> {
        get { .init(scale, .init(slide, opacity)) }
        set { scale = newValue.first; slide = newValue.second.first; opacity = newValue.second.second }
    }
    func body(content: Content) -> some View {
        content
            .scaleEffect(scale, anchor: anchor)
            .offset(x: origin.x * (1 - scale) + slide, y: origin.y * (1 - scale))
            .opacity(min(1, max(0, opacity * 3)))   // vite lisible : le menu n'arrive pas pâle
    }
}

extension GlassItem {
    var entrance: AnyTransition {
        func at(_ s: CGFloat, _ dx: CGFloat, _ o: Double) -> Entrance {
            Entrance(scale: s, anchor: anchor, origin: rect.origin, slide: dx, opacity: o)
        }
        switch kind {
        case 1: return .modifier(active: at(0.86, 0, 0), identity: at(1, 0, 1))
        case 2: return .modifier(active: at(1, -(rect.maxX + 24), 0.4), identity: at(1, 0, 1))
        default: return .identity
        }
    }
}

#if os(iOS)
/// Les choix glissants d'un menu : le vrai sélecteur d'Apple (UISegmentedControl), avec sa bulle et sa déformation
@available(iOS 26.0, *)
private struct AppleSegments: View {
    let item: GlassItem
    @ObservedObject var live: LiveScroll
    let runJS: (String) -> Void
    var body: some View {
        let sy = item.scroll.map { live.y[item.id] ?? $0 } ?? 0
        ZStack(alignment: .topLeading) {
            ForEach(item.segs) { s in
                let y = s.rect.minY - sy
                // coupé par le haut ou le bas du menu qui défile : il s'efface avant de dépasser
                let room = min(y - item.head, item.rect.height - y - s.rect.height)
                let seen = item.scroll == nil ? 1 : min(1, max(0, (room + 6) / 10))
                AppleSegment(seg: s, runJS: runJS)
                    .frame(width: s.rect.width, height: s.rect.height)
                    .offset(x: s.rect.minX, y: y)
                    .opacity(seen)
                    .allowsHitTesting(seen > 0.6)
            }
        }
        .frame(width: item.rect.width, height: item.rect.height, alignment: .topLeading)
        .opacity(item.version >= 0 ? item.opacity : 0)
        .offset(x: item.rect.minX, y: item.rect.minY)
    }
}

@available(iOS 26.0, *)
private struct AppleSegment: UIViewRepresentable {
    let seg: GlassItem.Seg
    let runJS: (String) -> Void

    @MainActor final class Coordinator: NSObject {
        var seg: GlassItem.Seg?
        var runJS: (String) -> Void = { _ in }
        var until = Date.distantPast     // choix que la page n'a pas encore confirmé
        @objc func changed(_ c: UISegmentedControl) {
            guard let s = seg else { return }
            until = Date().addingTimeInterval(1)
            runJS("window.__plumeSegPick && window.__plumeSegPick('\(s.id)', \(c.selectedSegmentIndex))")
        }
    }
    func makeCoordinator() -> Coordinator { Coordinator() }

    func makeUIView(context: Context) -> LensSegments {
        let c = LensSegments()
        c.addTarget(context.coordinator, action: #selector(Coordinator.changed(_:)), for: .valueChanged)
        return c
    }
    func sizeThatFits(_ p: ProposedViewSize, uiView: LensSegments, context: Context) -> CGSize? {
        CGSize(width: p.width ?? seg.rect.width, height: p.height ?? seg.rect.height)
    }
    func updateUIView(_ c: LensSegments, context: Context) {
        let co = context.coordinator, old = co.seg
        co.runJS = runJS
        guard old != seg else { return }
        co.seg = seg
        // mêmes proportions que dans la page, sur toute la largeur
        let sum = max(1, seg.widths.reduce(0, +)), tint = PlumeModel.color(css: seg.color).map { UIColor($0) } ?? .tintColor
        c.set(words: seg.labels, widths: seg.widths.map { floor($0 / sum * (seg.rect.width - 4)) },
              font: .systemFont(ofSize: seg.font, weight: .medium), tints: seg.labels.map { _ in tint })
        if c.selectedSegmentIndex != seg.selected, Date() > co.until || old?.labels != seg.labels {
            c.selectedSegmentIndex = seg.selected < 0 ? UISegmentedControl.noSegment : seg.selected
            c.follow()
        }
    }
}
#endif

/// Le verre d'une bulle. Redessiné seulement si la bulle a changé.
@available(iOS 26.0, macOS 26.0, *)
private struct GlassPiece: View, Equatable {
    let item: GlassItem
    let tint: [Double]
    @Environment(\.colorScheme) private var scheme

    static func == (a: GlassPiece, b: GlassPiece) -> Bool { a.item.sameGlass(b.item) && a.tint == b.tint }

    /// Le vrai verre d'Apple, seul (rien devant, rien derrière : une couche ajoutée figeait ce qu'on voit au travers).
    /// Mode sombre : assombri par la teinte prévue par Apple pour le verre, plus ou moins selon le réglage d'opacité
    /// des barres. Transparente = verre clair, on voit l'arrière bouger au travers.
    private var glass: Glass {
        if item.kind == 0 && item.opacity < 0.35 { return .identity }   // bouton presque effacé : pas de verre invisible à recalculer
        guard scheme == .dark else { return .regular }
        let a = tint.count == 4 ? tint[3] : 0
        if a < 0 && item.menu { return .regular.tint(.black.opacity(0.55)) }
        if a < 0 { return .clear.tint(.black.opacity(0.5)) }
        return .regular.tint(.black.opacity(a > 0 ? 0.7 : 0.35))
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
/// Choix glissants : la bulle est dessinée par l'app, exactement comme celle de la barre du bas
/// (fond gris discret, couleur d'accent seulement dans la bulle ; touchée = goutte de verre bien plus large).
private struct GlassIcons: View, Equatable {
    let item: GlassItem
    let live: LiveScroll
    let imageVersion: Int
    let image: PlatformImage?
    let accent: PlatformImage?

    static func == (a: GlassIcons, b: GlassIcons) -> Bool {
        a.item == b.item && a.imageVersion == b.imageVersion
    }

    var body: some View {
        let sz = item.imageSize
        ZStack(alignment: .topLeading) {
            if let im = image, item.version >= 0 {
                // 0. Dans un menu : la barre du choix, en verre. La bulle touchée en déforme le bord (le creux des barres d'Apple).
                ForEach(item.tracks.indices, id: \.self) { i in
                    let t = item.tracks[i]
                    TrackGlass(radius: t.radius)
                        .frame(width: t.rect.width, height: t.rect.height)
                        .offset(x: t.rect.minX, y: t.rect.minY)
                }
                if item.thumbs.isEmpty {
                    picture(im).resizable().interpolation(.high).frame(width: sz.width, height: sz.height).animation(nil, value: sz)
                } else {
                    // 1. Au repos : fond gris discret. Touchée : il laisse place à la goutte de verre.
                    ForEach(item.thumbs.indices, id: \.self) { i in
                        let r = Self.bubbleRect(item.thumbs[i])
                        RestOrGlassBubble(k: item.thumbs[i].hold ? 1 : 0, track: trackHeight(under: item.thumbs[i]))
                            .frame(width: r.width, height: r.height)
                            .offset(x: r.minX, y: r.minY)
                    }
                    // 2. Icônes et textes normaux hors de la bulle, colorés dedans (petite bulle grise d'origine)
                    picture(im).resizable().interpolation(.high).frame(width: sz.width, height: sz.height).animation(nil, value: sz)
                        .mask(alignment: .topLeading) { ThumbMask(thumbs: item.thumbs, inside: false).fill(style: FillStyle(eoFill: true)) }
                    // 4. Centre de la bulle : net, en couleur
                    if let ac = accent {
                        picture(ac).resizable().interpolation(.high).frame(width: sz.width, height: sz.height).animation(nil, value: sz)
                            .modifier(BubbleLens(bubbles: item.thumbs.map { .init(rect: Self.bubbleRect($0), strength: $0.hold ? 1 : 0) }))
                            .mask(alignment: .topLeading) { ThumbMask(thumbs: item.thumbs, inside: true).fill() }
                    }
                }
            } else {
                Color.clear
            }
        }
        .animation(.spring(response: 0.3, dampingFraction: 0.7), value: item.thumbs.map(\.hold))
        .animation(.linear(duration: 0.03), value: item.thumbs)   // la page donne 60 positions par seconde : l'écran à 120 Hz reçoit aussi celles d'entre deux
        .modifier(Slide(item: item, live: live))
        .frame(width: item.rect.width, height: item.rect.height, alignment: .topLeading)
        .modifier(ScrollCut(item: item))
        .overlay(alignment: .topLeading) {
            if item.scroll != nil, item.head > 0, item.version >= 0, let im = image {
                picture(im).resizable().interpolation(.high).frame(width: sz.width, height: sz.height).animation(nil, value: sz)
                    .frame(width: item.rect.width, height: item.head, alignment: .topLeading)
                    .clipped()
            }
        }
        .overlay(alignment: .topLeading) {
            if let c = item.sideButton {
                SideSymbol().frame(width: 44, height: 44).offset(x: c.x - 22, y: c.y - 22)
            }
        }
        .modifier(ScrollRound(item: item))
        .modifier(Placed(item: item))
    }

    /// Hauteur de la barre sous une bulle : celle du choix glissant dans un menu, sinon la bulle de verre elle-même
    private func trackHeight(under t: GlassItem.Thumb) -> CGFloat {
        item.tracks.first { $0.rect.contains(CGPoint(x: t.rect.midX, y: t.rect.midY)) }?.rect.height ?? item.rect.height
    }

    /// Bulle touchée : la petite bulle grise d'origine grossit un peu (1,12 × 1,3), comme celle de la barre du bas
    static let growW: CGFloat = 1.28
    static let growH: CGFloat = 1.45
    /// Zone nette au centre de la bulle touchée ; autour, le bord de verre déforme le contenu
    static func innerRect(_ t: GlassItem.Thumb) -> CGRect { bubbleRect(t) }
    static func bubbleRect(_ t: GlassItem.Thumb) -> CGRect {
        guard t.hold else { return t.rect }
        let w = t.rect.width * growW, h = t.rect.height * growH
        return CGRect(x: t.rect.midX - w / 2, y: t.rect.midY - h / 2, width: w, height: h)
    }

    private func picture(_ im: PlatformImage) -> Image {
        #if os(iOS)
        Image(uiImage: im)
        #else
        Image(nsImage: im)
        #endif
    }
}

/// Les bulles des choix glissants (inside) ou tout sauf elles
private struct ThumbMask: Shape {
    private var rects: BubbleValues   // [x, y, largeur, hauteur] de chaque bulle
    let inside: Bool
    init(thumbs: [GlassItem.Thumb], inside: Bool) {
        rects = BubbleValues(thumbs.flatMap { t -> [CGFloat] in
            let r = GlassIcons.innerRect(t)
            return [r.minX, r.minY, r.width, r.height]
        })
        self.inside = inside
    }
    /// La découpe grossit en même temps que la bulle, pas d'un coup avant elle
    var animatableData: BubbleValues {
        get { rects }
        set { rects = newValue }
    }
    func path(in rect: CGRect) -> Path {
        var p = inside ? Path() : Path(rect.insetBy(dx: -300, dy: -300))
        let v = rects.v
        for i in stride(from: 0, to: v.count - 3, by: 4) {
            let r = CGRect(x: v[i], y: v[i + 1], width: max(0, v[i + 2]), height: max(0, v[i + 3]))
            p.addPath(Path(roundedRect: r, cornerRadius: r.height / 2, style: .continuous))
        }
        return p
    }
}

/// Contenu d'un menu qui défile : seul ce décalage change à chaque image de l'écran
private struct Slide: ViewModifier {
    let item: GlassItem
    @ObservedObject var live: LiveScroll
    func body(content: Content) -> some View {
        content.offset(y: -(item.scroll.map { live.y[item.id] ?? $0 } ?? 0))
    }
}

// Un masque oblige l'iPad à redessiner la bulle à part à chaque image du défilement : seulement là où il coupe vraiment quelque chose.
private struct ScrollCut: ViewModifier {
    let item: GlassItem
    @ViewBuilder func body(content: Content) -> some View {
        if item.scroll != nil { content.mask(alignment: .topLeading) { Below(top: item.head) } } else { content }
    }
}
private struct ScrollRound: ViewModifier {
    let item: GlassItem
    @ViewBuilder func body(content: Content) -> some View {
        if item.scroll != nil { content.clipShape(ScrollClip(radius: item.radius)) } else { content }
    }
}

/// Ce qui défile s'arrête sous le titre fixe de la bulle (nil : rien n'est coupé)
private struct Below: Shape {
    let top: CGFloat?
    func path(in rect: CGRect) -> Path {
        guard let top, top > 0 else { return Path(rect.insetBy(dx: -300, dy: -300)) }
        return Path(CGRect(x: rect.minX, y: rect.minY + top, width: rect.width, height: max(0, rect.height - top)))
    }
}

/// Contenu qui défile dans une bulle : coupé à la forme de la bulle ; sinon rien n'est coupé
private struct ScrollClip: Shape {
    let radius: CGFloat?
    func path(in rect: CGRect) -> Path {
        guard let radius else { return Path(rect.insetBy(dx: -300, dy: -300)) }
        return Path(roundedRect: rect, cornerRadius: min(radius, rect.width / 2, rect.height / 2), style: .continuous)
    }
}

/// Place une bulle à sa position, coupée si besoin (barre qui défile), avec son opacité.
private struct Placed: ViewModifier {
    let item: GlassItem
    func body(content: Content) -> some View {
        cut(content.frame(width: item.rect.width, height: item.rect.height, alignment: .topLeading))
            .opacity(item.opacity)
            .offset(x: item.rect.minX, y: item.rect.minY)
    }
    @ViewBuilder private func cut(_ content: some View) -> some View {
        let it = item
        if let c = it.clip {
            // bord coupé en fondu : on voit que la barre continue, sans bout de bouton tranché
            let soft: CGFloat = min(0.5, 16 / max(1, c.width))
            let l: CGFloat = c.minX > it.rect.minX + 1 ? soft : 0, r: CGFloat = c.maxX < it.rect.maxX - 1 ? soft : 0
            content.mask(alignment: .topLeading) {
                LinearGradient(stops: [.init(color: .black.opacity(l > 0 ? 0 : 1), location: 0), .init(color: .black, location: l),
                                       .init(color: .black, location: 1 - r), .init(color: .black.opacity(r > 0 ? 0 : 1), location: 1)],
                               startPoint: .leading, endPoint: .trailing)
                    .frame(width: max(0, c.width), height: max(0, c.height))
                    .offset(x: c.minX - it.rect.minX, y: c.minY - it.rect.minY)
            }
        } else {
            content
        }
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

/// Sous-bulle invisible : la lentille qui déforme icônes et lettres près du bord des bulles (shader Lens.metal).
/// Elle n'a ni couleur ni contour ; le centre reste net. `strength` 0 = au repos, 1 = bulle touchée.
struct BubbleLens: ViewModifier, Animatable {
    struct Bubble { var rect: CGRect; var strength: CGFloat }
    private var values: BubbleValues   // [x, y, largeur, hauteur, force] de chaque bulle
    private static let pad: CGFloat = 24   // la bulle dépasse de la rangée : la déformation aussi

    init(bubbles: [Bubble]) {
        values = BubbleValues(bubbles.flatMap { b in
            [b.rect.minX + Self.pad, b.rect.minY + Self.pad, b.rect.width, b.rect.height, b.strength]
        })
    }
    var animatableData: BubbleValues {
        get { values }
        set { values = newValue }
    }

    func body(content: Content) -> some View {
        let v = values.v
        // Au repos l'effet est éteint, sans changer de vue : rien n'est recréé au moment où on touche la bulle.
        let on = stride(from: 4, to: v.count, by: 5).contains { v[$0] > 0.01 }
        content
            .padding(Self.pad)
            .layerEffect(ShaderLibrary.plumeBubble(.floatArray(v.enumerated().map { i, x in Float(i % 5 == 4 ? min(1, max(0, x)) : x) })),
                         maxSampleOffset: CGSize(width: 20, height: 20), isEnabled: on)
            .padding(-Self.pad)
    }
}

/// Liste de nombres que SwiftUI sait animer (positions et forces des bulles)
struct BubbleValues: VectorArithmetic {
    var v: [CGFloat]
    init(_ v: [CGFloat]) { self.v = v }
    static var zero: BubbleValues { .init([]) }
    private static func merge(_ a: BubbleValues, _ b: BubbleValues, _ f: (CGFloat, CGFloat) -> CGFloat) -> BubbleValues {
        .init((0..<max(a.v.count, b.v.count)).map { f($0 < a.v.count ? a.v[$0] : 0, $0 < b.v.count ? b.v[$0] : 0) })
    }
    static func + (a: BubbleValues, b: BubbleValues) -> BubbleValues { merge(a, b, +) }
    static func - (a: BubbleValues, b: BubbleValues) -> BubbleValues { merge(a, b, -) }
    mutating func scale(by k: Double) { for i in v.indices { v[i] *= CGFloat(k) } }
    var magnitudeSquared: Double { v.reduce(0) { $0 + Double($1 * $1) } }
}

/// Barre d'un choix glissant posé dans un menu : le même verre que la barre des sections
private struct TrackGlass: View {
    let radius: CGFloat
    var body: some View {
        if #available(iOS 26.0, macOS 26.0, *) {
            RoundedRectangle(cornerRadius: radius, style: .continuous).fill(Color.primary.opacity(0.05))
                .glassEffect(.regular, in: RoundedRectangle(cornerRadius: radius, style: .continuous))
        }
    }
}
