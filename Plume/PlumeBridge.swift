import Foundation
import SwiftUI
import WebKit
#if os(iOS)
import UIKit
#else
import AppKit
#endif

/// Le lien entre la page Plume et l'appareil.
/// Messages reçus de la page (plume-bridge.js) :
///  - plumeSave  { id, name, b64 }        → « Enregistrer dans Fichiers » (iOS) / fenêtre Enregistrer (Mac)
///  - plumeAI    { id, prompt, json }     → Apple Intelligence (Foundation Models), réponse via window.plumeAIReply
///  - plumePrint {}                       → impression système
///  - plumeColor { c }                    → couleur de fond de la page, pour les zones autour
///  - plumeStore { op, name, from, b64 }  → copie automatique dans le dossier Plume de l'app Fichiers (iPhone/iPad)
///  - plumeFS    { op, … }                → synchro entre appareils par un dossier iCloud Drive (SyncFolder)
///  - plumeWidget { op, … }               → fichiers récents pour les widgets, page prête (WidgetLink)
@MainActor
final class PlumeBridge: NSObject, WKScriptMessageHandler, WKNavigationDelegate, WKUIDelegate {
    let webView: WKWebView
    private weak var model: PlumeModel?
    private var pendingSave: (id: Int, url: URL)?
    private var sync: SyncFolder!

    /// 120 images par seconde sur les écrans qui le permettent : sans cela, WebKit limite les dessins de la page
    /// (stylet, tableau blanc) à 60. Pas de réglage public : on vérifie que tout existe avant d'y toucher, et si
    /// Apple le retire un jour, rien ne se passe (on reste à 60).
    private static func fullFrameRate(_ prefs: WKPreferences) {
        let list = NSSelectorFromString("_features"), set = NSSelectorFromString("_setEnabled:forFeature:"), key = NSSelectorFromString("key")
        guard WKPreferences.responds(to: list), prefs.responds(to: set),
              let features = (WKPreferences.self as AnyObject).perform(list)?.takeUnretainedValue() as? [NSObject],
              let feature = features.first(where: { f in
                  f.responds(to: key) && (f.perform(key)?.takeUnretainedValue() as? String) == "PreferPageRenderingUpdatesNear60FPSEnabled"
              }), let imp = prefs.method(for: set) else { return }
        typealias SetEnabled = @convention(c) (AnyObject, Selector, Bool, AnyObject) -> Void
        unsafeBitCast(imp, to: SetEnabled.self)(prefs, set, false, feature)
    }

    init(model: PlumeModel) {
        self.model = model

        let cfg = WKWebViewConfiguration()
        Self.fullFrameRate(cfg.preferences)
        cfg.websiteDataStore = .default() // documents, carnets, réglages : gardés sur l'appareil
        let root = Bundle.main.resourceURL!.appendingPathComponent("Web", isDirectory: true)
        cfg.setURLSchemeHandler(PlumeSchemeHandler(root: root), forURLScheme: "plume")
        cfg.preferences.javaScriptCanOpenWindowsAutomatically = true
        cfg.defaultWebpagePreferences.allowsContentJavaScript = true
        #if os(iOS)
        cfg.allowsInlineMediaPlayback = true
        cfg.dataDetectorTypes = []
        #endif

        // Vrai Liquid Glass d'Apple sur toutes les bulles (iOS 26 / macOS 26) : l'app dessine le verre, puis par-dessus
        // les icônes et textes de la bulle (image envoyée par la page) ; la bulle de la page devient invisible mais
        // reste touchable. Rien de la bulle n'est sous le verre, donc rien ne s'y reflète à l'envers (GlassLayer).
        if #available(iOS 26.0, macOS 26.0, *) {
            cfg.userContentController.addUserScript(
                WKUserScript(source: Self.glassFlags, injectionTime: .atDocumentStart, forMainFrameOnly: true))
        }
        if let url = Bundle.main.url(forResource: "plume-bridge", withExtension: "js"),
           let js = try? String(contentsOf: url, encoding: .utf8) {
            cfg.userContentController.addUserScript(
                WKUserScript(source: js, injectionTime: .atDocumentStart, forMainFrameOnly: true))
        }
        // Widgets : liste des fichiers récents pour eux, et ce qu'un toucher dans un widget demande (WidgetLink)
        if let url = Bundle.main.url(forResource: "plume-widgets", withExtension: "js"),
           let js = try? String(contentsOf: url, encoding: .utf8) {
            cfg.userContentController.addUserScript(
                WKUserScript(source: js, injectionTime: .atDocumentStart, forMainFrameOnly: true))
        }

