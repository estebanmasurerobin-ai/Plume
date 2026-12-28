import QuartzCore
import SwiftUI
import WebKit
#if os(iOS)
import UIKit.UIGestureRecognizerSubclass
#endif

/// 120 images par seconde, stables, sur les écrans qui le permettent (iPhone Pro, iPad Pro).
/// Sans demande explicite, iOS choisit lui-même une cadence plus basse pour beaucoup d'animations. Tant que quelque
/// chose bouge ou qu'un doigt est posé, l'app demande la cadence maximale ; au repos elle ne demande rien (batterie).
@MainActor
final class FrameRate: NSObject {
    static let shared = FrameRate()

    #if os(iOS)
    private var link: CADisplayLink?
    private var until: CFTimeInterval = 0
    /// Mesure en cours : instants de chaque image
    fileprivate var ticks: [CFTimeInterval]?

    func boost(_ seconds: Double = 0.8) {
        until = max(until, CACurrentMediaTime() + seconds)
        if link == nil {
            let l = CADisplayLink(target: self, selector: #selector(tick(_:)))
            let top = Float(UIScreen.main.maximumFramesPerSecond)
            l.preferredFrameRateRange = CAFrameRateRange(minimum: min(80, top), maximum: top, preferred: top)
            l.add(to: .main, forMode: .common)
            link = l
        }
        link?.isPaused = false
    }

    @objc private func tick(_ l: CADisplayLink) {
        ticks?.append(l.timestamp)
        if l.timestamp > until, ticks == nil { l.isPaused = true }
    }
    #else
    func boost(_ seconds: Double = 0.8) {}
    #endif
}

#if os(iOS)
/// Voit passer les doigts et le Pencil sans jamais rien prendre : la cadence maximale est demandée dès le toucher.
final class TouchWatcher: UIGestureRecognizer, UIGestureRecognizerDelegate {
    init() {
        super.init(target: nil, action: nil)
        cancelsTouchesInView = false
        delaysTouchesBegan = false
        delaysTouchesEnded = false
        delegate = self
    }
    override func touchesBegan(_ t: Set<UITouch>, with e: UIEvent) { FrameRate.shared.boost(1.2) }
    override func touchesMoved(_ t: Set<UITouch>, with e: UIEvent) { FrameRate.shared.boost(1.2) }
    override func touchesEnded(_ t: Set<UITouch>, with e: UIEvent) { FrameRate.shared.boost(2.5); state = .failed }   // élan du défilement
    override func touchesCancelled(_ t: Set<UITouch>, with e: UIEvent) { FrameRate.shared.boost(2.5); state = .failed }
    func gestureRecognizer(_ g: UIGestureRecognizer, shouldRecognizeSimultaneouslyWith o: UIGestureRecognizer) -> Bool { true }
}

/// Le défilement d'iOS (cadence de l'écran, élan, rebond) pour les menus et la barre latérale, dessinés par l'app.
/// Cette vue ne se voit pas et ne prend pas les touches : son geste écoute la fenêtre entière. Un simple toucher va
/// toujours à la page ; un doigt parti d'un sélecteur d'Apple passe par lui (LensSegments).
@MainActor
final class MenuScroller: UIScrollView, UIScrollViewDelegate, UIGestureRecognizerDelegate {
    private let store: GlassStore
    private weak var web: WKWebView?
    private var menu: Int?
    private var told: CFTimeInterval = 0
    /// Pour la mesure
    fileprivate static weak var current: MenuScroller?

    init(store: GlassStore, web: WKWebView) {
        self.store = store
        self.web = web
        super.init(frame: .zero)
        isHidden = true
        scrollsToTop = false
        contentInsetAdjustmentBehavior = .never
        delegate = self
        Self.current = self
        store.onLock = { [weak self] in self?.lock() }
    }
    required init?(coder: NSCoder) { fatalError("init(coder:) non utilisé") }

    func listen(in w: UIWindow?) { w?.addGestureRecognizer(panGestureRecognizer) }

    /// Une seule chose défile à la fois : le document reste immobile derrière un menu, la bibliothèque, un carnet ou le
    /// code (sinon il partait le premier, et le menu n'avançait qu'une fois le document au bout), et sous un panneau touché.
    private func lock(panel: Bool = false) {
        guard let s = web?.scrollView else { return }
        let on = !(panel || store.covered || store.menuOpen)
        if s.isScrollEnabled != on { s.isScrollEnabled = on }
    }

