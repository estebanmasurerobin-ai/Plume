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
    @State private var moving = false             // la goutte reste levée pendant qu'elle glisse vers la section choisie
    @State private var moveTok = 0

    private static let kinds = ["pdf", "docs", "code", "carnets"]
    private static let labels = ["PDF", "Documents", "Code", "Carnets"]
    private static let spring = Animation.spring(response: 0.42, dampingFraction: 0.78)
    /// Bulle touchée ou glissée : proportions de la goutte d'Apple (iOS 26) : 1,5× plus large, 1,6× plus haute,
    /// centrée, elle dépasse nettement de la pilule en haut et en bas, sans être étirée.
    static let growW: CGFloat = 1.5
    static let growH: CGFloat = 1.6
    /// Bord de la goutte qui déforme ce qu'il y a dessous (le centre reste net, en couleur)
    static let edgeX: CGFloat = 16
    static let edgeY: CGFloat = 11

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

    private func bar(width w: CGFloat) -> some View {
        let iw = (w - 10) / 4
        let selIdx = Self.kinds.firstIndex(of: model.libKind) ?? 1
        let maxX = iw * 3
        let raw = drag ?? CGFloat(selIdx) * iw
        let x = raw < 0 ? -rubber(-raw) : (raw > maxX ? maxX + rubber(raw - maxX) : raw)
        let active = pressing || drag != nil || moving

        let bw = iw * (active ? Self.growW : 1), bh = 56 * (active ? Self.growH : 1)
        let bx = x - (bw - iw) / 2
        // zone nette au centre de la bulle ; autour, le bord de verre déforme les icônes qui passent dessous
        let ex = active ? Self.edgeX : 0, ey = active ? Self.edgeY : 0
        let inner = CGRect(x: bx + ex, y: (56 - bh) / 2 + ey, width: max(0, bw - 2 * ex), height: max(0, bh - 2 * ey))

        return GlassGroup {
            ZStack(alignment: .leading) {
                // Au repos : fond gris discret sous la section choisie (remplacé par la goutte quand on touche)
                bubble()
                    .frame(width: iw, height: 56)
                    .offset(x: x)
                    .opacity(active ? 0 : 1)
                // Icônes normales partout SAUF au centre de la bulle (le bord de la goutte les déforme)
                row(iw: iw, colored: false)
                    .mask(alignment: .leading) {
                        OutsideBubble(rect: inner).fill(style: FillStyle(eoFill: true))
                    }
            }
            .padding(5)
            .frame(width: w, height: 66)
            .modifier(GlassCapsule())
        }
        // Bulle touchée : vraie goutte de verre clair d'Apple, plus haute que la pilule, posée sur les icônes :
        // son bord réfracte ce qui passe dessous, son centre montre la section nette et en couleur.
        .overlay(alignment: .leading) {
            ZStack(alignment: .leading) {
                Drop(active: active)
                    .frame(width: bw, height: bh)
                    .offset(x: 5 + bx)
                // Icônes et noms en couleur, seulement dans la bulle (à cheval = chaque moitié dans sa couleur)
                row(iw: iw, colored: true)
                    .padding(.horizontal, 5)
                    .mask(alignment: .leading) {
                        Capsule().frame(width: inner.width, height: inner.height).offset(x: 5 + inner.minX)
                    }
            }
            .frame(width: w, height: 66, alignment: .leading)
            .animation(drag == nil ? Self.spring : nil, value: model.libKind)
            .animation(.spring(response: 0.32, dampingFraction: 0.68), value: active)
            .allowsHitTesting(false)
            .accessibilityHidden(true)
        }
        .contentShape(Capsule())
        .gesture(
            DragGesture(minimumDistance: 0, coordinateSpace: .local)
                .updating($pressing, body: { _, st, tx in
                    if !st { tx.animation = .spring(response: 0.3, dampingFraction: 0.6); st = true }
                })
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
                    moving = true
                    withAnimation(Self.spring) {
                        drag = nil
                        model.libKind = k
                    }
                    // comme chez Apple : la goutte traverse les sections (son bord les déforme), puis se pose
                    moveTok += 1
                    let tok = moveTok
                    DispatchQueue.main.asyncAfter(deadline: .now() + (changed ? 0.45 : 0.12)) {
                        if tok == moveTok { withAnimation(.spring(response: 0.32, dampingFraction: 0.68)) { moving = false } }
                    }
                    startKind = nil
                    if changed { model.runJS?("window.__plumeSection && window.__plumeSection('\(k)')") }
                }
        )
        .accessibilityElement(children: .contain)
        .accessibilityLabel("Sections")
    }

    private func bubble() -> some View {
        Capsule().fill(Color.primary.opacity(0.10))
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
            Image(systemName: "doc.fill").font(.system(size: 22))
        case 1:
            Image(systemName: "doc.text.fill").font(.system(size: 22))
        case 2:
            Image(systemName: "chevron.left.forwardslash.chevron.right").font(.system(size: 18, weight: .semibold))
        default:
            Image(systemName: "book.closed.fill").font(.system(size: 21))
        }
    }
}

/// Tout sauf la bulle (pour cacher les icônes normales sous la goutte)
private struct OutsideBubble: Shape {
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

/// Goutte de verre de la bulle (iOS 26 / macOS 26) : verre clair d'Apple, réactif, visible seulement quand on
/// touche la barre ; au repos elle disparaît et la bulle redevient le fond gris discret.
private struct Drop: View {
    let active: Bool
    var body: some View {
        if #available(iOS 26.0, macOS 26.0, *) {
            Color.clear
                .glassEffect(.clear, in: Capsule())
                .opacity(active ? 1 : 0)
        } else {
            Color.clear
        }
    }
}

/// Lentille de la bulle : verre clair d'Apple (iOS 26 / macOS 26), rien avant.
private struct Lens: View {
    var body: some View {
        if #available(iOS 26.0, macOS 26.0, *) {
            // Verre gardé seulement sur le bord de la bulle : les lettres qui touchent le bord sont déformées,
            // le reste est net (pas de reflet à l'envers)
            GeometryReader { g in
                Color.clear
                    .glassEffect(.clear, in: Capsule())
                    .mask {
                        GlassRing(cornerRadius: 999, width: GlassRing.width(for: g.size))
                            .fill(style: FillStyle(eoFill: true))
                    }
            }
        } else {
            Color.clear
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
