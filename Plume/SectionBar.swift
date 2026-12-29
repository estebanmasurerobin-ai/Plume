import SwiftUI

/// Barre des sections (PDF, Documents, Code, Carnets) de la bibliothèque, dessinée par l'app
/// avec le vrai Liquid Glass d'Apple (iOS 26 / macOS 26) : le verre déforme vraiment ce qui est dessous,
/// en direct, sans copie de la page. Sur un système plus ancien : matériau translucide.
/// La page dit quand la montrer et quelle section est choisie (message plumeLib) ;
/// un appui ou un glissé touche le vrai onglet de la page (window.__plumeSection).
struct SectionBar: View {
    @ObservedObject var model: PlumeModel
    @State private var lit = true
    @State private var drag: CGFloat?        // position de la bulle pendant un glissé (nil = au repos)
    @GestureState private var pressing = false   // revient tout seul à false si le geste est annulé
    @State private var startKind: String?
    @State private var sim = Drop()
    @State private var settleTick = 0      // réévalue la barre quand la goutte s'est posée (l'horloge s'arrête)

    private static let kinds = ["pdf", "docs", "code", "carnets"]
    private static let labels = ["PDF", "Documents", "Code", "Carnets"]
    private static let spring = Animation.spring(response: 0.42, dampingFraction: 0.78)

