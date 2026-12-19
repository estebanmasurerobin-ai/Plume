import Foundation
import WebKit

/// Sert les fichiers du dossier Web/ de l'app sous plume://app/…
/// Tout est local : Python (Pyodide), pdf.js… se chargent sans réseau, donc vite à chaque lancement.
final class PlumeSchemeHandler: NSObject, WKURLSchemeHandler {
    private let root: URL

    init(root: URL) {
        self.root = root.standardizedFileURL
    }

    func webView(_ webView: WKWebView, start task: WKURLSchemeTask) {
        guard let url = task.request.url else { return }
        var path = url.path
        if path.isEmpty || path == "/" { path = "/index.html" }
        let file = root.appendingPathComponent(String(path.dropFirst())).standardizedFileURL

        guard file.path.hasPrefix(root.path),
              var data = try? Data(contentsOf: file, options: .mappedIfSafe) else {
            let resp = HTTPURLResponse(url: url, statusCode: 404, httpVersion: "HTTP/1.1",
                                       headerFields: ["Content-Type": "text/plain"])!
            task.didReceive(resp)
            task.didReceive(Data())
            task.didFinish()
            return
        }

        if file.lastPathComponent == "index.html" {
            data = Self.patchIndex(data)
        }

        let headers = [
            "Content-Type": Self.mime(for: file.pathExtension),
            "Content-Length": "\(data.count)",
            "Cache-Control": "no-cache",
            "Access-Control-Allow-Origin": "*",
        ]
        task.didReceive(HTTPURLResponse(url: url, statusCode: 200, httpVersion: "HTTP/1.1", headerFields: headers)!)
        task.didReceive(data)
        task.didFinish()
    }

    func webView(_ webView: WKWebView, stop task: WKURLSchemeTask) {}

    /// La page doit pouvoir dessiner sous l'encoche et la barre d'accueil (viewport-fit=cover),
    /// sinon env(safe-area-inset-*) vaut 0 et iOS laisse des bandes vides.
    private static func patchIndex(_ data: Data) -> Data {
        guard var html = String(data: data, encoding: .utf8) else { return data }
        let old = "width=device-width,initial-scale=1\""
        if let r = html.range(of: old), !html[r.lowerBound...].prefix(200).contains("viewport-fit") {
            html.replaceSubrange(r, with: "width=device-width,initial-scale=1,viewport-fit=cover\"")
        }
        // Marge du haut réglable par l'app : sur Mac, la place des boutons de la fenêtre (--app-sat).
        if let re = try? NSRegularExpression(pattern: "env\\(safe-area-inset-top(\\s*,\\s*0(px)?)?\\)") {
            html = re.stringByReplacingMatches(in: html, range: NSRange(html.startIndex..., in: html),
                                               withTemplate: "var(--app-sat,env(safe-area-inset-top,0px))")
        }
        // Copie automatique dans Fichiers : la page donne à l'app son export .docx (le même que « Partager › Word »).
        let hook = "function resaveOnClose(){"
        if let r = html.range(of: hook) {
            html.replaceSubrange(r, with: "window.__plumeDocx = { build: () => buildDocx(), active: () => { const d = docs.find(x => x.id === activeId); return d ? { id: d.id, title: d.title || '', updated: d.updated || 0 } : null; }, ids: () => docs.map(d => d.id) };\n" + hook)
        }
        return Data(html.utf8)
    }

    static func mime(for ext: String) -> String {
        switch ext.lowercased() {
        case "html", "htm": return "text/html; charset=utf-8"
        case "js", "mjs": return "text/javascript; charset=utf-8"
        case "css": return "text/css; charset=utf-8"
        case "json", "map": return "application/json"
        case "wasm": return "application/wasm"
        case "svg": return "image/svg+xml"
        case "png": return "image/png"
        case "jpg", "jpeg": return "image/jpeg"
        case "gif": return "image/gif"
        case "webp": return "image/webp"
        case "woff2": return "font/woff2"
        case "woff": return "font/woff"
        case "ttf": return "font/ttf"
        case "otf": return "font/otf"
        case "txt", "md": return "text/plain; charset=utf-8"
        case "zip": return "application/zip"
        case "pdf": return "application/pdf"
        default: return "application/octet-stream"
        }
    }
}