    /// Le menu qui défile sous ce point (le plus haut), prêt à avancer depuis sa place actuelle
    private func take(at p: CGPoint) -> Bool {
        guard web?.window?.rootViewController?.presentedViewController == nil,
              let top = store.items.filter({ $0.rect.contains(p) && $0.opacity > 0.5 }).max(by: { $0.z < $1.z }),
              top.scroll != nil else { return false }
        guard top.imageSize.height > top.rect.height + 4 else { return false }   // tout tient : rien à faire défiler
        prepare(top)
        return true
    }

    private func prepare(_ it: GlassItem) {
        let y = store.live.y[it.id] ?? it.scroll ?? 0
        if menu != it.id || isDecelerating { menu = nil; setContentOffset(contentOffset, animated: false) }
        if glide != nil { glide?.invalidate(); glide = nil }
        frame = CGRect(origin: .zero, size: it.rect.size)
        contentSize = CGSize(width: it.rect.width, height: it.imageSize.height)
        if abs(contentOffset.y - y) > 0.5 { menu = nil; contentOffset.y = y }
        menu = it.id
    }

    // MARK: geste
    func gestureRecognizer(_ g: UIGestureRecognizer, shouldReceive t: UITouch) -> Bool {
        guard g === panGestureRecognizer, let web else { return true }
        let mine = take(at: t.location(in: web))
        lock(panel: mine)
        // simple toucher, sans défilement : le document retrouve le sien juste après
        if mine { DispatchQueue.main.asyncAfter(deadline: .now() + 0.6) { [weak self] in if let self, !self.isTracking, !self.isDragging, !self.isDecelerating, self.glide == nil { self.lock() } } }
        return mine
    }
    override func gestureRecognizerShouldBegin(_ g: UIGestureRecognizer) -> Bool {
        guard g === panGestureRecognizer, let web else { return super.gestureRecognizerShouldBegin(g) }
        let v = panGestureRecognizer.velocity(in: web)
        guard abs(v.y) > abs(v.x) else { return false }   // de côté : c'est un choix ou un réglage qu'on glisse
        return take(at: g.location(in: web))
    }
    /// Aucun autre défilement de la page ne part à la place de celui du menu
    func gestureRecognizer(_ g: UIGestureRecognizer, shouldBeRequiredToFailBy o: UIGestureRecognizer) -> Bool {
        guard g === panGestureRecognizer, let web, o is UIPanGestureRecognizer, let v = o.view else { return false }
        return v is UIScrollView && v.isDescendant(of: web)
    }

    // MARK: mouvement
    func scrollViewWillBeginDragging(_ s: UIScrollView) { store.live.driving = menu }
    func scrollViewDidScroll(_ s: UIScrollView) {
        guard let menu else { return }
        guard let it = store.items.first(where: { $0.id == menu }), it.scroll != nil else { self.menu = nil; store.live.driving = nil; return }   // menu fermé en plein élan
        store.live.move(menu, to: contentOffset.y)
        FrameRate.shared.boost()
        let now = CACurrentMediaTime()
        // la page ne montre pas ce contenu : quelques positions par seconde lui suffisent, sauf si elle y dessine un champ
        if !it.holes.isEmpty || now - told > 0.06 { told = now; tell(moving: true) }
    }
    func scrollViewDidEndDragging(_ s: UIScrollView, willDecelerate d: Bool) { if !d { rest() } }
    func scrollViewDidEndDecelerating(_ s: UIScrollView) { rest() }
    func scrollViewDidEndScrollingAnimation(_ s: UIScrollView) { rest() }
    private func rest() { tell(moving: false); store.live.driving = nil; lock() }

    private func tell(moving: Bool) {
        guard let menu else { return }
        let y = min(max(0, contentOffset.y), max(0, contentSize.height - bounds.height))
        web?.evaluateJavaScript("window.__plumePopScroll && window.__plumePopScroll(\(menu), \(Double(y)), \(moving))", completionHandler: nil)
    }