    var body: some View {
        GeometryReader { geo in
            Group {
                if model.barTop {
                    TopSectionBar(model: model)
                } else {
                #if os(iOS)
                if #available(iOS 26.0, *), !Self.ownBar {
                    // iPhone et iPad : la vraie barre d'onglets d'Apple, avec sa bulle
                    AppleSectionBar(model: model).frame(width: min(440 + 2 * AppleSectionBar.margin, geo.size.width), height: AppleSectionBar.height)
                } else {
                    bar(width: min(440, geo.size.width - 28))
                }
                #else
                bar(width: min(440, geo.size.width - 28))
                #endif
                }
            }
            .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: model.barTop ? .top : .bottom)
            .offset(y: model.barTop ? model.barY - TopSectionBar.height / 2 - geo.safeAreaInsets.top : -lift(safe: geo.safeAreaInsets.bottom))
        }
        .ignoresSafeArea(.keyboard)
        .opacity(model.libOpen ? 1 : 0)
        // la barre latérale prend sa place : la barre s'efface d'un coup, et ne revient qu'une fois la place libre
        .opacity(model.sideOpen ? 0 : 1)
        .animation(model.sideOpen ? .easeOut(duration: 0.08) : .easeOut(duration: 0.16).delay(0.2), value: model.sideOpen)
        // la barre du haut part vers la barre latérale quand celle-ci s'ouvre, et en revient
        .offset(x: model.sideOpen ? -170 : 0, y: model.libOpen || model.sideOpen ? 0 : model.barTop ? -14 : 14)
        .allowsHitTesting(model.libOpen)
        .animation(.easeOut(duration: 0.22), value: model.libOpen)
        .animation(.spring(response: 0.42, dampingFraction: 0.9), value: model.sideOpen)
        .environment(\.colorScheme, model.isDark ? .dark : .light)
    }

    /// Distance (en pt) entre le bas de la barre et le bord de la zone sûre.
    /// iPhone (barre d'accueil) : 21 pt au-dessus du bord de l'écran, comme les barres d'onglets d'Apple (iOS 26).
    /// iPad / Mac : 26 pt du bord, et toujours au moins 4 pt au-dessus de la zone sûre.
    private func lift(safe: CGFloat) -> CGFloat {
        #if os(iOS)
        if UIDevice.current.userInterfaceIdiom == .phone && safe > 0 { return 21 - safe }
        #endif
        return max(26 - safe, 4)
    }

    /// Aperçus automatiques : -plumeOwnBar YES montre la barre de Plume (celle du Mac) sur iPhone
    static let ownBar = UserDefaults.standard.bool(forKey: "plumeOwnBar")

    private func rubber(_ d: CGFloat) -> CGFloat { 28 * (1 - exp(-d / 45)) }

    /// Bulle touchée, d'après la barre d'Apple : plus large, et à peine plus haute que la barre (elle dépasse de 4,5 pt)
    static let pressW: CGFloat = 1.28
    static let restHeight: CGFloat = 60
    static let pressHeight: CGFloat = 75

    private func bar(width w: CGFloat) -> some View {
        let iw = (w - 10) / 4
        let selIdx = Self.kinds.firstIndex(of: model.libKind) ?? 1
        let maxX = iw * 3
        let raw = drag ?? CGFloat(selIdx) * iw
        let x = raw < 0 ? -rubber(-raw) : (raw > maxX ? maxX + rubber(raw - maxX) : raw)
        let active = pressing || drag != nil
        // cible de la bulle (repère de la rangée d'icônes, 56 pt de haut)
        let bw = iw * (active ? Self.pressW : 1)
        let tl = x + iw / 2 - bw / 2
        let target = Drop.Target(l: tl, r: tl + bw, h: active ? Self.pressHeight : Self.restHeight, dragging: drag != nil)
        let _ = settleTick

        return TimelineView(.animation(minimumInterval: nil, paused: sim.settled(at: target))) { ctx in
            let d = sim.step(to: target, at: ctx.date)
            let _ = sim.takeJustSettled() ? DispatchQueue.main.async { settleTick &+= 1 } : ()
            let rect = CGRect(x: d.l, y: 28 - d.h / 2, width: max(1, d.r - d.l), height: d.h)
            // 0 = au repos (pastille discrète), 1 = touchée (verre clair)
            let k = min(1, max(0, (d.h - Self.restHeight) / (Self.pressHeight - Self.restHeight)))
            ZStack(alignment: .topLeading) {
                Color.clear.frame(width: w, height: 66).modifier(GlassCapsule(on: model.libOpen || lit)).modifier(Lit(open: model.libOpen, lit: $lit))
                ZStack(alignment: .topLeading) {
                    // Bulle : goutte qui suit le doigt avec deux bords à ressort (le bord avant part vite, le bord
                    // arrière suit) : elle s'étire en glissant puis se reforme, comme partout ailleurs dans Plume.
                    RestOrGlassBubble(k: k, track: 66)
                        .frame(width: rect.width, height: rect.height)
                        .offset(x: rect.minX, y: rect.minY)
                    // Icônes et noms normaux, jamais sous la bulle (pas de doublon)
                    row(iw: iw, colored: false)
                        .mask(alignment: .topLeading) { HideBubble(rect: rect).fill(style: FillStyle(eoFill: true)) }
                    // Version colorée, seulement dans la bulle, déformée par la sous-bulle invisible près du bord
                    row(iw: iw, colored: true, grow: 1 + 0.05 * k)
                        .modifier(BubbleLens(bubbles: [.init(rect: rect, strength: k)]))
                        .mask(alignment: .topLeading) { Capsule().frame(width: rect.width, height: rect.height).offset(x: rect.minX, y: rect.minY) }
                        .allowsHitTesting(false)
                        .accessibilityHidden(true)
                }
                .frame(width: w - 10, height: 56, alignment: .topLeading)
                .padding(5)
            }
            .frame(width: w, height: 66)
        }
        .contentShape(Capsule())
        .gesture(
            DragGesture(minimumDistance: 0, coordinateSpace: .local)
                .updating($pressing, body: { _, st, _ in if !st { st = true } })   // la goutte anime elle-même
                .onChanged { g in
                    if startKind == nil { startKind = model.libKind }
                    if drag != nil || abs(g.translation.width) > 6 {
                        drag = g.location.x - 5 - iw / 2
                    }
                }
                .onEnded { g in
                    let target: Int
                    if let d = drag {
                        target = min(3, max(0, Int(((d + iw / 2) / iw).rounded(.down))))
                    } else {
                        target = min(3, max(0, Int(((g.location.x - 5) / iw).rounded(.down))))
                    }
                    let k = Self.kinds[target]
                    let changed = k != model.libKind
                    drag = nil
                    startKind = nil
                    if changed { model.pick(kind: k) }
                }
        )
        .accessibilityElement(children: .contain)
        .accessibilityLabel("Sections")
    }

    private func row(iw: CGFloat, colored: Bool, grow: CGFloat = 1) -> some View {
        HStack(spacing: 0) {
            ForEach(0..<4, id: \.self) { i in
                item(i, on: Self.kinds[i] == model.libKind,
                     color: colored ? (model.tabColors.indices.contains(i) ? model.tabColors[i] : Color.accentColor) : Color.primary)
                    .scaleEffect(grow)
                    .frame(width: iw, height: 56)
            }
        }
    }

    private func item(_ i: Int, on: Bool, color: Color) -> some View {
        VStack(spacing: 3) {
            icon(i).frame(height: 26)
            Text(Self.labels[i])
                .font(.system(size: 11, weight: .semibold))
                .lineLimit(1)
                .minimumScaleFactor(0.8)
        }
        .foregroundStyle(color)
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(Self.labels[i])
        .accessibilityAddTraits(on ? [.isButton, .isSelected] : .isButton)
    }

    @ViewBuilder private func icon(_ i: Int) -> some View {
        switch i {
        case 0:
            ZStack {
                Image(systemName: "doc.fill").font(.system(size: 22))
                Text("PDF")
                    .font(.system(size: 6.5, weight: .heavy))
                    .offset(y: 3.5)
                    .blendMode(.destinationOut)
            }
            .compositingGroup()
        case 1:
            Image(systemName: "doc.text.fill").font(.system(size: 22))
        case 2:
            Image(systemName: "chevron.left.forwardslash.chevron.right").font(.system(size: 18, weight: .semibold))
        default:
            Image(systemName: "book.closed.fill").font(.system(size: 21))
        }
    }
}