        #if os(macOS)
        webView = PlumeMacWebView(frame: .zero, configuration: cfg)
        #else
        webView = WKWebView(frame: .zero, configuration: cfg)
        #endif
        super.init()
        sync = SyncFolder(webView: webView)
        WidgetLink.shared.attach(webView)
        model.runJS = { [weak self] src in self?.js(src) }
        #if os(macOS)
        // Plein écran : plus de boutons de fenêtre, la page monte tout en haut (pas de bande vide)
        for (name, on) in [(NSWindow.didEnterFullScreenNotification, true), (NSWindow.didExitFullScreenNotification, false)] {
            NotificationCenter.default.addObserver(forName: name, object: nil, queue: .main) { [weak self] _ in
                MainActor.assumeIsolated {
                    self?.webView.evaluateJavaScript("window.__plumeFullScreen && window.__plumeFullScreen(\(on))", completionHandler: nil)
                }
            }
        }
        #endif

        let weakHandler = WeakScriptHandler(self)
        for name in ["plumeSave", "plumeAI", "plumePrint", "plumeColor", "plumeStore", "plumeFS", "plumeLib", "plumeGlass", "plumeGlassImg", "plumeWidget"] {
            cfg.userContentController.add(weakHandler, name: name)
        }

        webView.navigationDelegate = self
        webView.uiDelegate = self
        webView.allowsBackForwardNavigationGestures = false
        if #available(iOS 16.4, macOS 13.3, *) { webView.isInspectable = true }

        #if os(iOS)
        webView.isOpaque = false
        webView.backgroundColor = .clear
        webView.scrollView.backgroundColor = .clear
        webView.scrollView.contentInsetAdjustmentBehavior = .never
        webView.scrollView.bounces = false
        let pencil = UIPencilInteraction()
        pencil.delegate = self
        webView.addInteraction(pencil)
        webView.addGestureRecognizer(TouchWatcher())
        #else
        webView.setValue(false, forKey: "drawsBackground")
        #endif

