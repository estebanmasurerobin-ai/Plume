#if os(iOS)
import UIKit
import UniformTypeIdentifiers
import WebKit

/// « Ouvrir depuis Fichiers », sur Récents : la fenêtre de choix habituelle d'iOS rouvre toujours le dernier dossier
/// visité, sans réglage possible. L'explorateur de documents d'Apple, lui, commence par Récents ; il est refait à neuf
/// à chaque ouverture. La page reçoit ensuite des copies, servies sous plume://app/__fichier/…
@MainActor
final class RecentPicker: NSObject, UIDocumentBrowserViewControllerDelegate, UIAdaptivePresentationControllerDelegate {
    /// Copies prêtes à être lues par la page (jeton → fichier)
    static var ready: [String: URL] = [:]

    private let web: WKWebView
    private var request: Int?

    init(web: WKWebView) { self.web = web }

    func open(_ body: [String: Any], from top: UIViewController?) {
        guard let id = (body["id"] as? NSNumber)?.intValue else { return }
        guard request == nil, let top else { return answer(id, []) }
        request = id
        let b = UIDocumentBrowserViewController(forOpening: Self.types(body["accept"] as? String ?? ""))
        b.allowsDocumentCreation = false
        b.allowsPickingMultipleItems = body["multiple"] as? Bool ?? false
        b.shouldShowFileExtensions = true
        b.delegate = self
        b.additionalLeadingNavigationBarButtonItems = [
            UIBarButtonItem(title: "Annuler", primaryAction: UIAction { [weak self, weak b] _ in b?.dismiss(animated: true); self?.finish([]) })
        ]
        b.modalPresentationStyle = .formSheet
        b.presentationController?.delegate = self
        top.present(b, animated: true)
    }

    /// Même liste que l'attribut « accept » de la page : extensions et types
    private static func types(_ accept: String) -> [UTType] {
        var out: [UTType] = []
        for a in accept.split(separator: ",").map({ $0.trimmingCharacters(in: .whitespaces) }) where !a.isEmpty {
            let t: UTType? = a.hasPrefix(".") ? UTType(filenameExtension: String(a.dropFirst())) : a == "text/*" ? .text : UTType(mimeType: a)
            if let t, !out.contains(t) { out.append(t) }
        }
        return out.isEmpty ? [.item] : out
    }

    func documentBrowser(_ b: UIDocumentBrowserViewController, didPickDocumentsAt urls: [URL]) {
        b.dismiss(animated: true)
        finish(urls)
    }
    func presentationControllerDidDismiss(_ p: UIPresentationController) { finish([]) }

    private func finish(_ urls: [URL]) {
        guard let id = request else { return }
        request = nil
        Task {
            let copies = await Task.detached(priority: .userInitiated) { urls.compactMap(Self.copy) }.value
            answer(id, copies)
        }
    }

    /// Copie lisible du fichier (téléchargé d'iCloud s'il le faut ; un document en dossier est mis en archive)
    nonisolated private static func copy(_ url: URL) -> URL? {
        let open = url.startAccessingSecurityScopedResource()
        defer { if open { url.stopAccessingSecurityScopedResource() } }
        let dir = FileManager.default.temporaryDirectory.appendingPathComponent("ouvrir-" + UUID().uuidString, isDirectory: true)
        let to = dir.appendingPathComponent(url.lastPathComponent, isDirectory: false)
        let folder = (try? url.resourceValues(forKeys: [.isDirectoryKey]).isDirectory) ?? false
        var done = false, error: NSError?
        NSFileCoordinator().coordinate(readingItemAt: url, options: folder ? .forUploading : [], error: &error) { from in
            do {
                try FileManager.default.createDirectory(at: dir, withIntermediateDirectories: true)
                try FileManager.default.copyItem(at: from, to: to)
                done = true
            } catch {}
        }
        return done ? to : nil
    }

    private func answer(_ id: Int, _ files: [URL]) {
        let list = files.map { f -> [String: String] in
            let token = UUID().uuidString
            Self.ready[token] = f
            return ["u": token, "n": f.lastPathComponent, "t": UTType(filenameExtension: f.pathExtension)?.preferredMIMEType ?? ""]
        }
        let json = (try? JSONSerialization.data(withJSONObject: list)).flatMap { String(data: $0, encoding: .utf8) } ?? "[]"
        web.evaluateJavaScript("window.__plumePicked && window.__plumePicked(\(id), \(json))", completionHandler: nil)
    }

    /// Lu une fois par la page, puis effacé
    static func take(_ token: String) -> Data? {
        guard let f = ready.removeValue(forKey: token) else { return nil }
        defer { try? FileManager.default.removeItem(at: f.deletingLastPathComponent()) }
        return try? Data(contentsOf: f)
    }
}
#endif