/// iPad et Mac, barre latérale masquée : la barre fine du haut, comme dans Apple News sur iPad.
/// Une seule capsule de verre : le bouton de la barre latérale à gauche, puis les noms des sections, sans icône.
/// La bulle est celle de la barre dessinée par Plume (goutte, déformation, couleur de chaque section).
struct TopSectionBar: View {
    @ObservedObject var model: PlumeModel
    @State private var lit = true
    @State private var drag: CGFloat?       // centre de la bulle pendant un glissé
    @GestureState private var pressing = false
    @State private var held = false         // Mac : bouton de la souris enfoncé
    @State private var sim = Drop()
    @State private var settleTick = 0

    private static let kinds = ["pdf", "docs", "code", "carnets"]
    private static let labels = ["PDF", "Documents", "Code", "Carnets"]
    #if os(macOS)
    // Mac : barre fine (38 pt, texte de 13 pt, comme les barres d'outils des apps Mac), large, noms écartés.
    // Largeur totale : proportionnelle à l'écran, donnée par la page (barW dans plume-bridge.js).
    static let height: CGFloat = 38
    private static let pad: CGFloat = 3, inner: CGFloat = 32, press: CGFloat = 45, sideW: CGFloat = 46, font: CGFloat = 13, icon: CGFloat = 15
    private var widths: [CGFloat] {
        let w = (model.barW - 2 * Self.pad - 2 * Self.sideW) / 4
        return Array(repeating: w.rounded(.down), count: 4)
    }
    #else
    static let height: CGFloat = 50
    private static let pad: CGFloat = 4, inner: CGFloat = 42, press: CGFloat = 58, sideW: CGFloat = 50, font: CGFloat = 18, icon: CGFloat = 18
    /// Largeur de chaque nom, avec son air de chaque côté
    private static let nameWidths: [CGFloat] = labels.map { t in
        ceil((t as NSString).size(withAttributes: [.font: UIFont.systemFont(ofSize: font, weight: .semibold)]).width) + 36
    }
    private var widths: [CGFloat] { Self.nameWidths }
    #endif
    private var total: CGFloat { widths.reduce(0, +) }

    private func start(_ i: Int) -> CGFloat { widths[..<i].reduce(0, +) }
    private func index(at x: CGFloat) -> Int { (0..<4).last { start($0) <= x } ?? 0 }
    private func center(_ i: Int) -> CGFloat { start(i) + widths[i] / 2 }
    /// Largeur de la bulle : elle passe en douceur de celle d'un nom à celle du suivant
    private func width(at x: CGFloat) -> CGFloat {
        guard x > center(0) else { return widths[0] }
        guard x < center(3) else { return widths[3] }
        let i = (0..<3).last { center($0) <= x } ?? 0
        let t = (x - center(i)) / (center(i + 1) - center(i))
        return widths[i] + (widths[i + 1] - widths[i]) * t
    }
    private func rubber(_ d: CGFloat) -> CGFloat { 22 * (1 - exp(-d / 45)) }

