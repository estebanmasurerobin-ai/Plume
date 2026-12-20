import SwiftUI

/// Barre des sections (PDF, Documents, Code, Carnets) de la bibliothèque, dessinée par l'app
/// avec le vrai Liquid Glass d'Apple (iOS 26 / macOS 26) : le verre déforme vraiment ce qui est dessous,
/// en direct, sans copie de la page. Sur un système plus ancien : matériau translucide.
/// La page dit quand la montrer et quelle section est choisie (message plumeLib) ;
/// un appui ou un glissé touche le vrai onglet de la page (window.__plumeSection).
struct SectionBar: View {
    @ObservedObject var model: PlumeModel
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
            bar(width: min(440, geo.size.width - 28))
                .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .bottom)
                .offset(y: -lift(safe: geo.safeAreaInsets.bottom))
        }
        .ignoresSafeArea(.keyboard)
        .opacity(model.libOpen ? 1 : 0)
        .offset(y: model.libOpen ? 0 : 14)
        .allowsHitTesting(model.libOpen)
        .animation(.easeOut(duration: 0.22), value: model.libOpen)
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

    private func rubber(_ d: CGFloat) -> CGFloat { 28 * (1 - exp(-d / 45)) }

    /// Bulle touchée : même goutte que partout ailleurs dans Plume (plus large, plus haute)
    static let pressW: CGFloat = 1.28
    static let pressH: CGFloat = 1.45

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
        let target = Drop.Target(l: tl, r: tl + bw, h: 60 * (active ? Self.pressH : 1), dragging: drag != nil)
        let _ = settleTick

        return TimelineView(.animation(minimumInterval: nil, paused: sim.settled(at: target))) { ctx in
            let d = sim.step(to: target, at: ctx.date)
            let _ = sim.takeJustSettled() ? DispatchQueue.main.async { settleTick &+= 1 } : ()
            let rect = CGRect(x: d.l, y: 28 - d.h / 2, width: max(1, d.r - d.l), height: d.h)
            GlassGroup {
                ZStack(alignment: .topLeading) {
                    // Bulle : goutte qui suit le doigt avec deux bords à ressort (le bord avant part vite, le bord
                    // arrière suit) : elle s'étire en glissant puis se reforme, comme partout ailleurs dans Plume.
                    bubble(active: active)
                        .frame(width: rect.width, height: rect.height)
                        .offset(x: rect.minX, y: rect.minY)
                    // Icônes et noms normaux, jamais sous la bulle (pas de doublon)
                    row(iw: iw, colored: false)
                        .mask(alignment: .topLeading) { HideBubble(rect: rect).fill(style: FillStyle(eoFill: true)) }
                    // Version colorée, seulement dans la bulle, déformée sur les côtés à ses bords
                    row(iw: iw, colored: true)
                        .modifier(LensEdges(l: rect.minX, r: rect.maxX, band: min(22, iw * 0.24)))
                        .mask(alignment: .topLeading) { Capsule().frame(width: rect.width, height: rect.height).offset(x: rect.minX, y: rect.minY) }
                        .allowsHitTesting(false)
                        .accessibilityHidden(true)
                }
                .frame(width: w - 10, height: 56, alignment: .topLeading)
                .padding(5)
                .frame(width: w, height: 66)
                .modifier(GlassCapsule())
            }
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
                    model.libKind = k
                    startKind = nil
                    if changed { model.runJS?("window.__plumeSection && window.__plumeSection('\(k)')") }
                }
        )
        .accessibilityElement(children: .contain)
        .accessibilityLabel("Sections")
    }

    @ViewBuilder private func bubble(active: Bool) -> some View {
        if active {
            if #available(iOS 26.0, macOS 26.0, *) {
                Capsule()
                    .fill(Color.primary.opacity(0.06))
                    .glassEffect(.clear.interactive(), in: Capsule())
            } else {
                Capsule().fill(Color.primary.opacity(0.14))
            }
        } else {
            Capsule().fill(Color.primary.opacity(0.10))
        }
    }

    private func row(iw: CGFloat, colored: Bool) -> some View {
        HStack(spacing: 0) {
            ForEach(0..<4, id: \.self) { i in
                item(i, on: Self.kinds[i] == model.libKind,
                     color: colored ? (model.tabColors.indices.contains(i) ? model.tabColors[i] : Color.accentColor) : Color.primary)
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

/// Verre Liquid Glass d'Apple en forme de pilule (matériau translucide avant iOS 26 / macOS 26).
private struct GlassCapsule: ViewModifier {
    func body(content: Content) -> some View {
        if #available(iOS 26.0, macOS 26.0, *) {
            content.glassEffect(.regular, in: Capsule())
        } else {
            content
                .background(.ultraThinMaterial, in: Capsule())
                .shadow(color: .black.opacity(0.18), radius: 14, y: 8)
        }
    }
}

/// Regroupe les verres pour qu'ils se fondent entre eux comme chez Apple.
private struct GlassGroup<Content: View>: View {
    @ViewBuilder var content: Content
    var body: some View {
        if #available(iOS 26.0, macOS 26.0, *) {
            GlassEffectContainer(spacing: 0) { content }
        } else {
            content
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
