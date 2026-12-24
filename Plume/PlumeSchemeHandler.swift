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
        // iPhone/iPad : en revenant à l'accueil, le document modifié part dans la copie Fichiers (pas de fenêtre Enregistrer).
        let resave = "if ((d.updated || 0) <= d.savedAt) return; let file = null;"
        if let r = html.range(of: resave) {
            html.replaceSubrange(r, with: "if ((d.updated || 0) <= d.savedAt) return; if (window.__plumeResave) { markSaved(d.id); window.__plumeResave(); return; } let file = null;")
        }
        // Bulle des choix glissants de la page : même goutte que la barre du bas de l'app (1,28 × 1,45 quand on appuie)
        let swellOld = "const sx = 1 + .16 * S.b.v, sy = (1 + .46 * S.b.v)"
        if let r = html.range(of: swellOld) {
            html.replaceSubrange(r, with: "const sx = 1 + .28 * S.b.v, sy = (1 + .45 * S.b.v)")
        }
        // Glisser de côté dans la bibliothèque : géré par l'app (immédiat, jamais perdu).
        let swipeEnd = "library.addEventListener('touchend', e => { if (!t0) return;"
        if let r = html.range(of: swipeEnd) {
            html.replaceSubrange(r, with: "library.addEventListener('touchend', e => { if (!t0 || window.__plumeTouchSwipe) return;")
        }
        // Bibliothèque : pas de second titre « Fichiers de code » / « Carnets » / « PDF » sous « Récents » (comme Documents)
        for (old, new) in [("${list.length || !q ? `<h3>${q ? 'Résultats' : 'Fichiers de code'}</h3>` : ''}", "${q && list.length ? `<h3>Résultats</h3>` : ''}"),
                           ("${l.length || !q ? `<h3>${q ? 'Résultats' : isPdf ? 'PDF' : 'Carnets'}</h3>` : ''}", "${q && l.length ? `<h3>Résultats</h3>` : ''}")] {
            if let r = html.range(of: old) { html.replaceSubrange(r, with: new) }
        }
        // Bibliothèque : partout la date d'abord, puis les détails (comme Documents)
        for (old, new) in [("<span>${esc(studio.LANGS[f.lang]?.name || '')} · ${prefs.libSort === 'size' ? fmtSize(new Blob([t]).size) : `${n} ligne${n > 1 ? 's' : ''}`} · ${esc(libDate(f.updated))}</span>", "<span>${esc(libDate(f.updated))} · ${studio.LANGS[f.lang]?.name ? esc(studio.LANGS[f.lang].name) + ' · ' : ''}${prefs.libSort === 'size' ? fmtSize(new Blob([t]).size) : `${n} ligne${n > 1 ? 's' : ''}`}</span>"),
                           ("<span>${c.pages || 1} page${(c.pages || 1) > 1 ? 's' : ''} · ${prefs.libSort === 'size' ? fmtSize(sz(c)) : isPdf ? 'PDF' : c.mode === 'board' ? 'tableau blanc' : c.mode === 'infini' ? 'page infinie' : c.mode === 'long' ? 'page longue' : esc(pname(c.paper))} · ${esc(libDate(c.updated))}</span>", "<span>${esc(libDate(c.updated))} · ${c.pages || 1} page${(c.pages || 1) > 1 ? 's' : ''}${prefs.libSort === 'size' ? ' · ' + fmtSize(sz(c)) : isPdf ? '' : ' · ' + (c.mode === 'board' ? 'tableau blanc' : c.mode === 'infini' ? 'page infinie' : c.mode === 'long' ? 'page longue' : esc(pname(c.paper)))}</span>")] {
            if let r = html.range(of: old) { html.replaceSubrange(r, with: new) }
        }
        // Bibliothèque : mêmes titres et mêmes messages « vide » dans les 4 sections
        for (old, new) in [("`<h3>${libFolder ? 'Documents de ce dossier' : 'Documents'}</h3>` : ''}", "'' : ''}"),
                           ("${q ? 'Aucun document ne correspond.' : libFolder ? 'Ce dossier est vide. Crée un document ici, ou déplace-en un depuis son menu ⋯.' : 'Aucun document.'}", "${q ? 'Aucun document trouvé.' : libFolder ? 'Aucun document dans ce dossier.' : 'Aucun document pour l\\'instant.'}"),
                           ("isPdf ? 'Aucun PDF pour l\\'instant. Ouvre un PDF pour le lire et l\\'annoter au stylet.' : 'Aucun carnet pour l\\'instant. Crée-en un pour écrire au Pencil.'}", "isPdf ? 'Aucun PDF pour l\\'instant.' : 'Aucun carnet pour l\\'instant.'}")] {
            if let r = html.range(of: old) { html.replaceSubrange(r, with: new) }
        }
        // Carte du tableau blanc : pendant un zoom ou un déplacement, son image est seulement déplacée et agrandie ;
        // tous les traits ne sont redessinés qu'une fois le geste fini (avant : à chaque image)
        let miniOld = "if (full || moved) { const d = Math.min(2, devicePixelRatio || 1);"
        if let r = html.range(of: miniOld) {
            html.replaceSubrange(r, with: "if (!full && cv._p) { cv.style.transformOrigin = '0 0'; cv.style.transform = `translate(${(cv._p.ox - ox) * k}px,${(cv._p.oy - oy) * k}px) scale(${k / cv._p.k})`; if (moved) miniSoon(); } else if (full || moved) { cv._p = { k, ox, oy }; cv.style.transform = 'none'; const d = Math.min(2, devicePixelRatio || 1);")
        }
        let cnHook = "  async function printCarnet(){"
        if let r = html.range(of: cnHook) {
            html.replaceSubrange(r, with: "  window.__plumeCn = { active: () => (cur && data && el) ? { id: cur.id, name: cur.name || 'Carnet', kind: cur.kind === 'pdf' ? 'pdf' : 'cn', open: !el.hidden } : null, pdf: async () => { await flush(); const parts = []; lightOut = true; try { for (let i = 0; i < data.pages.length; i++) { const { w, h } = sizeOf(i), s = Math.min(2, Math.sqrt(12e6 / (w * h))), c = await pageCanvas(i, s), b = await new Promise(r => c.toBlob(r, 'image/jpeg', .88)); parts.push({ bytes: new Uint8Array(await b.arrayBuffer()), iw: c.width, ih: c.height, pw: w * .75, ph: h * .75 }); await new Promise(r => setTimeout(r, 0)); } } finally { lightOut = false; } return new Blob([makePDF(parts)], { type: 'application/pdf' }); } };\n" + cnHook)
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