    var body: some View {
        HStack(spacing: 0) {
            if model.sideFits {
            Button { model.runJS?("window.__plumeSideShow && window.__plumeSideShow()") } label: {
                SideSymbol(size: Self.icon + 1)
                    .frame(width: Self.sideW, height: Self.height)
                    .contentShape(Rectangle())
            }
            .buttonStyle(.plain)
            .accessibilityLabel("Afficher la barre latérale")
            }
            #if os(iOS)
            if #available(iOS 26.0, *), !SectionBar.ownBar {
                AppleWords(model: model, labels: Self.labels, kinds: Self.kinds, widths: widths)
                    .frame(width: total, height: Self.inner)
            } else { sections }
            #else
            if model.barW < 400 { sectionMenu } else { sections }
            #endif
            Button { model.runJS?("window.__plumeFind && window.__plumeFind()") } label: {
                Image(systemName: "magnifyingglass").font(.system(size: Self.icon, weight: .medium))
                    .foregroundStyle(Color.primary)
                    .frame(width: Self.sideW, height: Self.height)
                    .contentShape(Rectangle())
            }
            .buttonStyle(.plain)
            .accessibilityLabel("Rechercher")
        }
        .padding(.horizontal, Self.pad)
        .background { Color.clear.modifier(GlassCapsule(on: model.libOpen || lit)) }
        .fixedSize()
        .modifier(Lit(open: model.libOpen, lit: $lit))
    }

    #if os(macOS)
    /// Fenêtre étroite : les noms ne tiennent plus, un menu les remplace (comme Années/Mois/Toutes dans Photos)
    private var sectionMenu: some View {
        let sel = Self.kinds.firstIndex(of: model.libKind) ?? 1
        return Menu {
            Picker("Sections", selection: Binding(get: { sel }, set: { i in if i != sel { model.pick(kind: Self.kinds[i]) } })) {
                ForEach(0..<4, id: \.self) { Text(Self.labels[$0]).tag($0) }
            }
            .pickerStyle(.inline)
            .labelsHidden()
        } label: {
            HStack(spacing: 5) {
                Text(Self.labels[sel]).font(.system(size: Self.font, weight: .medium))
                    .foregroundStyle(model.tabColors.indices.contains(sel) ? model.tabColors[sel] : Color.accentColor)
                Image(systemName: "chevron.up.chevron.down").font(.system(size: 9, weight: .semibold)).foregroundStyle(.secondary)
            }
            .frame(width: model.barW - 2 * Self.pad - Self.sideW * (model.sideFits ? 2 : 1), height: Self.height)
            .contentShape(Rectangle())
        }
        .menuStyle(.button)
        .buttonStyle(.plain)
        .menuIndicator(.hidden)
        .accessibilityLabel("Sections")
    }
    #endif

    private var sections: some View {
        let sel = Self.kinds.firstIndex(of: model.libKind) ?? 1
        let lo = center(0), hi = center(3)
        let raw = drag ?? center(sel)
        let x = raw < lo ? lo - rubber(lo - raw) : (raw > hi ? hi + rubber(raw - hi) : raw)
        let active = pressing || held || drag != nil
        let bw = width(at: x) + (active ? 18 : 0)
        let target = Drop.Target(l: x - bw / 2, r: x + bw / 2, h: active ? Self.press : Self.inner, dragging: drag != nil)
        let _ = settleTick

        return TimelineView(.animation(minimumInterval: nil, paused: sim.settled(at: target))) { ctx in
            let d = sim.step(to: target, at: ctx.date)
            let _ = sim.takeJustSettled() ? DispatchQueue.main.async { settleTick &+= 1 } : ()
            let rect = CGRect(x: d.l, y: (Self.inner - d.h) / 2, width: max(1, d.r - d.l), height: d.h)
            let k = min(1, max(0, (d.h - Self.inner) / (Self.press - Self.inner)))
            ZStack(alignment: .topLeading) {
                RestOrGlassBubble(k: k, track: Self.height)
                    .frame(width: rect.width, height: rect.height)
                    .offset(x: rect.minX, y: rect.minY)
                row(colored: false)
                    .mask(alignment: .topLeading) { HideBubble(rect: rect).fill(style: FillStyle(eoFill: true)) }
                row(colored: true, grow: 1 + 0.08 * k)
                    .modifier(BubbleLens(bubbles: [.init(rect: rect, strength: k)]))
                    .mask(alignment: .topLeading) { Capsule().frame(width: rect.width, height: rect.height).offset(x: rect.minX, y: rect.minY) }
                    .allowsHitTesting(false)
                    .accessibilityHidden(true)
            }
            .frame(width: total, height: Self.inner, alignment: .topLeading)
        }
        .frame(height: Self.height)
        #if os(macOS)
        // une vraie vue du Mac reçoit la souris : la barre est dans la zone de titre, où SwiftUI laissait glisser la fenêtre
        .overlay {
            MouseArea { x, moved in held = true; if drag != nil || moved { drag = x } } ended: { x in release(at: x) }
        }
        #else
        .contentShape(Rectangle())
        .gesture(
            DragGesture(minimumDistance: 0, coordinateSpace: .local)
                .updating($pressing) { _, st, _ in if !st { st = true } }
                .onChanged { g in if drag != nil || abs(g.translation.width) > 6 { drag = g.location.x } }
                .onEnded { g in
                    release(at: g.location.x)
                }
        )
        #endif
        .accessibilityElement(children: .contain)
        .accessibilityLabel("Sections")
    }

    private func release(at x: CGFloat) {
        let k = Self.kinds[index(at: x)]
        drag = nil; held = false
        if k != model.libKind { model.pick(kind: k) }
    }

    private func row(colored: Bool, grow: CGFloat = 1) -> some View {
        HStack(spacing: 0) {
            ForEach(0..<4, id: \.self) { i in
                let on = Self.kinds[i] == model.libKind
                Text(Self.labels[i])
                    .font(.system(size: Self.font, weight: on && Self.height > 40 ? .semibold : .medium))
                    .lineLimit(1)
                    .fixedSize()
                    .foregroundStyle(colored ? (model.tabColors.indices.contains(i) ? model.tabColors[i] : Color.accentColor) : Color.primary)
                    .scaleEffect(grow)
                    .frame(width: widths[i], height: Self.inner)
                    .accessibilityIdentifier("section-" + Self.kinds[i])
                    .accessibilityAddTraits(on ? [.isButton, .isSelected] : .isButton)
                    .accessibilityAction { if !on { model.pick(kind: Self.kinds[i]) } }
            }
        }
    }
}

