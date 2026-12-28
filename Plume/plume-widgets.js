/* Plume — widgets (Mac, iPad, iPhone).
   1. Donne à l'app la liste des derniers fichiers ouverts ou modifiés, toutes sections confondues
      (message plumeWidget { op: "files", files: [{ id, kind, name, t, folder }] }) ; l'app la passe aux widgets.
   2. Exécute ce qu'un toucher dans un widget demande : window.__plumeWidgetDo({ op, k, id, mode })
        op "open"    : ouvre ce fichier précis (k = pdf | docs | code | carnets)
        op "new"     : nouveau carnet (mode pages | infini | board), document, code ou PDF
        op "library" : montre la section k de la bibliothèque
      Au lancement (app fermée), la demande attend que la page soit prête. */
(() => {
  const H = window.webkit && window.webkit.messageHandlers;
  if (!H || !H.plumeWidget) return;
  const KINDS = ['pdf', 'docs', 'code', 'carnets'];
  const post = m => { try { H.plumeWidget.postMessage(m); } catch (e) {} };

  // ---------- page prête ? ----------
  const ready = () => document.readyState === 'complete' && window.__plumeLibNav && window.plumeCarnet && window.plumeStudio &&
    typeof showLibraryOf === 'function' && typeof closeLibrary === 'function';
  let isReady = false, queue = [];
  window.__plumeWidgetDo = a => { if (isReady) run(a, 0); else queue.push(a); };
  const waitReady = () => {
    if (!ready()) { setTimeout(waitReady, 120); return; }
    // la page finit de se ranger au lancement (dernier document, bibliothèque…) : on passe juste après
    setTimeout(() => { isReady = true; const q = queue; queue = []; q.forEach(a => run(a, 0)); post({ op: 'ready' }); tick(true); }, 350);
  };
  if (document.readyState === 'complete') waitReady(); else addEventListener('load', waitReady);

  // ---------- ce qui est ouvert maintenant ----------
  const ls = k => { try { return localStorage.getItem(k); } catch (e) { return null; } };
  function current() {
    try {
      const cn = window.plumeCarnet;
      if (cn.isOpen()) { const id = ls('plume-cn-last'); return id ? cn.kind() + ':' + id : null; }
      const st = document.getElementById('studio');
      if (st && !st.hidden) { const id = ls('plume-code-cur'); return id ? 'code:' + id : null; }
      const lib = document.getElementById('library');
      if (lib && !lib.hidden) return null;
      const a = (typeof activeId !== 'undefined' && activeId) || ls('plume-active');
      return a ? 'docs:' + a : null;
    } catch (e) { return null; }
  }

  // ---------- un toucher dans un widget ----------
  function run(a, tries) {
    try {
      const k = KINDS.includes(a.k) ? a.k : 'docs', nav = window.__plumeLibNav;
      if (a.op === 'library') { showLibraryOf(k); return; }
      if (a.op === 'open') {
        if (!nav.files(k).some(f => f.id === a.id)) { showLibraryOf(k); return; }   // fichier supprimé entre-temps
        if (current() === k + ':' + a.id) return;                                   // déjà devant
        showLibraryOf(k);              // comme un toucher dans la bibliothèque : ferme le carnet ou le code en cours
        nav.open(a.id, k);
        // au lancement, la page peut encore rouvrir son dernier fichier par-dessus : on vérifie une fois
        if (tries < 1) setTimeout(() => { if (current() !== k + ':' + a.id) run(a, tries + 1); }, 1200);
        return;
      }
      if (a.op === 'new') {
        const cn = window.plumeCarnet;
        if (k === 'carnets') {
          const mode = ['pages', 'infini', 'board'].includes(a.mode) ? a.mode : 'pages';
          showLibraryOf('carnets'); closeLibrary();
          const id = cn.create('Carnet', mode === 'board' ? 'carreaux' : 'seyes', mode);
          if (typeof id === 'string') cn.openCarnet(id);
        } else if (k === 'pdf') {
          showLibraryOf('pdf'); closeLibrary();
          const id = cn.create('PDF sans titre', 'blanc', 'pages');
          if (typeof id === 'string') { if (typeof cnUpd === 'function') cnUpd(id, m => { m.kind = 'pdf'; }); setTimeout(() => cn.openCarnet(id), 120); }
        } else if (k === 'code') {
          showLibraryOf('code'); closeLibrary();
          const st = window.plumeStudio, id = st.createFile('python', 'sans titre');
          st.openFile(id);
        } else {
          showLibraryOf('docs'); closeLibrary();
          if (typeof newDoc === 'function') newDoc();
        }
        setTimeout(() => tick(true), 400);
      }
    } catch (e) { try { showLibraryOf(KINDS.includes(a.k) ? a.k : 'docs'); } catch (e2) {} }
  }

  // ---------- liste des fichiers récents pour les widgets ----------
  const OK = 'plume-widget-opened';
  let opened = {}; try { opened = JSON.parse(ls(OK) || '{}') || {}; } catch (e) {}
  let lastCur = null, sent = '', downAt = 0;
  // pendant un trait ou un geste, on ne calcule rien (fluidité du stylet)
  const o = { capture: true, passive: true };
  addEventListener('pointerdown', () => { downAt = Date.now(); }, o);
  addEventListener('pointerup', () => { downAt = 0; }, o);
  addEventListener('pointercancel', () => { downAt = 0; }, o);
  const busy = () => downAt && Date.now() - downAt < 8000;

  function tick(force) {
    if (!isReady || (!force && (document.hidden || busy()))) return;
    try {
      const c = current();
      if (c && c !== lastCur) {
        opened[c] = Date.now();
        const keys = Object.keys(opened);
        if (keys.length > 300) keys.sort((x, y) => opened[x] - opened[y]).slice(0, keys.length - 300).forEach(x => delete opened[x]);
        try { localStorage.setItem(OK, JSON.stringify(opened)); } catch (e) {}
      }
      lastCur = c;
      const nav = window.__plumeLibNav, names = new Map((nav.folders() || []).map(f => [f.id, f.name]));
      const all = [];
      for (const k of KINDS) for (const f of nav.files(k)) {
        const t = Math.max(+f.u || 0, +f.c || 0, opened[k + ':' + f.id] || 0);
        all.push({ id: f.id, kind: k, name: String(f.name || 'Sans titre').slice(0, 120), t, folder: f.folder ? names.get(f.folder) || null : null });
      }
      all.sort((x, y) => y.t - x.t);
      const files = all.slice(0, 40), s = JSON.stringify(files);
      if (s !== sent) { sent = s; post({ op: 'files', files }); }
    } catch (e) {}
  }
  setInterval(() => tick(false), 3000);
  document.addEventListener('visibilitychange', () => { if (document.hidden) tick(true); });
  addEventListener('pagehide', () => tick(true));
})();