    // MARK: doigt parti d'un sélecteur d'Apple (il garde le doigt pour lui : c'est lui qui fait avancer le menu)
    private var glide: CADisplayLink?, speed: CGFloat = 0, last: CFTimeInterval = 0
    static func handStart(at p: CGPoint) -> Bool {
        guard let m = current, m.take(at: p) else { return false }
        m.glide?.invalidate(); m.glide = nil
        m.store.live.driving = m.menu
        return true
    }
    static func hand(by dy: CGFloat) {
        guard let m = current, m.menu != nil else { return }
        m.contentOffset.y = min(max(0, m.contentOffset.y - dy), max(0, m.contentSize.height - m.bounds.height))
    }
    static func handEnd(speed v: CGFloat) {
        guard let m = current, m.menu != nil, !m.isDragging, !m.isDecelerating else { return }   // le geste de la fenêtre a pris la suite
        guard abs(v) > 60 else { m.rest(); return }
        m.speed = v; m.last = CACurrentMediaTime()
        let l = CADisplayLink(target: m, selector: #selector(glideStep))
        let top = Float(UIScreen.main.maximumFramesPerSecond)
        l.preferredFrameRateRange = CAFrameRateRange(minimum: min(80, top), maximum: top, preferred: top)
        l.add(to: .main, forMode: .common)
        m.glide = l
    }
    @objc private func glideStep() {
        let now = CACurrentMediaTime(), dt = now - last; last = now
        let before = contentOffset.y
        Self.hand(by: speed * dt)
        speed *= pow(0.998, dt * 1000)   // même freinage que le défilement d'iOS
        if abs(speed) < 12 || contentOffset.y == before { glide?.invalidate(); glide = nil; rest() }
    }

    /// Mesure : fait défiler le menu ouvert jusqu'en bas ou en haut, comme un élan
    fileprivate func demo(down: Bool) {
        guard let it = store.items.last(where: { $0.scroll != nil && $0.kind == 1 }) else { return }
        prepare(it)
        store.live.driving = it.id
        setContentOffset(CGPoint(x: 0, y: down ? max(0, contentSize.height - bounds.height) : 0), animated: true)
    }
}

/// Mesure sur un vrai appareil : lancer l'app avec « -plumeMesure 1 ». Elle change de section, ouvre les réglages et la
/// barre latérale et fait défiler la bibliothèque, sans ouvrir ni modifier aucun fichier, puis écrit la cadence obtenue.
@MainActor
enum FrameMeter {
    static func runIfAsked(_ web: WKWebView) {
        guard UserDefaults.standard.bool(forKey: "plumeMesure") else { return }
        Task { await run(web) }
    }

    private static func run(_ web: WKWebView) async {
        let steps: [(String, String)] = [
            ("section PDF", "__plumeSection('pdf')"), ("section Documents", "__plumeSection('docs')"),
            ("section Code", "__plumeSection('code')"), ("section Carnets", "__plumeSection('carnets')"),
            ("section Documents", "__plumeSection('docs')"),
            ("ouvrir Réglages", "document.querySelector('.lib-gear')?.click()"),
            ("fermer Réglages", "__plumeShutPop()"),
            ("ouvrir Réglages, 2e fois", "document.querySelector('.lib-gear')?.click()"),
            ("fermer Réglages", "__plumeShutPop()"),
            ("défiler", "document.getElementById('lib-body').scrollTo({top: 1200, behavior: 'smooth'})"),
            ("remonter", "document.getElementById('lib-body').scrollTo({top: 0, behavior: 'smooth'})"),
            ("section Carnets", "__plumeSection('carnets')"),
            ("ouvrir Nouveau carnet", "document.querySelector('.lib-act[data-cn=\"new\"]')?.click()"),
            ("défiler dans le menu", "menu-bas"), ("remonter dans le menu", "menu-haut"),
            ("fermer le menu", "__plumeShutPop()"),
            ("ouvrir la barre latérale", "innerWidth >= 740 && __plumeSideShow()"),
            ("fermer la barre latérale", "document.querySelector('.plume-side .ps-top .ps-btn')?.offsetWidth && document.querySelector('.plume-side .ps-top .ps-btn').click()"),
        ]
        try? await Task.sleep(for: .seconds(6))
        let low = ProcessInfo.processInfo.isLowPowerModeEnabled
        var out = "MESURE écran \(UIScreen.main.maximumFramesPerSecond) Hz, mode économie d'énergie \(low ? "activé" : "désactivé")\n"
        for (name, js) in steps {
            FrameRate.shared.ticks = []
            FrameRate.shared.boost(1.5)
            let menu = js.hasPrefix("menu-")
            if menu { MenuScroller.current?.demo(down: js == "menu-bas") }
            _ = try? await web.evaluateJavaScript("window.__m=[];window.__mOn=1;(function f(t){__m.push(t);if(__mOn)requestAnimationFrame(f)})(performance.now());\(menu ? "" : js);0")
            try? await Task.sleep(for: .seconds(1))
            let page = (try? await web.evaluateJavaScript("window.__mOn=0;__m.slice(1)")) as? [Double] ?? []
            let app = (FrameRate.shared.ticks ?? []).map { $0 * 1000 }
            FrameRate.shared.ticks = nil
            out += "\(name) | app \(line(app)) | page \(line(page))\n"
            try? await Task.sleep(for: .milliseconds(500))
        }
        print(out)
        if let dir = FileManager.default.urls(for: .cachesDirectory, in: .userDomainMask).first {
            try? out.write(to: dir.appendingPathComponent("mesure.txt"), atomically: true, encoding: .utf8)
        }
    }