/// La bulle de Plume, partout (barres, menus). Au repos : pastille grise. Touchée : verre clair d'Apple, posé sur la barre (il en réfracte le bord).
struct RestOrGlassBubble: View {
    let k: CGFloat
    /// Hauteur de la barre sous la bulle : touchée, la bulle montre les bords de cette barre creusés vers l'intérieur
    var track: CGFloat
    var body: some View {
        ZStack {
            Capsule().fill(Color.primary.opacity(0.10 * (1 - k)))
            if k > 0.01 {
                if #available(iOS 26.0, macOS 26.0, *) {
                    Color.clear.glassEffect(.clear, in: Capsule()).opacity(k)
                } else {
                    Capsule().fill(Color.primary.opacity(0.14 * k))
                }
            }
            TrackPocket(track: track).opacity(k)
        }
    }
}

/// Le creux de la bulle touchée, d'après la barre d'onglets d'Apple : en haut et en bas, le bord de la barre rentre
/// dans la bulle ; au-delà on voit le fond de la page, avec un liseré clair et une fine frange de couleur.
private struct TrackPocket: View {
    let track: CGFloat
    @Environment(\.colorScheme) private var scheme
    var body: some View {
        let dark = scheme == .dark
        ZStack {
            Pocket(track: track, closed: true).fill(dark ? Color.black.opacity(0.5) : Color.white.opacity(0.55)).blur(radius: 0.4)
            Pocket(track: track, closed: false).stroke(Color.red.opacity(0.35), lineWidth: 0.7).offset(y: 0.6).blur(radius: 0.4)
            Pocket(track: track, closed: false).stroke(Color.blue.opacity(0.4), lineWidth: 0.7).offset(y: -0.6).blur(radius: 0.4)
            Pocket(track: track, closed: false).stroke(dark ? Color.white.opacity(0.35) : Color.black.opacity(0.16), lineWidth: 0.6)
        }
        .clipShape(Capsule())
    }
}
private struct Pocket: Shape {
    let track: CGFloat
    let closed: Bool
    func path(in r: CGRect) -> Path {
        var p = Path()
        guard r.height > track + 1 else { return p }
        let depth = min(r.height * 0.11, 9), half = r.width * 0.33, run = min(half * 0.5, 16)
        for s in [CGFloat(1), -1] {
            let edge = s > 0 ? r.minY : r.maxY, y = edge + s * depth
            // fond plat, coins ronds qui remontent vers le bord de la bulle
            p.move(to: CGPoint(x: r.midX - half - run, y: edge))
            p.addCurve(to: CGPoint(x: r.midX - half + run * 0.4, y: y), control1: CGPoint(x: r.midX - half - run * 0.2, y: edge + s * depth * 0.35), control2: CGPoint(x: r.midX - half - run * 0.3, y: y))
            p.addLine(to: CGPoint(x: r.midX + half - run * 0.4, y: y))
            p.addCurve(to: CGPoint(x: r.midX + half + run, y: edge), control1: CGPoint(x: r.midX + half + run * 0.3, y: y), control2: CGPoint(x: r.midX + half + run * 0.2, y: edge + s * depth * 0.35))
            if closed { p.closeSubpath() }
        }
        return p
    }
}

/// Le bouton standard d'Apple pour la barre latérale : le même symbole dans la barre du haut et dans la barre latérale
struct SideSymbol: View {
    #if os(macOS)
    var size: CGFloat = 15
    #else
    var size: CGFloat = 19
    #endif
    var body: some View {
        Image(systemName: "sidebar.left").font(.system(size: size, weight: .medium)).foregroundStyle(Color.primary)
    }
}

/// Le verre s'éteint un peu après la fermeture de la bibliothèque (le temps que la barre s'efface)
struct Lit: ViewModifier {
    let open: Bool
    @Binding var lit: Bool
    func body(content: Content) -> some View {
        content.task(id: open) {
            if !open { try? await Task.sleep(for: .milliseconds(400)); if Task.isCancelled { return } }
            lit = open
        }
    }
}

/// Verre Liquid Glass d'Apple en forme de pilule (matériau translucide avant iOS 26 / macOS 26).
private struct GlassCapsule: ViewModifier {
    var on = true   // éteint quand un fichier est ouvert : un verre invisible était recalculé à chaque image du défilement
    func body(content: Content) -> some View {
        if #available(iOS 26.0, macOS 26.0, *) {
            content.glassEffect(on ? .regular : .identity, in: Capsule())
        } else {
            content
                .background(.ultraThinMaterial, in: Capsule())
                .shadow(color: .black.opacity(0.18), radius: 14, y: 8)
        }
    }
}

