import Foundation
import WebKit
import WidgetKit

/// Le lien entre la page et les widgets.
///  - La page donne sa liste de fichiers récents (message plumeWidget { op: "files", files }) : on l'écrit dans
///    le conteneur partagé, puis on demande aux widgets de se redessiner.
///  - Un toucher dans un widget ouvre l'app avec une adresse plumeapp://… : on la passe à la page
///    (window.__plumeWidgetDo), qui ouvre le fichier, crée le carnet ou montre la section. Si la page n'est pas
///    encore prête (app fermée, lancement en cours), la demande attend son message { op: "ready" }.
@MainActor
final class WidgetLink {
    static let shared = WidgetLink()

    private weak var webView: WKWebView?
    private var pageReady = false
    private var pending: [PlumeAction] = []
    private var lastFiles: Data?
    private var reloadWork: DispatchWorkItem?

    func attach(_ webView: WKWebView) {
        self.webView = webView
        pageReady = false
    }

    /// La page repart de zéro (rechargement) : elle redira quand elle est prête.
    func pageReloading() { pageReady = false }

    /// Adresse reçue (widget) : true si elle était pour nous.
    @discardableResult
    func handle(url: URL) -> Bool {
        guard let action = PlumeAction(url: url) else { return false }
        pending.append(action)
        flush()
        return true
    }

    func receive(_ body: [String: Any]) {
        switch body["op"] as? String ?? "" {
        case "ready":
            pageReady = true
            flush()
        case "files":
            store(body["files"] as? [[String: Any]] ?? [])
        default:
            break
        }
    }

    private func flush() {
        guard pageReady, let web = webView, !pending.isEmpty else { return }
        let list = pending
        pending.removeAll()
        for a in list {
            web.evaluateJavaScript("window.__plumeWidgetDo ? (window.__plumeWidgetDo(\(a.json)), true) : false") { [weak self] result, _ in
                // page pas encore prête malgré tout : on réessaie à son prochain « ready »
                if (result as? Bool) != true { MainActor.assumeIsolated { self?.pending.append(a) } }
            }
        }
    }

    // MARK: - Liste des fichiers pour les widgets

    private func store(_ raw: [[String: Any]]) {
        let files: [PlumeFile] = raw.prefix(60).compactMap { f in
            guard let id = f["id"] as? String, let kind = f["kind"] as? String,
                  PlumeSection(rawValue: kind) != nil else { return nil }
            return PlumeFile(id: id, kind: kind, name: (f["name"] as? String) ?? "Sans titre",
                             t: (f["t"] as? NSNumber)?.doubleValue ?? 0, folder: f["folder"] as? String)
        }
        guard let url = PlumeShared.filesURL,
              let data = try? JSONEncoder().encode(PlumeSnapshot(files: files, at: Date().timeIntervalSince1970 * 1000)) else { return }
        // même liste qu'avant (date d'écriture mise à part) : rien à faire
        let key = try? JSONEncoder().encode(files)
        if key == lastFiles { return }
        lastFiles = key
        DispatchQueue.global(qos: .utility).async { try? data.write(to: url, options: .atomic) }
        // les widgets ont un budget de mises à jour : on regroupe les changements rapprochés
        reloadWork?.cancel()
        let work = DispatchWorkItem { WidgetCenter.shared.reloadAllTimelines() }
        reloadWork = work
        DispatchQueue.main.asyncAfter(deadline: .now() + 1.5, execute: work)
    }
}
