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
    func makeNSView(context: Context) -> WKWebView { context.coordinator.webView }
    func updateNSView(_ view: WKWebView, context: Context) {
        view.underPageBackgroundColor = NSColor(model.pageColor)
    }
}
#endif