/// Tout sauf la bulle (pour cacher les icônes normales sous elle)
private struct HideBubble: Shape {
    var rect: CGRect
    var animatableData: AnimatablePair<AnimatablePair<CGFloat, CGFloat>, AnimatablePair<CGFloat, CGFloat>> {
        get { .init(.init(rect.minX, rect.minY), .init(rect.width, rect.height)) }
        set { rect = CGRect(x: newValue.first.first, y: newValue.first.second, width: newValue.second.first, height: newValue.second.second) }
    }
    func path(in r: CGRect) -> Path {
        var p = Path(r.insetBy(dx: -300, dy: -300))
        p.addPath(Path(roundedRect: rect, cornerRadius: rect.height / 2, style: .continuous))
        return p
    }
}

/// Goutte de la bulle : deux bords à ressort (avant rapide, arrière plus lent) et une hauteur qui gonfle,
/// simulés image par image (mêmes ressorts que la bulle des choix glissants de la page).
final class Drop {
    struct Target: Equatable { var l: CGFloat; var r: CGFloat; var h: CGFloat; var dragging: Bool }
    private var l: CGFloat = .nan, r: CGFloat = .nan, h: CGFloat = .nan
    private var vl: CGFloat = 0, vr: CGFloat = 0, vh: CGFloat = 0
    private var last: Date?
    private var justSettled = false
    func takeJustSettled() -> Bool { defer { justSettled = false }; return justSettled }

    func settled(at t: Target) -> Bool {
        guard !l.isNaN else { return false }
        return abs(l - t.l) < 0.3 && abs(r - t.r) < 0.3 && abs(h - t.h) < 0.3 && abs(vl) + abs(vr) + abs(vh) < 2
    }

    func step(to t: Target, at now: Date) -> (l: CGFloat, r: CGFloat, h: CGFloat) {
        if l.isNaN { l = t.l; r = t.r; h = t.h; last = now; return (l, r, h) }
        var dt = CGFloat(now.timeIntervalSince(last ?? now)); last = now
        if dt <= 0 { return (l, r, h) }
        dt = min(dt, 1 / 30)
        // sens du mouvement : le bord de devant est le plus rapide
        let dir = (t.l + t.r) / 2 - (l + r) / 2
        let lead: (CGFloat, CGFloat) = t.dragging ? (320, 30) : (360, 32)
        let trail: (CGFloat, CGFloat) = t.dragging ? (170, 23) : (200, 25)
        let kl = dir < -0.5 ? lead : (dir > 0.5 ? trail : lead)
        let kr = dir > 0.5 ? lead : (dir < -0.5 ? trail : lead)
        let n = Int(ceil(dt / (1 / 240)))
        let h1 = dt / CGFloat(n)
        for _ in 0..<n {
            vl += (kl.0 * (t.l - l) - kl.1 * vl) * h1; l += vl * h1
            vr += (kr.0 * (t.r - r) - kr.1 * vr) * h1; r += vr * h1
            vh += (300 * (t.h - h) - 20 * vh) * h1; h += vh * h1
        }
        if r - l < 8 { let m = (l + r) / 2; l = m - 4; r = m + 4 }
        if settled(at: t) { l = t.l; r = t.r; h = t.h; vl = 0; vr = 0; vh = 0; justSettled = true }
        return (l, r, h)
    }
}

#if os(iOS)
/// La vraie barre d'onglets d'Apple (UITabBar, iOS 26) : verre, bulle, déformation et animations du système.
/// Un appui ou un glissé change la section de la page, comme la barre dessinée par Plume.
@available(iOS 26.0, *)
private struct AppleSectionBar: UIViewRepresentable {
    @ObservedObject var model: PlumeModel
    /// Marge de la barre d'Apple dans sa vue, et hauteur du verre
    static let margin: CGFloat = 21
    static let height: CGFloat = 62

    func makeCoordinator() -> Coordinator { Coordinator(model: model) }

    func makeUIView(context: Context) -> Host {
        let host = Host()
        host.bar.items = Coordinator.kinds.enumerated().map { i, k in
            let it = UITabBarItem(title: Coordinator.labels[i], image: Self.image(i), tag: i)
            it.accessibilityIdentifier = "section-" + k
            return it
        }
        host.bar.delegate = context.coordinator
        return host
    }