        webView.load(URLRequest(url: URL(string: "plume://app/index.html")!))
    }

    // MARK: - Messages de la page

    func userContentController(_ ucc: WKUserContentController, didReceive message: WKScriptMessage) {
        let body = message.body as? [String: Any] ?? [:]
        switch message.name {
        case "plumeColor":
            if let c = body["c"] as? String { model?.setColor(css: c, dark: body["dark"] as? Bool) }
        case "plumeSave":
            save(body)
        case "plumeAI":
            AppleAI.run(body) { [weak self] id, text, err in
                self?.js("window.plumeAIReply && window.plumeAIReply(\(id), \(Self.jsString(text)), \(err.map(Self.jsString) ?? "null"))")
            }
        case "plumePrint":
            printPage()
        case "plumeStore":
            Self.store(body)
        case "plumeFS":
            sync.handle(body)
        case "plumeWidget":
            WidgetLink.shared.receive(body)
        case "plumeGlass":
            // Texte JSON : { tint: [r, g, b, a], items: [{ id, x, y, w, h, r, o, v, iw, ih, holes, clip, z }, …] }
            if let str = message.body as? String { model?.glass.update(str) }
        case "plumeGlassImg":
            // Icônes et textes d'une bulle : { id, v, png (base64) }
            if let id = (body["id"] as? NSNumber)?.intValue, let v = (body["v"] as? NSNumber)?.intValue,
               let png = body["png"] as? String {
                model?.glass.setImage(id: id, v: v, png: png, png2: body["png2"] as? String ?? "")
            }
        case "plumeLib":
            if let m = model {
                m.glass.covered = body["cover"] as? Bool ?? false
                let open = body["open"] as? Bool ?? false
                let kind = body["kind"] as? String ?? m.libKind
                // iPad et Mac : la barre latérale de la page remplace la barre du bas
                let bar = open && (body["bar"] as? Bool ?? true)
                let top = body["top"] as? Bool ?? false
                if m.barTop != top { m.barTop = top }
                let y = (body["ty"] as? NSNumber).map { CGFloat($0.doubleValue) } ?? 0
                if y > 0, m.barY != y { m.barY = y }
                let bw = (body["bw"] as? NSNumber).map { CGFloat($0.doubleValue) } ?? 0
                if bw > 0, m.barW != bw { m.barW = bw }
                let fits = body["side"] as? Bool ?? true
                if m.sideFits != fits { m.sideFits = fits }
                let side = open && !(body["bar"] as? Bool ?? true)
                if m.sideOpen != side { m.sideOpen = side }
                if m.libOpen != bar { m.libOpen = bar }
                m.pageSays(kind: kind)
                if let cols = body["cols"] as? [String] {
                    let cs = cols.compactMap { PlumeModel.color(css: $0) }
                    if cs.count == 4 && cs != m.tabColors { m.tabColors = cs }
                }
            }
            #if os(macOS)
            if let w = webView as? PlumeMacWebView {
                w.libOpen = body["open"] as? Bool ?? false
                w.canPrev = body["prev"] as? Bool ?? false
                w.canNext = body["next"] as? Bool ?? false
            }
            #endif
        default:
            break
        }
    }

    /// Verre d'Apple partout ; sur iPhone et iPad, les choix glissants des menus sont aussi les vrais sélecteurs d'Apple
    private static var glassFlags: String {
        #if os(iOS)
        "window.__plumeNG = true; window.__plumeSeg = true; window.__plumeScroll = true;"
        #else
        "window.__plumeNG = true;"
        #endif
    }

    func js(_ source: String) {
        webView.evaluateJavaScript(source, completionHandler: nil)
    }

    static func jsString(_ s: String) -> String {
        guard let d = try? JSONSerialization.data(withJSONObject: s, options: .fragmentsAllowed),
              let out = String(data: d, encoding: .utf8) else { return "\"\"" }
        return out
    }

    private func finishSave(_ id: Int, error: String?) {
        js("window.__plumeNative && window.__plumeNative.done(\(id), \(error.map(Self.jsString) ?? "null"))")
    }

    // MARK: - Dossier Plume dans Fichiers

    /// Écrit (ou supprime) un fichier dans Documents/ de l'app. Avec UIFileSharingEnabled et
    /// LSSupportsOpeningDocumentsInPlace, ce dossier apparaît dans Fichiers › Sur mon iPhone/iPad › Plume.
    private static func store(_ body: [String: Any]) {
        guard let docs = FileManager.default.urls(for: .documentDirectory, in: .userDomainMask).first else { return }
        /// « Carnets/Mon carnet.pdf » → Documents/Carnets/Mon carnet.pdf (un seul niveau de dossier, noms nettoyés)
        func target(_ raw: Any?) -> URL? {
            guard let raw = raw as? String, !raw.isEmpty else { return nil }
            let parts = raw.split(separator: "/").map {
                $0.replacingOccurrences(of: ":", with: "-").trimmingCharacters(in: .whitespaces)
            }.filter { !$0.isEmpty && $0 != "." && $0 != ".." }
            guard let name = parts.last else { return nil }
            var url = docs
            if parts.count > 1 { url.appendPathComponent(parts[parts.count - 2], isDirectory: true) }
            return url.appendingPathComponent(name)
        }
        let op = body["op"] as? String ?? "write"
        let b64 = body["b64"] as? String
        let to = target(body["name"]), from = target(body["from"])
        DispatchQueue.global(qos: .utility).async {
            let fm = FileManager.default
            guard let to else { return }
            switch op {
            case "delete":
                try? fm.removeItem(at: to)
            case "move":
                guard let from, fm.fileExists(atPath: from.path) else { return }
                try? fm.createDirectory(at: to.deletingLastPathComponent(), withIntermediateDirectories: true)
                try? fm.removeItem(at: to)
                try? fm.moveItem(at: from, to: to)
            default:
                guard let b64, let data = Data(base64Encoded: b64) else { return }
                try? fm.createDirectory(at: to.deletingLastPathComponent(), withIntermediateDirectories: true)
                try? data.write(to: to, options: .atomic)
            }
        }
    }

    // MARK: - Enregistrer un fichier

    private func save(_ body: [String: Any]) {
        let id = (body["id"] as? NSNumber)?.intValue ?? 0
        let rawName = (body["name"] as? String) ?? "Plume"
        let name = rawName.replacingOccurrences(of: "/", with: "-").replacingOccurrences(of: ":", with: "-")
        guard let b64 = body["b64"] as? String, let data = Data(base64Encoded: b64) else {
            finishSave(id, error: "failed"); return
        }
        #if os(iOS)
        let dir = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString, isDirectory: true)
        let url = dir.appendingPathComponent(name)
        do {
            try FileManager.default.createDirectory(at: dir, withIntermediateDirectories: true)
            try data.write(to: url)
        } catch { finishSave(id, error: "failed"); return }
        guard pendingSave == nil, let top = topViewController() else { finishSave(id, error: "rate_limited"); return }
        pendingSave = (id, url)
        let picker = UIDocumentPickerViewController(forExporting: [url], asCopy: true)
        picker.delegate = self
        top.present(picker, animated: true)
        #else
        let panel = NSSavePanel()
        panel.nameFieldStringValue = name
        panel.canCreateDirectories = true
        let done: (NSApplication.ModalResponse) -> Void = { [weak self] resp in
            guard let self else { return }
            guard resp == .OK, let url = panel.url else { self.finishSave(id, error: "declined"); return }
            do { try data.write(to: url, options: .atomic); self.finishSave(id, error: nil) }
            catch { self.finishSave(id, error: "failed") }
        }
        if let w = webView.window { panel.beginSheetModal(for: w, completionHandler: done) }
        else { done(panel.runModal()) }
        #endif
    }

    // MARK: - Impression

    private func printPage() {
        #if os(iOS)
        let pc = UIPrintInteractionController.shared
        pc.printFormatter = webView.viewPrintFormatter()
        pc.present(animated: true) { [weak self] _, _, _ in Task { @MainActor in self?.printDone() } }
        #else
        let info = NSPrintInfo.shared
        let op = webView.printOperation(with: info)
        op.view?.frame = webView.bounds
        if let w = webView.window { op.runModal(for: w, delegate: self, didRun: #selector(printRan(_:success:info:)), contextInfo: nil) }
        else { _ = op.run(); printDone() }
        #endif
    }
    /// Fenêtre d'impression refermée : la page reprend son affichage normal, pas avant (sinon de grands blancs dans le PDF)
    private func printDone() { webView.evaluateJavaScript("dispatchEvent(new Event('afterprint'))", completionHandler: nil) }
    #if os(macOS)
    @objc private func printRan(_ op: NSPrintOperation, success: Bool, info: UnsafeMutableRawPointer?) { printDone() }
    #endif

    // MARK: - Navigation : les liens web s'ouvrent dans le navigateur

    func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction) async -> WKNavigationActionPolicy {
        guard let url = action.request.url, let scheme = url.scheme?.lowercased() else { return .allow }
        if ["plume", "about", "blob", "data"].contains(scheme) { return .allow }
        if action.navigationType == .linkActivated || action.targetFrame == nil || action.targetFrame?.isMainFrame == true {
            openExternally(url)
            return .cancel
        }
        return .allow
    }

    func webView(_ webView: WKWebView, createWebViewWith configuration: WKWebViewConfiguration,
                 for action: WKNavigationAction, windowFeatures: WKWindowFeatures) -> WKWebView? {
        if let url = action.request.url, url.scheme != "plume" { openExternally(url) }
        return nil
    }

    /// Aperçus automatiques (simulateur, GitHub) : -plumePreviewJS "<js>" au lancement est exécuté 4 s après le chargement.
    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
        #if os(iOS)
        FrameMeter.runIfAsked(webView)
        #endif
        guard let js = UserDefaults.standard.string(forKey: "plumePreviewJS"), !js.isEmpty else { return }
        DispatchQueue.main.asyncAfter(deadline: .now() + 4) { [weak webView] in
            webView?.evaluateJavaScript(js, completionHandler: nil)
        }
    }

    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) {
        model?.glass.reset()   // la page repart de zéro : ses nouvelles images ne doivent pas être prises pour des anciennes
        WidgetLink.shared.pageReloading()
        webView.reload()
    }

    private func openExternally(_ url: URL) {
        #if os(iOS)
        UIApplication.shared.open(url)
        #else
        NSWorkspace.shared.open(url)
        #endif
    }

    // MARK: - alert / confirm / prompt (bloqués dans claude.ai, disponibles ici)

    #if os(iOS)
    func webView(_ webView: WKWebView, runJavaScriptAlertPanelWithMessage message: String,
                 initiatedByFrame frame: WKFrameInfo) async {
        await withCheckedContinuation { (cont: CheckedContinuation<Void, Never>) in
            let a = UIAlertController(title: nil, message: message, preferredStyle: .alert)
            a.addAction(UIAlertAction(title: "OK", style: .default) { _ in cont.resume() })
            present(a) { cont.resume() }
        }
    }

    func webView(_ webView: WKWebView, runJavaScriptConfirmPanelWithMessage message: String,
                 initiatedByFrame frame: WKFrameInfo) async -> Bool {
        await withCheckedContinuation { (cont: CheckedContinuation<Bool, Never>) in
            let a = UIAlertController(title: nil, message: message, preferredStyle: .alert)
            a.addAction(UIAlertAction(title: "Annuler", style: .cancel) { _ in cont.resume(returning: false) })
            a.addAction(UIAlertAction(title: "OK", style: .default) { _ in cont.resume(returning: true) })
            present(a) { cont.resume(returning: false) }
        }
    }

    func webView(_ webView: WKWebView, runJavaScriptTextInputPanelWithPrompt prompt: String,
                 defaultText: String?, initiatedByFrame frame: WKFrameInfo) async -> String? {
        await withCheckedContinuation { (cont: CheckedContinuation<String?, Never>) in
            let a = UIAlertController(title: nil, message: prompt, preferredStyle: .alert)
            a.addTextField { $0.text = defaultText }
            a.addAction(UIAlertAction(title: "Annuler", style: .cancel) { _ in cont.resume(returning: nil) })
            a.addAction(UIAlertAction(title: "OK", style: .default) { [weak a] _ in
                cont.resume(returning: a?.textFields?.first?.text)
            })
            present(a) { cont.resume(returning: nil) }
        }
    }

    private func present(_ vc: UIViewController, fallback: @escaping () -> Void) {
        guard let top = topViewController() else { fallback(); return }
        top.present(vc, animated: true)
    }

    private func topViewController() -> UIViewController? {
        var vc = webView.window?.rootViewController
        while let p = vc?.presentedViewController { vc = p }
        return vc
    }
    #else
    func webView(_ webView: WKWebView, runJavaScriptAlertPanelWithMessage message: String,
                 initiatedByFrame frame: WKFrameInfo) async {
        let a = NSAlert()
        a.messageText = message
        a.runModal()
    }

    func webView(_ webView: WKWebView, runJavaScriptConfirmPanelWithMessage message: String,
                 initiatedByFrame frame: WKFrameInfo) async -> Bool {
        let a = NSAlert()
        a.messageText = message
        a.addButton(withTitle: "OK")
        a.addButton(withTitle: "Annuler")
        return a.runModal() == .alertFirstButtonReturn
    }

    func webView(_ webView: WKWebView, runJavaScriptTextInputPanelWithPrompt prompt: String,
                 defaultText: String?, initiatedByFrame frame: WKFrameInfo) async -> String? {
        let a = NSAlert()
        a.messageText = prompt
        let field = NSTextField(frame: NSRect(x: 0, y: 0, width: 320, height: 24))
        field.stringValue = defaultText ?? ""
        a.accessoryView = field
        a.addButton(withTitle: "OK")
        a.addButton(withTitle: "Annuler")
        a.window.initialFirstResponder = field
        return a.runModal() == .alertFirstButtonReturn ? field.stringValue : nil
    }

    /// <input type="file"> sur Mac.
    func webView(_ webView: WKWebView, runOpenPanelWith parameters: WKOpenPanelParameters,
                 initiatedByFrame frame: WKFrameInfo) async -> [URL]? {
        let panel = NSOpenPanel()
        panel.allowsMultipleSelection = parameters.allowsMultipleSelection
        panel.canChooseDirectories = parameters.allowsDirectories
        panel.canChooseFiles = true
        return panel.runModal() == .OK ? panel.urls : nil
    }
    #endif
}