    private static func line(_ t: [Double]) -> String {
        guard t.count > 2, let a = t.first, let b = t.last, b > a else { return "rien" }
        let gaps = zip(t.dropFirst(), t).map { $0 - $1 }
        let step = 1000 / Double(UIScreen.main.maximumFramesPerSecond)
        let late = gaps.filter { $0 > step * 1.5 }.count
        return String(format: "%.0f images/s, pire écart %.1f ms, %d écarts trop longs sur %d", Double(gaps.count) * 1000 / (b - a), gaps.max() ?? 0, late, gaps.count)
    }
}

/// Le vrai sélecteur d'Apple, avec la couleur coupée au bord exact de la bulle : chaque mot est une image, redessinée
/// pendant que la bulle passe dessus (dedans : la couleur du mot ; dehors : la couleur du texte).
@available(iOS 26.0, *)
class LensSegments: UISegmentedControl {
    private var words: [String] = [], tints: [UIColor] = [], widths: [CGFloat] = [], font = UIFont.systemFont(ofSize: 16)
    private var link: CADisplayLink?
    private var still = 0, lastCut: CGRect = .null
    private var drawn: [String] = []

    func set(words w: [String], widths ws: [CGFloat], font f: UIFont, tints c: [UIColor]) {
        let rebuilt = w != words
        if rebuilt {
            words = w; drawn = Array(repeating: "", count: w.count)
            removeAllSegments()
            for i in w.indices { insertSegment(with: UIImage(), at: i, animated: false) }
        }
        if rebuilt || ws != widths { widths = ws; for (i, x) in ws.enumerated() { setWidth(x, forSegmentAt: i) } }
        if rebuilt || f != font || c != tints { font = f; tints = c; drawn = drawn.map { _ in "" } }
        redraw()
    }

    /// Place de chaque segment (largeurs fixées par nous, réparties sur toute la barre)
    private func frameOf(_ i: Int) -> CGRect {
        let sum = widths.reduce(0, +); guard sum > 0 else { return .zero }
        let k = bounds.width / sum
        return CGRect(x: widths[..<i].reduce(0, +) * k, y: 0, width: widths[i] * k, height: bounds.height)
    }

    /// La bulle d'Apple, où qu'elle en soit de son mouvement ; sinon la place du mot choisi
    private func bubble() -> CGRect {
        func find(_ v: UIView) -> UIView? {
            for s in v.subviews.reversed() {
                if !s.isHidden, s.alpha > 0.01, s.bounds.width > 20, String(describing: type(of: s)).contains("Lens") { return s }
                if let f = find(s) { return f }
            }
            return nil
        }
        if let v = find(self), let sup = v.superview {
            let l = v.layer.presentation() ?? v.layer
            return sup.convert(l.frame, to: self)
        }
        return selectedSegmentIndex >= 0 && selectedSegmentIndex < widths.count ? frameOf(selectedSegmentIndex) : .null
    }

