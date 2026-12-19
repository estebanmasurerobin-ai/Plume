import SwiftUI
import WebKit

#if os(iOS)
struct PlumeWebView: UIViewRepresentable {
    @ObservedObject var model: PlumeModel

    func makeCoordinator() -> PlumeBridge { PlumeBridge(model: model) }
    func makeUIView(context: Context) -> EdgeToEdgeView { EdgeToEdgeView(webView: context.coordinator.webView) }
    func updateUIView(_ view: EdgeToEdgeView, context: Context) {
        view.webView.underPageBackgroundColor = UIColor(model.pageColor)
    }
}

/// Garantit que la page couvre TOUT l'écran (sous l'heure, l'encoche et la barre d'accueil),
/// quelle que soit la mise en page de SwiftUI. La page place ensuite ses barres avec
/// env(safe-area-inset-*), que WebKit calcule d'après la vraie position dans la fenêtre.
final class EdgeToEdgeView: UIView {
    let webView: WKWebView

    init(webView: WKWebView) {
        self.webView = webView
        super.init(frame: .zero)
        backgroundColor = .clear
        clipsToBounds = false
        addSubview(webView)
    }

    required init?(coder: NSCoder) { fatalError("init(coder:) non utilisé") }

    override func layoutSubviews() {
        super.layoutSubviews()
        if let w = window {
            webView.frame = convert(w.bounds, from: w)
        } else {
            webView.frame = bounds
        }
    }

    override func didMoveToWindow() {
        super.didMoveToWindow()
        setNeedsLayout()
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