#if os(iOS)
// MARK: - Fenêtre « Enregistrer dans Fichiers »
extension PlumeBridge: UIDocumentPickerDelegate {
    func documentPicker(_ controller: UIDocumentPickerViewController, didPickDocumentsAt urls: [URL]) {
        guard let p = pendingSave else { return }
        pendingSave = nil
        try? FileManager.default.removeItem(at: p.url.deletingLastPathComponent())
        finishSave(p.id, error: nil)
    }

    func documentPickerWasCancelled(_ controller: UIDocumentPickerViewController) {
        guard let p = pendingSave else { return }
        pendingSave = nil
        try? FileManager.default.removeItem(at: p.url.deletingLastPathComponent())
        finishSave(p.id, error: "declined")
    }
}

// MARK: - Double-tap de l'Apple Pencil → action choisie dans les réglages du carnet
extension PlumeBridge: UIPencilInteractionDelegate {
    private func pencilTap() {
        js("window.plumePencilDoubleTap && window.plumePencilDoubleTap()")
    }

    @available(iOS 17.5, *)
    func pencilInteraction(_ interaction: UIPencilInteraction, didReceiveTap tap: UIPencilInteraction.Tap) {
        pencilTap()
    }

    func pencilInteractionDidTap(_ interaction: UIPencilInteraction) {
        if #available(iOS 17.5, *) { return } // déjà reçu par la méthode ci-dessus
        pencilTap()
    }
}
#endif