    func updateUIView(_ host: Host, context: Context) {
        let style: UIUserInterfaceStyle = model.isDark ? .dark : .light
        if host.overrideUserInterfaceStyle != style { host.overrideUserInterfaceStyle = style }
        let i = Coordinator.kinds.firstIndex(of: model.libKind) ?? 1
        if host.bar.selectedItem?.tag != i { host.bar.selectedItem = host.bar.items?[i] }
        let c = UIColor(model.tabColors.indices.contains(i) ? model.tabColors[i] : .accentColor)
        if host.bar.tintColor != c { host.bar.tintColor = c }
        // Sous la bulle, chaque section garde sa propre couleur : entre deux sections, chaque morceau a la sienne
        // (tintColor seul colorerait tout ce qui passe sous la bulle avec la couleur de la section choisie).
        let colors = Coordinator.kinds.indices.map { UIColor(model.tabColors.indices.contains($0) ? model.tabColors[$0] : .accentColor) }
        guard colors != context.coordinator.colors else { return }
        context.coordinator.colors = colors
        for (it, c) in zip(host.bar.items ?? [], colors) {
            it.selectedImage = it.image?.withTintColor(c, renderingMode: .alwaysOriginal)
            it.setTitleTextAttributes([.foregroundColor: c], for: .selected)
        }
    }

    private static func image(_ i: Int) -> UIImage? {
        switch i {
        case 0:
            // document avec « PDF » découpé dedans
            guard let doc = UIImage(systemName: "doc.fill", withConfiguration: UIImage.SymbolConfiguration(pointSize: 22)) else { return nil }
            return UIGraphicsImageRenderer(size: doc.size).image { _ in
                doc.withTintColor(.black).draw(at: .zero)
                let t = NSAttributedString(string: "PDF", attributes: [.font: UIFont.systemFont(ofSize: 6.5, weight: .heavy)])
                let sz = t.size()
                UIGraphicsGetCurrentContext()?.setBlendMode(.destinationOut)
                t.draw(at: CGPoint(x: (doc.size.width - sz.width) / 2, y: (doc.size.height - sz.height) / 2 + 3.5))
            }.withRenderingMode(.alwaysTemplate)
        case 1: return UIImage(systemName: "doc.text.fill")
        case 2: return UIImage(systemName: "chevron.left.forwardslash.chevron.right")
        default: return UIImage(systemName: "book.closed.fill")
        }
    }

    final class Host: UIView {
        let bar = UITabBar()
        init() {
            super.init(frame: .zero)
            clipsToBounds = false
            // iPad : même présentation que sur iPhone (icône au-dessus du nom)
            bar.traitOverrides.horizontalSizeClass = .compact
            addSubview(bar)
        }
        required init?(coder: NSCoder) { fatalError() }
        override func layoutSubviews() {
            super.layoutSubviews()
            // La vue de la barre est plus haute que son verre (Apple y dessine aussi le bord et la bulle soulevée ;
            // trop basse, elle tasse les icônes sur les noms) : on la place pour que le verre touche le bas.
            place()
            // La marge ajoutée par Apple autour du verre change d'un appareil à l'autre : on la compense une fois
            // (taille sans l'agrandissement du toucher, d'où `bounds`).
            if let g = platter, abs(g.bounds.height - Self.glassHeight) > 0.5 {
                barHeight = min(max(barHeight + Self.glassHeight - g.bounds.height, 62), 100)
                place()
            }
            glass = platter?.frame ?? .zero
            if glass.height > 0 { bar.frame.origin.y = bounds.height - glass.maxY }
            if UserDefaults.standard.bool(forKey: "plumeBarLog") {
                func dump(_ v: UIView, _ d: Int) { if d < 4 { NSLog("PLUME-BAR %@%@ %@", String(repeating: "  ", count: d), String(describing: type(of: v)), NSCoder.string(for: v.frame)); v.subviews.forEach { dump($0, d + 1) } } }
                dump(self, 0)
            }
        }
        private var glass = CGRect.zero
        private static let glassHeight: CGFloat = 62   // comme dans les apps d'Apple
        private var barHeight: CGFloat = 83
        /// Le verre de la barre, parmi les vues d'Apple
        private var platter: UIView? {
            bar.subviews.filter { $0.bounds.height > 40 && $0.bounds.height < barHeight - 4 && $0.bounds.width > 150 }.max { $0.bounds.width < $1.bounds.width }
        }
        private func place() {
            guard bar.bounds.size != CGSize(width: bounds.width, height: barHeight) else { return }
            bar.frame = CGRect(x: 0, y: bounds.height - barHeight, width: bounds.width, height: barHeight)
            bar.layoutIfNeeded()
        }
        /// Les bords vides, à côté de la barre, laissent passer les touches vers la page
        override func point(inside p: CGPoint, with event: UIEvent?) -> Bool {
            (glass.height > 0 ? glass.offsetBy(dx: 0, dy: bar.frame.minY) : bounds.insetBy(dx: AppleSectionBar.margin, dy: 0)).contains(p)
        }
    }

