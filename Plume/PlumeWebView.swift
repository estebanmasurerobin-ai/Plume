import SwiftUI
import WebKit

#if os(iOS)
struct PlumeWebView: UIViewRepresentable {
    @ObservedObject var model: PlumeModel

    func makeCoordinator() -> PlumeBridge { PlumeBridge(model: model) }
    func makeUIView(context: Context) -> EdgeToEdgeView { EdgeToEdgeView(webView: context.coordinator.webView, glass: model.glass) }
    func updateUIView(_ view: EdgeToEdgeView, context: Context) {
        view.webView.underPageBackgroundColor = UIColor(model.pageColor)
    }
}

/// Garantit que la page couvre TOUT l'écran (sous l'heure, l'encoche et la barre d'accueil),
/// quelle que soit la mise en page de SwiftUI. La page place ensuite ses barres avec
/// env(safe-area-inset-*), que WebKit calcule d'après la vraie position dans la fenêtre.
final class EdgeToEdgeView: UIView {
    let webView: WKWebView

    /// Hauteur du clavier qui recouvre le bas de l'écran : la page rétrécit d'autant, si bien que ses barres
    /// restent naturellement au-dessus du clavier (au lieu d'être recalées en JavaScript, ce qui sautait).
    private var keyboardOverlap: CGFloat = 0
    private var observers: [NSObjectProtocol] = []

    private let scroller: MenuScroller

    init(webView: WKWebView, glass: GlassStore) {
        self.webView = webView
        scroller = MenuScroller(store: glass, web: webView)
        super.init(frame: .zero)
        backgroundColor = .clear
        clipsToBounds = false
        addSubview(webView)
        insertSubview(scroller, belowSubview: webView)
        let nc = NotificationCenter.default
        observers.append(nc.addObserver(forName: UIResponder.keyboardWillChangeFrameNotification, object: nil, queue: .main) { [weak self] n in
            MainActor.assumeIsolated { self?.keyboardChanged(n, hiding: false) }
        })
        observers.append(nc.addObserver(forName: UIResponder.keyboardWillHideNotification, object: nil, queue: .main) { [weak self] n in
            MainActor.assumeIsolated { self?.keyboardChanged(n, hiding: true) }
        })
    }


    required init?(coder: NSCoder) { fatalError("init(coder:) non utilisé") }

    private func keyboardChanged(_ n: Notification, hiding: Bool) {
        guard let w = window else { return }
        var overlap: CGFloat = 0
        if !hiding, let end = (n.userInfo?[UIResponder.keyboardFrameEndUserInfoKey] as? NSValue)?.cgRectValue {
            let kb = w.convert(end, from: w.screen.coordinateSpace)
            // Clavier flottant (iPad) ou clavier externe : il ne couvre pas toute la largeur du bas → la page ne bouge pas.
            if kb.width >= w.bounds.width * 0.9 { overlap = max(0, w.bounds.maxY - kb.minY) }
        }
        if abs(overlap - keyboardOverlap) < 0.5 { return }
        keyboardOverlap = overlap
        let duration = (n.userInfo?[UIResponder.keyboardAnimationDurationUserInfoKey] as? NSNumber)?.doubleValue ?? 0.25
        let curve = (n.userInfo?[UIResponder.keyboardAnimationCurveUserInfoKey] as? NSNumber)?.uintValue ?? 7
        UIView.animate(withDuration: duration, delay: 0, options: [UIView.AnimationOptions(rawValue: curve << 16), .beginFromCurrentState]) {
            self.setNeedsLayout()
            self.layoutIfNeeded()
        }
    }

    override func layoutSubviews() {
        super.layoutSubviews()
        var f = bounds
        if let w = window { f = convert(w.bounds, from: w) }
        f.size.height = max(0, f.size.height - keyboardOverlap)
        if webView.frame != f { webView.frame = f }
        // La fenêtre elle-même ne zoome jamais : seuls les carnets, les PDF et le texte ont un zoom, géré par la page.
        webView.scrollView.pinchGestureRecognizer?.isEnabled = false
    }

    override func didMoveToWindow() {
        super.didMoveToWindow()
        setNeedsLayout()
        scroller.listen(in: window)
    }
}
#else
struct PlumeWebView: NSViewRepresentable {
    @ObservedObject var model: PlumeModel

    func makeCoordinator() -> PlumeBridge { PlumeBridge(model: model) }
    func makeNSView(context: Context) -> MacEdgeToEdgeView {
        let wv = context.coordinator.webView
        if #available(macOS 26.0, *) { wv.obscuredContentInsets = NSEdgeInsetsZero }
        return MacEdgeToEdgeView(webView: wv)
    }
    func updateNSView(_ view: MacEdgeToEdgeView, context: Context) {
        view.webView.underPageBackgroundColor = NSColor(model.pageColor)
        view.needsLayout = true
    }
}

/// Mac : la page couvre TOUTE la fenêtre, y compris la zone de la barre de titre (boutons rouge/orange/vert),
/// quelle que soit la marge que SwiftUI garde en haut (plein écran compris). Pas de bande vide en haut.
final class MacEdgeToEdgeView: NSView {
    let webView: WKWebView
    private var observers: [NSObjectProtocol] = []

    init(webView: WKWebView) {
        self.webView = webView
        super.init(frame: .zero)
        clipsToBounds = false
        addSubview(webView)
    }

    required init?(coder: NSCoder) { fatalError("init(coder:) non utilisé") }

    override func layout() {
        super.layout()
        if let cv = window?.contentView {
            let f = convert(cv.bounds, from: cv)
            if webView.frame != f { webView.frame = f }
        } else if webView.frame != bounds {
            webView.frame = bounds
        }
    }

    override func viewDidMoveToWindow() {
        super.viewDidMoveToWindow()
        observers.forEach(NotificationCenter.default.removeObserver)
        observers = []
        guard let w = window else { return }
        for name in [NSWindow.didResizeNotification, NSWindow.didEnterFullScreenNotification, NSWindow.didExitFullScreenNotification] {
            observers.append(NotificationCenter.default.addObserver(forName: name, object: w, queue: .main) { [weak self] _ in
                MainActor.assumeIsolated { self?.needsLayout = true }
            })
        }
        needsLayout = true
    }
}
#endif
