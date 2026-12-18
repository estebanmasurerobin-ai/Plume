import SwiftUI
import WebKit

#if os(iOS)
struct PlumeWebView: UIViewRepresentable {
    @ObservedObject var model: PlumeModel

    func makeCoordinator() -> PlumeBridge { PlumeBridge(model: model) }
    func makeUIView(context: Context) -> WKWebView { context.coordinator.webView }
    func updateUIView(_ view: WKWebView, context: Context) {
        view.underPageBackgroundColor = UIColor(model.pageColor)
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
