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
    func makeNSView(context: Context) -> WKWebView {
        let wv = context.coordinator.webView
        // Sur Mac, WebKit réserve d'office la hauteur de la barre de titre en haut de la page
        // (bande vide, noire en mode sombre). On l'enlève : la page monte tout en haut,
        // elle place elle-même ses barres sous les boutons de la fenêtre (--app-sat).
        if #available(macOS 26.0, *) { wv.obscuredContentInsets = NSEdgeInsetsZero }
        let sel = Selector(("_setAutomaticallyAdjustsContentInsets:"))
        if wv.responds(to: sel) { wv.setValue(false, forKey: "_automaticallyAdjustsContentInsets") }
        let sel2 = Selector(("_setTopContentInset:"))
        if wv.responds(to: sel2) { wv.setValue(0.0, forKey: "_topContentInset") }
        return wv
    }
    func updateNSView(_ view: WKWebView, context: Context) {
        view.underPageBackgroundColor = NSColor(model.pageColor)
    }
}
#endif
