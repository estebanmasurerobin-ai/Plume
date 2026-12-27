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
        #if os(iOS)
        // Fichier choisi dans « Ouvrir depuis Fichiers » (RecentPicker)
        if path.hasPrefix("/__fichier/") {
            let data = MainActor.assumeIsolated { RecentPicker.take(url.lastPathComponent) }
            task.didReceive(HTTPURLResponse(url: url, statusCode: data == nil ? 404 : 200, httpVersion: "HTTP/1.1",
                                            headerFields: ["Content-Type": "application/octet-stream", "Cache-Control": "no-store"])!)
            task.didReceive(data ?? Data())
            task.didFinish()
            return
        }
        #endif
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
        for (old, new) in [("<span>${esc(studio.LANGS[f.lang]?.name || '')} · ${prefs.libSort === 'size' ? fmtSize(new Blob([t]).size) : `${n} ligne${n > 1 ? 's' : ''}`} · ${esc(libDate(f.updated))}</span>", "<span>${esc(libDate((prefs.libSort === 'created' && f.created) || f.updated))} · ${studio.LANGS[f.lang]?.name ? esc(studio.LANGS[f.lang].name) + ' · ' : ''}${prefs.libSort === 'size' ? fmtSize(new Blob([t]).size) : `${n} ligne${n > 1 ? 's' : ''}`}</span>"),
                           ("<span>${c.pages || 1} page${(c.pages || 1) > 1 ? 's' : ''} · ${prefs.libSort === 'size' ? fmtSize(sz(c)) : isPdf ? 'PDF' : c.mode === 'board' ? 'tableau blanc' : c.mode === 'infini' ? 'page infinie' : c.mode === 'long' ? 'page longue' : esc(pname(c.paper))} · ${esc(libDate(c.updated))}</span>", "<span>${esc(libDate((prefs.libSort === 'created' && c.created) || c.updated))} · ${c.pages || 1} page${(c.pages || 1) > 1 ? 's' : ''}${prefs.libSort === 'size' ? ' · ' + fmtSize(sz(c)) : isPdf ? '' : ' · ' + (c.mode === 'board' ? 'tableau blanc' : c.mode === 'infini' ? 'page infinie' : c.mode === 'long' ? 'page longue' : esc(pname(c.paper)))}</span>")] {
            if let r = html.range(of: old) { html.replaceSubrange(r, with: new) }
        }
        // Bibliothèque : mêmes titres et mêmes messages « vide » dans les 4 sections
        for (old, new) in [("`<h3>${libFolder ? 'Documents de ce dossier' : 'Documents'}</h3>` : ''}", "'' : ''}"),
                           ("${q ? 'Aucun document ne correspond.' : libFolder ? 'Ce dossier est vide. Crée un document ici, ou déplace-en un depuis son menu ⋯.' : 'Aucun document.'}", "${q ? 'Aucun document trouvé.' : libFolder ? 'Aucun document dans ce dossier.' : 'Aucun document pour l\\'instant.'}"),
                           ("isPdf ? 'Aucun PDF pour l\\'instant. Ouvre un PDF pour le lire et l\\'annoter au stylet.' : 'Aucun carnet pour l\\'instant. Crée-en un pour écrire au Pencil.'}", "isPdf ? 'Aucun PDF pour l\\'instant.' : 'Aucun carnet pour l\\'instant.'}")] {
            if let r = html.range(of: old) { html.replaceSubrange(r, with: new) }
        }
        // Carnet et tableau blanc fluides : on ne redessine que ce qui apparaît (avant : toute la feuille à chaque image)
        for (old, new) in [
            ("  function sharpNow(tight){ if (shRaf) return; shRaf = requestAnimationFrame(() => { shRaf = 0; sharp(tight); }); }", "  // shPan : la feuille a seulement bougé (même zoom, même contenu) ; on réutilise l'image et on ne dessine que les bandes qui arrivent\n  let shPan = false, shCost = 0, shLast = 0, bClip = null;\n  function sharpNow(tight, pan){ shPan = shRaf ? shPan && !!pan : !!pan; if (shRaf) return; shRaf = requestAnimationFrame(() => { shRaf = 0;\n    if (tight && !shPan && isBoard() && pageEls[0]) { const c = pageEls[0].querySelector('canvas.cn-sharp'); // zoom : si un dessin complet prend trop de temps, l'image est agrandie en attendant le suivant\n      if (c && c._R && c._z && c._z !== z && shCost > 4 && (performance.now() - shLast < shCost * 5 || (shCost > 12 && z / c._z < 1.7 && z / c._z > .55))) { const k = z / c._z, R = c._R; Object.assign(c.style, { left: R.x * k + 'px', top: R.y * k + 'px', width: R.w * k + 'px', height: R.h * k + 'px' }); if (sharpCovers()) return sharpNow(true); } }\n    sharp(tight); shPan = false; }); }"),
            ("else if (tight) R = viewRect(pg, isBoard() ? .12 : 0);", "else if (isBoard()) { R = viewRect(pg, .25); if (R.w * R.h * dpr() * dpr() > 16e6) R = viewRect(pg, .12); const q = dpr(); R.x = Math.round(R.x * q) / q; R.y = Math.round(R.y * q) / q; } else if (tight) { R = shPan ? viewRect(pg, .4) : null; if (!R || R.w * R.h * dpr() * dpr() > 14e6) R = viewRect(pg, 0); }"),
            ("    const W = Math.ceil(R.w * dpr()), H = Math.ceil(R.h * dpr()); if (c.width !== W", "    const oR = c._R, blit = shPan && isBoard() && oR && c._z === z && c.width === Math.ceil(R.w * dpr()) && c.height === Math.ceil(R.h * dpr()), bx = blit ? Math.round((R.x - oR.x) * dpr()) : 0, by = blit ? Math.round((R.y - oR.y) * dpr()) : 0;\n    const W = Math.ceil(R.w * dpr()), H = Math.ceil(R.h * dpr()); if (c.width !== W"),
            ("    const T = pg._pdfT; curTile = T || null;\n", "    if (blit && Math.abs(bx) < W && Math.abs(by) < H) { const x = c.getContext('2d'); x.setTransform(1, 0, 0, 1, 0, 0); x.globalAlpha = 1; x.globalCompositeOperation = 'copy'; x.drawImage(c, -bx, -by); x.globalCompositeOperation = 'source-over';\n      const st = []; if (by) st.push([0, by > 0 ? H - by : 0, W, Math.abs(by)]); if (bx) st.push([bx > 0 ? W - bx : 0, 0, Math.abs(bx), H]);\n      for (const r of st) { x.save(); x.setTransform(1, 0, 0, 1, 0, 0); x.beginPath(); x.rect(...r); x.clip(); bClip = r; try { paintBoard(x, i, full, false, R.x / z, R.y / z); } finally { bClip = null; x.restore(); } }\n      return; }\n    const T = pg._pdfT, t0 = performance.now(); curTile = T || null;\n"),
            ("    paint(c.getContext('2d'), i, full, false, R.x / z, R.y / z); curTile = null;\n", "    paint(c.getContext('2d'), i, full, false, R.x / z, R.y / z); curTile = null; shLast = performance.now(); shCost = shLast - t0;\n"),
            ("    ctx.setTransform(s, 0, 0, s, -ox * s, -oy * s); const x1 = ox + cw / s, y1 = oy + ch / s;\n    const order", "    ctx.setTransform(s, 0, 0, s, -ox * s, -oy * s); if (bClip) { ox += bClip[0] / s; oy += bClip[1] / s; } const x1 = ox + (bClip ? bClip[2] : cw) / s, y1 = oy + (bClip ? bClip[3] : ch) / s;\n    const order"),
            ("    if (it.t === 'ink') for (let k = 0; k < it.p.length; k += 3) add(it.p[k], it.p[k + 1], it.w / 2);\n", "    if (it.t === 'ink') { const c0 = bbC1.get(it.p), n = it.p.length; if (c0 && c0.n === n && c0.w === it.w && c0.a === it.p[0] && c0.z === it.p[n - 2]) return { ...c0.v }; for (let k = 0; k < n; k += 3) add(it.p[k], it.p[k + 1], it.w / 2); const v = { x: x0, y: y0, w: x1 - x0, h: y1 - y0 }; bbC1.set(it.p, { n, w: it.w, a: it.p[0], z: it.p[n - 2], v }); return { ...v }; }\n"),
            ("  function bbox(it){\n    let x0", "  const bbC1 = new WeakMap();\n  function bbox(it){\n    let x0"),
            ("sizePage(0); if (!sharpCovers()) sharpNow(true); sharpSoon(); return; } // tableau blanc : sans bord", "sizePage(0); if (!sharpCovers()) sharpNow(true, true); clearTimeout(shT); shT = setTimeout(() => { const c = pageEls[0] && pageEls[0].querySelector('canvas.cn-sharp'); if (c && c._z !== z) sharp(); else sharpNow(true, true); }, 160); return; } // tableau blanc : sans bord"),
            ("pnum(); stretch(); if (!sharpCovers()) sharpNow(true); sharpSoon();", "pnum(); stretch(); if (!sharpCovers()) sharpNow(true, true); sharpSoon();"),
        ] {
            if let r = html.range(of: old) { html.replaceSubrange(r, with: new) }
        }
        // Barre latérale de la bibliothèque (iPad, Mac) : la page donne ses sections et ses dossiers à l'app
        for (old, new) in [
            ("$('#lib-title').addEventListener('click', e => { const g = ", "window.__plumeLibNav = { mixed: libMixed, as: (k, f) => { const k0 = libKind; libKind = k; try { return f(); } finally { libKind = k0; } }, prefs: () => prefs, size: (k, id) => k === 'docs' ? (renderLibrary.cache?.get(id)?.sz || 0) : k === 'code' ? new Blob([store.get('plume-code:' + id) || '']).size : (cnList().find(c => c.id === id)?.size || cnSize.get(id) || 0), kind: () => libKind, folder: () => libFolder, folders: () => folders, go: id => { libFolder = id || null; libQ.value = ''; renderLibrary(); libBody.scrollTop = 0; }, files: (k = libKind) => (k === 'docs' ? docs.map(d => ({ id: d.id, name: d.title, folder: folderOf(d.folder) ? d.folder : null, u: d.updated, c: d.created })) : k === 'code' ? codeList().map(c => ({ id: c.id, name: c.name, folder: folderOf(c.folder) ? c.folder : null, u: c.updated, c: c.created })) : cnList().filter(c => (c.kind === 'pdf') === (k === 'pdf')).map(c => ({ id: c.id, name: c.name, folder: folderOf(c.folder) ? c.folder : null, u: c.updated, c: c.created }))), open: (id, k = libKind) => { closeLibrary(); if (k === 'code') studio.openFile(id); else if (k === 'docs') openDoc(id); else carnet.openCarnet(id); }, count: (k, f) => { const l = k === 'docs' ? docs : k === 'code' ? codeList() : cnList().filter(c => (c.kind === 'pdf') === (k === 'pdf')); if (!f) return l.length; const under = new Set([f]); let n = -1; while (n !== under.size) { n = under.size; folders.forEach(x => { if (under.has(x.parent)) under.add(x.id); }); } return l.filter(x => under.has(x.folder)).length; } };\n$('#lib-title').addEventListener('click', e => { const g = "),
            ("try { applyCovers(); } catch(e) {} libSelPaint(); }", "try { applyCovers(); } catch(e) {} libSelPaint(); window.__plumeLibDrawn?.(); }")
        ] {
            if let r = html.range(of: old) { html.replaceSubrange(r, with: new) }
        }
        // Dossier ouvert : PDF, documents, code et carnets ensemble (dessin dans plume-bridge.js, __plumeLibDraw)
        for (old, new) in [
            ("const LIB_SORTS = [", "// Dossier ouvert (hors recherche) : il montre tous ses fichiers, avec son propre tri\nfunction libMixed(){ return !!(libFolder && folderOf(libFolder) && !libQ.value.trim()); }\nconst LIB_SORTS = ["),
            ("const sortLabel = k => k === 'words' ?", "const sortLabel = k => k === 'kind' ? 'Catégorie' : k === 'words' ?"),
            ("'list' : 'grid'; renderLibrary0(); try", "'list' : 'grid'; (window.__plumeLibDraw || (f => f()))(renderLibrary0); try"),
            ("const cur = prefs.libSort || 'updated', view =", "const cur = libMixed() ? prefs.libSortIn || 'kind' : prefs.libSort || 'updated', view ="),
            ("<div class=\"mh\">Trier par</div>${LIB_SORTS.map(", "<div class=\"mh\">Trier par</div>${(libMixed() ? [['kind'], ...LIB_SORTS.filter(x => x[0] !== 'words')] : LIB_SORTS).map("),
            ("setPref('libSort', so.dataset.s); libViewSwap();", "setPref(libMixed() ? 'libSortIn' : 'libSort', so.dataset.s); libViewSwap();"),
            ("  if (libKind !== 'code') return;\n", "  if (libKind !== 'code' && !e.target.closest('[data-code-open],[data-code-more]')) return;\n"),
            ("  if (libKind !== 'carnets' && libKind !== 'pdf') return;\n", "  if (libKind !== 'carnets' && libKind !== 'pdf' && !e.target.closest('[data-copen],[data-cmore]')) return;\n"),
            ("function selApply(ids, how, to){\n", "// Sélection mélangée : chaque catégorie s'occupe de ses propres fichiers\nfunction selApply(ids, how, to){ const N = window.__plumeLibNav; for (const k of ['pdf', 'docs', 'code', 'carnets']) { const own = new Set(N.files(k).map(f => f.id)), l = ids.filter(id => own.has(id)); if (l.length) N.as(k, () => selApplyKind(l, how, to)); } }\nfunction selApplyKind(ids, how, to){\n"),
            ("const soft = libKind === 'docs';", "const soft = ids.every(id => docs.some(d => d.id === id)), part = !soft && ids.some(id => docs.some(d => d.id === id));"),
            (": 'Cette suppression est définitive.'}</p>\n      <button class=\"mi danger\" data-ok>Supprimer ${n} élément", ": part ? 'Seuls les documents pourront être récupérés dans « Supprimés récemment ». Le reste est supprimé définitivement.' : 'Cette suppression est définitive.'}</p>\n      <button class=\"mi danger\" data-ok>Supprimer ${n} élément")
        ] {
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