/// Évite que la page garde le pont en vie (WKUserContentController retient ses gestionnaires).
final class WeakScriptHandler: NSObject, WKScriptMessageHandler {
    private weak var target: (NSObject & WKScriptMessageHandler)?
    init(_ target: NSObject & WKScriptMessageHandler) { self.target = target }
    func userContentController(_ ucc: WKUserContentController, didReceive message: WKScriptMessage) {
        target?.userContentController(ucc, didReceive: message)
    }
}

#if os(macOS)
/// Mac : aucune marge de sécurité en haut (barre de titre) : la page monte tout en haut de la fenêtre
/// et place elle-même ses barres sous les boutons rouge/orange/vert (--app-sat dans plume-bridge.js).
final class PlumeMacWebView: WKWebView {
    override var safeAreaInsets: NSEdgeInsets { NSEdgeInsetsZero }
    override var safeAreaRect: NSRect { bounds }

    // Bibliothèque ouverte, et sections voisines disponibles (envoyé par la page, message plumeLib)
    var libOpen = false, canPrev = false, canNext = false

    /// Glisser à deux doigts vers le côté dans la bibliothèque = section voisine, IMMÉDIATEMENT
    /// (même animation que le clic sur l'onglet). Un geste = une section ; l'élan qui suit est ignoré.
    private var swipeSum: CGFloat = 0, swipeSumY: CGFloat = 0, swipeFired = false, swipeTaken = false

