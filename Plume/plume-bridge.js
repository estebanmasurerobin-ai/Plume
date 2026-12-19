/* Plume — pont entre la page et l'app native (injecté avant la page).
   Donne à la page ce que claude.ai lui donnait (window.claude.use) et ce que seule l'app sait faire. */
(() => {
  'use strict';
  if (window.__plumeNative) return;
  const H = window.webkit && window.webkit.messageHandlers;
  if (!H || !H.plumeSave) return;

  const isMac = /Macintosh/.test(navigator.userAgent) && !('ontouchend' in document);
  window.plumeApp = { native: true, platform: isMac ? 'mac' : 'ios' };
  // La page peut ne pas encore avoir de <html> au tout début : on (re)marque à DOMContentLoaded.
  const APP_CSS = `html.plume-mac{--app-sat:20px}
html.plume-mac.plume-fs{--app-sat:0px}
html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q) :is(#studio > .st-bar,#carnet > .cn-bar:not(.cn-dock)){background:transparent!important;-webkit-backdrop-filter:none!important;backdrop-filter:none!important;box-shadow:none!important}
html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q) :is(#carnet,#studio) .tb[data-pdiv]{position:relative}
html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q) :is(#carnet,#studio) .tb[data-pdiv]::after{content:""!important;display:block!important;position:absolute!important;left:calc(-.5px - var(--pdg,0px))!important;top:30%!important;bottom:30%!important;width:1px!important;border-radius:1px!important;background:rgba(60,60,67,.2)!important;pointer-events:none!important;opacity:1!important}
@media (prefers-color-scheme: dark){html.plume-app:not([data-theme="light"]):not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q) :is(#carnet,#studio) .tb[data-pdiv]::after{background:rgba(235,235,245,.2)!important}}
html.plume-app[data-theme="dark"]:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q) :is(#carnet,#studio) .tb[data-pdiv]::after{background:rgba(235,235,245,.2)!important}
html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q) :is(#carnet,#studio) .tb[data-div]::before{display:none!important}
html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q) .tb.swatched{padding-bottom:6px!important}
html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q) .tb.swatched > .bar-sw{position:absolute!important;left:50%!important;top:calc(50% + 8.5px)!important;width:20px!important;height:4px!important;margin:0 0 0 -10px!important;border-radius:2px!important;transform:none!important}
html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q) #carnet :is(.cn-q.cn-qph,.cn-quick.cn-qoff,.cn-stg.cn-off,.cn-row2 > [style*="visibility: hidden"],.cn-row2 [style*="visibility: hidden"]){display:none!important}
html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q) .spark{display:inline-block!important;width:1em!important;height:1em!important;line-height:1em!important;vertical-align:-.14em!important;overflow:hidden!important;color:transparent!important;-webkit-text-fill-color:transparent!important;-webkit-mask:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'%3E%3Cpath d='M12 1.5C12.7 8 16 11.3 22.5 12C16 12.7 12.7 16 12 22.5C11.3 16 8 12.7 1.5 12C8 11.3 11.3 8 12 1.5Z'/%3E%3C/svg%3E") center/contain no-repeat!important;mask:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'%3E%3Cpath d='M12 1.5C12.7 8 16 11.3 22.5 12C16 12.7 12.7 16 12 22.5C11.3 16 8 12.7 1.5 12C8 11.3 11.3 8 12 1.5Z'/%3E%3C/svg%3E") center/contain no-repeat!important;background:var(--ai-grad)!important;-webkit-background-clip:border-box!important;background-clip:border-box!important;text-indent:-99em!important}
html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q) .spark.cool{background:var(--ai-cool)!important}
html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q) :is(#ai-btn,#cn-ai,#st-ai,.cell-ai) .spark{background:var(--fg)!important;vertical-align:middle!important;margin:0!important;font-size:17px!important}
html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q) :is(#ai-btn,#cn-ai,#st-ai,.cell-ai):is([aria-expanded=true],:active) .spark{background:var(--ai-grad)!important}
html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q) :is(#ai-btn,#cn-ai,#st-ai,.cell-ai){align-items:center!important;justify-content:center!important}
html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q) :is(header.bar,.cn-bar,.st-bar) :is(.tb-group,.cn-t1)[hidden],html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q) :is(header.bar,.cn-bar,.st-bar) :is(.tb-group,.cn-t1):empty{display:none!important}
html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r) :is(body > header.bar,#studio > .st-bar,#carnet > .cn-bar:not(.cn-dock)){box-shadow:none!important}
html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r) #carnet #cn-zoom{width:auto!important;min-width:64px!important;padding:0 12px!important;white-space:nowrap!important;border-radius:999px!important;flex:0 0 auto!important;overflow:visible!important}
@media (prefers-color-scheme: dark){html.plume-app:not([data-theme="light"]):not(#z):not(#y){--bg:#000000;--panel:#1c1c1e;--hover:#1c1c1e;--press:#2c2c2e;--line:#2c2c2e}}
html.plume-app[data-theme="dark"]:not(#z):not(#y){--bg:#000000;--panel:#1c1c1e;--hover:#1c1c1e;--press:#2c2c2e;--line:#2c2c2e}
html.plume-app #status-band{background:linear-gradient(to bottom,var(--bg) 0%,color-mix(in srgb,var(--bg) 70%,transparent) 55%,transparent 100%)!important;box-shadow:none!important;pointer-events:none!important}
html.plume-app #status-band,html.plume-app body.lib-open #status-band,html.plume-app body:has(#carnet:not([hidden])) #status-band,html.plume-app body:has(#studio:not([hidden])) #status-band{display:none!important}
html.plume-app:not(.plume-mac):not(#z) .library .lib-kinds.tabbar-ios,
html.plume-app:not(.plume-mac):not(#z) .library .lib-selbar{bottom:max(22px,calc(env(safe-area-inset-bottom,0px) - 10px))!important}
/* Carnets, PDF et Code : le fond de la section va jusqu'aux bords de l'écran (sous l'heure et la barre d'accueil).
   La barre du haut descend sous l'heure par une bordure transparente (sa teinte la remplit), donc sa hauteur
   mesurée (--sbar-h) compte déjà l'encoche et le contenu se place dessous tout seul. */
html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r) :is(#carnet,#studio){padding-top:0!important;padding-bottom:0!important}
html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r) :is(#carnet > .cn-bar){border-top:var(--app-sat,env(safe-area-inset-top,0px)) solid transparent!important}
html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r) #carnet.sec-barless .cn-pages{padding-top:calc(28px + var(--app-sat,env(safe-area-inset-top,0px)))!important}
html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r) #studio > .st-main{padding-bottom:calc(4px + env(safe-area-inset-bottom,0px))!important}
@media (min-width:601px){
  html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r) #studio > .st-bar{border-top:var(--app-sat,env(safe-area-inset-top,0px)) solid transparent!important}
}
@media (max-width:600px){
  html.plume-app .meta #ai-btn{display:inline-flex!important}
  html.plume-app:not(#z):not(#y):not(#x) #carnet .cn-pnum{bottom:calc(18px + env(safe-area-inset-bottom,0px))!important}
}`;
  const mark = () => {
    const root = document.documentElement; if (!root) return;
    // no-ai : le menu ⋯ de l'iPhone ne répète pas l'IA, puisque son bouton ✦ est dans la barre (voir placeAI).
    root.classList.add('plume-app', 'no-ai'); if (isMac) root.classList.add('plume-mac');
    if (!document.getElementById('plume-app-css')) {
      const css = document.createElement('style'); css.id = 'plume-app-css'; css.textContent = APP_CSS;
      (document.head || root).appendChild(css);
    }
  };
  mark();
  /* ---------- Mac : glisser à deux doigts vers le côté (trackpad) dans la bibliothèque change de section.
     La liste suit les doigts ; relâchée après un quart de largeur (ou d'un coup sec) elle passe à la section voisine,
     sinon elle revient en place. Un geste = une section au plus. ---------- */
  if (isMac) {
    const ORD = ['pdf', 'docs', 'code', 'carnets'];
    let axis = null, x = 0, idle = 0, done = false, last = 0, v = 0, native = 0;
    const body = () => document.getElementById('lib-body');
    const secIdx = () => { const s = document.documentElement.dataset.section; return ORD.indexOf(s === 'documents' ? 'docs' : s); };
    const scrollsX = el => { for (let e = el; e && e !== document.body; e = e.parentElement) { if (e.scrollWidth > e.clientWidth + 2 && /auto|scroll/.test(getComputedStyle(e).overflowX)) return true; } return false; };
    const put = (tx, anim) => { const b = body(); if (!b) return; b.style.transition = anim ? 'transform .32s cubic-bezier(.2,.8,.2,1), opacity .32s' : 'none'; b.style.transform = tx ? `translateX(${tx}px)` : ''; b.style.opacity = tx ? String(Math.max(.35, 1 - Math.abs(tx) / (innerWidth * .9))) : ''; };
    const go = dir => {
      const i = secIdx(), j = i + dir; done = true;
      const btn = j >= 0 && j < ORD.length && [...document.querySelectorAll(`.library [data-kind="${ORD[j]}"]`)].find(e => !e.closest('.lgr') && e.offsetWidth > 0);
      if (!btn) { put(0, true); return; }
      const w = innerWidth;
      put(-dir * w * .35, true);
      setTimeout(() => { btn.click(); put(dir * w * .35, false); requestAnimationFrame(() => requestAnimationFrame(() => put(0, true))); }, 170);
    };
    const end = () => {
      if (axis === 'x' && !done) {
        const w = innerWidth;
        if (Math.abs(x) > w * .22 || (Math.abs(v) > 1.2 && Math.abs(x) > 40)) go(x < 0 ? 1 : -1); else put(0, true);
      }
      axis = null; x = 0; v = 0; last = 0; done = false;
    };
    addEventListener('wheel', e => {
      const lib = document.getElementById('library') || document.querySelector('.library');
      if (!lib || lib.hidden || !document.body.classList.contains('lib-open') || lib.classList.contains('lib-selecting') || e.ctrlKey) return;
      if (performance.now() - native < 1500) return; // geste déjà suivi par le Mac
      clearTimeout(idle); idle = setTimeout(end, 140);
      if (axis === null) {
        if (Math.abs(e.deltaX) < 1 && Math.abs(e.deltaY) < 1) return;
        axis = Math.abs(e.deltaX) > Math.abs(e.deltaY) && !(e.target.closest && (e.target.closest('input,textarea,.pop') || scrollsX(e.target))) ? 'x' : 'y';
      }
      if (axis !== 'x' || done) return;
      const now = performance.now(), i = secIdx();
      x -= e.deltaX;
      const edge = (x > 0 && i <= 0) || (x < 0 && i >= ORD.length - 1);
      const shown = edge ? Math.sign(x) * 60 * (1 - Math.exp(-Math.abs(x) / 120)) : x; // bord : élastique
      if (last) v = v * .6 + (-e.deltaX / Math.max(8, now - last)) * .4;
      last = now;
      put(shown, false);
      if (!edge && Math.abs(x) > innerWidth * .4) go(x < 0 ? 1 : -1);
    }, { passive: true });
    // Suivi natif du Mac (PlumeMacWebView.trackSwipeEvent) : AppKit donne la position du geste de -1 à 1,
    // avec l'élan et l'animation du système. La page ne fait que suivre.
    window.__plumeSwipe = (a, ph, complete) => {
      native = performance.now();
      const w = innerWidth;
      if (!complete) { put(a * w * .5, false); return; }
      if (Math.abs(a) > .5) {
        const dir = a > 0 ? -1 : 1, j = secIdx() + dir;
        const btn = j >= 0 && j < ORD.length && [...document.querySelectorAll(`.library [data-kind="${ORD[j]}"]`)].find(e => !e.closest('.lgr') && e.offsetWidth > 0);
        if (btn) { btn.click(); put(dir * w * .5, false); requestAnimationFrame(() => requestAnimationFrame(() => put(0, true))); return; }
      }
      put(0, true);
    };
    // Dire au Mac quand la bibliothèque est ouverte et quelles sections voisines existent
    let sent = '';
    const tell = () => {
      const open = document.body && document.body.classList.contains('lib-open') && !document.querySelector('.library.lib-selecting'), i = secIdx();
      const st = JSON.stringify({ open: !!open, prev: i > 0, next: i >= 0 && i < ORD.length - 1 });
      if (st !== sent && H.plumeLib) { sent = st; H.plumeLib.postMessage(JSON.parse(st)); }
    };
    const watch = () => { const mo = new MutationObserver(tell); mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-section'] }); mo.observe(document.body, { attributes: true, attributeFilter: ['class'] }); const l = document.querySelector('.library'); if (l) mo.observe(l, { attributes: true, attributeFilter: ['class', 'hidden'] }); tell(); };
    document.body ? watch() : document.addEventListener('DOMContentLoaded', watch);
  }
  /* ---------- Carnets, PDF et Code : petits traits verticaux entre les boutons d'une même bulle, comme dans Documents ---------- */
  (() => {
    let raf = 0;
    const vis = b => !b.hidden && b.offsetWidth > 0 && getComputedStyle(b).visibility !== 'hidden';
    const paint = () => {
      raf = 0;
      document.querySelectorAll('#carnet .cn-bar, #studio .st-bar').forEach(bar => {
        bar.querySelectorAll('.tb').forEach(b => {
          let p = b.previousElementSibling, prev = null;
          while (p) { if (p.matches('.tb') && vis(p)) { prev = p; break; } p = p.previousElementSibling; }
          const want = !!prev && vis(b);
          if (want !== b.hasAttribute('data-pdiv')) want ? b.setAttribute('data-pdiv', '') : b.removeAttribute('data-pdiv');
          if (want) { const g = (parseFloat(getComputedStyle(b.parentElement).columnGap) || 0) / 2 + 'px'; if (b.style.getPropertyValue('--pdg') !== g) b.style.setProperty('--pdg', g); }
        });
      });
    };
    const kick = () => { if (!raf) raf = requestAnimationFrame(paint); };
    const start = () => {
      const mo = new MutationObserver(ms => { if (ms.some(m => !(m.type === 'attributes' && (m.attributeName === 'data-pdiv' || (m.attributeName === 'style' && m.target.hasAttribute('data-pdiv')))))) kick(); });
      mo.observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['hidden', 'class', 'style'] });
      addEventListener('resize', kick); kick();
    };
    document.body ? start() : document.addEventListener('DOMContentLoaded', start);
  })();
  document.addEventListener('DOMContentLoaded', mark);
  /* ---------- Mac plein écran : pas de boutons de fenêtre, donc pas de marge en haut ---------- */
  if (isMac) {
    const fsMark = () => {
      const root = document.documentElement; if (!root) return;
      const fs = innerHeight >= screen.height - 2 && innerWidth >= screen.width - 2;
      if (root.classList.contains('plume-fs') !== fs) root.classList.toggle('plume-fs', fs);
    };
    fsMark(); addEventListener('resize', fsMark); document.addEventListener('DOMContentLoaded', fsMark);
    window.__plumeFullScreen = on => { const r = document.documentElement; if (r) r.classList.toggle('plume-fs', !!on); };
  }
  /* ---------- iPhone : le bouton ✦ de l'IA dans la bulle de ⋯, à droite ---------- */
  const placeAI = () => {
    const ai = document.getElementById('ai-btn');
    if (!ai) return;
    if (!ai.__home) ai.__home = { parent: ai.parentNode, next: ai.nextSibling };
    const more = document.querySelector('header.bar .meta [data-menu="doc"]');
    if (matchMedia('(max-width:600px)').matches) {
      // dans la même bulle que ⋯, juste avant lui : [ ✦ | ⋯ ] (une bulle à part écrasait la rangée d'outils en un trait vide)
      if (more && ai.nextElementSibling !== more) more.before(ai);
    } else if (ai.parentNode !== ai.__home.parent) {
      ai.__home.parent.insertBefore(ai, ai.__home.next && ai.__home.next.parentNode === ai.__home.parent ? ai.__home.next : null);
    }
  };
  const startAI = () => { placeAI(); matchMedia('(max-width:600px)').addEventListener('change', placeAI); };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => setTimeout(startAI, 0)); else startAI();

  /* ---------- « l'IA », jamais « Claude », dans l'interface ----------
     L'IA choisie (Claude, ChatGPT ou Apple Intelligence) se règle dans Réglages ; partout ailleurs
     les boutons et messages disent « l'IA » : « Demander à l'IA », « L'IA relit ton texte… ».
     Le texte écrit par l'utilisateur (document, code, carnet, champs) n'est jamais touché. */
  const SKIP = '#editor,#lib-body,.CodeMirror,[contenteditable],[data-ainame],textarea,input,.cn-scroll,#cp-ans,script,style';
  const NAMES = /\b(?:Claude|ChatGPT|Apple Intelligence)\b/;
  const iaText = t => {
    if (!NAMES.test(t)) return t;
    const r = t.replace(/\b(Claude|ChatGPT|Apple Intelligence)\b/g, '\u0000')
      .replace(/\bà \u0000/g, "à l'IA").replace(/\bde \u0000/g, "de l'IA").replace(/\bpar \u0000/g, "par l'IA")
      .replace(/^(\s*[✦]?\s*)\u0000(?=\s*(?::|$|…|\.|,))/g, '$1IA')    // libellé seul : « IA », « IA : relire… »
      .replace(/(^|[.!?…»]\s+|^\s*[✦]?\s*)\u0000/g, "$1L'IA")         // début de phrase
      .replace(/\u0000/g, "l'IA");
    return r;
  };
  const fixNode = n => {
    if (n.nodeType === 3) { const p = n.parentElement; if (p && !p.closest(SKIP) && NAMES.test(n.data)) { const v = iaText(n.data); if (v !== n.data) n.data = v; } return; }
    if (n.nodeType !== 1 || n.closest(SKIP)) return;
    for (const el of [n, ...n.querySelectorAll('[title],[aria-label],[placeholder]')]) {
      if (el !== n && el.closest(SKIP)) continue;
      for (const at of ['title', 'aria-label', 'placeholder']) { const v = el.getAttribute(at); if (v && NAMES.test(v)) { const w = iaText(v); if (w !== v) el.setAttribute(at, w); } }
    }
    if (!NAMES.test(n.textContent)) return;
    const tw = document.createTreeWalker(n, NodeFilter.SHOW_TEXT); let t; while ((t = tw.nextNode())) fixNode(t);
  };
  // L'observateur de la page remplace « Claude » par le nom de l'IA choisie : on le neutralise (il garde « Claude »),
  // et c'est la règle ci-dessus qui écrit « l'IA » avec la bonne grammaire.
  try { Object.defineProperty(window, 'plumeAIName', { configurable: true, get: () => () => 'Claude', set() {} }); } catch (e) {}
  const watchIA = () => {
    fixNode(document.body);
    new MutationObserver(ms => { for (const m of ms) { if (m.type === 'characterData') fixNode(m.target); else if (m.type === 'attributes') fixNode(m.target); else m.addedNodes.forEach(fixNode); } })
      .observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['title', 'aria-label', 'placeholder'] });
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', watchIA); else watchIA();

  /* ---------- Réponses de l'app ---------- */
  let n = 0;
  const wait = new Map();
  window.__plumeNative = {
    done(id, err) {
      const w = wait.get(id); if (!w) return; wait.delete(id);
      if (err) { const e = new Error(err); e.code = err; w.rej(e); } else w.res();
    }
  };
  const toDataURL = blob => new Promise((res, rej) => {
    const r = new FileReader(); r.onload = () => res(String(r.result)); r.onerror = rej; r.readAsDataURL(blob);
  });

  /* ---------- Dossier « Plume » dans l'app Fichiers (iPhone, iPad) ----------
     Fichiers › Sur mon iPhone/iPad › Plume, avec un dossier par section :
       Documents/ (.docx, le même export que Partager › Word), Carnets/ et PDF/ (.pdf avec les annotations),
       Code/ (le fichier tel quel : .py, .js…).
     Copie quelques secondes après la dernière modification, en fermant le carnet et en quittant l'app.
     Renommé dans Plume → renommé dans Fichiers ; supprimé dans Plume → supprimé dans Fichiers. */
  if (!isMac && H.plumeStore) {
    const MAPK = 'plume-files-map';
    const getMap = () => { try { return JSON.parse(localStorage.getItem(MAPK) || '{}') || {}; } catch (e) { return {}; } };
    const getList = k => { try { const l = JSON.parse(localStorage.getItem(k) || '[]'); return Array.isArray(l) ? l : []; } catch (e) { return []; } };
    const post = m => H.plumeStore.postMessage(m);
    const clean = t => String(t || '').replace(/[\/\\:*?"<>|\u0000-\u001f]+/g, '-').replace(/\s+/g, ' ').trim().slice(0, 120);
    const b64Text = t => { const u = new TextEncoder().encode(t); let s = ''; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return btoa(s); };
    const b64Blob = async b => { const u = await toDataURL(b); return u.slice(u.indexOf(',') + 1); };
    // Nom libre dans son dossier (deux documents du même nom → « Nom (2) »)
    const freeName = (map, key, dir, base, ext) => {
      const used = new Set(Object.entries(map).filter(([k]) => k !== key).map(([, v]) => v.n));
      base = clean(base) || 'Sans titre'; let n = `${dir}/${base}.${ext}`, k = 2;
      while (used.has(n)) n = `${dir}/${base} (${k++}).${ext}`;
      return n;
    };
    const put = (map, key, n, payload, u) => {
      post({ op: 'write', name: n, b64: payload });
      if (map[key] && map[key].n !== n) post({ op: 'delete', name: map[key].n });
      map[key] = { n, u };
    };
    // Carnets : modifiés = écrits dans la base du carnet (plumeKV « carnet:<id> »)
    const cnDirty = {}; let cnHooked = false;
    const hookKV = () => {
      const kv = window.plumeKV; if (cnHooked || !kv || typeof kv.set !== 'function') return; cnHooked = true;
      const set = kv.set;
      kv.set = function (k, v) { if (typeof k === 'string' && k.startsWith('carnet:')) cnDirty[k.slice(7)] = Date.now(); return set.apply(this, arguments); };
    };
    let busy = false, lastInput = Date.now();
    ['pointerdown', 'keydown', 'input'].forEach(t => addEventListener(t, () => { lastInput = Date.now(); }, true));
    const mirror = async (leaving) => {
      hookKV();
      if (busy) return; busy = true;
      try {
        const map = getMap(); let changed = false;
        // Version 1.3 : documents à la racine → ils passent dans Documents/
        for (const k of Object.keys(map)) if (!k.includes(':')) { post({ op: 'delete', name: map[k].n }); delete map[k]; changed = true; }

        // Ce qui a été supprimé dans Plume disparaît de Fichiers
        const docIds = new Set(window.__plumeDocx ? window.__plumeDocx.ids() : []);
        const cnList = getList('plume-carnets'), cnIds = new Set(cnList.map(c => c.id));
        const codeList = getList('plume-codes'), codeIds = new Set(codeList.map(c => c.id));
        for (const [k, v] of Object.entries(map)) {
          const [t, id] = [k.slice(0, 1), k.slice(2)];
          const gone = t === 'd' ? (window.__plumeDocx && !docIds.has(id)) : t === 'c' ? !cnIds.has(id) : t === 'k' ? !codeIds.has(id) : false;
          if (gone) { post({ op: 'delete', name: v.n }); delete map[k]; changed = true; }
        }

        // Code : le texte tel quel (léger, tous les fichiers)
        for (const f of codeList) {
          const key = 'k:' + f.id, m = map[key], u = f.updated || f.created || 1;
          const dot = (f.name || '').lastIndexOf('.'), base = dot > 0 ? f.name.slice(0, dot) : (f.name || 'sans titre'), ext = dot > 0 ? clean(f.name.slice(dot + 1)) || 'txt' : 'txt';
          const n = freeName(map, key, 'Code', base, ext);
          if (m && m.u >= u && m.n === n) continue;
          if (m && m.u >= u) { post({ op: 'move', from: m.n, name: n }); map[key] = { n, u: m.u }; changed = true; continue; }
          put(map, key, n, b64Text(localStorage.getItem('plume-code:' + f.id) || ''), u); changed = true;
        }

        // Carnets et PDF : renommés → déplacés ; le carnet ouvert (ou qu'on vient de fermer) → nouveau PDF
        for (const c of cnList) {
          const key = 'c:' + c.id, m = map[key]; if (!m) continue;
          const n = freeName(map, key, c.kind === 'pdf' ? 'PDF' : 'Carnets', c.name || 'Carnet', 'pdf');
          if (m.n !== n) { post({ op: 'move', from: m.n, name: n }); map[key] = { n, u: m.u }; changed = true; }
        }
        const C = window.__plumeCn, ca = C && C.active();
        if (ca) {
          const key = 'c:' + ca.id, m = map[key], dirty = cnDirty[ca.id] || 0;
          const quiet = leaving || !ca.open || Date.now() - lastInput > 6000;
          if ((!m || dirty > m.u) && quiet) {
            const blob = await C.pdf();
            const n = freeName(map, key, ca.kind === 'pdf' ? 'PDF' : 'Carnets', ca.name, 'pdf');
            put(map, key, n, await b64Blob(blob), Date.now()); changed = true;
          }
        }

        // Document ouvert → .docx
        const P = window.__plumeDocx, a = P && P.active();
        if (a) {
          const key = 'd:' + a.id, m = map[key];
          if (!m || !m.u || m.u < a.updated) {
            const f = P.build();
            const n = freeName(map, key, 'Documents', f && f.name ? f.name.replace(/\.docx$/i, '') : a.title, 'docx');
            const b64 = await b64Blob(f), now = P.active();
            put(map, key, n, b64, (now && now.id === a.id ? now.updated : a.updated) || Date.now()); changed = true;
          }
        }
        if (changed) localStorage.setItem(MAPK, JSON.stringify(map));
      } catch (e) { console.warn('Fichiers', e); }
      finally { busy = false; }
    };
    setInterval(() => mirror(false), 4000);
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') mirror(true); });
    addEventListener('pagehide', () => mirror(true));
  }

  /* ---------- Enregistrer : « Enregistrer dans Fichiers » (iPhone/iPad), fenêtre Enregistrer (Mac) ---------- */
  const downloads = {
    async save({ filename, data }) {
      const blob = data instanceof Blob ? data : new Blob([data]);
      const url = await toDataURL(blob);
      const id = ++n;
      const p = new Promise((res, rej) => wait.set(id, { res, rej }));
      H.plumeSave.postMessage({ id, name: filename || 'Plume', b64: url.slice(url.indexOf(',') + 1) });
      return p;
    }
  };

  /* ---------- Claude dans l'app : API Anthropic avec la clé de l'utilisateur (gardée sur cet appareil) ---------- */
  const KEY = 'plume-claude-key';
  const MODEL = 'claude-opus-5-5';
  const getKey = () => { try { return localStorage.getItem(KEY) || ''; } catch (e) { return ''; } };
  const askKey = () => {
    const k = (window.prompt('Pour utiliser Claude dans l\'app, colle ta clé API Claude (console.anthropic.com › API Keys). Elle reste sur cet appareil.') || '').trim();
    if (k) { try { localStorage.setItem(KEY, k); } catch (e) {} }
    return k;
  };
  const textOf = c => typeof c === 'string' ? c : Array.isArray(c) ? c.map(x => (x && x.text) || '').join('\n') : String(c || '');

  async function claudeSample(input, o = {}) {
    const key = getKey() || askKey();
    if (!key) throw new Error('Ajoute ta clé API Claude pour utiliser Claude dans l\'app.');
    const arr = Array.isArray(input) ? input : [{ role: 'user', content: String(input) }];
    const system = arr.filter(m => m.role === 'system').map(m => textOf(m.content)).join('\n\n');
    const messages = arr.filter(m => m.role !== 'system')
      .map(m => ({ role: m.role === 'assistant' ? 'assistant' : 'user', content: textOf(m.content) }));
    if (o.images && o.images.length && messages.length) {
      const last = messages[messages.length - 1], parts = [];
      for (const im of o.images) {
        const url = typeof im === 'string' ? im : await toDataURL(im);
        const m = /^data:(image\/(?:png|jpeg|gif|webp));base64,(.*)$/.exec(url);
        if (m) parts.push({ type: 'image', source: { type: 'base64', media_type: m[1], data: m[2] } });
      }
      parts.push({ type: 'text', text: last.content });
      last.content = parts;
    }
    const body = {
      model: MODEL, max_tokens: 64000, stream: true, messages,
      output_config: { effort: 'medium' },
      fallbacks: 'default'
    };
    const sys = [system, o.json ? 'Réponds uniquement avec un objet JSON valide, sans texte autour.' : ''].filter(Boolean).join('\n\n');
    if (sys) body.system = sys;

    const r = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST', signal: o.signal,
      headers: {
        'content-type': 'application/json',
        'x-api-key': key,
        'anthropic-version': '2023-06-01',
        'anthropic-beta': 'server-side-fallback-2026-07-01',
        'anthropic-dangerous-direct-browser-access': 'true'
      },
      body: JSON.stringify(body)
    });
    if (!r.ok) {
      let m = ''; try { m = (await r.json()).error?.message || ''; } catch (e) {}
      if (r.status === 401) { try { localStorage.removeItem(KEY); } catch (e) {} throw new Error('Clé Claude refusée : Plume te la redemandera.'); }
      throw new Error(r.status === 429 ? 'Claude : limite atteinte, réessaie dans un instant.' : 'Claude : ' + (m || 'erreur ' + r.status));
    }
    const rd = r.body.getReader(), dec = new TextDecoder();
    let buf = '', text = '', stop = null;
    for (;;) {
      const { done, value } = await rd.read(); if (done) break;
      buf += dec.decode(value, { stream: true });
      const lines = buf.split('\n'); buf = lines.pop();
      for (const l of lines) {
        if (!l.startsWith('data:')) continue;
        let ev; try { ev = JSON.parse(l.slice(5).trim()); } catch (e) { continue; }
        if (ev.type === 'content_block_delta' && ev.delta && ev.delta.type === 'text_delta') {
          text += ev.delta.text; if (o.onText) o.onText({ text });
        } else if (ev.type === 'message_delta' && ev.delta) stop = ev.delta.stop_reason || stop;
        else if (ev.type === 'error') throw new Error('Claude : ' + (ev.error?.message || 'erreur'));
      }
    }
    if (stop === 'refusal' && !text) throw new Error('Claude a refusé cette demande.');
    return { text };
  }
  const parseJSON = t => { const m = String(t || '').match(/\{[\s\S]*\}|\[[\s\S]*\]/); return JSON.parse(m ? m[0] : t); };
  const sample = (p, o) => claudeSample(p, o);
  sample.json = async (p, o = {}) => parseJSON((await claudeSample(p, { ...o, json: true })).text);
  sample.limits = async () => ({ images: true });

  /* ---------- Synchro entre appareils par un dossier iCloud Drive ----------
     La synchro de Plume (plumeSync, dans la page) parle à une « base » de documents. Ici, cette base est un
     dossier choisi par l'utilisateur (le même sur iPhone, iPad et Mac, par exemple iCloud Drive › Plume) :
     un document = un fichier JSON dans « Données Plume/ ». L'app native lit et écrit ces fichiers (SyncFolder.swift)
     et renvoie ce que les autres appareils ont changé. */
  const FS = { name: undefined, waiters: [], subs: new Set() };
  window.__plumeFS = {
    folder(name) {
      FS.name = name || null; FS.waiters.splice(0).forEach(r => r(FS.name));
      paintSyncUI();
      if (FS.name) setTimeout(() => dispatchEvent(new Event('focus')), 300); // la synchro de la page démarre (heal → start)
    },
    changes(list, initial) {
      const snap = {
        docChanges: () => list.map(c => ({ type: c.t, doc: { id: c.id, data: () => c.d } })),
        metadata: { fromCache: false }
      };
      FS.subs.forEach(s => { try { s(snap); } catch (e) { console.warn('synchro', e); } });
    }
  };
  const folderName = () => FS.name !== undefined ? Promise.resolve(FS.name)
    : new Promise(r => { FS.waiters.push(r); H.plumeFS.postMessage({ op: 'status' }); });
  const fsDB = {
    collection: () => ({
      doc: id => ({
        set: async obj => { H.plumeFS.postMessage({ op: 'set', id, v: JSON.stringify(obj) }); },
        delete: async () => { H.plumeFS.postMessage({ op: 'del', id }); }
      }),
      onSnapshot(cb) { FS.subs.add(cb); H.plumeFS.postMessage({ op: 'start' }); return () => FS.subs.delete(cb); }
    })
  };
  const fsUser = { id: async () => 'plume' };
  // Réglages › Synchronisation : bouton pour choisir le dossier, texte clair à la place de « ouvre Plume dans Claude »
  function paintSyncUI() {
    if (!document.body) return;
    document.querySelectorAll('.mh').forEach(h => {
      if (h.textContent.trim() !== 'Synchronisation') return;
      const line = h.nextElementSibling; if (!line || !line.classList.contains('look-sync')) return;
      const off = FS.name ? 'Connexion au dossier…' : 'Désactivée : choisis un dossier iCloud Drive, le même sur l’iPhone, l’iPad et le Mac.';
      if (/^Désactivée ici/.test(line.textContent) && line.textContent !== off) line.textContent = off;
      let b = line.nextElementSibling;
      if (!b || !b.classList.contains('plume-fs-btn')) {
        b = document.createElement('button'); b.className = 'mi plume-fs-btn'; b.type = 'button';
        b.addEventListener('click', e => { e.stopPropagation(); H.plumeFS.postMessage({ op: 'pick' }); });
        line.after(b);
      }
      const t = FS.name ? `Dossier : ${FS.name} · Changer…` : 'Choisir le dossier de synchro…';
      if (b.textContent !== t) b.textContent = t;
    });
  }
  const watchSyncUI = () => { new MutationObserver(() => paintSyncUI()).observe(document.body, { childList: true, subtree: true }); };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', watchSyncUI); else watchSyncUI();

  /* Les autres capacités de claude.ai (dictée…) n'existent pas ici : null = désactivé proprement. */
  window.claude = {
    use: async name => name === 'downloads' ? downloads : name === 'sample' ? sample
      : name === 'user' ? (H.plumeFS ? fsUser : null)
      : name === 'db' ? (H.plumeFS && await folderName() ? fsDB : null)
      : null
  };

  /* ---------- Impression système ---------- */
  window.print = () => H.plumePrint.postMessage({});

  /* ---------- Couleur du haut de la page → zones autour (heure, batterie, barre de titre du Mac) ----------
     On empile les fonds (semi-transparents compris) de ce qui est affiché tout en haut, au milieu,
     par-dessus la couleur de fond --bg : c'est la couleur que l'œil voit juste sous la barre de titre. */
  let last = '', probe = null;
  const parse = c => { const m = /rgba?\(([^)]+)\)/.exec(c || ''); if (!m) return null;
    const v = m[1].split(/[\s,\/]+/).filter(Boolean).map(Number); return { r: v[0], g: v[1], b: v[2], a: v.length > 3 ? v[3] : 1 }; };
  const topColor = () => {
    if (!probe) {
      probe = document.createElement('div');
      probe.setAttribute('aria-hidden', 'true');
      probe.style.cssText = 'position:fixed;width:0;height:0;pointer-events:none;visibility:hidden;background:var(--bg,Canvas)';
      document.body.appendChild(probe);
    }
    let base = parse(getComputedStyle(probe).backgroundColor) || { r: 255, g: 255, b: 255, a: 1 };
    const stack = (document.elementsFromPoint(innerWidth / 2, 1) || []).filter(el => el !== probe);
    for (let i = stack.length - 1; i >= 0; i--) {
      const c = parse(getComputedStyle(stack[i]).backgroundColor);
      if (!c || c.a === 0) continue;
      base = { r: c.r * c.a + base.r * (1 - c.a), g: c.g * c.a + base.g * (1 - c.a), b: c.b * c.a + base.b * (1 - c.a), a: 1 };
    }
    return `rgb(${Math.round(base.r)}, ${Math.round(base.g)}, ${Math.round(base.b)})`;
  };
  const report = () => {
    if (!document.body) return;
    let c; try { c = topColor(); } catch (e) { return; }
    if (c && c !== last) { last = c; H.plumeColor.postMessage({ c }); }
  };
  const start = () => {
    report();
    new MutationObserver(() => setTimeout(report, 30)).observe(document.documentElement, { attributes: true, attributeFilter: ['class', 'style', 'data-theme', 'data-section'] });
    matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => setTimeout(report, 60));
    setInterval(report, 700);
    addEventListener('click', () => setTimeout(report, 350), true);
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