    func redraw() {
        guard bounds.width > 0, !words.isEmpty else { return }
        let cut = bubble(), px = max(1, traitCollection.displayScale)
        lastCut = cut
        for i in words.indices {
            let size = (words[i] as NSString).size(withAttributes: [.font: font]), f = frameOf(i)
            let box = CGSize(width: ceil(size.width), height: ceil(size.height))
            let x0 = f.midX - box.width / 2
            let a = cut.isNull ? 0 : min(max(cut.minX - x0, 0), box.width), b = cut.isNull ? 0 : min(max(cut.maxX - x0, 0), box.width)
            let ra = (a * px).rounded() / px, rb = max(ra, (b * px).rounded() / px)
            let key = "\(ra)|\(rb)|\(traitCollection.userInterfaceStyle.rawValue)|\(px)"
            guard drawn[i] != key else { continue }
            drawn[i] = key
            let normal = UIColor.label.resolvedColor(with: traitCollection), tint = tints.indices.contains(i) ? tints[i] : tintColor!
            let fmt = UIGraphicsImageRendererFormat(); fmt.scale = px
            let word = words[i] as NSString, ft = font
            let img = UIGraphicsImageRenderer(size: box, format: fmt).image { c in
                func put(_ from: CGFloat, _ to: CGFloat, _ col: UIColor) {
                    guard to > from else { return }
                    c.cgContext.saveGState(); c.cgContext.clip(to: CGRect(x: from, y: 0, width: to - from, height: box.height))
                    word.draw(at: .zero, withAttributes: [.font: ft, .foregroundColor: col]); c.cgContext.restoreGState()
                }
                put(0, ra, normal); put(ra, rb, tint); put(rb, box.width, normal)
            }.withRenderingMode(.alwaysOriginal)
            img.accessibilityLabel = words[i]
            setImage(img, forSegmentAt: i)
        }
    }

    /// Suit la bulle à chaque image de l'écran, du toucher jusqu'à ce qu'elle soit posée
    func follow() {
        still = 0
        FrameRate.shared.boost(1.5)
        if link == nil {
            let l = CADisplayLink(target: self, selector: #selector(step))
            let top = Float(UIScreen.main.maximumFramesPerSecond)
            l.preferredFrameRateRange = CAFrameRateRange(minimum: min(80, top), maximum: top, preferred: top)
            l.add(to: .main, forMode: .common)
            link = l
        }
        link?.isPaused = false
    }
    @objc private func step() {
        let was = lastCut
        redraw()
        still = was == lastCut && !isTracking ? still + 1 : 0
        if still > 40 { link?.isPaused = true }
    }
    // Doigt qui part vers le haut ou le bas : le sélecteur le lâche et garde son choix, le menu défile à sa place
    private var from = CGPoint.zero, at = CGPoint.zero, when: TimeInterval = 0, pace: CGFloat = 0
    private var hand: Bool?   // nil : pas encore décidé ; true : le menu défile
    override func touchesBegan(_ t: Set<UITouch>, with e: UIEvent?) {
        super.touchesBegan(t, with: e); follow()
        if let x = t.first { from = x.location(in: nil); at = from; when = x.timestamp; pace = 0; hand = nil }
    }
    override func touchesMoved(_ t: Set<UITouch>, with e: UIEvent?) {
        guard let x = t.first else { return }
        let p = x.location(in: nil)
        if hand == nil {
            let dx = abs(p.x - from.x), dy = abs(p.y - from.y)
            if max(dx, dy) > 6 {
                hand = dy > dx && MenuScroller.handStart(at: from)
                if hand == true { cancelTracking(with: e); super.touchesCancelled(t, with: e); at = p; when = x.timestamp; follow(); return }
            }
        }
        guard hand == true else { super.touchesMoved(t, with: e); follow(); return }
        let dy = p.y - at.y, dt = max(0.001, x.timestamp - when)
        pace = pace * 0.4 + dy / dt * 0.6
        at = p; when = x.timestamp
        MenuScroller.hand(by: dy)
    }
    override func touchesEnded(_ t: Set<UITouch>, with e: UIEvent?) {
        if hand == true { hand = nil; MenuScroller.handEnd(speed: (t.first?.timestamp ?? 0) - when > 0.08 ? 0 : pace); return }
        super.touchesEnded(t, with: e); follow()
    }
    override func touchesCancelled(_ t: Set<UITouch>, with e: UIEvent?) {
        if hand == true { hand = nil; MenuScroller.handEnd(speed: 0); return }
        super.touchesCancelled(t, with: e); follow()
    }
    override func layoutSubviews() { super.layoutSubviews(); if link?.isPaused ?? true { redraw() } }
    override func willMove(toWindow w: UIWindow?) { super.willMove(toWindow: w); if w == nil { link?.invalidate(); link = nil } }
}
#endif