    @MainActor final class Coordinator: NSObject, UITabBarDelegate {
        static let kinds = ["pdf", "docs", "code", "carnets"]
        static let labels = ["PDF", "Documents", "Code", "Carnets"]
        let model: PlumeModel
        var colors: [UIColor] = []
        init(model: PlumeModel) { self.model = model }
        func tabBar(_ tabBar: UITabBar, didSelect item: UITabBarItem) {
            guard Self.kinds.indices.contains(item.tag) else { return }
            let k = Self.kinds[item.tag]
            guard k != model.libKind else { return }
            model.pick(kind: k)
        }
    }
}

/// Les noms de la barre du haut (iPad) : le vrai sélecteur d'Apple, avec sa bulle et sa déformation, posé dans la
/// capsule de verre. La couleur du nom suit la section qui se trouve sous le doigt.
@available(iOS 26.0, *)
private struct AppleWords: UIViewRepresentable {
    @ObservedObject var model: PlumeModel
    let labels: [String], kinds: [String], widths: [CGFloat]

    final class Control: LensSegments {
        override func layoutSubviews() {
            super.layoutSubviews()
            // le fond gris du sélecteur disparaît : la capsule de verre est déjà sa barre
            for v in subviews where v is UIImageView && v.frame.height >= bounds.height - 1 { v.alpha = 0 }
        }
    }

    @MainActor final class Coordinator: NSObject {
        let model: PlumeModel, kinds: [String]
        init(_ m: PlumeModel, _ k: [String]) { model = m; kinds = k }
        @objc func changed(_ c: Control) {
            let k = kinds[c.selectedSegmentIndex]
            if k != model.libKind { model.pick(kind: k) }
        }
    }
    func makeCoordinator() -> Coordinator { Coordinator(model, kinds) }

    func makeUIView(context: Context) -> Control {
        let c = Control()
        c.backgroundColor = .clear
        c.addTarget(context.coordinator, action: #selector(Coordinator.changed(_:)), for: .valueChanged)
        return c
    }
    func sizeThatFits(_ p: ProposedViewSize, uiView: Control, context: Context) -> CGSize? {
        CGSize(width: p.width ?? widths.reduce(0, +), height: p.height ?? TopSectionBar.height)
    }
    func updateUIView(_ c: Control, context: Context) {
        let style: UIUserInterfaceStyle = model.isDark ? .dark : .light
        if c.overrideUserInterfaceStyle != style { c.overrideUserInterfaceStyle = style }
        c.set(words: labels, widths: widths, font: .systemFont(ofSize: 18, weight: .medium), tints: model.tabColors.map { UIColor($0) })
        if let i = kinds.firstIndex(of: model.libKind), c.selectedSegmentIndex != i { c.selectedSegmentIndex = i; c.follow() }
    }
}
#endif

#if os(macOS)
/// Souris sur la barre du haut : appui, glissé, relâché (position dans la vue), sans déplacer la fenêtre
private struct MouseArea: NSViewRepresentable {
    let changed: (CGFloat, Bool) -> Void
    let ended: (CGFloat) -> Void

    func makeNSView(context: Context) -> Area { Area() }
    func updateNSView(_ v: Area, context: Context) { v.changed = changed; v.ended = ended }

    final class Area: NSView {
        var changed: ((CGFloat, Bool) -> Void)?
        var ended: ((CGFloat) -> Void)?
        private var from: CGFloat = 0

        override var mouseDownCanMoveWindow: Bool { false }
        override func acceptsFirstMouse(for event: NSEvent?) -> Bool { true }
        private func x(_ e: NSEvent) -> CGFloat { convert(e.locationInWindow, from: nil).x }
        // la zone de titre déplace la fenêtre avant que la vue reçoive le glissé : fenêtre fixe tant que la souris est sur la barre
        override func updateTrackingAreas() {
            super.updateTrackingAreas()
            trackingAreas.forEach(removeTrackingArea)
            addTrackingArea(NSTrackingArea(rect: .zero, options: [.mouseEnteredAndExited, .mouseMoved, .activeAlways, .inVisibleRect], owner: self))
        }
        override func mouseEntered(with e: NSEvent) { window?.isMovable = false }
        override func mouseMoved(with e: NSEvent) { if window?.isMovable == true { window?.isMovable = false } }
        override func mouseExited(with e: NSEvent) { window?.isMovable = true }
        override func viewWillMove(toWindow w: NSWindow?) { if w !== window { window?.isMovable = true }; super.viewWillMove(toWindow: w) }

        override func mouseDown(with e: NSEvent) { from = x(e); changed?(from, false) }
        override func mouseDragged(with e: NSEvent) { changed?(x(e), abs(x(e) - from) > 6) }
        override func mouseUp(with e: NSEvent) {
            ended?(x(e))
            if !bounds.contains(convert(e.locationInWindow, from: nil)) { window?.isMovable = true }
        }
    }
}
#endif