    // Pincer sur le trackpad : la page zoome elle-même (carnet, PDF, tableau blanc, taille du texte)
    private var pinchTotal: CGFloat = 1
    override func magnify(with event: NSEvent) {
        if event.phase == .began { pinchTotal = 1 }
        let k = max(0.2, 1 + event.magnification)
        pinchTotal *= k
        let phase = event.phase == .began ? "gesturestart" : (event.phase == .ended || event.phase == .cancelled) ? "gestureend" : "gesturechange"
        let p = convert(event.locationInWindow, from: nil)
        let y = isFlipped ? p.y : bounds.height - p.y
        evaluateJavaScript("window.__plumePinch&&__plumePinch('\(phase)',\(Double(k)),\(Double(pinchTotal)),\(Double(p.x)),\(Double(y)))", completionHandler: nil)
    }

    override func scrollWheel(with event: NSEvent) {
        // Élan après le geste : avalé si le geste a servi à changer de section
        if event.momentumPhase != [] {
            if swipeTaken { return }
            super.scrollWheel(with: event); return
        }
        if event.phase == .began { swipeSum = 0; swipeSumY = 0; swipeFired = false; swipeTaken = false }
        guard libOpen, event.hasPreciseScrollingDeltas else { super.scrollWheel(with: event); return }
        if event.phase == .began || event.phase == .changed {
            if swipeFired { return }
            swipeSum += event.scrollingDeltaX; swipeSumY += event.scrollingDeltaY
            if abs(swipeSum) > 12 && abs(swipeSum) > abs(swipeSumY) * 1.2 {
                // Contenu vers la gauche (doigts vers la gauche en défilement naturel) → section suivante
                // scrollingDeltaX suit déjà le sens choisi dans Réglages Système (défilement naturel ou non)
                let dir = swipeSum < 0 ? 1 : -1
                if (dir > 0 && canNext) || (dir < 0 && canPrev) {
                    swipeFired = true; swipeTaken = true
                    evaluateJavaScript("window.__plumeSwipeNow && window.__plumeSwipeNow(\(dir))", completionHandler: nil)
                    return
                }
            }
            if abs(swipeSum) > abs(swipeSumY) && abs(swipeSum) > 2 { return } // geste de côté : ne fait pas défiler la page
        }
        if event.phase == .ended || event.phase == .cancelled { if swipeTaken { return } }
        super.scrollWheel(with: event)
    }
}
#endif
