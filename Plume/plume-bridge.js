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
  const APP_CSS = `html.plume-mac{--app-sat:0px;--mac-l:100px}
html.plume-mac.plume-fs{--mac-l:12px}
/* vrai Liquid Glass d'Apple (iOS 26 / macOS 26) : l'app dessine chaque bulle (son verre, puis ses icônes et textes
   par-dessus) ; la bulle de la page devient transparente, son contenu invisible mais toujours touchable */
html.plume-app.plume-ng:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q) .ng-on{background:transparent!important;-webkit-backdrop-filter:none!important;backdrop-filter:none!important;box-shadow:none!important;border-color:transparent!important;outline:0!important}
html.plume-app.plume-ng:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q) .ng-on::before,html.plume-app.plume-ng:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q) .ng-on::after{opacity:0!important}
html.plume-app.plume-ng:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q) .ng-on:not(.ng-paint) [data-ngh]{opacity:0!important;transition:none!important}
html.plume-app.plume-ng:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q) .ng-on.ng-txt:not(.ng-paint){color:transparent!important;-webkit-text-fill-color:transparent!important;text-shadow:none!important}
html.plume-app.plume-ng:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q) .ng-paint,html.plume-app.plume-ng:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q) .ng-paint *,html.plume-app.plume-ng:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q) .ng-paint *::before,html.plume-app.plume-ng:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q) .ng-paint *::after{transition:none!important}
/* iPad et Mac : barre latérale de la bibliothèque */
.plume-side,.ps-open{display:none}
html.plume-app{--ps-w:0px}
html.plume-side-on{--ps-w:336px}
@media (max-width:999px){html.plume-side-on{--ps-w:284px}}
/* collée au bord de l'écran, sur toute la hauteur ; elle dépasse de 12 px pour que le verre ne montre un bord qu'à droite */
html.plume-side-on .plume-side{display:flex;flex-direction:column;position:absolute;z-index:7;left:-12px;top:-12px;bottom:-12px;width:calc(var(--ps-w) + 4px);box-sizing:border-box;padding-left:16px;border-radius:0;background:color-mix(in srgb,var(--fg) 6%,var(--bg));box-shadow:inset -.5px 0 0 color-mix(in srgb,var(--fg) 14%,transparent);overflow:hidden;-webkit-user-select:none;user-select:none}
.ps-top{display:flex;justify-content:flex-end;padding:calc(20px + max(8px,env(safe-area-inset-top,0px))) 10px 4px;flex:none}
.ps-btn{width:44px;height:44px;flex:none;border:0;border-radius:50%;background:transparent;color:var(--fg);display:grid;place-items:center;cursor:pointer;padding:0}
.ps-btn:active{background:color-mix(in srgb,var(--fg) 12%,transparent)}
.ps-btn svg,.ps-chev svg{width:25px;height:25px;fill:none;stroke:currentColor;stroke-width:1.7;stroke-linecap:round;stroke-linejoin:round}
.ps-list{flex:1;overflow-y:auto;overscroll-behavior:contain;padding:0 10px calc(24px + env(safe-area-inset-bottom,0px))}
.ps-list h3{margin:22px 14px 8px;font:600 16px/1.3 var(--ui-font);color:var(--ui)}
.ps-row{display:flex;align-items:center;position:relative;border-radius:999px;margin:1px 0}
.ps-row.on{background:color-mix(in srgb,var(--fg) 11%,transparent)}
.ps-go{flex:1;min-width:0;display:flex;align-items:center;gap:13px;height:54px;padding:0 16px 0 14px;border:0;border-radius:999px;background:transparent;color:var(--fg);font:500 20px/1.2 var(--ui-font);text-align:left;cursor:pointer}
.ps-row:not(.on) .ps-go:active{background:color-mix(in srgb,var(--fg) 7%,transparent)}
.ps-row.on .ps-go{font-weight:600}
.ps-go svg{width:30px;height:30px;flex:none;fill:none;stroke:var(--accent);stroke-width:1.7;stroke-linecap:round;stroke-linejoin:round}
.ps-go[data-ps-kind] svg{color:var(--ps-c)}
:root[data-uicol="one"] .ps-go[data-ps-kind] svg{color:var(--accent)}
.ps-go svg.tab-f{fill:currentColor;stroke:none}
.ps-go svg.tab-s{stroke:currentColor;stroke-width:2.3}
.ps-go svg .tab-kt{fill:var(--bg);stroke:none}
.ps-file .ps-go{height:46px;font-size:18px;font-weight:400}
.ps-file .ps-go svg{width:25px;height:25px;margin:0 2px;stroke:var(--ui)}
.ps-file .ps-chev{height:46px}
.ps-n{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.ps-c{flex:none;color:var(--ui);font:500 17px/1 var(--ui-font);font-variant-numeric:tabular-nums}
.ps-chev{width:30px;height:54px;margin-right:-8px;flex:none;border:0;background:transparent;color:var(--ui);display:grid;place-items:center;padding:0;cursor:pointer}
.ps-chev svg{width:15px;height:15px;stroke-width:2.6;transition:transform .2s}
.ps-chev.open svg{transform:rotate(90deg)}
.library.lib-selecting .plume-side{opacity:.45;pointer-events:none}
html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q) .library > .lib-head{left:var(--ps-w)!important}
html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q) .library > .lib-body{margin-left:0!important;padding-left:calc(var(--ps-w) + var(--lib-pad,24px))!important}
@media (max-width:600px){html{--lib-pad:16px}}
/* Code sur iPhone : la barre reste sous l'heure, d'où qu'on l'ouvre */
@media (max-width:600px){html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q) #studio > .st-bar.st-bar.st-bar{border-top:var(--app-sat,env(safe-area-inset-top,0px)) solid transparent!important;padding-top:9px!important}}
html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q).plume-side-on .library > .lib-body{padding-bottom:calc(env(safe-area-inset-bottom,0px) + 40px)!important}
html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q).plume-side-on .library.lib-selecting > .lib-body{padding-bottom:calc(env(safe-area-inset-bottom,0px) + 110px)!important}
html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q).plume-side-on .library .lib-selbar{left:calc(50% + var(--ps-w) / 2)!important;max-width:calc(100vw - var(--ps-w) - 32px)!important}
html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q) .library .ps-open{display:none!important}
html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q).plume-side-fits:not(.plume-side-on):not(.plume-bar-top) .library .ps-open{display:grid!important}
html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q).plume-side-on #lib-title{flex:0 1 auto!important;min-width:0!important;flex-wrap:nowrap!important;white-space:nowrap!important;overflow:hidden!important}
html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q).plume-side-on #lib-title :is(.lib-crumb,.lib-sep){flex:none}
html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q).plume-side-on #lib-title .lib-here{min-width:0}
html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q).plume-side-on #lib-q{flex:1 1 150px!important;width:0!important;min-width:150px!important}
@media (max-width:999px){html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q).plume-side-on .lib-head h2{font-size:28px!important}
html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q).plume-side-on #lib-title :is(.lib-crumb,.lib-sep){display:none!important}}
/* iPad, barre latérale masquée : une ligne en haut pour la barre fine de l'app (50 pt), qui contient aussi le bouton de la barre latérale */
html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q).plume-bar-top .library > .lib-head{padding-top:calc(env(safe-area-inset-top,0px) + 68px)!important}
html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q).plume-bar-top .library .ps-open{display:none!important}
html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q).plume-bar-top .library > .lib-body{padding-bottom:calc(env(safe-area-inset-bottom,0px) + 40px)!important}
html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q).plume-bar-top .library.lib-selecting > .lib-body{padding-bottom:calc(env(safe-area-inset-bottom,0px) + 110px)!important}
/* large fenêtre : titre, barre des sections et recherche sur la même ligne */
html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q).plume-bar-top.plume-bar-one .library > .lib-head{padding-top:calc(env(safe-area-inset-top,0px) + 16px)!important}
html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q).plume-bar-top.plume-bar-one.plume-ng #lib-title{max-width:calc(50vw - var(--bar-half) - 40px)!important;overflow:hidden;white-space:nowrap}
html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q).plume-bar-top.plume-bar-one.plume-ng .library .lib-qw{flex:1 1 120px!important;min-width:110px!important;max-width:calc(50vw - var(--bar-half) - 198px)!important}
html{--bar-half:262px}html.plume-mac{--bar-half:262px}
/* barre du haut : la recherche est la loupe de la barre ; le champ s'ouvre à côté du titre quand on la touche */
html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q).plume-ng.plume-bar-top:not(.plume-q-open) .library .lib-qw{display:none!important}
/* menus : l'app joue l'ouverture et la fermeture sur l'image finie (la page ne les anime plus : elle redessinait le menu à chaque étape) */
html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q).plume-ng .pop,html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q).plume-ng .pop > *{animation:none!important;transition:none!important}
html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q).plume-ng .pop-ghost{display:none!important}
/* Verre d'Apple dans la bibliothèque : boutons épinglés sous le titre, jamais décalés par le défilement */
html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q).plume-ng .library > .lib-head{pointer-events:none}
html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q).plume-ng .library > .lib-head > *{pointer-events:auto}
/* en haut, les fichiers s'effacent sous le titre ; en bas, ils vont jusqu'au bord de l'écran, visibles derrière la barre */
html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q).plume-ng .library > .lib-head::before{bottom:calc(-10px - var(--lib-ah,0px))!important;opacity:1!important;-webkit-backdrop-filter:none!important;backdrop-filter:none!important;background-size:calc(100% + var(--ps-w,0px)) 360px!important;background-position:top right!important;-webkit-mask-image:linear-gradient(to top,transparent,#000 24px);mask-image:linear-gradient(to top,transparent,#000 24px)}
html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q).plume-ng:not(.plume-side-on):not(.plume-bar-top) .library > .lib-body,html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q).plume-ng .library.lib-selecting > .lib-body{padding-bottom:144px!important}
html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q).plume-ng .library > .lib-body{padding-top:calc(var(--lib-hh,72px) + var(--lib-ah,0px))!important;scroll-padding-top:calc(var(--lib-hh,72px) + var(--lib-ah,0px))!important}
html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q).plume-ng .lib-body > .lib-actions{position:fixed!important;z-index:2;top:var(--lib-hh,72px);left:var(--ps-w);right:0;margin:0!important;padding:4px 24px 14px!important}
html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q).plume-ng .lib-body .lib-caps{position:fixed!important;z-index:2;top:calc(var(--lib-ct,36px) - 24px);right:24px}
html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q).plume-ng .library .lib-tools{min-height:28px}
html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q).plume-ng .library .lib-qw{flex:1;max-width:420px;margin-left:auto;margin-right:158px;height:46px;box-sizing:border-box;border-radius:999px;padding:3px;background:var(--fill);color:var(--ui)}
html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q).plume-ng .library .lib-qw > #lib-q{display:block;width:100%!important;max-width:none!important;min-width:0!important;height:40px!important;margin:0!important;background:transparent!important}
html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q).plume-ng .library .lib-qw > #lib-q:focus{box-shadow:none!important}
html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q).plume-ng.plume-side-on .library .lib-qw{flex:1 1 150px!important;min-width:150px!important}
html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q).plume-ng .library .ps-open{width:44px;height:44px;background:var(--fill)}
@media (max-width:600px){html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q).plume-ng .lib-body > .lib-actions{padding-inline:16px!important}
html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q).plume-ng .lib-body .lib-caps{right:16px}
html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q).plume-ng .library .lib-head{justify-content:flex-start!important}
html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q).plume-ng .library .lib-head h2{flex:1 1 0!important;min-width:0!important;margin-right:154px!important;min-height:46px;display:flex;align-items:center;overflow:hidden;white-space:nowrap}
html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q).plume-ng #lib-title :is(.lib-crumb,.lib-sep){display:none!important}
html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q).plume-ng .library .lib-qw{order:3;flex:1 1 100%;max-width:none;margin:0}}
html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q).plume-ng .plume-side{overflow:hidden auto!important;overscroll-behavior:contain;scrollbar-width:none}
html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q).plume-ng .plume-side::-webkit-scrollbar{display:none}
html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q).plume-ng .plume-side > .ps-list{overflow:visible!important;flex:none!important}
/* titre sur une seule ligne ; dans un dossier, le nom du dossier ouvert passe avant celui des parents */
html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q).plume-ng #lib-title{min-width:0!important;flex-wrap:nowrap!important;white-space:nowrap!important;overflow:hidden!important}
html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q).plume-ng #lib-title .lib-crumb{flex:0 100 auto!important;min-width:0;max-width:220px;overflow:hidden;text-overflow:clip}
html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q).plume-ng #lib-title .lib-sep{flex:none}
html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q).plume-ng #lib-title .lib-here{flex:0 1 auto;min-width:0}
html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q).plume-ng.plume-side-fits .library .lib-qw{flex:1 1 150px!important;min-width:150px!important}
html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q).plume-ng.plume-side-fits #lib-title{flex:0 1 auto!important}
@media (max-width:999px){html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q).plume-ng #lib-title :is(.lib-crumb,.lib-sep){display:none!important}}
html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q).plume-ng.plume-side-on #lib-title :is(.lib-crumb,.lib-sep){display:none!important}
@media (max-width:600px){html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q).plume-ng .library .lib-head h2:has(.lib-here){font-size:25px!important}}
/* une bulle est une image : ce qu'elle contient change d'un coup (couleur de section, bouton choisi), sans fondu dessiné à moitié */
html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q).plume-ng .ng-on :not(.lg-thumb,.lg-tint,.lg-tint *,.lgr,.lgr *),html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q).plume-ng .library :is(.lib-act,.lib-caps,.plume-side,.lib-qw) :not(.lg-thumb){transition:none!important}
html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q).plume-ng .lib-gear svg{transform:none!important}
html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q).plume-ng .pop .hr:has(+ .hr){display:none!important}
/* Code, barre masquée : le texte reste sous l'heure */
html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q) #studio.sec-barless > .st-main{padding-top:var(--app-sat,env(safe-area-inset-top,0px))!important}
/* plan du document et plan du code : panneaux de verre flottants, qui défilent en entier */
html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q).plume-ng .outline-side{left:-12px!important;top:calc(var(--bar-h,0px) + var(--vv-top,0px))!important;bottom:-12px!important;width:252px!important;max-width:none!important;padding:0 0 calc(12px + env(safe-area-inset-bottom,0px)) 12px!important;border-radius:0!important;overflow:hidden auto!important;overscroll-behavior:contain;scrollbar-width:none}
html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q).plume-ng #studio .st-side{width:252px!important;margin:0 0 -16px -16px!important;padding-left:12px!important;padding-bottom:calc(12px + env(safe-area-inset-bottom,0px))!important;box-sizing:border-box!important;border-radius:0!important}
@media (max-width:899px){html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q).plume-ng #studio .st-side{position:fixed!important;left:-12px!important;top:var(--sbar-h,70px)!important;bottom:-12px!important;margin:0!important;padding-top:0!important}}
@media (min-width:960px){html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q).plume-ng body.outline-open .page{padding-left:calc(240px + 16px)}html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q).plume-ng body.outline-open .bar-toggle{left:calc(240px + 10px)}}
html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q) #carnet .cn-side{width:240px!important}
html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q) #carnet.cn-side-on .sec-bar-toggle{left:calc(240px + 10px)!important}
@media (max-width:600px){html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q) #carnet.cn-side-on .sec-bar-toggle{left:auto!important}}
/* même titre en tête des trois panneaux */
html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q) :is(.ol-head,.st-side-h,.cn-side-h){box-sizing:border-box!important;flex:none!important;display:flex!important;align-items:center!important;height:56px!important;min-height:0!important;padding:0 10px 0 20px!important}
html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q) :is(.ol-head h2,.st-side-h,.cn-side-h){font:700 20px/1.4 var(--ui-font)!important;letter-spacing:-.01em!important;text-transform:none!important;color:var(--fg)!important}
/* ---------- Mac : barres du haut au format des apps Mac ----------
   Une seule ligne de 52 pt, centrée sur les boutons rouge/orange/vert (déplacés par WindowStyler), capsules de 38 pt (mesuré dans Finder, Calendrier et Photos),
   texte de 13 pt. --mac-l = place prise à gauche par les boutons de la fenêtre (12 px en plein écran). */
html.plume-mac{--bar-half:210px}
html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q).plume-mac.plume-app :is(body > header.bar,#studio > .st-bar,#carnet > .cn-bar:not(.cn-dock)){box-sizing:border-box!important;height:52px!important;min-height:52px!important;padding:7px 12px 7px var(--mac-l)!important;border-top:0!important;gap:8px!important}
html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q).plume-mac.plume-app :is(body > header.bar,#studio > .st-bar,#carnet > .cn-bar:not(.cn-dock)) .tb-group{height:38px!important;min-height:38px!important;max-height:38px!important;padding:3px!important;box-sizing:border-box!important}
html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q).plume-mac.plume-app :is(body > header.bar,#studio > .st-bar,#carnet > .cn-bar:not(.cn-dock)) .tb-group .tb{height:32px!important;min-height:32px!important}
html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q).plume-mac.plume-app :is(body > header.bar,#studio > .st-bar,#carnet > .cn-bar:not(.cn-dock)) .tb-group .tb:not(.tb-labelled):not(#cn-name):not(#cn-zoom):not(#para-btn):not(#font-btn):not(#size-btn):not(#st-file):not(#st-lang){width:34px!important;min-width:34px!important}
html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q).plume-mac.plume-app :is(body > header.bar,#studio > .st-bar,#carnet > .cn-bar:not(.cn-dock)) .tb-group .tb svg:not(.cn-fl){width:18px!important;height:18px!important}
html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q).plume-mac.plume-app .library > .lib-head{box-sizing:border-box!important;height:52px!important;min-height:52px!important;padding:7px 12px 7px 24px!important;align-items:center!important}
html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q).plume-mac:not(.plume-fs) :is(.sec-barless .sec-bar-toggle,.bar-toggle){left:var(--mac-l)!important}
html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q).plume-mac.plume-app:not(.plume-side-on) .library > .lib-head{padding-left:max(24px,var(--mac-l))!important}
html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q).plume-mac.plume-app #lib-title{font-size:15px!important;line-height:20px!important;letter-spacing:0!important;font-weight:700!important;max-width:220px!important}
html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q).plume-mac.plume-app:not(.plume-side-on) #lib-title{max-width:calc(50vw - var(--bar-half) - var(--mac-l) - 16px)!important}
@media (max-width:879px){html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q).plume-mac.plume-app:not(.plume-side-on) #lib-title{visibility:hidden}}
html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q).plume-mac.plume-app .lib-body > .lib-actions{padding-top:18px!important}
html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q).plume-mac.plume-app .lib-body .lib-caps{top:7px!important;right:12px!important;height:38px!important;min-height:38px!important;padding:3px!important;box-sizing:border-box!important}
html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q).plume-mac.plume-app .lib-body .lib-caps .tb{width:34px!important;min-width:34px!important;height:32px!important;min-height:32px!important}
html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q).plume-mac.plume-app .lib-body .lib-caps .tb svg{width:18px!important;height:18px!important}
html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q).plume-mac.plume-app .lib-body .lib-caps .lib-vt svg{margin:-9px 0 0 -9px!important}
html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q).plume-mac.plume-app body > header.bar :is(.tools,.meta){padding:0!important;align-self:center!important}
html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q).plume-mac.plume-app body > header.bar .meta > .tb-group{margin-top:0!important;margin-bottom:0!important}
html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q).plume-mac.plume-app .library .lib-qw{height:38px!important;padding:3px!important;margin-left:auto!important;margin-right:126px!important;flex:0 1 220px!important;min-width:90px!important;max-width:220px!important}
html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q).plume-mac.plume-app.plume-bar-top .library .lib-qw{max-width:min(220px,calc(50vw - var(--bar-half) - 150px))!important}
html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q).plume-mac.plume-app .library .lib-qw > #lib-q{height:32px!important;font-size:13px!important;padding:0 12px!important}
html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q).plume-mac.plume-app .plume-side > .ps-top{padding:19px 12px 7px!important}
html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q).plume-mac.plume-app .plume-side > .ps-top .ps-btn{width:38px!important;height:38px!important}
/* iPhone : mêmes bulles d'outils dans les 4 sections */
@media (max-width:600px){html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q) #cn-share{display:none!important}
html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q) :is(#carnet > .cn-bar:not(.cn-dock),#studio > .st-bar){box-sizing:border-box!important;min-height:calc(72px + var(--app-sat,env(safe-area-inset-top,0px)))!important;padding-top:calc(9px + var(--app-sat,env(safe-area-inset-top,0px)))!important;padding-bottom:9px!important}
html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q) #carnet > .cn-bar:not(.cn-dock) .cn-srow .tb-group:not(.cn-cap){height:54px!important;min-height:54px!important;max-height:54px!important}
html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q) #carnet > .cn-bar:not(.cn-dock) .cn-srow .tb-group:not(.cn-cap):not(.cn-row2) > .tb:not(.cn-q){width:46px!important;min-width:46px!important;height:44px!important}}
html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q).plume-ng .st-side{overflow:hidden auto!important;overscroll-behavior:contain;scrollbar-width:none}
html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q).plume-ng :is(.outline-side,.st-side)::-webkit-scrollbar{display:none}
html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q).plume-ng .outline-side > .ol-body,html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q).plume-ng .st-side > .st-side-b{overflow:visible!important;flex:none!important}
html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q).plume-ng :is(.outline-side > .ol-head,.plume-side > .ps-top){position:sticky!important;top:0;z-index:2;flex:none}
html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q).plume-ng .ng-paint:is(.outline-side,.plume-side) > :is(.ol-head,.ps-top){position:relative!important}
html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q).plume-ng :is(.ol-row,.ol-i,.st-ol-i,.ps-row,.ps-go){transition:none!important}
@media (max-width:899px){html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q).plume-ng #studio:has(.CodeMirror-dialog) .st-side{display:none!important}}
/* ce qui défile avec la page (dossiers, ⋯ des fichiers) : à plat, sans faux verre */
html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q).plume-ng .lib-fcard{background:var(--fill)!important;box-shadow:none!important}
html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q).plume-ng :is(.lib-more,.ng-flat){box-shadow:none!important;-webkit-backdrop-filter:none!important;backdrop-filter:none!important;border-color:transparent!important}
html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q).plume-ng .lib-body .lib-more{background:transparent!important}
/* un nom de dossier très long n'élargit pas la grille ; choix du dossier : retrait des sous-dossiers visible */
@media (max-width:600px){html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q) .library .lib-fgrid{grid-template-columns:repeat(2,minmax(0,1fr))!important}}
html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q) .library :is(.lib-fcard,.lib-fopen){min-width:0}
html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q) .pop .mi[data-to] > .mi-ic{margin-left:0!important}
/* recherche dans le code : sous la barre d'outils, pas dessous */
@media (min-width:601px){html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q) #studio .CodeMirror-dialog-top{top:calc(var(--sbar-h,70px) - 8px)!important}}
/* de l'air entre les dossiers et les fichiers */
html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q) .lib-body :is(.lib-fgrid,.lib-list:has(> .lib-frow)) ~ :is(.lib-grid,.lib-list,.cn-libgrid){margin-top:26px!important}
/* barre des sections : dessinée par l'app (vrai Liquid Glass), celle de la page est masquée */
html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q) .library .lib-kinds.tabbar-ios{display:none!important}
html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q) :is(.lib-caps,.tb-group):active{transform:none!important;scale:none!important}
html.plume-app,html.plume-app body{overscroll-behavior:none!important}
/* barres du haut : même place et même taille dans Documents, Code, Carnets et PDF (Documents = référence) */
html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q) #studio > .st-bar{padding-top:9px!important;padding-left:13px!important;padding-right:13px!important}
html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q) #carnet > .cn-bar:not(.cn-dock){padding-top:9px!important;padding-left:13px!important;padding-right:13px!important}
html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q) body > header.bar{padding-left:13px!important;padding-right:13px!important}
html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q) body > header.bar .tools.more-r{-webkit-mask-image:linear-gradient(to right,#000 calc(100% - 30px),transparent);mask-image:linear-gradient(to right,#000 calc(100% - 30px),transparent)}
@media (max-width:600px){
html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q) #studio > .st-bar{padding-top:9px!important;padding-left:13px!important;padding-right:13px!important}
html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q) #carnet > .cn-bar:not(.cn-dock){padding-top:9px!important;padding-left:16px!important;padding-right:16px!important}
html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q) :is(#studio > .st-bar,#carnet > .cn-bar:not(.cn-dock)) .tb-group{padding:4px!important;height:auto!important;min-height:0!important}
html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q) :is(#studio > .st-bar,#carnet > .cn-bar:not(.cn-dock)) .tb-group .tb{height:46px!important;min-height:46px!important}
html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q) :is(#studio > .st-bar,#carnet > .cn-bar:not(.cn-dock)) .tb-group .tb:not(.tb-labelled):not(#cn-name):not(#cn-zoom){width:46px!important;min-width:46px!important}
html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q) :is(#studio > .st-bar,#carnet > .cn-bar:not(.cn-dock)) .tb-group .tb svg:not(.cn-fl){width:23px!important;height:23px!important}
/* carnet : les outils d'écriture d'abord (stylo, surligneur, gomme…), visibles sans faire défiler */
html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q) #carnet > .cn-bar .cn-srow > .cn-tools{order:-1!important}
/* code : ✦ et ⋯ restent à droite, comme dans Documents et le carnet */
html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q) #studio > .st-bar > .st-pin{flex:none;margin-left:6px}
}
/* carte du tableau blanc : dessinée par la page (elle bouge à chaque image, une copie pour le verre de l'app saccadait) */
html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q) #carnet .cn-mini{background:color-mix(in srgb,var(--panel,#fff) 86%,transparent)!important}
/* barre du haut : jamais de flou de la page dessous (WebKit gardait une vieille image du carnet derrière la barre) */
html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q) :is(body > header.bar,#studio > .st-bar,#carnet > .cn-bar:not(.cn-dock)),html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q) :is(body > header.bar,#studio > .st-bar,#carnet > .cn-bar:not(.cn-dock))::before,html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q) :is(body > header.bar,#studio > .st-bar,#carnet > .cn-bar:not(.cn-dock))::after{-webkit-backdrop-filter:none!important;backdrop-filter:none!important}
/* La barre qui contient les boutons : LA MÊME dans Documents, Code, Carnets et PDF, toujours visible (aussi sur
   fond noir ou blanc), plus ou moins transparente selon le réglage Transparente / Intermédiaire / Opaque */
html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q){--pb:218 218 225;--pb-a:.55}
html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q)[data-glass="mi"]{--pb-a:.8}
html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q)[data-glass="opaque"]{--pb-a:1}
html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q).plume-dark{--pb:44 44 49;--pb-a:.6}
html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q).plume-dark[data-glass="mi"]{--pb-a:.82}
html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q).plume-dark[data-glass="opaque"]{--pb-a:1}
html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q) :is(body > header.bar,#studio > .st-bar,#carnet > .cn-bar:not(.cn-dock)){background:rgb(var(--pb) / var(--pb-a))!important}
html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q) :is(body > header.bar,#studio > .st-bar,#carnet > .cn-bar:not(.cn-dock))::before,html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q) :is(body > header.bar,#studio > .st-bar,#carnet > .cn-bar:not(.cn-dock))::after{background:none!important}
/* rien ne défile de côté derrière une bulle qu'on tire (menus, réglages, bibliothèque, page) */
html.plume-app,html.plume-app body{overflow-x:clip!important}
html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q) :is(.pop,.library,.lib-body){overflow-x:hidden!important}
html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q).plume-mac .library :not(input,textarea){-webkit-user-select:none;user-select:none}
/* coche du choix dans les menus : le reflet d'appui ne la remplace plus (placée à droite, dessinée aussi dans le verre) */
html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q) .pop .mi[aria-checked="true"]:not(.chips .mi):not(:has(.mi-ck)){position:relative;padding-right:34px}
html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q) .pop .mi[aria-checked="true"]:not(.chips .mi):not(:has(.mi-ck))::after{position:absolute;inset:auto;right:12px;top:50%;margin:-6.5px 0 0;width:13px;height:13px;opacity:1;border-radius:0;background:var(--accent);transition:none}
/* ⋯ des cartes Carnets et PDF : même fond que dans Documents et Code (visible en sombre) */
html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q) .cn-card .lib-more{background:var(--fill,rgba(118,118,128,.22))!important}
/* pastilles de couleur : vrai contour fin, visible sur le verre clair comme sombre */
html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q) .cn-sw{box-shadow:inset 0 0 0 1px rgba(128,128,128,.45)}
html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q) :is(.CodeMirror-scroll,.CodeMirror-vscrollbar,.CodeMirror-hscrollbar,#studio .st-scroll){overscroll-behavior:none!important}
html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q) #library[data-view="grid"] :is(.cn-card,.lib-row[data-code]){align-self:start!important;align-content:start!important;container-type:inline-size!important}
html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q) :is(.lg-seg,.tabbar-ios,.lib-kinds),html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q) :is(.lg-seg,.tabbar-ios,.lib-kinds):is(.lg-drag,:active){scale:none!important}
html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q) #lib-close{display:none!important}
html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q) #library[data-view="grid"] .lib-row[data-code]{overflow:visible!important}
html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q) #library[data-view="grid"] .lib-row[data-code].has-cv .cv-code{display:block!important;grid-column:1 / 3!important;grid-row:1!important;width:100%!important;height:calc(100cqw * 225 / 174)!important;aspect-ratio:auto!important;margin:0 0 8px!important;border-radius:18px!important;overflow:hidden!important;box-shadow:0 0 0 .5px var(--glass-line),0 6px 18px rgba(0,0,0,.1)!important}
html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q) #library[data-view="grid"] .lib-row[data-code].has-cv .cv-code > .cv{width:100%!important;height:100%!important;border-radius:18px!important}
html.plume-app #library[data-view="grid"] .lib-row[data-code].has-cv .cv-code b{-webkit-line-clamp:unset}
html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q) #library[data-view="grid"] .lib-row[data-code].has-cv .cv-code .cv-title b{font-size:clamp(17px,2.2vw,26px)}
html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q) #library[data-view="grid"] .lib-row[data-code].has-cv .lib-row-ico{display:none!important}
html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q) #library[data-view="grid"] .lib-row[data-code].on :is(.lib-row-ico,.cv-code){box-shadow:0 0 0 3px var(--accent),0 6px 18px rgba(0,0,0,.1)!important;outline:0!important}
html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q) #library[data-view="grid"] .lib-row[data-code]::before,html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q) #library[data-view="grid"] .lib-row[data-code]::after,html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q) #library[data-view="grid"] .lib-row[data-code] .lib-row-main::before,html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q) #library[data-view="grid"] .lib-row[data-code] .lib-row-main::after{display:none!important}
html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q) .lib-body :is(.lib-none,.lib-empty){color:var(--ui)!important;padding:24px 4px!important;margin:0!important;font-size:14px!important;background:none!important;grid-column:1 / -1}
html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q) .lib-body .lib-list:has(> .lib-empty:only-child){background:none!important;box-shadow:none!important;padding:0!important;border:0!important}
html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q) #library[data-view="grid"] :is(.cn-libgrid,.lib-list:has(> .lib-row[data-code])){display:grid!important;grid-template-columns:repeat(auto-fill,minmax(170px,1fr))!important;gap:22px 18px!important;padding:0 0 20px!important;background:none!important;box-shadow:none!important}
@media (max-width:600px){html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q) #library[data-view="grid"] :is(.cn-libgrid,.lib-list:has(> .lib-row[data-code])){grid-template-columns:repeat(2,1fr)!important}}
html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q) #library[data-view="grid"] :is(.cn-card,.lib-row[data-code]){display:grid!important;grid-template-columns:minmax(0,1fr) 30px!important;grid-template-rows:auto auto auto!important;column-gap:4px!important;row-gap:0!important;align-items:start!important;position:relative!important;padding:0!important;margin:0!important;background:none!important;box-shadow:none!important;border:0!important;min-height:0!important;height:auto!important;width:auto!important}
html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q) #library[data-view="grid"] :is(.cn-card > .cn-card-open,.lib-row[data-code] > .lib-row-main){display:contents!important}
html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q) #library[data-view="grid"] :is(.cn-card .cn-cover,.lib-row[data-code] .lib-row-ico){grid-column:1 / 3!important;grid-row:1!important;width:100%!important;height:calc(100cqw * 225 / 174)!important;aspect-ratio:auto!important;margin:0 0 8px!important;box-sizing:border-box!important}
html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q) #library[data-view="grid"] .lib-row[data-code] .lib-row-ico{display:grid!important;place-items:center!important;border-radius:18px!important;background:var(--panel,#1c1c1e)!important;box-shadow:0 6px 18px rgba(0,0,0,.1),0 0 0 .5px var(--line,rgba(0,0,0,.1))!important}
html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q) #library[data-view="grid"] .lib-row[data-code] .lib-row-ico svg{width:44px!important;height:44px!important}
html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q) #library[data-view="grid"] .lib-row[data-code].on .lib-row-ico{box-shadow:0 0 0 3px var(--accent),0 6px 18px rgba(0,0,0,.1)!important}
html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q) #library[data-view="grid"] .cn-card .cn-card-open > b,html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q) #library[data-view="grid"] .lib-row[data-code] .lib-t > b{grid-column:1!important;grid-row:2!important;font-size:14px!important;font-weight:600!important;line-height:17px!important;margin:0!important;padding:0!important;text-align:left!important;white-space:nowrap!important;overflow:hidden!important;text-overflow:clip!important;min-width:0!important}
html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q) #library[data-view="grid"] .cn-card .cn-card-open > span:not(.cn-cover),html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q) #library[data-view="grid"] .lib-row[data-code] .lib-t > span{grid-column:1!important;grid-row:3!important;font-size:12px!important;line-height:15px!important;margin:2px 0 0!important;padding:0!important;text-align:left!important;white-space:normal!important}
html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q) #library[data-view="grid"] .lib-row[data-code] .lib-t{grid-column:1!important;grid-row:2 / 4!important;display:flex!important;flex-direction:column!important;min-width:0!important;width:auto!important;padding:0!important;margin:0!important}
html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q) #library[data-view="grid"] :is(.cn-card,.lib-row[data-code]) > .lib-more{grid-column:2!important;grid-row:2 / 4!important;position:relative!important;align-self:start!important;justify-self:end!important;margin:0!important;inset:auto!important;transform:none!important}
html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q) #library[data-view="list"] .cn-card{position:relative!important;height:56px!important;min-height:0!important}
html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q) #library[data-view="list"] .cn-card > .cn-card-open{display:grid!important;grid-template-columns:24px minmax(0,1fr)!important;grid-template-rows:auto auto!important;column-gap:12px!important;row-gap:2px!important;align-content:center!important;align-items:center!important;height:56px!important;min-height:0!important;padding:0 50px 0 14px!important;box-sizing:border-box!important}
html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q) #library[data-view="list"] .cn-card .cn-cover{grid-column:1!important;grid-row:1 / 3!important;width:24px!important;height:30px!important;border-radius:5px!important;margin:0!important}
html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q) #library[data-view="list"] .cn-card .cn-card-open > b{grid-column:2!important;grid-row:1!important;font-size:15px!important;font-weight:600!important;line-height:19px!important;margin:0!important;text-align:left!important;white-space:nowrap!important;overflow:hidden!important;text-overflow:clip!important}
html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q) #library[data-view="list"] .cn-card .cn-card-open > span:not(.cn-cover){grid-column:2!important;grid-row:2!important;font-size:12.5px!important;line-height:15px!important;margin:0!important;text-align:left!important;width:auto!important;justify-self:start!important}
html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q) #library[data-view="list"] .cn-card > .lib-more{right:8px!important;top:13px!important;bottom:auto!important;transform:none!important}
html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q) .lib-body .lib-tools{margin-bottom:26px!important}
html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q) .lib-body .lib-tools ~ :is(.lib-grid,.lib-list,.cn-libgrid,.lib-folders){margin-top:0!important;padding-top:0!important}
html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q) .ng-sc{overflow-y:hidden!important}
/* champ d'un menu pendant la frappe : fond plein, rien ne se voit à travers */
html.plume-app.plume-ng:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q) .pop input:is([type=text],[type=password],[type=search],[type=number],:not([type])):focus{background-color:color-mix(in srgb,var(--fg) 8%,var(--panel))!important}
/* couverture : rien de clair derrière elle, sinon les coins ronds laissent passer un liseré lumineux */
html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q) .library :is(.lib-page,.cn-cover).has-cv{background:none!important;}
html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q) .library :is(.lib-page,.cn-cover).has-cv::before,html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q) .library :is(.lib-page,.cn-cover).has-cv::after{display:none!important}
html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q) .library :is(.lib-card,.cn-card):not(.on):not(.sel) :is(.lib-page,.cn-cover).has-cv{box-shadow:0 6px 18px rgba(0,0,0,.14)!important}
html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q) #library.library[data-view="grid"] .lib-row[data-code].has-cv.has-cv :is(.cv-code,.cv-code > .cv){border-radius:13px!important}
/* sélection dans Code, comme ailleurs */
html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q) #library.library.lib-selecting[data-view="grid"] .lib-row[data-code].sel :is(.cv-code,.lib-row-ico){box-shadow:0 0 0 3px var(--accent)!important}
html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q) #library.library.lib-selecting[data-view="grid"] .lib-row[data-code].on:not(.sel) :is(.cv-code,.lib-row-ico){box-shadow:0 0 0 .5px var(--glass-line),0 6px 18px rgba(0,0,0,.1)!important}
/* vue liste : petite vignette, même ligne teintée pour le fichier ouvert */
html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q) #library.library[data-view="list"] .lib-row-ico.lib-mini{width:24px!important;height:30px!important;border-radius:5px!important;overflow:hidden!important;padding:0!important;background:var(--bg)!important;box-shadow:0 0 0 .5px var(--glass-line),0 1px 3px rgba(0,0,0,.12)!important}
html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q) .library .lib-mini .cv-src{padding:3px 2px;font-size:2px;line-height:1.5;white-space:pre-wrap;overflow-wrap:anywhere}
html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q) .library[data-view="list"] :is(.lib-mini,.cn-cover) :is(.cv-title b,.cv-lab){display:none}
html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q) #library.library[data-view="list"] .cn-card.on .cn-cover{box-shadow:0 0 0 .5px var(--glass-line),0 1px 3px rgba(0,0,0,.12)!important;outline:0!important}
html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q) .library[data-view="list"] .cn-card .cn-card-open > span:not(.cn-cover){max-width:100%!important}
html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q) .library[data-view="list"] .lib-row[data-code] > .lib-more{margin-right:8px!important}
/* ⋯ de chaque fichier et dossier : points plus gros, et zone à toucher plus large que le dessin (44 px au moins) */
html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q) #library.library .lib-body .lib-more svg{width:28px!important;height:28px!important;flex:none}
html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q) #library.library .lib-body .lib-more circle{r:1.75px}
html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q) #library.library .lib-body .lib-more:not(#a){overflow:visible!important}
html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q) #library.library .lib-body .lib-more:not(#a)::after{content:""!important;display:block!important;position:absolute!important;inset:-8px -8px -10px -8px!important;background:none!important;border:0!important;box-shadow:none!important;opacity:1!important}
html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q) #library.library .lib-body :is(.lib-meta,.lib-fcard,.lib-row,.cn-card){overflow:visible!important}
html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q) #library.library .lib-body :is(.lib-row,.lib-fcard) > .lib-more{position:relative}
/* bibliothèque : rubriques à plier */
html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q) #library.library:not(.lib-selecting) .lib-body .plume-shut.plume-shut:not(#a){display:none!important}
html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q) .lib-body .plume-fold{cursor:pointer;width:fit-content;-webkit-user-select:none;user-select:none;outline-offset:4px}
html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q) .lib-body .plume-fold::after{content:"";display:inline-block;width:.62em;height:.62em;margin-left:.42em;vertical-align:.02em;background:var(--accent);-webkit-mask:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%23000' stroke-width='3.6' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M8 3l9 9-9 9'/%3E%3C/svg%3E") center/contain no-repeat;mask:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%23000' stroke-width='3.6' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M8 3l9 9-9 9'/%3E%3C/svg%3E") center/contain no-repeat;transition:transform .24s cubic-bezier(.22,1,.36,1)}
html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q) .lib-body .plume-fold[aria-expanded="true"]::after{transform:rotate(90deg)}
/* document court : pas de marge vide à faire défiler */
html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q).plume-short body main.page{padding-bottom:calc(env(safe-area-inset-bottom,0px) + 16px)!important}
html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q).plume-short #editor{min-height:min(60vh,var(--plume-short))!important}
/* Vignettes : trois par ligne sur iPhone, et la même taille réduite (deux tiers) sur iPad et Mac, dans toutes les sections */
html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q) #library.library[data-view="grid"] :is(.lib-grid,.cn-libgrid,.lib-list:has(> .lib-row[data-code])){grid-template-columns:repeat(auto-fill,minmax(max(112px,calc((100% - 200px)/8)),1fr))!important;gap:30px 28px!important}
@media (max-width:600px){html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q) #library.library[data-view="grid"] :is(.lib-grid,.cn-libgrid,.lib-list:has(> .lib-row[data-code])){grid-template-columns:repeat(3,minmax(0,1fr))!important;gap:18px 12px!important}}
html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q) #library.library[data-view="grid"] :is(.lib-open,.lib-page,.cn-cover,.lib-row-ico,.cv-code,.cv-code > .cv){border-radius:13px!important}
html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q) #library.library[data-view="grid"] .lib-page{padding:10px 9px;font-size:5.8px}
html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q) #library.library[data-view="grid"] .lib-page b{font-size:8px;margin:1px 0 3px}
html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q) #library.library[data-view="grid"] .cv.cv-title b{font-size:14px!important}
html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q) #library.library[data-view="grid"] .cv-lab b{font-size:9.5px!important}
html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q) #library.library[data-view="grid"] .lib-row[data-code] .lib-row-ico svg{width:30px!important;height:30px!important}
html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q) #library.library[data-view="grid"] .lib-card{gap:7px}
html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q) #library.library[data-view="grid"] :is(.lib-t > b,.cn-card .cn-card-open > b){font-size:12.5px!important;line-height:16px!important}
html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q) #library.library[data-view="grid"] :is(.lib-t > span,.cn-card .cn-card-open > span:not(.cn-cover)){font-size:11px!important;line-height:14px!important}
/* la date prend toute la largeur : ⋯ est à côté du nom seulement */
html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q) #library.library[data-view="grid"] .lib-meta{position:relative}
html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q) #library.library[data-view="grid"] .lib-meta > .lib-more{position:absolute;right:-4px;top:-6px}
html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q) #library.library[data-view="grid"] :is(.lib-meta,.lib-row[data-code]) .lib-t > b{padding-right:0!important;margin-right:26px!important}
html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q) #library.library[data-view="grid"] .lib-row[data-code] .lib-t{grid-column:1 / 3!important}
html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q) #library.library[data-view="grid"] .cn-card .cn-card-open > span:not(.cn-cover){grid-column:1 / 3!important}
html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q) #library.library[data-view="grid"] :is(.cn-card,.lib-row[data-code]){grid-template-columns:minmax(0,1fr) 20px!important}
html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q) #library.library[data-view="grid"] :is(.cn-card,.lib-row[data-code]) > .lib-more{grid-row:2!important;width:28px!important;height:28px!important;margin:-6px -4px -6px 0!important;z-index:1}
html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q) #library.library[data-view="grid"] .lib-more svg{width:18px;height:18px}
:root:not([data-uicol="one"]) .lib-mix > [data-mk="pdf"]{--accent:var(--c-pdf)}
:root:not([data-uicol="one"]) .lib-mix > [data-mk="docs"]{--accent:var(--c-docs)}
:root:not([data-uicol="one"]) .lib-mix > [data-mk="code"]{--accent:var(--c-code)}
:root:not([data-uicol="one"]) .lib-mix > [data-mk="carnets"]{--accent:var(--c-carnets)}
html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q) .lib-body h3 + .lib-mix.lib-mix{margin-top:0!important}
html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q) .lib-body .lib-mix + h3{margin-top:26px!important}
html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q) .library[data-view="list"] .lib-mix :is(.cn-card-open > span:not(.cn-cover),.lib-t > span){display:block!important;max-width:100%!important;overflow:hidden!important;text-overflow:clip!important;white-space:nowrap!important}
html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q) .library[data-view="list"] .lib-mix > * + *{box-shadow:inset 0 .5px 0 var(--glass-line)}
html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q) #library:not(.view-in){animation:none!important}
html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q) #library.view-in{animation:view-in2 .3s cubic-bezier(.22,1,.36,1) both!important}
html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q) #library{-webkit-backdrop-filter:none!important;backdrop-filter:none!important}
html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q) body.lib-open main.page{transition:none!important}
html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q) #carnet .plume-zw{position:absolute;left:16px;bottom:calc(16px + env(safe-area-inset-bottom,0px));z-index:7;border-radius:20px;padding:4px;display:flex;align-items:center;background:color-mix(in srgb,var(--panel,#fff) var(--glass-a2,90%),transparent);-webkit-backdrop-filter:blur(12px) saturate(180%);backdrop-filter:blur(12px) saturate(180%);box-shadow:inset 1.5px 1.5px 1px -.5px rgba(255,255,255,.9),inset -1.5px -1.5px 1px -.5px rgba(255,255,255,.45),0 0 0 .5px var(--glass-line,rgba(0,0,0,.1)),0 6px 20px rgba(0,0,0,.14)}
html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q) #carnet .plume-zw[hidden]{display:none!important}
html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q) #carnet .cn-pnum :is(.cn-pz,.cn-psep){display:none!important}
html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q) #carnet .cn-pnum:not(:has(.cn-pg)){display:none!important}
html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q) #carnet .plume-zw #cn-zoom{display:grid!important;place-items:center!important;position:static!important;border:0!important;background:transparent!important;box-shadow:none!important;color:var(--fg)!important;font:600 13px/1 var(--ui-font)!important;font-variant-numeric:tabular-nums!important;height:34px!important;min-width:64px!important;width:auto!important;padding:0 12px!important;margin:0!important;border-radius:999px!important;white-space:nowrap!important;cursor:pointer}
html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q) #carnet .plume-zw #cn-zoom::before,html.plume-app:not(#z):not(#y):not(#x):not(#w):not(#v):not(#u):not(#t):not(#s):not(#r):not(#q) #carnet .plume-zw #cn-zoom::after{display:none!important}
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
    root.classList.add('plume-app', 'no-ai'); if (isMac) root.classList.add('plume-mac'); if (window.__plumeNG) root.classList.add('plume-ng');
    if (!document.getElementById('plume-app-css')) {
      const css = document.createElement('style'); css.id = 'plume-app-css'; css.textContent = APP_CSS;
      (document.head || root).appendChild(css);
    }
  };
  mark();
  /* ---------- Mac : glisser à deux doigts vers le côté (trackpad) dans la bibliothèque = section voisine, tout de suite,
     avec la même animation que le clic sur l'onglet. Le Mac détecte le geste (PlumeMacWebView.scrollWheel) ;
     ici : ce qu'il faut faire, plus une solution de secours si le Mac ne l'a pas pris. ---------- */
  // Bulle tirée (choix glissants) : sur Mac, tirer la souris au bord faisait défiler la page de côté (défilement
  // automatique de sélection). Pas de sélection, et toute zone qui bougerait de côté est remise en place.
  {
    let held = null;
    addEventListener('mousedown', e => { if (e.target.closest && e.target.closest('.lg-seg') && !e.target.closest('input,textarea')) e.preventDefault(); }, true);
    addEventListener('pointerdown', e => {
      const seg = e.target.closest && e.target.closest('.lg-seg'); if (!seg) return;
      held = new Map([[document.scrollingElement, document.scrollingElement.scrollLeft]]);
      for (let n = seg.parentElement; n; n = n.parentElement) held.set(n, n.scrollLeft);
    }, true);
    addEventListener('scroll', e => {
      if (!held) return; const t = e.target === document ? document.scrollingElement : e.target;
      if (held.has(t) && t.scrollLeft !== held.get(t)) t.scrollLeft = held.get(t);
    }, true);
    for (const n of ['pointerup', 'pointercancel', 'blur']) addEventListener(n, () => { held = null; }, true);
  }
  // Pincement du trackpad (Mac), envoyé par l'app : zoom du carnet, du PDF et du tableau blanc autour du pointeur,
  // ou taille du texte dans un document. k = échelle depuis la dernière fois, total = depuis le début du geste.
  window.__plumePinch = (phase, k, total, x, y) => {
    const cn = document.getElementById('carnet'), sc = cn && !cn.hidden && cn.offsetWidth ? cn.querySelector('.cn-scroll') : null;
    if (sc) {
      if (k !== 1) sc.dispatchEvent(new WheelEvent('wheel', { bubbles: true, cancelable: true, ctrlKey: true, deltaY: -300 * Math.log(k), clientX: x, clientY: y }));
      return;
    }
    const e = new Event(phase, { bubbles: true, cancelable: true }); e.scale = total; e.at = document.elementFromPoint(x, y); document.dispatchEvent(e);
  };
  if (isMac) {
    const ORD = ['pdf', 'docs', 'code', 'carnets'];
    const secIdx = () => { const s = document.documentElement.dataset.section; return ORD.indexOf(s === 'documents' ? 'docs' : s); };
    let native = 0;
    const goTo = dir => {
      const j = secIdx() + dir;
      const btn = j >= 0 && j < ORD.length && [...document.querySelectorAll(`.library [data-kind="${ORD[j]}"]`)].find(e => !e.closest('.lgr') && !e.closest('.lg-tint-in'));
      if (btn) btn.click();
    };
    window.__plumeSwipeNow = dir => { native = performance.now(); goTo(dir); };
    // Secours (le Mac n'a pas pris le geste) : même logique, depuis les événements de la page
    let acc = 0, accY = 0, fired = false, idle = 0;
    const scrollsX = el => { for (let e = el; e && e !== document.body; e = e.parentElement) { if (e.scrollWidth > e.clientWidth + 2 && /auto|scroll/.test(getComputedStyle(e).overflowX)) return true; } return false; };
    addEventListener('wheel', e => {
      const lib = document.querySelector('.library');
      if (!lib || lib.hidden || !document.body.classList.contains('lib-open') || lib.classList.contains('lib-selecting') || e.ctrlKey) return;
      if (performance.now() - native < 800) return;
      clearTimeout(idle); idle = setTimeout(() => { acc = 0; accY = 0; fired = false; }, 180);
      if (fired || (e.target.closest && (e.target.closest('input,textarea,.pop') || scrollsX(e.target)))) return;
      acc += e.deltaX; accY += e.deltaY;
      if (Math.abs(acc) > 12 && Math.abs(acc) > Math.abs(accY) * 1.2) { fired = true; goTo(acc > 0 ? 1 : -1); }
    }, { passive: true });
  }
  /* ---------- Barre des sections NATIVE (vrai Liquid Glass d'Apple, dessinée par l'app, voir SectionBar.swift).
     La barre de la page est masquée ; la page dit à l'app quand montrer la barre, quelle section est choisie,
     et ses couleurs. L'app touche les vrais onglets (cachés) pour changer de section. ---------- */
  {
    const ORD = ['pdf', 'docs', 'code', 'carnets'];
    let sent = '', raf = 0, probe = null;
    const cur = () => { const on = [...document.querySelectorAll('.library .lib-kinds [data-kind][aria-checked="true"]')].find(e => !e.closest('.lgr') && !e.closest('.lg-tint-in')); return on ? on.dataset.kind : ''; };
    const rgbC = new Map();
    const rgb = v => { v = v.trim(); if (rgbC.has(v)) return rgbC.get(v); const out = rgb0(v); rgbC.set(v, out); return out; };
    const rgb0 = v => { if (!probe) { probe = document.createElement('span'); probe.style.display = 'none'; document.body.appendChild(probe); } probe.style.color = ''; probe.style.color = v.trim(); return getComputedStyle(probe).color; };
    const typing = () => { const a = document.activeElement; return !!a && (a.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)); };
    // Un menu ou une feuille recouvre l'endroit de la barre ? Alors l'app la cache (sinon elle passerait par-dessus).
    const atTop = () => !!(window.__plumeBarTop && window.__plumeBarTop());
    const covered = lib => {
      const pop = document.getElementById('pop'), top = atTop(), y = lib.querySelector('.lib-head').getBoundingClientRect().top + 60;
      if (pop && !pop.hidden && pop.offsetWidth) { const r = pop.getBoundingClientRect(); if (top ? r.top < y + 40 && r.left < innerWidth / 2 + 200 && r.right > innerWidth / 2 - 200 : r.bottom > innerHeight - 110) return true; }
      const el = document.elementFromPoint(innerWidth / 2, top ? y : innerHeight - 60);
      return !!el && !lib.contains(el) && !el.classList.contains('pop-scrim');
    };
    const tell = () => {
      raf = 0;
      if (window.__plumeHeld && window.__plumeHeld()) { soon(); return; }   // la barre latérale se prépare : tout bouge ensemble
      const lib = document.querySelector('.library'), b = document.body;
      if (!b || !H || !H.plumeLib) return;
      const k = cur(), i = ORD.indexOf(k);
      const open = !!lib && !lib.hidden && b.classList.contains('lib-open') && !lib.classList.contains('lib-selecting') && !typing() && !covered(lib);
      const cs = getComputedStyle(document.documentElement);
      const one = document.documentElement.dataset.uicol === 'one';
      const cols = ORD.map(x => rgb(one ? cs.getPropertyValue('--accent') || '#007aff' : cs.getPropertyValue('--c-' + x) || '#007aff'));
      const seen = id => { const e = document.getElementById(id); return !!e && !e.hidden && e.offsetWidth > 0; };
      const cover = b.classList.contains('lib-open') || seen('carnet') || seen('studio');   // le document derrière ne défile pas
      const st = JSON.stringify({ open, cover, bar: !(window.__plumeSideOn && window.__plumeSideOn()), top: isMac || !!(window.__plumeSideFits && window.__plumeSideFits()), side: !!(window.__plumeSideFits && window.__plumeSideFits()), ty: barY(lib), bw: barW(), kind: k || 'docs', prev: i > 0, next: i >= 0 && i < ORD.length - 1, cols });
      if (st !== sent) { sent = st; H.plumeLib.postMessage(JSON.parse(st)); }
    };
    // milieu de la barre du haut : celui du titre quand tout tient sur une ligne, sinon la ligne au-dessus du titre
    // Mac : largeur de la barre des sections, 42 % de l'écran (pas de la fenêtre) ; fenêtre plus petite : ce qui tient
    // entre le titre et les boutons de droite ; moins de 880 px : le menu (240 px)
    const barW = () => {
      if (!root0().classList.contains('plume-mac')) return 0;
      const w = innerWidth < 880 ? 240 : Math.round(Math.max(420, Math.min(960, screen.width * .42, innerWidth - 640))), v = w / 2 + 'px';
      if (root0().style.getPropertyValue('--bar-half') !== v) root0().style.setProperty('--bar-half', v);
      return w;
    };
    const root0 = () => document.documentElement;
    const barY = lib => {
      if (root0().classList.contains('plume-mac')) return 26;
      if (!lib || lib.hidden) return 0;
      const h = lib.querySelector('.lib-head'), t = document.getElementById('lib-title');
      return Math.round(window.__plumeBarOne && window.__plumeBarOne() && t && t.offsetHeight ? t.offsetTop + t.offsetHeight / 2 : Math.max(29, parseFloat(getComputedStyle(h).paddingTop) - 39));
    };
    const soon = () => { if (!raf) raf = requestAnimationFrame(tell); };
    window.__plumeShutPop = () => { const p = document.getElementById('pop'); if (p && !p.hidden) document.body.dispatchEvent(new MouseEvent('mousedown', { bubbles: true })); };
    window.__plumeSection = k => {
      window.__plumeShutPop();
      const t = [...document.querySelectorAll(`.library .lib-kinds [data-kind="${k}"]`)].find(e => !e.closest('.lgr') && !e.closest('.lg-tint-in'));
      if (t && t.getAttribute('aria-checked') !== 'true') t.click();
      soon();
    };
    const watch = () => {
      new MutationObserver(ms => { if (ms.some(m => !m.target.closest('.CodeMirror-scroll,#editor,.cn-scroll'))) soon(); }).observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['class', 'hidden', 'aria-checked', 'data-theme', 'data-uicol', 'data-section'] });
      new MutationObserver(soon).observe(document.documentElement, { attributes: true, attributeFilter: ['class', 'data-theme', 'data-uicol', 'data-section', 'style'] });
      addEventListener('focusin', soon); addEventListener('focusout', () => setTimeout(soon, 50)); addEventListener('resize', soon);
      soon();
    };
    document.body ? watch() : document.addEventListener('DOMContentLoaded', watch);
  }
  /* ---------- iPad et Mac : barre latérale de la bibliothèque (sections et dossiers à gauche, fichiers à droite).
     Sur iPhone, et sur iPad ou Mac quand on la masque ou que la fenêtre est étroite : la barre des sections en bas.
     Les dossiers sont communs aux quatre sections ; la page donne leur liste (window.__plumeLibNav, voir
     PlumeSchemeHandler) et prévient à chaque changement (window.__plumeLibDrawn). ---------- */
  {
    const HID = isMac ? 'plume-side-hidden' : 'plume-side-hidden-ipad', FOLD = 'plume-side-folded';
    const NAMES = { pdf: 'PDF', docs: 'Documents', code: 'Code', carnets: 'Carnets' };
    const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch (e) { return d; } };
    const keep = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };
    const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
    const svg = d => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
    const PANEL = svg('M5.5 4.5h13a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2v-11a2 2 0 0 1 2-2zM9.5 4.5v15M6 8h1M6 11h1');
    const FOLDER = svg('M3.5 7a1.5 1.5 0 0 1 1.5-1.5h4l2 2.5h8A1.5 1.5 0 0 1 20.5 9.5V18a1.5 1.5 0 0 1-1.5 1.5H5A1.5 1.5 0 0 1 3.5 18z');
    const PAGE = 'M7 3.5h7l4 4V20a.5.5 0 0 1-.5.5h-10A.5.5 0 0 1 6.5 20V4A.5.5 0 0 1 7 3.5zM14 3.5V8h4';
    const FILES = { pdf: svg(PAGE), docs: svg(PAGE + 'M9 12h6M9 15.5h6'), code: svg('M8.5 7.5L4 12l4.5 4.5M15.5 7.5L20 12l-4.5 4.5'), carnets: svg('M7 3.5h10a1.5 1.5 0 0 1 1.5 1.5v14a1.5 1.5 0 0 1-1.5 1.5H7A1.5 1.5 0 0 1 5.5 19V5A1.5 1.5 0 0 1 7 3.5zM9 3.5v17') };
    const CHEV = svg('M9.5 6l6 6-6 6');
    let side = null, open = null, drawn = '';
    // assez de place : iPad (droit ou couché) et fenêtre de Mac, pas un iPhone tenu de côté
    const fits = () => innerWidth >= 740 && innerHeight >= 500;
    const on = () => fits() && !read(HID, !isMac);   // iPad : la barre fine en haut par défaut, comme Apple News
    // barre latérale masquée : la barre des sections passe en haut, au centre
    // Mac : toujours en haut (fenêtre étroite : un menu à la place des noms, comme le choix Années/Mois/Toutes de Photos) ;
    // iPad étroit (Split View) : en bas, comme la barre d'onglets d'Apple
    const barTop = () => (isMac || fits()) && !on();
    const barOne = () => barTop() && (isMac || innerWidth >= 1100);   // Mac : textes de 13 pt, tout tient toujours sur une ligne
    // Verre d'Apple dans la bibliothèque : les boutons « Nouveau, Ouvrir… » et la bulle des réglages sont épinglés sous
    // le titre (ils ne défilent plus), pour que le verre de l'app reste collé à eux ; les fichiers passent derrière.
    const pin = () => {
      const lib = document.getElementById('library'); if (!lib || lib.hidden || !window.__plumeNG) return;
      const acts = lib.querySelector('.lib-body > .lib-actions'), t = document.getElementById('lib-title');
      const set = (k, v) => { v = Math.round(v) + 'px'; if (lib.style.getPropertyValue(k) !== v) lib.style.setProperty(k, v); };
      set('--lib-ah', acts ? acts.offsetHeight : 0);
      if (t && t.offsetHeight) set('--lib-ct', t.offsetTop + t.offsetHeight / 2);
      const q = document.getElementById('lib-q'), w = q && q.parentElement;
      if (q && barTop() && document.activeElement !== q) document.documentElement.classList.toggle('plume-q-open', !!q.value);   // un filtre actif se voit toujours
      if (q && isMac && q.placeholder !== 'Rechercher') q.placeholder = 'Rechercher';   // champ court : le texte entier était coupé
      if (w && w.classList.contains('lib-qw')) { const v = q.value + '|' + q.placeholder; if (w.getAttribute('value') !== v) w.setAttribute('value', v); }
      if (window.__plumeGlassAdopt) window.__plumeGlassAdopt();
    };
    const place = () => {
      const r = document.documentElement;
      const q0 = document.getElementById('lib-q'); if (barTop() && q0 && q0.value) r.classList.add('plume-q-open');
      r.classList.toggle('plume-side-fits', fits()); r.classList.toggle('plume-side-on', on());
      r.classList.toggle('plume-bar-top', barTop()); r.classList.toggle('plume-bar-one', barOne());
    };
    // Ouvrir ou fermer la barre latérale : la page se range une seule fois, puis chaque carte glisse de son ancienne place
    // à la nouvelle ; l'app fait glisser le verre dans le même temps (la barre latérale est dessinée avant de bouger).
    let sliding = [];
    const setHidden = h => {
      const change = () => { keep(HID, h); place(); draw(); dispatchEvent(new Event('resize')); };
      const lib = document.getElementById('library');
      if (!window.__plumeNG || !lib || lib.hidden || matchMedia('(prefers-reduced-motion: reduce)').matches) { change(); return; }
      const els = [...lib.querySelectorAll('#lib-title,.lib-body > h3,.lib-body .lib-none,.lib-body .lib-empty,.lib-body .lib-tt,.lib-body .lib-card,.lib-body .lib-row,.lib-body .cn-card,.lib-body .lib-fcard,.lib-body .lib-frow')].filter(e => !e.closest('.lgr'));
      const seen = r => r.width > 0 && r.bottom > -40 && r.top < innerHeight + 40, a = els.map(e => e.getBoundingClientRect());
      sliding.forEach(x => x.cancel()); sliding = [];   // rebascule pendant le glissement : on repart de ce qui est à l'écran
      const hold = window.__plumeHold ? window.__plumeHold(h ? null : side) : Promise.resolve();
      change();
      const b = els.map(e => e.getBoundingClientRect()), anims = [];
      els.forEach((e, i) => {
        const p = a[i], q = b[i]; if (!(seen(p) || seen(q)) || !q.width || !p.width) return;
        const s = /^H/.test(e.tagName) || e.matches('.lib-tt') ? 1 : p.width / q.width, dx = p.left - q.left, dy = p.top - q.top;
        if (Math.abs(dx) + Math.abs(dy) < .5 && Math.abs(s - 1) < .002) return;
        // une carte qui change de rangée apparaît à sa place : elle ne traverse pas les autres
        const jump = e.matches('.lib-card,.lib-row,.cn-card,.lib-fcard,.lib-frow') && Math.abs(dx) > q.width * .5 && Math.abs(dy) > q.height * .5;
        const an = e.animate(jump ? [{ opacity: 0 }, { opacity: 0, offset: .35 }, { opacity: 1 }]
          : [{ transformOrigin: '0 0', transform: `translate(${dx}px,${dy}px) scale(${s})` }, { transformOrigin: '0 0', transform: 'none' }], { duration: 440, easing: 'cubic-bezier(.22,.9,.28,1)', fill: 'backwards' });
        an.pause(); anims.push(an); sliding.push(an);
      });
      hold.then(() => anims.forEach(x => x.play()));
    };
    const KINDS = ['pdf', 'docs', 'code', 'carnets'], inOrder = cur => [cur, ...KINDS.filter(k => k !== cur)];
    const total = id => KINDS.reduce((n, k) => n + window.__plumeLibNav.count(k, id), 0);
    // Un dossier ouvert montre tous ses fichiers. Chaque catégorie dessine les siens comme d'habitude ;
    // on les réunit ensuite, soit par catégorie (celle en cours en premier), soit tous ensemble dans l'ordre du tri.
    window.__plumeLibDraw = draw0 => {
      const nav = window.__plumeLibNav, body = document.getElementById('lib-body');
      if (!nav || document.getElementById('library').hidden) { draw0(); return; }
      if (!nav.mixed()) draw0();
      else {
        const P = nav.prefs(), saved = P.libSort, sort = P.libSortIn || 'kind', cur = nav.kind(), items = {};
        const take = k => { items[k] = [...body.querySelectorAll('.lib-card[data-id],.lib-row[data-id],.lib-row[data-code],.cn-card[data-cid]')]; };
        P.libSort = sort === 'kind' ? 'updated' : sort;
        try { for (const k of inOrder(cur).reverse()) { nav.as(k, draw0); take(k); items[k].forEach(e => { e.dataset.mk = k; }); } } finally { P.libSort = saved; }   // la catégorie en cours en dernier : titre et boutons sont les siens
        body.querySelectorAll('.lib-none').forEach(e => e.remove());
        new Set([...items[cur], ...body.querySelectorAll('.lib-empty')].map(e => e.closest('.lib-grid,.lib-list,.cn-libgrid') || e)).forEach(e => e.remove());
        const list = P.libView === 'list', put = (l, name) => {
          if (!l.length) return;
          if (name) { const h = document.createElement('h3'); h.textContent = name; body.appendChild(h); }
          const box = document.createElement('div'); box.className = (list ? 'lib-list' : 'lib-grid') + ' lib-mix'; box.append(...l); body.appendChild(box);
        };
        const full = KINDS.filter(k => items[k].length);
        if (sort === 'kind') { inOrder(cur).forEach(k => put(items[k], full.length > 1 || full[0] !== cur ? NAMES[k] : '')); body.querySelector('.lib-tt').textContent = 'Par catégorie'; }
        else {
          const info = new Map(KINDS.flatMap(k => nav.files(k).map(f => [f.id, { ...f, z: sort === 'size' ? nav.size(k, f.id) : 0 }]))), of = e => info.get(e.dataset.id || e.dataset.code || e.dataset.cid) || {};
          const cmp = sort === 'title' ? (a, b) => (a.name || '').localeCompare(b.name || '', 'fr', { numeric: true, sensitivity: 'base' }) : sort === 'size' ? (a, b) => b.z - a.z : sort === 'created' ? (a, b) => (b.c || b.u || 0) - (a.c || a.u || 0) : (a, b) => (b.u || 0) - (a.u || 0);
          put(inOrder(cur).flatMap(k => items[k]).sort((a, b) => cmp(of(a), of(b))));
        }
        if (!full.length && !body.querySelector('[data-folder]')) body.insertAdjacentHTML('beforeend', '<p class="lib-none">Ce dossier est vide.</p>');
      }
      body.querySelectorAll('.lib-fcard,.lib-frow').forEach(e => { const n = total(e.querySelector('[data-folder]').dataset.folder), s = e.querySelector('.lib-fopen > span:last-child,.lib-t > span'); if (s) s.textContent = `${n} élément${n > 1 ? 's' : ''}`; });
    };
    const row = (cls, attrs, ico, name, n, depth, chev) => `<div class="ps-row${cls}"${depth ? ` style="padding-left:${depth * 16}px"` : ''}>${chev}<button class="ps-go" ${attrs}>${ico}<span class="ps-n">${esc(name)}</span><span class="ps-c">${n || ''}</span></button></div>`;
    function draw() { pin(); drawSide(); }
    function drawSide() {
      const nav = window.__plumeLibNav, lib = document.getElementById('library');
      if (!nav || !lib || !side) return;
      if (lib.hidden || !on()) return;
      const kind = nav.kind(), here = nav.folder(), folders = nav.folders(), folded = read(FOLD, []);
      const ids = new Set(folders.map(f => f.id));
      const sections = ['pdf', 'docs', 'code', 'carnets'].map(k => {
        const ic = document.querySelector(`.library .lib-kinds [data-kind="${k}"] .tab-ic`), sel = k === kind && !here;
        return row(sel ? ' on' : '', `data-ps-kind="${k}" style="--ps-c:var(--c-${k})"${sel ? ' aria-current="page"' : ''}`, ic ? ic.outerHTML : '', NAMES[k], nav.count(k), 0, '');
      }).join('');
      const files = inOrder(kind).flatMap(k => nav.files(k).map(f => ({ ...f, kind: k })).sort((a, b) => (a.name || '').localeCompare(b.name || '', 'fr', { numeric: true, sensitivity: 'base' })));
      const leaf = (parent, depth) => files.filter(f => f.folder === parent && (parent || f.kind === kind))
        .map(f => row(' ps-file', `data-ps-file="${esc(f.id)}" data-ps-in="${f.kind}" title="${esc(f.name || 'Sans titre')}"`, FILES[f.kind], f.name || 'Sans titre', 0, depth, '<i class="ps-chev"></i>')).join('');
      const seen = new Set();
      // Dans chaque dossier : ses sous-dossiers, puis tous ses fichiers (ceux de la section affichée d'abord)
      const tree = (parent, depth) => folders.filter(f => ((ids.has(f.parent) ? f.parent : null) === parent) && !seen.has(f.id))
        .sort((a, b) => a.name.localeCompare(b.name, 'fr', { numeric: true, sensitivity: 'base' }))
        .map(f => {
          seen.add(f.id);
          const kids = folders.some(x => x.parent === f.id) || files.some(x => x.folder === f.id), shut = folded.includes(f.id), sel = f.id === here;
          return row(sel ? ' on' : '', `data-ps-folder="${esc(f.id)}"${sel ? ' aria-current="page"' : ''}`, FOLDER, f.name, total(f.id), depth,
            kids ? `<button class="ps-chev${shut ? '' : ' open'}" data-ps-fold="${esc(f.id)}" aria-expanded="${!shut}" aria-label="${shut ? 'Déplier' : 'Replier'} ${esc(f.name)}">${CHEV}</button>` : '<i class="ps-chev"></i>')
            + (kids && !shut ? tree(f.id, depth + 1) + leaf(f.id, depth + 1) : '');
        }).join('');
      const dirs = tree(null, 0), loose = leaf(null, 0);
      const html = `${sections}${dirs ? `<h3>Dossiers</h3>${dirs}` : ''}${loose ? `<h3>${dirs ? 'Sans dossier' : 'Fichiers'}</h3>${loose}` : ''}`;
      if (html === drawn) return;
      drawn = html; side.querySelector('.ps-list').innerHTML = html;
    }
    const build = () => {
      const lib = document.getElementById('library'), head = lib && lib.querySelector('.lib-head');
      if (!lib || !head || side) return;
      if (window.__plumeNG) {   // recherche : une bulle de verre autour du champ
        const q = document.getElementById('lib-q'), w = document.createElement('div'); w.className = 'lib-qw'; q.replaceWith(w); w.appendChild(q);
        new ResizeObserver(pin).observe(document.getElementById('lib-title'));
        new MutationObserver(pin).observe(lib, { attributes: true, attributeFilter: ['class', 'hidden'] });
      }
      side = document.createElement('nav'); side.className = 'plume-side'; side.setAttribute('aria-label', 'Sections et dossiers');
      side.innerHTML = `<div class="ps-top"><button class="ps-btn" title="Masquer la barre latérale" aria-label="Masquer la barre latérale">${PANEL}</button></div><div class="ps-list"></div>`;
      lib.appendChild(side);
      open = document.createElement('button'); open.className = 'ps-btn ps-open'; open.title = 'Afficher la barre latérale'; open.setAttribute('aria-label', open.title); open.innerHTML = PANEL;
      head.prepend(open);
      open.addEventListener('click', () => setHidden(false));
      side.addEventListener('click', e => {
        const nav = window.__plumeLibNav, b = e.target.closest('button'); if (!b || !nav) return;
        if (b.classList.contains('ps-btn')) { setHidden(true); return; }
        if (b.dataset.psFold) { const l = read(FOLD, []), id = b.dataset.psFold; keep(FOLD, l.includes(id) ? l.filter(x => x !== id) : [...l, id]); draw(); return; }
        if (b.dataset.psKind) { if (b.dataset.psKind !== nav.kind()) window.__plumeSection(b.dataset.psKind); else nav.go(null); return; }
        if (b.dataset.psFolder) { nav.go(b.dataset.psFolder); return; }
        if (b.dataset.psFile) nav.open(b.dataset.psFile, b.dataset.psIn);
      });
      document.getElementById('lib-q').addEventListener('input', () => { document.getElementById('lib-body').scrollTop = 0; });   // résultats depuis le début
      place(); draw();
      addEventListener('resize', () => { place(); draw(); });
    };
    // « Dossiers » d'abord, puis « Récents » ; chaque titre plie ou déplie sa rubrique (même choix dans les 4 sections)
    const LFOLD = 'plume-lib-fold', foldRead = () => { try { return JSON.parse(localStorage.getItem(LFOLD)) || {}; } catch (e) { return {}; } };
    const folds = () => {
      const body = document.getElementById('lib-body'), tools = body && body.querySelector(':scope > .lib-tools'); if (!tools) return;
      const kids = [...body.children], h = kids.find(e => e.tagName === 'H3' && e.textContent.trim() === 'Dossiers'), grid = h && h.nextElementSibling;
      if (grid) tools.before(h, grid);
      const q = document.getElementById('lib-q'), back = document.getElementById('lib-back');
      if (q && q.value.trim() || back && !back.hidden) return;   // recherche ou dossier ouvert : tout reste visible
      const shut = foldRead(), files = []; for (let e = tools.nextElementSibling; e && e.tagName !== 'H3'; e = e.nextElementSibling) files.push(e);
      for (const [key, title, parts] of [['d', h, grid ? [grid] : []], ['f', tools.querySelector('.lib-tt'), files]]) {
        if (!title || !parts.length) continue;
        title.classList.add('plume-fold'); title.setAttribute('role', 'button'); title.tabIndex = 0;
        const set = on => { title.setAttribute('aria-expanded', on); parts.forEach(e => e.classList.toggle('plume-shut', !on)); };
        set(!shut[key]);
        title.onclick = () => {
          const on = title.getAttribute('aria-expanded') !== 'true', v = foldRead(); if (on) delete v[key]; else v[key] = 1;
          localStorage.setItem(LFOLD, JSON.stringify(v)); set(on);
          if (on) parts.forEach(e => e.animate([{ opacity: 0, transform: 'translateY(-8px)' }, { opacity: 1, transform: 'none' }], { duration: 240, easing: 'cubic-bezier(.22,1,.36,1)' }));
        };
        title.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); title.click(); } };
      }
    };
    window.__plumeLibDrawn = () => { try { folds(); } catch (e) {} draw(); };
    window.__plumeSideOn = on;
    window.__plumeBarTop = barTop;
    window.__plumeSideShow = () => { window.__plumeShutPop(); setHidden(false); };
    const qOpen = v => document.documentElement.classList.toggle('plume-q-open', v);
    window.__plumeFind = () => { const q = document.getElementById('lib-q'); if (!q) return; window.__plumeShutPop(); qOpen(true); q.focus(); };
    addEventListener('focusout', e => { if (e.target.id === 'lib-q') setTimeout(() => { const q = document.getElementById('lib-q'); if (q && !q.value && document.activeElement !== q) qOpen(false); }, 150); });
    window.__plumeSideFits = fits;
    window.__plumeBarOne = barOne;
    document.readyState === 'loading' ? document.addEventListener('DOMContentLoaded', build) : build();
  }

  /* ---------- Vrai Liquid Glass d'Apple sur TOUTES les bulles (barres, menus, boutons ronds…) — iOS 26 / macOS 26.
     L'app dessine elle-même chaque bulle : le verre d'Apple, puis PAR-DESSUS les icônes et les textes de la bulle.
     La page dessine ici chaque bulle (icônes, textes, état appuyé/choisi) dans une image transparente et l'envoie à
     l'app ; elle rend ensuite sa propre bulle invisible (mais toujours touchable : les touches arrivent aux mêmes
     boutons). Sous le verre il n'y a donc plus que la page : rien ne se reflète à l'envers.
     Les champs de texte (recherche, saisie…) restent dessinés par la page, dans un trou du verre. ---------- */
  // Hauteur de l'en-tête de la bibliothèque (titre + recherche) : recalculée au lancement, quand les polices
  // arrivent et quand la fenêtre change, pour que les boutons du haut ne soient jamais à moitié cachés dessous
  {
    const fixHH = () => {
      const lh = document.querySelector('.library > .lib-head'), lb = document.getElementById('library');
      if (!lh || !lb) return;
      const h = lh.offsetHeight; if (!h) return;
      const old = parseFloat(lb.style.getPropertyValue('--lib-hh')) || 0;
      if (Math.abs(old - h) < .5) return;
      lb.style.setProperty('--lib-hh', h + 'px');
      const body = lb.querySelector('.lib-body'); if (body && body.scrollTop > 0 && body.scrollTop <= Math.abs(h - old) + 2) body.scrollTop = 0;
    };
    const later = () => { fixHH(); requestAnimationFrame(fixHH); for (const t of [150, 500, 1200, 3000]) setTimeout(fixHH, t); };
    addEventListener('load', later); addEventListener('resize', later); addEventListener('pageshow', later);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(later);
    if (window.visualViewport) visualViewport.addEventListener('resize', later);
    const obsHtml = () => new MutationObserver(recs => { if (recs.some(m => m.oldValue !== document.documentElement.className)) later(); }).observe(document.documentElement, { attributes: true, attributeFilter: ['class'], attributeOldValue: true });
    document.documentElement ? obsHtml() : document.addEventListener('DOMContentLoaded', obsHtml);
    // l'encoche agrandit la marge intérieure (pas le contenu) : on suit la boîte entière
    const ro = () => { const lh = document.querySelector('.library > .lib-head'); if (lh && window.ResizeObserver) new ResizeObserver(fixHH).observe(lh, { box: 'border-box' }); };
    document.readyState === 'loading' ? document.addEventListener('DOMContentLoaded', ro) : ro();
    later();
  }

  if (window.__plumeNG && H.plumeGlassImg && H.plumeGlass) {
    const GSEL = ['.tb-group:not(.cn-cap)', '.chips.lg-seg', '.pop', '.plume-zw', '.lib-selbar', '.findbar', '.tablebar', '.selbar',
      '.ai-dock', '.style-pill', '.paint-pill', '.cn-fab', '.cell-bar', '#paint-btn', '.sec-bar-toggle', '.lib-act',
      '.cn-addpage', '.lib-caps', '.bar-toggle', '.cpanel', '.mathpanel', '.toast', '.kp', '.dict-pill', '.pt-timer', '.rd-player',
      '.cn-pnum', '.cn-selbar', '.wl-pop', '.pres-bar', '.cn-busy', '.cn-toolpill', '.lib-more', '.plume-side', '.ps-open', '.lib-qw', '.outline-side', '.st-side'].join(',');
    const SKIP = '.lgr,.lg-tint-in,.lib-ghost';
    // bulles qui flottent au-dessus des autres (menus, fenêtres, messages) : celle qu'elles cachent garde son verre, dessous
    const FLOAT = '.pop,.toast,.selbar,.cpanel,.mathpanel,.wl-pop,.ai-dock,.style-pill,.paint-pill,.kp,.findbar,.tablebar,.cn-selbar,.dict-pill';
    const FORM = 'input:not([type=checkbox]):not([type=radio]):not([type=button]):not([type=range]),textarea,select,[contenteditable=""],[contenteditable="true"],.CodeMirror';
    const ids = new WeakMap(); let nid = 1, sent = '', until = 0, raf = 0;
    // boutons de la bibliothèque refaits à chaque affichage : même place = même bulle (son verre reste, sans clignoter)
    const keyed = new Map();
    const keyOf = e => { const b = e.closest('#lib-body'); if (!b) return null; if (e.matches('.lib-caps')) return 'caps'; if (e.matches('.lib-act')) return 'act' + [...e.parentElement.children].indexOf(e); return null; };
    window.__plumeGlassAdopt = () => {
      let any = false;
      for (const e of document.querySelectorAll('#lib-body > .lib-actions > .lib-act,#lib-body .lib-caps')) {
        const k = keyOf(e), old = keyed.get(k); if (old === e) continue;
        keyed.set(k, e); any = true;
        const s = old && !old.isConnected && st.get(old); if (!s) continue;
        ids.set(e, idOf(old)); st.set(e, s); st.delete(old); live.delete(old);
        s.gen = (s.gen || 0) + 1; s.dirty = true; s.at = 0;
        if (s.ok) { e.classList.add('ng-on'); hideMarks(e, true); live.add(e); }
      }
      if (any) { bump(); urgent = true; kick(700); }
    };
    const idOf = e => { let i = ids.get(e); if (!i) { i = nid++; ids.set(e, i); } return i; };
    const DPR = () => Math.min(3, Math.max(1, window.devicePixelRatio || 1));
    // positions sur de vrais pixels de l'écran (iPhone : tiers de point) : une image posée entre deux pixels devient floue
    const R = v => { const d = Math.max(2, Math.round(DPR())); return Math.round(Math.round(v * d) / d * 1000) / 1000; };
    const transparent = c => !c || c === 'transparent' || /^rgba\([^,]+,[^,]+,[^,]+,\s*0(\.0*)?\)$/.test(c) || /\/\s*0(\.0*)?\)$/.test(c);

    /* ----- Peintre : dessine le contenu d'une bulle dans un canevas (sans son fond : c'est le verre) ----- */
    const svgCache = new Map();   // texte SVG → image décodée
    const urlCache = new Map();   // url (masques, images) → image décodée
    const loadImg = (src, cache) => {
      let p = cache.get(src);
      if (!p) {
        p = new Promise(res => { const im = new Image(); im.decoding = 'sync'; im.onload = () => res(im); im.onerror = () => res(null); im.src = src; });
        cache.set(src, p);
        if (cache.size > 400) cache.delete(cache.keys().next().value);
      }
      return p;
    };
    const SVG_PROPS = ['fill', 'fill-opacity', 'fill-rule', 'stroke', 'stroke-width', 'stroke-opacity', 'stroke-linecap', 'stroke-linejoin',
      'stroke-dasharray', 'stroke-dashoffset', 'opacity', 'display', 'font-family', 'font-size', 'font-weight', 'letter-spacing', 'text-anchor', 'visibility'];
    const svgText = (svg, w, h) => {
      const cl = svg.cloneNode(true);
      const a = [svg, ...svg.querySelectorAll('*')], b = [cl, ...cl.querySelectorAll('*')];
      for (let i = 0; i < a.length; i++) {
        const c = getComputedStyle(a[i]); let st = '';
        for (const p of SVG_PROPS) { const v = c.getPropertyValue(p); if (v) st += `${p}:${v};`; }
        b[i].setAttribute('style', st);
        b[i].removeAttribute('class');
      }
      cl.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
      cl.setAttribute('width', w); cl.setAttribute('height', h);
      cl.style.color = getComputedStyle(svg).color;
      return new XMLSerializer().serializeToString(cl);
    };
    const radiusOf = (c, w, h) => Math.min(parseFloat(c.borderTopLeftRadius) || 0, w / 2, h / 2);
    const rrect = (ctx, x, y, w, h, r) => { ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(x, y, w, h, Math.max(0, r)); else ctx.rect(x, y, w, h); };
    const parseGrad = (ctx, bgi, x, y, w, h) => {
      const m = /linear-gradient\((.*)\)\s*$/.exec(bgi.replace(/(,\s*none)+\s*$/, '')); if (!m) return null;
      const parts = m[1].split(/,(?![^(]*\))/).map(s => s.trim());
      let ang = 180;
      if (/deg$/.test(parts[0])) ang = parseFloat(parts.shift());
      else if (/^to /.test(parts[0])) { const d = parts.shift(); ang = { 'to top': 0, 'to right': 90, 'to bottom': 180, 'to left': 270 }[d] ?? 180; }
      const rad = ang * Math.PI / 180, cx = x + w / 2, cy = y + h / 2;
      const L = Math.abs(w * Math.sin(rad)) + Math.abs(h * Math.cos(rad));
      const dx = Math.sin(rad) * L / 2, dy = -Math.cos(rad) * L / 2;
      const g = ctx.createLinearGradient(cx - dx, cy - dy, cx + dx, cy + dy);
      parts.forEach((p, i) => {
        const mm = /^(.*?)(?:\s+(-?[\d.]+)%)?$/.exec(p);
        const off = mm[2] != null ? +mm[2] / 100 : parts.length > 1 ? i / (parts.length - 1) : 0;
        try { g.addColorStop(Math.min(1, Math.max(0, off)), mm[1]); } catch (_) {}
      });
      return g;
    };
    const shadowRing = (ctx, c, x, y, w, h, r) => {
      const bs = c.boxShadow; if (!bs || bs === 'none') return;
      for (const s of bs.split(/,(?![^(]*\))/)) {
        const ins = /inset/.test(s);
        const col = (/(rgba?\([^)]*\)|color\([^)]*\)|#[0-9a-f]+)/i.exec(s) || [])[1];
        const nums = s.replace(/(rgba?\([^)]*\)|color\([^)]*\)|#[0-9a-f]+)/ig, '').trim().split(/\s+/).map(parseFloat);
        if (!col || transparent(col) || nums.length < 4) continue;
        const [ox, oy, blur, spread] = nums;
        if (blur > 0.5 || !(spread > 0)) continue;  // ombres floues : le verre a les siennes
        // anneau (contour) : seulement la bande de l'ombre, jamais un aplat sous le bouton
        const rr = (X, Y, W, H, R) => { if (ctx.roundRect) ctx.roundRect(X, Y, W, H, Math.max(0, R)); else ctx.rect(X, Y, W, H); };
        ctx.beginPath();
        if (ins) { rr(x, y, w, h, r); rr(x + spread, y + spread, w - 2 * spread, h - 2 * spread, r - spread); }
        else { rr(x + ox - spread, y + oy - spread, w + 2 * spread, h + 2 * spread, r + spread); rr(x + ox, y + oy, w, h, r); }
        ctx.fillStyle = col; ctx.fill('evenodd');
      }
    };
    const clipPath = (ctx, c, x, y, w, h) => {
      const cp = c.clipPath; if (!cp || cp === 'none') return;
      let m = /^path\((?:(evenodd|nonzero),\s*)?["'](.*)["']\)$/.exec(cp);
      if (m) { ctx.translate(x, y); try { ctx.clip(new Path2D(m[2]), m[1] || 'nonzero'); } catch (_) {} ctx.translate(-x, -y); return; }
      m = /^inset\(([^)]*)\)$/.exec(cp);
      if (m) {
        const [ins, rr] = m[1].split(' round ');
        const v = ins.trim().split(/\s+/).map(t => /%$/.test(t) ? null : parseFloat(t) || 0);
        const [t, r = t, b = t, l = r] = v.map(q => q ?? 0);
        rrect(ctx, x + l, y + t, w - l - r, h - t - b, parseFloat(rr) || 0); ctx.clip();
      }
    };
    // Lecture (synchrone) : la bulle devient une liste d'ordres de dessin ; le dessin vient ensuite (images chargées).
    const textOps = (ops, node, c) => {
      const txt = node.nodeValue; if (!txt || !txt.trim()) return;
      const rg = document.createRange(); rg.selectNodeContents(node);
      const rects = [...rg.getClientRects()].filter(r => r.width > 0);
      if (!rects.length) return;
      const base = { t: 'text', font: `${c.fontStyle} ${c.fontWeight} ${c.fontSize} ${c.fontFamily}`, size: parseFloat(c.fontSize) || 14,
        color: c.webkitTextFillColor && !transparent(c.webkitTextFillColor) ? c.webkitTextFillColor : c.color,
        ls: c.letterSpacing === 'normal' ? '0px' : c.letterSpacing, up: c.textTransform === 'uppercase',
        ul: /underline/.test(c.textDecorationLine) ? [parseFloat(c.textDecorationThickness) || 1, parseFloat(c.textUnderlineOffset) || 2, c.textDecorationColor, c.textDecorationStyle] : null,
        st: /line-through/.test(c.textDecorationLine) ? c.textDecorationColor : null };
      if (rects.length === 1 || c.whiteSpace === 'nowrap') { const r = rects[0]; ops.push({ ...base, s: txt.replace(/\s+/g, ' '), x: r.left, y: r.top, h: r.height, w: r.width }); return; }
      const re = /\S+/g; let m;
      while ((m = re.exec(txt))) {
        rg.setStart(node, m.index); rg.setEnd(node, m.index + m[0].length);
        const r = rg.getBoundingClientRect(); if (r.width > 0) ops.push({ ...base, s: m[0], x: r.left, y: r.top, h: r.height, w: r.width });
      }
    };
    // iPhone et iPad (iOS 26) : un choix fait seulement de mots, dans un menu, est le vrai sélecteur d'Apple, posé par l'app
    const segOpts = t => [...t.children].filter(b => b.matches('.mi') && !b.closest('.lgr'));
    const nativeSeg = t => {
      if (!window.__plumeSeg || !t.closest('.pop') || t.classList.contains('lg-scroll')) return false;
      const o = segOpts(t); return o.length > 1 && o.every(b => b.textContent.trim() && !b.querySelector('svg,img,canvas,[data-h]'));
    };
    window.__plumeNativeSeg = nativeSeg;
    const segById = new Map();
    window.__plumeSegPick = (key, i) => { const t = segById.get(key), b = t && t.isConnected && segOpts(t)[i]; if (b && b.getAttribute('aria-checked') !== 'true') b.click(); };
    // un appui à côté d'un menu ne fait que le fermer : il n'ouvre pas le document qui se trouve dessous
    let shutAt = 0;
    addEventListener('pointerdown', e => {
      const p = document.getElementById('pop'), t = e.target;
      shutAt = p && !p.hidden && document.body.classList.contains('lib-open') && t.closest && !t.closest('#pop,[aria-expanded="true"]:not(.ps-chev),.pop-scrim') ? performance.now() : 0;
    }, true);
    addEventListener('click', e => { if (shutAt && e.isTrusted) { shutAt = 0; const p = document.getElementById('pop'); if (e.target.closest && e.target.closest('#pop')) return; e.preventDefault(); e.stopImmediatePropagation(); if (p && !p.hidden) document.body.dispatchEvent(new MouseEvent('mousedown', { bubbles: true })); } }, true);
    // champ au repos (recherche, champs des menus) : l'app le dessine sur le verre ; la page ne le montre que pendant la frappe
    const idleQ = el => document.activeElement !== el && (el.id === 'lib-q' || el.matches('.pop input') && /^(text|password|search|number|url|email|)$/.test(el.type));
    const readEl = (ops, el, alpha, holes, isRoot, ox, oy) => {
      const c = getComputedStyle(el);
      if (c.display === 'none') return;
      // la bulle des choix glissants (et sa copie colorée) est dessinée par l'app : pas dans l'image
      if (!isRoot && el.matches('.lgr,.lib-ghost,.lg-tint,.lg-thumb')) return;
      if (!isRoot && el.matches('.lg-seg') && nativeSeg(el)) return;   // le vrai sélecteur d'Apple
      if (el.tagName === 'svg' && el.parentElement && el.parentElement.matches('.ps-top > .ps-btn')) return;   // bouton standard d'Apple, dessiné par l'app
      const r = el.getBoundingClientRect();
      if (!isRoot && idleQ(el)) {
        const v = (el.type === 'password' ? '•'.repeat(el.value.length) : el.value) || el.placeholder, col = el.value ? c.color : getComputedStyle(el.parentElement).color;
        if (el.id !== 'lib-q') {
          if (!transparent(c.backgroundColor)) ops.push({ t: 'fill', c: c.backgroundColor, x: r.left, y: r.top, w: r.width, h: r.height, r: radiusOf(c, r.width, r.height) });
          const bw = parseFloat(c.borderTopWidth) || 0; if (bw > 0 && c.borderTopStyle !== 'none' && !transparent(c.borderTopColor)) ops.push({ t: 'stroke', c: c.borderTopColor, lw: bw, x: r.left, y: r.top, w: r.width, h: r.height, r: radiusOf(c, r.width, r.height) });
        }
        const ghost = !el.value && el.id !== 'lib-q'; if (ghost) ops.push({ t: 'save', a: .5 });
        ops.push({ t: 'text', font: `${c.fontStyle} ${c.fontWeight} ${c.fontSize} ${c.fontFamily}`, size: parseFloat(c.fontSize) || 16, color: col, ls: '0px', up: false, ul: null, s: v, max: r.width - (parseFloat(c.paddingLeft) || 0) - (parseFloat(c.paddingRight) || 0), x: r.left + (parseFloat(c.paddingLeft) || 0), y: r.top, h: r.height, w: r.width });
        if (ghost) ops.push({ t: 'restore' });
        return;
      }
      if (!isRoot && el.matches(FORM)) {   // champ de texte : la page le dessine, trou dans le verre
        if (r.width > 0 && r.height > 0) holes.push([R(r.left - ox), R(r.top - oy), R(r.width), R(r.height), R(radiusOf(c, r.width, r.height))]);
        return;
      }
      // réglette : dessinée comme le reste du menu (un trou dans le verre laissait voir le document derrière)
      if (!isRoot && el.type === 'range') {
        if (!(r.width > 40)) return;
        const mn = +el.min || 0, mx = el.max === '' ? 100 : +el.max, k = Math.max(0, Math.min(1, (el.value - mn) / (mx - mn || 1)));
        const cy = r.top + r.height / 2, tx = r.left + (r.width - 38) * k, root = getComputedStyle(document.documentElement), accent = c.accentColor && c.accentColor !== 'auto' ? c.accentColor : root.getPropertyValue('--accent').trim();
        ops.push({ t: 'save', a: alpha * (el.disabled ? .4 : 1) * .14 }, { t: 'fill', c: c.color, x: r.left, y: cy - 3, w: r.width, h: 6, r: 3 }, { t: 'restore' });
        ops.push({ t: 'fill', c: accent, x: r.left, y: cy - 3, w: tx - r.left + 19, h: 6, r: 3 });
        ops.push({ t: 'ring', bs: 'rgba(0, 0, 0, 0.2) 0px 2px 8px 0px', x: tx, y: cy - 12, w: 38, h: 24, r: 12 }, { t: 'fill', c: '#fff', x: tx, y: cy - 12, w: 38, h: 24, r: 12 });
        return;
      }
      // élément en cours d'apparition (animation d'ouverture de menu…) : on le dessine déjà fini, jamais à moitié
      // transparent (sinon textes gris une demi-seconde, puis noirs)
      const anim = !isRoot && el.getAnimations && el.getAnimations().some(x => x.playState === 'running' && x.effect && x.effect.getKeyframes().some(f => 'opacity' in f));
      const a = alpha * (isRoot || anim ? 1 : +c.opacity);
      if (a < 0.01) return;
      const vis = c.visibility !== 'hidden';
      const x = r.left, y = r.top, w = r.width, h = r.height, rad = radiusOf(c, w, h);
      ops.push({ t: 'save', a });
      if (c.clipPath && c.clipPath !== 'none' && !(el.parentElement && el.parentElement.classList.contains('lg-seg'))) ops.push({ t: 'clippath', cp: c.clipPath, x, y, w, h });
      if (vis && !isRoot && !el.matches('.lg-seg')) {   // (la barre d'un choix glissant : son verre est posé par l'app)
        const mask = c.webkitMaskImage || c.maskImage;
        const mu = mask && mask !== 'none' && /url\(["']?(.*?)["']?\)\s*$/.exec(mask);
        const bg = c.backgroundColor, bgi = c.backgroundImage;
        if (mu) ops.push({ t: 'mask', src: mu[1], x, y, w, h, fill: transparent(bg) ? c.color : bg, grad: bgi && bgi !== 'none' ? bgi : null });
        else {
          if (!transparent(bg)) ops.push({ t: 'fill', c: bg, x, y, w, h, r: rad });
          if (bgi && bgi !== 'none') {
            if (/linear-gradient/.test(bgi)) ops.push({ t: 'grad', g: bgi, x, y, w, h, r: rad });
            else { const u = /url\(["']?(.*?)["']?\)/.exec(bgi); if (u) ops.push({ t: 'img', src: u[1], x, y, w, h }); }
          }
        }
        const bw = parseFloat(c.borderTopWidth) || 0;
        if (bw > 0 && c.borderTopStyle !== 'none' && !transparent(c.borderTopColor)) ops.push({ t: 'stroke', c: c.borderTopColor, lw: bw, x, y, w, h, r: rad });
        if (c.boxShadow && c.boxShadow !== 'none') ops.push({ t: 'ring', bs: c.boxShadow, x, y, w, h, r: rad });
        for (const ps of ['::before', '::after']) {
          const p = getComputedStyle(el, ps);
          if (p.content === 'none' || p.display === 'none' || p.position !== 'absolute') continue;
          const pw = parseFloat(p.width), ph = parseFloat(p.height), pl = parseFloat(p.left), pt = parseFloat(p.top), pa = +p.opacity;
          if (!(pw > 0 && ph > 0) || isNaN(pl) || isNaN(pt) || pa < .01) continue;
          const pm0 = p.transform && p.transform !== 'none' ? new DOMMatrix(p.transform) : null;   // rond des interrupteurs, glissé à droite quand c'est allumé
          const px = x + (parseFloat(c.borderLeftWidth) || 0) + pl + (parseFloat(p.marginLeft) || 0) + (pm0 ? pm0.e : 0), py = y + (parseFloat(c.borderTopWidth) || 0) + pt + (parseFloat(p.marginTop) || 0) + (pm0 ? pm0.f : 0), pr = radiusOf(p, pw, ph);
          ops.push({ t: 'save', a: pa });
          const pm = /url\(["']?(.*?)["']?\)/.exec(p.webkitMaskImage || p.maskImage || '');
          if (pm) { if (!transparent(p.backgroundColor)) ops.push({ t: 'mask', src: pm[1], x: px, y: py, w: pw, h: ph, fill: p.backgroundColor, grad: null }); }
          else if (!transparent(p.backgroundColor)) ops.push({ t: 'fill', c: p.backgroundColor, x: px, y: py, w: pw, h: ph, r: pr });
          if (p.boxShadow && p.boxShadow !== 'none') ops.push({ t: 'ring', bs: p.boxShadow, x: px, y: py, w: pw, h: ph, r: pr });
          const pbw = parseFloat(p.borderTopWidth) || 0;
          if (pbw > 0 && p.borderTopStyle !== 'none' && !transparent(p.borderTopColor)) ops.push({ t: 'stroke', c: p.borderTopColor, lw: pbw, x: px, y: py, w: pw, h: ph, r: pr });
          ops.push({ t: 'restore' });
        }
      }
      if (el instanceof SVGSVGElement) {
        if (vis && w > 0 && h > 0) {
          const tr = c.transform && c.transform !== 'none' ? new DOMMatrix(c.transform) : null;
          const sw = tr ? parseFloat(c.width) || w : w, sh = tr ? parseFloat(c.height) || h : h;
          ops.push({ t: 'svg', src: 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svgText(el, sw, sh)), x, y, w, h, sw, sh, tr: tr ? [tr.a, tr.b, tr.c, tr.d] : null });
        }
        ops.push({ t: 'restore' }); return;
      }
      const tag = el.tagName;
      if (tag === 'IMG' || tag === 'CANVAS' || tag === 'VIDEO') {
        if (vis) ops.push({ t: 'el', el, x, y, w, h });
        ops.push({ t: 'restore' }); return;
      }
      if (!isRoot && (c.overflowX !== 'visible' || c.overflowY !== 'visible')) ops.push({ t: 'clip', x, y, w, h, r: rad });
      if (vis && el.matches('.look-sync')) {   // pastille de la synchronisation
        const p = getComputedStyle(el, '::before');
        if (p.content !== 'none' && p.content !== 'normal') ops.push({ t: 'text', font: `${p.fontWeight} ${p.fontSize} ${p.fontFamily}`, size: parseFloat(p.fontSize) || 12, color: p.color, ls: '0px', s: '●', x: r.left + (parseFloat(c.paddingLeft) || 0), y: r.top + (parseFloat(c.paddingTop) || 0), w: 12, h: parseFloat(c.lineHeight) || 17 });
      }
      const cutTxt = c.overflowX !== 'visible' && c.whiteSpace === 'nowrap' && !isRoot && el.scrollWidth > el.clientWidth + 1 && el.childElementCount === 0;   // texte trop long : arrêté après la dernière lettre entière, sans points
      for (const ch of el.childNodes) {
        if (ch.nodeType === 3) { if (vis) { const n0 = ops.length; textOps(ops, ch, c); if (cutTxt && ops.length === n0 + 1) { ops[n0].max = r.right - (parseFloat(c.paddingRight) || 0) - ops[n0].x; ops[n0].dots = el.matches('.ps-n'); } } }
        else if (ch.nodeType === 1) readEl(ops, ch, a, holes, false, ox, oy);
      }
      ops.push({ t: 'restore' });
    };
    // Dessin (après chargement des images)
    const render = async (ctx, ops, ox, oy, k) => {
      const srcs = new Map();
      for (const o of ops) if (o.src && !srcs.has(o.src)) srcs.set(o.src, loadImg(o.src, o.t === 'svg' ? svgCache : urlCache));
      const imgs = new Map();
      for (const [s, p] of srcs) imgs.set(s, await p);
      const al = [1];
      for (const o of ops) {
        const x = o.x - ox, y = o.y - oy;
        switch (o.t) {
          case 'save': ctx.save(); al.push(al[al.length - 1] * o.a); ctx.globalAlpha = al[al.length - 1]; break;
          case 'restore': ctx.restore(); al.pop(); break;
          case 'clippath': clipPath(ctx, { clipPath: o.cp }, x, y, o.w, o.h); break;
          case 'clip': rrect(ctx, x, y, o.w, o.h, o.r); ctx.clip(); break;
          case 'ring': shadowRing(ctx, { boxShadow: o.bs }, x, y, o.w, o.h, o.r); break;
          case 'fill': ctx.fillStyle = o.c; rrect(ctx, x, y, o.w, o.h, o.r); ctx.fill(); break;
          case 'grad': { const g = parseGrad(ctx, o.g, x, y, o.w, o.h); if (g) { ctx.fillStyle = g; rrect(ctx, x, y, o.w, o.h, o.r); ctx.fill(); } break; }
          case 'stroke': ctx.strokeStyle = o.c; ctx.lineWidth = o.lw; rrect(ctx, x + o.lw / 2, y + o.lw / 2, o.w - o.lw, o.h - o.lw, o.r - o.lw / 2); ctx.stroke(); break;
          case 'img': { const im = imgs.get(o.src); if (im) ctx.drawImage(im, x, y, o.w, o.h); break; }
          case 'el': try { if (o.el.tagName === 'IMG' && !o.el.complete && o.el.decode) await o.el.decode(); ctx.drawImage(o.el, x, y, o.w, o.h); } catch (_) {} break;
          case 'svg': {
            const im = imgs.get(o.src); if (!im) break;
            if (o.tr) { ctx.save(); ctx.translate(x + o.w / 2, y + o.h / 2); ctx.transform(o.tr[0], o.tr[1], o.tr[2], o.tr[3], 0, 0); ctx.drawImage(im, -o.sw / 2, -o.sh / 2, o.sw, o.sh); ctx.restore(); }
            else ctx.drawImage(im, x, y, o.w, o.h);
            break;
          }
          case 'mask': {
            const im = imgs.get(o.src); if (!im) break;
            const tmp = document.createElement('canvas');
            tmp.width = Math.max(1, Math.round(o.w * k)); tmp.height = Math.max(1, Math.round(o.h * k));
            const t = tmp.getContext('2d');
            t.drawImage(im, 0, 0, tmp.width, tmp.height);
            t.globalCompositeOperation = 'source-in';
            t.fillStyle = (o.grad && parseGrad(t, o.grad, 0, 0, tmp.width, tmp.height)) || o.fill; t.fillRect(0, 0, tmp.width, tmp.height);
            ctx.drawImage(tmp, x, y, o.w, o.h);
            break;
          }
          case 'text': {
            ctx.font = o.font; ctx.fillStyle = o.color; ctx.textBaseline = 'alphabetic';
            if ('letterSpacing' in ctx) ctx.letterSpacing = o.ls;
            const fm = ctx.measureText('Hg'), asc = fm.fontBoundingBoxAscent || o.size * .8, desc = fm.fontBoundingBoxDescent || o.size * .2;
            const by = y + (o.h - asc - desc) / 2 + asc;
            let str = o.up ? o.s.toUpperCase() : o.s;
            if (o.max > 0 && ctx.measureText(str).width > o.max) { while (str.length > 1 && ctx.measureText(str).width > o.max) str = str.slice(0, -1); str = str.trimEnd(); if (o.dots) { while (str.length > 1 && ctx.measureText(str + '…').width > o.max) str = str.slice(0, -1); str = str.trimEnd() + '…'; } }   // « … » seulement dans la barre latérale
            ctx.fillText(str, x, by);
            if (o.ul) {
              const [lw, off, col, sty] = o.ul, ly = by + off + lw / 2; ctx.save();
              ctx.strokeStyle = col || o.color; ctx.lineWidth = lw; ctx.beginPath();
              if (sty === 'wavy') { const a = Math.max(1.4, lw), p = a * 4; ctx.moveTo(x, ly + a); for (let q = 0; q < o.w; q += p) { ctx.quadraticCurveTo(x + q + p / 4, ly - a, x + q + p / 2, ly + a); ctx.quadraticCurveTo(x + q + p * .75, ly + a * 3, x + q + p, ly + a); } }
              else { if (sty === 'dotted') { ctx.lineCap = 'round'; ctx.setLineDash([.01, lw * 2.2]); } else if (sty === 'dashed') ctx.setLineDash([lw * 3, lw * 2]);
                ctx.moveTo(x, ly); ctx.lineTo(x + o.w, ly); if (sty === 'double') { ctx.moveTo(x, ly + lw * 2); ctx.lineTo(x + o.w, ly + lw * 2); } }
              ctx.stroke(); ctx.restore();
            }
            if (o.st) { ctx.fillStyle = o.st; ctx.fillRect(x, by - o.size * .3, o.w, Math.max(1, o.size / 14)); }
            break;
          }
        }
      }
    };

    /* ----- Cache des images par bulle ----- */
    const st = new WeakMap();   // bulle → { v, sig, w, h, holes, busy, dirty, tint }
    let ver = 1, pressUntil = 0, innerScroll = -1e9, innerScrolled = null;
    const lhOf = (e, s) => s.sc ? e.scrollHeight : e.offsetHeight;
    const live = new Set();
    const stateOf = e => { let s = st.get(e); if (!s) { s = { v: 0, w: 0, h: 0, holes: [], busy: false, dirty: true, ok: false }; st.set(e, s); } return s; };
    const dirty = e => { const s = st.get(e); if (s) s.dirty = true; };
    const bubbleOf = n => { const el = n && (n.nodeType === 1 ? n : n.parentElement); if (!el || !el.closest) return null; let b = el.closest(GSEL); if (!b) return null; for (let p = b.parentElement && b.parentElement.closest(GSEL); p; p = p.parentElement && p.parentElement.closest(GSEL)) b = p; return b; };
    // teinte du verre : réglage d'opacité des barres (Transparente / Intermédiaire / Opaque), couleur des panneaux
    let tintC = null;
    const tintNow = () => {
      if (tintC) return tintC;
      const root = document.documentElement, g = root.dataset.glass || '';
      // Transparente = verre clair d'Apple (-1), Intermédiaire = verre normal (0), Opaque = verre teinté de la couleur des panneaux
      const a = g === 'opaque' ? .85 : g === 'mi' ? 0 : -1;
      const t = document.createElement('canvas').getContext('2d');
      t.fillStyle = '#ffffff'; t.fillStyle = (getComputedStyle(root).getPropertyValue('--panel') || '').trim() || '#ffffff';
      const f = t.fillStyle; let rgb = [1, 1, 1];
      if (f[0] === '#') rgb = [1, 3, 5].map(i => parseInt(f.slice(i, i + 2), 16) / 255);
      else { const m = /rgba?\(([^)]*)\)/.exec(f); if (m) rgb = m[1].split(',').slice(0, 3).map(v => parseFloat(v) / 255); }
      return (tintC = [...rgb.map(v => Math.round(v * 1000) / 1000), a]);
    };
    const hideMarks = (e, on) => {
      // contenu invisible (mais touchable) ; les champs de texte restent visibles
      const walk = n => {
        for (const ch of n.children) {
          if (ch.matches(FORM) && !idleQ(ch)) { ch.removeAttribute('data-ngh'); continue; }
          if (!ch.matches(FORM) && ch.querySelector(FORM)) { ch.removeAttribute('data-ngh'); walk(ch); }
          else if (on) { if (!ch.hasAttribute('data-ngh')) ch.setAttribute('data-ngh', ''); }
          else ch.removeAttribute('data-ngh');
        }
      };
      walk(e);
      // texte posé directement dans la bulle (ex. « Nouvelle page ») : rendu transparent
      const txt = on && [...e.childNodes].some(n => n.nodeType === 3 && n.nodeValue.trim());
      if (txt !== e.classList.contains('ng-txt')) e.classList.toggle('ng-txt', txt);
    };
    const release = e => { e.classList.remove('ng-on', 'ng-txt'); hideMarks(e, false); for (const x of e.querySelectorAll('[data-ngh]')) x.removeAttribute('data-ngh'); const s = st.get(e); if (s) { s.ok = false; s.dirty = true; s.gen = (s.gen || 0) + 1; } };
    const done = new Map();   // derniers menus dessinés : contenu → images
    const paint = async (e, s, w, h) => {
      s.busy = true; s.dirty = false;
      const lw0 = e.offsetWidth || w, lh0 = lhOf(e, s) || h;
      const g0 = s.gen || 0;   // relâchée pendant le dessin : l'image d'avant ne doit plus cacher la page
      try {
        // lecture synchrone, contenu montré le temps de lire ses vrais styles (aucun dessin à l'écran entre les deux)
        const was = e.classList.contains('ng-on');
        e.classList.add('ng-paint');
        const q0 = e.getBoundingClientRect(), holes = [], ops = [];
        const r = { left: q0.left, top: q0.top - (s.sc ? e.scrollTop * w / (e.offsetWidth || w) : 0) };   // menu qui défile : tout son contenu, pas seulement la partie visible
        try { readEl(ops, e, 1, holes, true, r.left, r.top); } finally { e.classList.remove('ng-paint'); }
        // rien n'a changé dans ce qui se voit (même textes, couleurs, places) : on garde l'image, aucun travail
        const sig = w.toFixed(1) + 'x' + h.toFixed(1) + JSON.stringify(ops.map(o => o.x == null ? o : { ...o, x: Math.round((o.x - r.left) * 4), y: Math.round((o.y - r.top) * 4) }), (key, v) => v instanceof Element ? (v.currentSrc || v.tagName) : v) + JSON.stringify(holes);
        if (s.ok && sig === s.sig) { s.holes = holes; if (!e.classList.contains('ng-on')) { e.classList.add('ng-on'); hideMarks(e, true); } return; }
        const k = Math.min(DPR(), Math.sqrt(9e6 / (w * h)), 15000 / h), isPop = e.matches('.pop'), hit = isPop && done.get(sig + Math.min(DPR(), Math.sqrt(9e6 / (w * h)), 15000 / h)), cv = document.createElement('canvas');   // un pixel de l'image = un pixel de l'écran
        cv.width = Math.max(1, Math.ceil(w * k)); cv.height = Math.max(1, Math.ceil(h * k));
        if (!hit) { const ctx = cv.getContext('2d'); ctx.scale(k, k); await render(ctx, ops, r.left, r.top, k); }   // menu déjà dessiné : son image est prête
        if (s.dirty) return;   // changé pendant le dessin : on recommence
        // encodage PNG hors du fil principal (toBlob) : la page ne se fige pas pendant qu'un menu s'ouvre
        const toB64 = c => new Promise(res => c.toBlob(bl => { if (!bl) return res(null); const fr = new FileReader(); fr.onload = () => res(fr.result); fr.onerror = () => res(null); fr.readAsDataURL(bl); }, 'image/png'));
        // même menu déjà dessiné : son image est prête, il s'ouvre tout de suite
        const url = hit ? hit[0] : await toB64(cv);
        if (!url) throw new Error('encode');
        if ((s.gen || 0) !== g0) { s.dirty = true; return; }
        // choix glissants : même image en couleur d'accent, que l'app montre seulement dans la bulle
        let url2 = null;
        const th = [...e.querySelectorAll('.lg-thumb')].find(t => t.parentElement && !nativeSeg(t.parentElement));
        if (th && !th.closest('.lgr')) {
          const tint = th.parentElement.querySelector('.lg-tint-o');
          const ac = (tint && getComputedStyle(tint).color) || getComputedStyle(document.documentElement).getPropertyValue('--accent').trim() || '#007aff';
          // seulement les icônes et textes (pas les fonds des pilules : sinon la bulle devient un aplat de couleur)
          const c2 = document.createElement('canvas'); c2.width = cv.width; c2.height = cv.height;
          const x2 = c2.getContext('2d'); x2.scale(k, k);
          await render(x2, ops.filter(o => !/^(fill|grad|stroke|ring)$/.test(o.t)), r.left, r.top, k);
          x2.setTransform(1, 0, 0, 1, 0, 0); x2.globalCompositeOperation = 'source-in'; x2.fillStyle = ac; x2.fillRect(0, 0, c2.width, c2.height);
          url2 = hit && hit[1] || await toB64(c2);
          if ((s.gen || 0) !== g0) { s.dirty = true; return; }
        }
        if (isPop) { done.delete(sig + k); done.set(sig + k, [url, url2]); if (done.size > 12) done.delete(done.keys().next().value); }
        s.v = ++ver; s.w = w; s.h = h; s.holes = holes; s.ok = true; s.sig = sig;
        s.iw = cv.width / k; s.ih = cv.height / k; s.lw = lw0; s.lh = lh0; s.stale = false; s.ps = w / s.lw;
        H.plumeGlassImg.postMessage({ id: idOf(e), v: s.v, png: url.slice(url.indexOf(',') + 1), png2: url2 ? url2.slice(url2.indexOf(',') + 1) : '' });
        e.classList.add('ng-on');
        hideMarks(e, true);
        s.hideAt = 0;
        if (e.matches('.pop')) postNow();   // l'image et sa taille arrivent ensemble
        // couleurs encore en transition au premier dessin (ouverture de menu, changement de section) : on redessine
        // une fois qu'elles sont arrivées
        if (!s.settled) { s.settled = true; setTimeout(() => { dirty(e); kick(300); }, 450); }
        kick(300);
      } catch (err) {
        console.log('[G] ' + err); s.ok = false; release(e); s.dirty = false; s.bad = performance.now() + 3000;   // pas de boucle d'essais
      } finally { s.busy = false; if (s.dirty) kick(100); }
    };

    // Ce qui ne change qu'avec la page (liste des bulles, parents qui coupent ou s'effacent) est lu une fois par
    // changement (epoch) ; à chaque image on ne relit que les positions : le défilement reste fluide.
    let epoch = 1, cEpoch = 0, cands = [], frameN = 0, lastRebuild = -1e9, urgent = false;
    const GLUE = true;   // false = verre de l'app aussi sur ce qui défile (léger décalage pendant le défilement)
    const bump = () => { epoch++; };
    const animated = s => (s.animationName && s.animationName !== 'none') ||
      (/(^|,\s*)(all|opacity)(\s|,|$)/.test(s.transitionProperty) && /[1-9]/.test(s.transitionDuration));
    const rebuild = () => {
      cEpoch = epoch; cands = [];
      for (const e of document.querySelectorAll(GSEL)) {
        if (e.closest(SKIP)) continue;
        if (e.parentElement && e.parentElement.closest(GSEL)) continue; // pas de bulle dans la bulle
        const c = getComputedStyle(e); if (c.display === 'none' || c.visibility === 'hidden') continue;
        const clips = [], ops = []; const key = keyOf(e); let o = 1, gone = false, fixedAnc = false, pin = c.position === 'fixed', pinAt = pin ? e : null, glued = false;
        for (let a = e.parentElement; a && a !== document.documentElement; a = a.parentElement) {
          const s = getComputedStyle(a);
          if (s.position === 'fixed' || s.position === 'sticky') fixedAnc = true;
          if (s.display === 'none' || s.visibility === 'hidden' && !a.contains(e)) { gone = true; break; }
          const still = key && a.closest('#lib-body');   // boutons épinglés : pas de fondu quand la section change
          if (still) { /* toujours opaques */ } else if (animated(s) || (a.getAnimations && a.getAnimations().length)) ops.push(a); else o *= +s.opacity;
          if (s.display !== 'contents' && !pin && (s.overflowX !== 'visible' || s.overflowY !== 'visible')) { clips.push(a); if (/auto|scroll/.test(s.overflowY)) glued = true; }
          if (s.position === 'fixed') { pin = true; if (!pinAt) pinAt = a; }   // épinglé : ni coupé ni emporté par la zone qui défile
        }
        if (gone || o < .02) continue;
        if (e.closest('#library') && !e.closest('#lib-body')) { fixedAnc = true; glued = false; }   // titre et barre latérale de la bibliothèque : ne défilent pas
        // bulle posée dans une zone qui défile (bibliothèque, ⋯ des fichiers, barres de code dans le document) :
        // c'est la page qui dessine son verre, collé au pixel au contenu (le verre de l'app arriverait une image trop tard)
        // (toujours pareil pour une même zone, qu'elle ait assez de contenu pour défiler ou non ; les rangées
        // d'outils qui défilent sur le côté gardent le verre de l'app, comme le reste de leur barre)
        if (GLUE && !fixedAnc && c.position !== 'fixed' && c.position !== 'sticky') { e.classList.add('ng-flat'); continue; }   // défile avec la page entière
        if (GLUE && glued) { e.classList.add('ng-flat'); continue; }
        // menu ou panneau dont le contenu défile lui-même : le verre ne bouge pas, l'app fait défiler son image dedans
        // (iPhone et iPad : c'est le défilement d'iOS qui le fait avancer, voir MenuScroller ; la page ne fait que suivre)
        if (window.__plumeScroll && /auto|scroll/.test(c.overflowY) && !e.classList.contains('ng-sc')) e.classList.add('ng-sc');
        const sc = (/auto|scroll/.test(c.overflowY) || e.classList.contains('ng-sc')) && e.scrollHeight > e.clientHeight + 1;
        const thumbs = [...e.querySelectorAll('.lg-thumb')].filter(t => !t.closest('.lgr,.lg-tint'));
        // choix glissants d'un menu : leur barre est en verre elle aussi, pour que la bulle ait un bord à déformer
        const tracks = [...e.querySelectorAll('.lg-seg')].filter(t => !t.closest('.lgr,.lg-tint')).map(t => ({ t, r: parseFloat(getComputedStyle(t).borderTopLeftRadius) || 0 }));
        e.classList.remove('ng-flat');
        cands.push({ e, pinAt, sc, head: e.querySelector(':scope > .ol-head,:scope > .ps-top'), clips, ops, o, thumbs, tracks, rad: parseFloat(c.borderTopLeftRadius) || 0, occ: -99, over: null, hid: false, lx: NaN, ly: NaN });
      }
    };
    const measure = () => {
      const vv = window.visualViewport, ox = vv ? vv.offsetLeft : 0, oy = vv ? vv.offsetTop : 0;
      const out = [], seen = new Set();
      frameN++;
      const nowT = performance.now();
      const fresh = cEpoch !== epoch && (urgent || nowT - lastRebuild > 120);   // menu qui s'ouvre : tout de suite
      if (fresh) urgent = false;
      if (fresh) { lastRebuild = nowT; rebuild(); } else if (cEpoch !== epoch) kick(150);
      if (!(vv && vv.scale > 1.02)) for (const cd of cands) {
        const e = cd.e;
        if (!e.isConnected) continue;
        const r = e.getBoundingClientRect(); if (r.width < 8 || r.height < 8) continue;
        let o = cd.o * +getComputedStyle(e).opacity;
        for (const a of cd.ops) o *= +getComputedStyle(a).opacity;
        let l = 0, t = 0, rr = innerWidth, bb = innerHeight;
        for (const a of cd.clips) { const q = a.getBoundingClientRect(); l = Math.max(l, q.left); t = Math.max(t, q.top); rr = Math.min(rr, q.right); bb = Math.min(bb, q.bottom); }
        // barre d'outils qui défile : une bulle presque sortie s'efface au lieu de laisser un bout coupé (l'app coupe les autres en fondu)
        if (cd.clips.length && e.matches('.tb-group')) { const vis = Math.min(r.right, rr) - Math.max(r.left, l); if (vis < Math.min(24, r.width)) o *= Math.max(.03, Math.min(1, (vis - 12) / 12)); }
        // hors de la zone visible (défilée) : on garde son image, pour qu'elle revienne sans clignoter
        if (o < .02 || rr - l < 2 || bb - t < 2 || r.right <= l || r.left >= rr || r.bottom <= t || r.top >= bb) { if (st.get(e) && st.get(e).ok) seen.add(e); continue; }
        // recouverte par autre chose que des bulles (feuille, fenêtre) ? alors pas de verre
        // (centre + 4 points vers les coins : centre caché, ou 2 coins cachés = bulle cachée).
        // Relu quand la page change, ou toutes les 8 images si la bulle bouge.
        const moved = Math.abs(r.left - cd.lx) > .5 || Math.abs(r.top - cd.ly) > .5;
        if (fresh || (moved && frameN - cd.occ >= 8)) {
          cd.occ = frameN; cd.lx = r.left; cd.ly = r.top; cd.over = null; cd.ct = -1e9; cd.cb = 1e9;
          let hidden = 0;
          // bande collée en haut ou en bas (titre + recherche de la bibliothèque…) : la bulle qui passe dessous
          // garde son verre, coupé au bord de la bande (jamais remplacé par l'ancien fond plus sombre)
          const band = h => { for (let a = h, i = 0; a && a !== document.body && i < 8; a = a.parentElement, i++) { const p = getComputedStyle(a).position; if (p === 'sticky' || p === 'fixed' || p === 'absolute') return a; } return null; };
          const L = Math.max(r.left, l), T = Math.max(r.top, t), W = Math.min(r.right, rr) - L, Hh = Math.min(r.bottom, bb) - T;
          for (const [fx, fy, wgt] of [[.5, .5, 2], [.2, .25, 1], [.8, .25, 1], [.2, .75, 1], [.8, .75, 1]]) {
            let hit = document.elementFromPoint(L + W * fx, T + Hh * fy);
            if (hit && hit.classList.contains('pop-scrim')) hit = document.elementsFromPoint(L + W * fx, T + Hh * fy).find(x => !x.classList.contains('pop-scrim'));
            if (!hit || e.contains(hit) || hit.contains(e)) continue;
            const ob = bubbleOf(hit);
            if (ob && ob !== e && ob.matches(FLOAT)) { if (!cd.over) cd.over = ob; continue; }
            const bd = !ob && band(hit);
            if (bd && !bd.contains(e)) {
              const q = bd.getBoundingClientRect();
              if (q.bottom < r.bottom - 1 && q.top <= r.top + 1) { cd.ct = Math.max(cd.ct, q.bottom); continue; }
              if (q.top > r.top + 1 && q.bottom >= r.bottom - 1) { cd.cb = Math.min(cd.cb, q.top); continue; }
            }
            hidden += wgt;
          }
          cd.hid = hidden >= 2;
        }
        if (cd.hid) continue;
        if (cd.ct > t) t = cd.ct;
        if (cd.cb < bb) bb = cd.cb;
        if (bb - t < 2 || r.bottom <= t || r.top >= bb) { if (st.get(e) && st.get(e).ok) seen.add(e); continue; }
        // bulle coupée par une rangée qui défile (iPhone) : la page la dessine comme avant (fondu), pas de verre coupé net
        const over = cd.over;
        const s = stateOf(e);
        // taille de mise en page (sans l'agrandissement d'une animation) : on ne redessine pas à chaque image d'une animation
        const lw = e.offsetWidth || r.width, sc = r.width / lw; s.sc = cd.sc; const lh = lhOf(e, s) || r.height, sy = cd.sc ? e.scrollTop * sc : 0;
        if (Math.abs(lw - (s.lw || 0)) > .6 || Math.abs(lh - (s.lh || 0)) > .6) s.dirty = true;
        if (s.bad && performance.now() > s.bad) { s.bad = 0; s.dirty = true; }
        // première apparition (menu qui s'ouvre…) : la page ne montre pas son ancien dessin gris en attendant
        // l'image ; la bulle apparaît d'un coup, déjà finie. Filet : au bout de 1,5 s sans image (hors dessin en cours), la page la redessine.
        if (!s.ok && !s.bad) {
          if (!e.classList.contains('ng-on')) { e.classList.add('ng-on'); hideMarks(e, true); s.hideAt = nowT; }
          else if (s.hideAt && !s.busy && nowT - s.hideAt > 1500) { release(e); s.bad = nowT + 3000; s.hideAt = 0; kick(3200); }
        }
        if (s.dirty && !s.busy && !s.bad) {
          if (nowT - (s.at || -1e9) > 150 || nowT < pressUntil) { s.at = nowT; paint(e, s, r.width, cd.sc ? lh * sc : r.height); } else kick(160);
        }
        seen.add(e);
        if (!s.ok) continue;
        const rad = Math.min(cd.rad, r.width / 2, r.height / 2);
        // bulles des choix glissants : position (sans le gonflement de la page), appuyée ou non
        const th = [];
        for (const t of cd.thumbs) {
          if (!t.isConnected || +t.style.opacity === 0 || nativeSeg(t.parentElement)) continue;
          const q = t.getBoundingClientRect(), tw = t.offsetWidth, tH = t.offsetHeight;
          if (tw < 2 || q.width < 1) continue;
          const cx = q.left + q.width / 2, cy = q.top + q.height / 2, k = r.width / lw;
          const ch = t.parentElement, hold = t.classList.contains('lg-hold') || ch.classList.contains('lg-drag');
          th.push([R(cx - tw * k / 2 - r.left), R(cy - tH * k / 2 - r.top + sy), R(tw * k), R(tH * k), hold ? 1 : 0]);
        }
        const tk = [], sg = [];
        // bouton de la barre latérale : dans l'en-tête, qui ne défile pas (sa place ne dépend jamais du défilement)
        const pb = e.matches('.plume-side') && e.querySelector('.ps-top > .ps-btn'), pr = pb && pb.getBoundingClientRect();
        for (const { t, r: tr } of cd.tracks) {
          const q = t.getBoundingClientRect(); if (q.width < 8 || q.height < 8) continue;
          if (nativeSeg(t)) {
            const os = segOpts(t), key = idOf(e) + ':' + idOf(t), tint = t.querySelector('.lg-tint-o'); segById.set(key, t);
            sg.push({ k: key, x: R(q.left - r.left), y: R(q.top - r.top + sy), w: R(q.width), h: R(q.height), l: os.map(b => b.textContent.trim()), ws: os.map(b => R(b.offsetWidth)),
              s: os.findIndex(b => b.getAttribute('aria-checked') === 'true'), c: tint ? getComputedStyle(tint).color : getComputedStyle(t).getPropertyValue('--accent').trim(), f: parseFloat(getComputedStyle(os[0]).fontSize) || 16 });
            continue;
          }
          tk.push([R(q.left - r.left), R(q.top - r.top + sy), R(q.width), R(q.height), R(Math.min(tr, q.width / 2, q.height / 2))]);
        }
        const cut = l > r.left + .5 || t > r.top + .5 || rr < r.right - .5 || bb < r.bottom - .5;
        const pop = e.matches('.pop'); let ax = .5, ay = 0;
        if (pop) { const m = /^(-?[\d.]+)px (-?[\d.]+)px/.exec(e.style.transformOrigin); if (m) { ax = Math.min(1, Math.max(0, m[1] / r.width)); ay = Math.min(1, Math.max(0, m[2] / r.height)); } }
        // menu dont le contenu change de taille : l'ancien reste entier jusqu'à ce que le nouveau soit dessiné
        if (pop && s.last && (s.dirty || s.busy) && (Math.abs(lw - s.lw) > .6 || Math.abs(lh - s.lh) > .6)) { out.push({ e, over, d: { ...s.last } }); continue; }
        out.push({ e, over, d: { id: idOf(e), x: R(r.left + ox), y: R(r.top + oy), w: R(r.width), h: R(r.height), r: R(rad),
          o: Math.round(Math.min(1, o) * 100) / 100, v: s.stale ? -1 : s.v, sy: R(sy), fh: cd.sc && cd.head ? R(cd.head.offsetHeight * sc) : 0, iw: Math.round(s.iw * sc / (s.ps || 1) * 1e4) / 1e4, ih: Math.round(s.ih * sc / (s.ps || 1) * 1e4) / 1e4, holes: sy ? s.holes.map(q => [q[0], q[1] - R(sy), q[2], q[3], q[4]]) : s.holes,
          z: pop ? 2 : e.matches('.st-side,.outline-side') ? -1 : 0, clip: cut ? [R(l + ox), R(t + oy), R(rr - l), R(bb - t)] : null, th, tk, sg, sb: pr ? [R(pr.left + pr.width / 2 - r.left), R(pr.top + pr.height / 2 - pb.parentElement.getBoundingClientRect().top)] : null, m: pop ? 1 : e.matches('.plume-side') ? 2 : 0, ax: Math.round(ax * 100) / 100, ay: Math.round(ay * 100) / 100 } });
        s.last = out[out.length - 1].d;
      }
      // deux bulles de barre qui se chevauchent (rangée qui défile sous la bulle ✦ ⋯) : celle de dessous est coupée
      // juste avant l'autre, comme dans la page (sinon les deux verres se fondent en une bulle trop large)
      for (const a of out) for (const q of out) {
        if (a === q || a.over || q.over) continue;
        const A = a.d, Q = q.d;
        const ix = Math.min(A.x + A.w, Q.x + Q.w) - Math.max(A.x, Q.x), iy = Math.min(A.y + A.h, Q.y + Q.h) - Math.max(A.y, Q.y);
        if (ix <= 0 || iy <= A.h * .5) continue;
        const vx = d => d.clip ? [Math.max(d.x, d.clip[0]), Math.min(d.x + d.w, d.clip[0] + d.clip[2])] : [d.x, d.x + d.w], va = vx(A), vq = vx(Q);
        if (Math.min(va[1], vq[1]) <= Math.max(va[0], vq[0])) continue;   // rangée défilée : les parties visibles ne se touchent pas
        // celle de dessous = celle que le point au milieu du chevauchement ne touche pas
        const hit = document.elementFromPoint(Math.max(A.x, Q.x) + ix / 2 - ox, Math.max(A.y, Q.y) + iy / 2 - oy);
        if (!hit || !a.e.contains(hit) === false) continue;
        if (!q.e.contains(hit)) continue;
        const c = A.clip ? [...A.clip] : [A.x, A.y, A.w, A.h];
        if (Q.x > A.x) { const right = Math.min(c[0] + c[2], Q.x - 6); c[2] = Math.max(0, right - c[0]); }
        else { const left = Math.max(c[0], Q.x + Q.w + 6); c[2] = Math.max(0, c[0] + c[2] - left); c[0] = left; }
        A.clip = c;
      }
      // une bulle posée sur une autre (menu sur la barre) est dessinée après elle
      for (const q of out) if (q.e.matches(FLOAT)) for (const a of out) if (a !== q && !a.e.matches(FLOAT) && a.d.z >= q.d.z &&
        a.d.x < q.d.x + q.d.w && q.d.x < a.d.x + a.d.w && a.d.y < q.d.y + q.d.h && q.d.y < a.d.y + a.d.h) q.d.z = a.d.z + 1;
      for (let pass = 0; pass < 2; pass++) for (const it of out) if (it.over) { const u = out.find(q => q.e === it.over); if (u && u.d.z <= it.d.z) u.d.z = it.d.z + 1; }
      for (const e of live) if (!seen.has(e)) release(e);
      live.clear(); for (const e of seen) live.add(e);
      return out.map(q => q.d).sort((a, b) => a.z - b.z);
    };
    let held = null;   // barre latérale en préparation : rien n'est envoyé avant qu'elle soit dessinée, puis tout part d'un coup
    const holdOver = () => { if (!held) return false; const s = held.el && st.get(held.el); if (held.el && !(s && s.ok && !s.busy) && performance.now() < held.end) return true; const h = held; held = null; h.done(); return false; };
    window.__plumeHeld = () => !!held;
    window.__plumeHold = el => { if (held) { const h = held; held = null; h.done(); } return new Promise(done => { held = { el, end: performance.now() + 400, done }; kick(500); }); };
    const postNow = () => { if (H && H.plumeGlass) { if (held && held.el) measure(); if (holdOver()) return; const s = JSON.stringify({ tint: tintNow(), items: measure() }); if (s !== sent) { sent = s; H.plumeGlass.postMessage(s); } } };
    const frame = () => {
      raf = 0;
      postNow();
      if (performance.now() < until && !raf) raf = requestAnimationFrame(frame);   // (jamais deux rappels par image)
    };
    const kick = ms => { until = Math.max(until, performance.now() + ms); if (!raf) raf = requestAnimationFrame(frame); };
    const dirtyFrom = n => { const b = bubbleOf(n); if (b) dirty(b); };
    const markAll = () => { tintC = null; for (const e of live) dirty(e); };
    // couleur de section / thème qui change en fondu : on redessine encore à la fin du fondu (sinon la couleur de
    // l'onglet précédent reste dans l'image)
    let settleT = 0;
    const settleAll = () => { clearTimeout(settleT); settleT = setTimeout(() => { markAll(); kick(400); settleT = setTimeout(() => { markAll(); kick(400); }, 500); }, 450); };
    const start = () => {
      new MutationObserver(recs => {
        let any = false;
        for (const m of recs) {
          if (m.type === 'attributes' && (m.attributeName === 'data-ngh' || m.oldValue === m.target.getAttribute(m.attributeName))) continue;
          if (m.type === 'attributes' && m.attributeName === 'class') {
            const strip = v => (v || '').split(/\s+/).filter(x => x && x !== 'ng-on' && x !== 'ng-paint' && x !== 'ng-txt' && x !== 'ng-flat' && x !== 'ng-sc').sort().join(' ');
            if (strip(m.oldValue) === strip(m.target.getAttribute('class'))) continue;   // nos propres classes
          }
          // animation de la bulle des choix glissants (position, couleur découpée, lettres) : l'app la suit image par image
          const tg = m.target;
          // tableau blanc qui bouge (carte, feuille) : rien à relire sur les bulles
          const te = tg.nodeType === 1 ? tg : tg.parentElement;
          if (te && te.closest('.cn-mini,.cn-page,.CodeMirror-scroll,.CodeMirror-vscrollbar,.CodeMirror-hscrollbar')) continue;
          if (tg.nodeType !== 1 && tg.parentElement && tg.parentElement.closest('.lgr')) continue;
          if (tg.nodeType === 1 && (tg.classList.contains('lg-thumb') || tg.closest('.lg-tint,.lgr') ||
              (m.attributeName === 'style' && tg.closest('.lg-seg')) || (m.attributeName === 'class' && tg.classList.contains('lg-seg')))) continue;
          any = true; bump();
          if (tg.nodeType === 1 && (tg.id === 'pop' || (tg.closest && tg.closest('#pop,.pop')))) urgent = true;
          const bb = bubbleOf(m.target);
          if (bb) dirty(bb);
          else if (m.type === 'attributes') { let hit = false; for (const e of live) if (m.target.contains(e)) { dirty(e); hit = true; } if (hit) settleAll(); }   // ancêtre (thème, section…)
        }
        if (any) kick(700);
      }).observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeOldValue: true,
        attributeFilter: ['class', 'style', 'hidden', 'open', 'aria-checked', 'aria-pressed', 'aria-selected', 'disabled', 'src', 'value'] });
      new MutationObserver(recs => {
        // nouvelle section : les boutons de la bibliothèque sont ceux de cette section, refaits à neuf (jamais
        // montrés un instant avec la couleur de la section d'avant)
        if (recs.some(m => m.attributeName === 'data-section')) {
          for (const e of live) if (e.closest('#library')) {
            const s = st.get(e); if (!s) continue; s.sig = null; s.dirty = true;
            if (e.matches('.plume-side,.ps-open,.lib-qw')) continue;   // toujours là : redessinés sans disparaître
            if (keyOf(e)) { s.stale = true; s.at = 0; } else { s.ok = false; s.hideAt = performance.now(); }   // verre gardé, icônes d'avant retirées
          }
        }
        if (recs.every(m => m.oldValue === document.documentElement.getAttribute(m.attributeName))) return;   // même valeur réécrite
        bump(); markAll(); kick(700); settleAll();
      }).observe(document.documentElement, { attributes: true, attributeOldValue: true });
      // pendant un défilement, le verre suit dans le même instant (pas une image plus tard) : collé aux boutons
      // menu que l'app fait défiler : elle a déjà déplacé l'image, la page met seulement ses boutons à la même place
      let appScroll = null, appAt = -1e9, stopTap = false;
      window.__plumePopScroll = (id, y, moving) => {
        for (const e of live) if (idOf(e) === id) {
          appScroll = moving ? e : null; if (moving) appAt = performance.now();
          e.scrollTop = y; if (!moving) kick(60); return;
        }
      };
      // toucher qui arrête un menu lancé : il ne choisit pas la ligne qui passait dessous
      addEventListener('pointerdown', e => { stopTap = performance.now() - appAt < 90 && e.isPrimary; }, true);
      addEventListener('touchstart', e => { if (performance.now() - appAt < 90 && e.cancelable) e.preventDefault(); }, { capture: true, passive: false });   // ni ligne grisée sous le doigt
      addEventListener('click', e => { if (stopTap && e.isTrusted) { stopTap = false; e.preventDefault(); e.stopImmediatePropagation(); } }, true);
      addEventListener('scroll', ev => {
        if (ev.target === appScroll && !st.get(appScroll)?.holes?.length) { innerScrolled = appScroll; innerScroll = performance.now(); return; }
        // une zone sans aucune bulle de verre (feuilles du carnet, bibliothèque, code) défile seule : rien à recalculer
        { let any = false; for (const c of cands) if (!(c.pinAt && ev.target !== c.pinAt && ev.target.contains(c.pinAt)) && (ev.target.contains(c.e) || c.e.contains(ev.target))) { any = true; break; } if (!any) return; }
        const b = bubbleOf(ev.target); if (b && b === ev.target) { innerScrolled = b; innerScroll = performance.now(); } if (b && b !== ev.target && ev.target !== document) dirty(b); kick(250); postNow(); }, { capture: true, passive: true });
      addEventListener('resize', () => { bump(); markAll(); kick(500); });
      if (window.visualViewport) { visualViewport.addEventListener('resize', () => kick(500)); visualViewport.addEventListener('scroll', () => kick(250)); }
      const segAnim = t => t && t.nodeType === 1 && t.closest && t.closest('.lg-thumb,.lg-tint,.lg-ch,.lgr');
      for (const ev of ['transitionrun', 'transitionend', 'animationstart', 'animationend']) addEventListener(ev, e => { if (segAnim(e.target)) { kick(400); return; }
        if (performance.now() - innerScroll < 250 && bubbleOf(e.target) === innerScrolled) return;   // lignes survolées pendant que le panneau défile
        bump(); dirtyFrom(e.target); kick(900); }, true);
      // état appuyé (:active) et survol : pas de mutation, on redessine la bulle touchée
      // (pas au simple survol de la souris : ce serait un dessin à chaque mouvement)
      const press = e => {
        const t = e.target && e.target.nodeType === 1 ? e.target : null;
        const inB = !!(t && t.closest && t.closest(GSEL));
        if (!inB && (e.pointerType === 'pen' || (/^key/.test(e.type) && !e.metaKey && !e.ctrlKey))) return;   // trait au stylet, frappe : rien à redessiner
        pressUntil = performance.now() + 400; if (inB || /^focus/.test(e.type)) bump(); dirtyFrom(e.target); kick(400); setTimeout(() => { dirtyFrom(e.target); kick(300); }, 180); };
      for (const ev of ['pointerdown', 'pointerup', 'pointercancel', 'keydown', 'keyup', 'focusin', 'focusout']) addEventListener(ev, press, true);
      if (matchMedia) matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => { bump(); markAll(); kick(800); });
      kick(1500);
    };
    document.body ? start() : document.addEventListener('DOMContentLoaded', start);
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
      const mo = new MutationObserver(ms => { if (ms.some(m => (m.target === document.body || /^(carnet|studio)$/.test(m.target.id) || m.target.closest('.cn-bar,.st-bar')) && !(m.type === 'attributes' && (m.attributeName === 'data-pdiv' || (m.attributeName === 'style' && m.target.hasAttribute('data-pdiv')))))) kick(); });
      mo.observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['hidden', 'class', 'style'] });
      addEventListener('resize', kick); kick();
    };
    document.body ? start() : document.addEventListener('DOMContentLoaded', start);
  })();
  document.addEventListener('DOMContentLoaded', mark);
  /* ---------- Échap dans la recherche de la bibliothèque : efface et referme le champ (avant : ouvrait le dernier fichier) ---------- */
  addEventListener('keydown', e => {
    const q = e.target; if (e.key !== 'Escape' || !q || q.id !== 'lib-q') return;
    e.preventDefault(); e.stopImmediatePropagation();
    if (q.value) { q.value = ''; q.dispatchEvent(new Event('input', { bubbles: true })); }
    q.blur(); document.documentElement.classList.remove('plume-q-open');
  }, true);
  /* ---------- Mac : une bulle d'outils répond sur toute sa hauteur (38 pt), pas seulement sur le bouton (32 pt) ---------- */
  if (isMac) {
    const near = e => {
      const g = e.target; if (e.button || !(g instanceof Element) || !g.matches('.tb-group')) return null;
      return [...g.querySelectorAll('.tb')].find(b => { const r = b.getBoundingClientRect(); return r.width && !b.disabled && e.clientX >= r.left - 3 && e.clientX <= r.right + 3; }) || null;
    };
    addEventListener('mousedown', e => { if (near(e)) e.preventDefault(); }, true);   // la sélection du texte reste en place
    addEventListener('click', e => { const b = e.isTrusted && near(e); if (b) { e.preventDefault(); e.stopImmediatePropagation(); b.click(); } }, true);
  }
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
  // Code sur iPhone : le groupe ✦ / options sort de la rangée qui défile et reste fixé à droite
  const placeStudio = () => {
    const bar = document.querySelector('#studio > .st-bar'), sc = bar && bar.querySelector('.st-scroll');
    const ai = document.getElementById('st-ai'), g = ai && ai.closest('.tb-group');
    if (!bar || !sc || !g) return;
    const op = document.getElementById('st-opts'), dm = document.querySelector('header.bar .meta [data-menu="doc"] svg'); if (op && dm && !op.__dots) { op.__dots = 1; op.innerHTML = dm.outerHTML; }   // les mêmes trois points que dans Documents
    const phone = matchMedia('(max-width:600px)').matches;
    const fd = document.getElementById('st-find');
    if (phone && g.parentElement === sc) {
      g.classList.add('st-pin'); bar.insertBefore(g, sc.nextSibling);
      const last = [...sc.children].filter(x => x.classList.contains('tb-group')).pop();   // la loupe reste dans la rangée : ✦ et ⋯ seuls à droite
      if (fd && last && fd.parentElement === g) last.appendChild(fd);
    } else if (!phone && g.parentElement === bar) {
      g.classList.remove('st-pin'); sc.appendChild(g);
      if (fd && fd.parentElement !== g) g.insertBefore(fd, g.firstChild);
    }
  };
  // Carnets et PDF sur iPhone : ✦ et ⋯ à droite, comme dans Documents et Code (Partager passe dans ⋯)
  const placeCarnet = () => {
    const ai = document.getElementById('cn-ai'), sh = document.getElementById('cn-share'); if (!ai || !sh) return;
    if (!ai.__home) ai.__home = ai.parentNode;
    const phone = matchMedia('(max-width:600px)').matches;
    if (phone && ai.parentNode !== sh.parentNode) { sh.before(ai); ai.__home.hidden = true; }
    else if (!phone && ai.parentNode !== ai.__home) { ai.__home.append(ai); ai.__home.hidden = false; }
  };
  const startStudio = () => { placeCarnet(); matchMedia('(max-width:600px)').addEventListener('change', placeCarnet); new MutationObserver(placeCarnet).observe(document.body, { childList: true }); placeStudio(); matchMedia('(max-width:600px)').addEventListener('change', placeStudio); new MutationObserver(placeStudio).observe(document.body, { childList: true }); };
  document.body ? startStudio() : document.addEventListener('DOMContentLoaded', startStudio);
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
            const at = Date.now(), blob = await C.pdf();   // null : un autre carnet a été ouvert pendant la copie, elle sera refaite plus tard
            if (blob) { const n = freeName(map, key, ca.kind === 'pdf' ? 'PDF' : 'Carnets', ca.name, 'pdf'); put(map, key, n, await b64Blob(blob), at); changed = true; } else if (m) { m.u = -1; changed = true; }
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
    window.__plumeResave = () => setTimeout(() => mirror(true), 800); // retour à l'accueil : copie Fichiers, sans fenêtre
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
      const off = FS.name ? 'Connexion au dossier' : 'Désactivée : choisis un dossier iCloud Drive, le même sur l’iPhone, l’iPad et le Mac.';
      if (/^Désactivée ici/.test(line.textContent) && line.textContent !== off) line.textContent = off;
      let b = line.nextElementSibling;
      if (!b || !b.classList.contains('plume-fs-btn')) {
        b = document.createElement('button'); b.className = 'mi plume-fs-btn'; b.type = 'button';
        b.addEventListener('click', e => { e.stopPropagation(); H.plumeFS.postMessage({ op: 'pick' }); });
        line.after(b);
      }
      const t = FS.name ? `Dossier : ${FS.name} · Changer` : 'Choisir le dossier de synchro';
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
  window.__plumeNativePrint = true;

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
    const stack = (document.elementsFromPoint(innerWidth / 2, 1) || []).filter(el => el !== probe && !el.closest('.cn-page'));   // une feuille de carnet ou de PDF qui défile n'est pas la couleur de l'appli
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
    // clair ou sombre : le thème de Plume (--bg), jamais ce qui défile en haut (une page blanche rendait tous les
    // boutons clairs en mode sombre)
    const b = parse(getComputedStyle(probe).backgroundColor), dark = !!b && .299 * b.r + .587 * b.g + .114 * b.b < 128;
    if (document.documentElement.classList.contains('plume-dark') !== dark) document.documentElement.classList.toggle('plume-dark', dark);
    if (c && c + dark !== last) { last = c + dark; H.plumeColor.postMessage({ c, dark }); }
  };
  const start = () => {
    report();
    new MutationObserver(() => setTimeout(report, 30)).observe(document.documentElement, { attributes: true, attributeFilter: ['class', 'style', 'data-theme', 'data-section'] });
    matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => setTimeout(report, 60));
    setInterval(report, 700);
    addEventListener('click', () => setTimeout(report, 350), true);
  };

  /* ---------- Carnets et PDF : le pourcentage de zoom en bas à gauche, à la place de la carte du tableau blanc ---------- */
  {
    let zw = null, raf = 0;
    const place = () => {
      raf = 0; const cn = document.getElementById('carnet'), z = document.getElementById('cn-zoom');
      if (!cn || !z) return;
      if (!zw || zw.parentElement !== cn) { zw = document.createElement('div'); zw.className = 'plume-zw'; cn.append(zw); }
      if (z.parentElement !== zw) { zw.append(z); }
      if (z.hasAttribute('data-div')) z.removeAttribute('data-div');
      if (z.hasAttribute('data-pdiv')) z.removeAttribute('data-pdiv');
      const mini = cn.querySelector('.cn-mini'), board = !!(mini && !mini.hidden);
      if (zw.hidden !== board) zw.hidden = board;
      // iPhone : au-dessus de la barre d'outils du bas
      const dock = cn.querySelector('.cn-bar.cn-dock'); let b = '';
      if (dock && dock.offsetParent && innerWidth <= 600) { const r = dock.getBoundingClientRect(), cr = cn.getBoundingClientRect(); b = Math.round(cr.bottom - r.top + 10) + 'px'; }
      if (zw.style.bottom !== b) zw.style.bottom = b;
      if (mini && b && mini.style.bottom !== b) mini.style.bottom = b;
    };
    const soon = () => { if (!raf) raf = requestAnimationFrame(place); };
    const go = () => { new MutationObserver(ms => { if (ms.every(m => zw && (m.target === zw || zw.contains(m.target)) && m.type !== 'childList')) return; soon(); }).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['hidden'] }); addEventListener('resize', soon); soon(); };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', go); else go();
  }

  /* ---------- iPhone / iPad : les menus ne font plus sauter le clavier (concentration, machine à écrire…) ---------- */
  if (!isMac) {
    const keep = e => {
      const t = e.target; if (!t || !t.closest) return;
      if (!t.closest('#pop,.pop-scrim,.pop')) return;
      if (t.closest('input:not([type=checkbox]):not([type=radio]),textarea,select,[contenteditable="true"]')) return;
      const a = document.activeElement; if (!a || !(a.isContentEditable || /^(TEXTAREA|INPUT)$/.test(a.tagName))) return;
      e.preventDefault(); // le texte garde le curseur : le clavier ne se ferme pas et ne se rouvre pas
    };
    addEventListener('mousedown', keep, true);
  }

  /* ---------- iPhone / iPad : glisser de côté dans la bibliothèque change de section tout de suite ---------- */
  if (!isMac) {
    window.__plumeTouchSwipe = true;
    const ORD = ['pdf', 'docs', 'code', 'carnets'];
    const tab = k => [...document.querySelectorAll(`.library .lib-kinds [data-kind="${k}"]`)].find(e => !e.closest('.lgr') && !e.closest('.lg-tint-in'));
    const curIdx = () => { const on = [...document.querySelectorAll('.library .lib-kinds [data-kind][aria-checked="true"]')].find(e => !e.closest('.lgr') && !e.closest('.lg-tint-in')); return on ? ORD.indexOf(on.dataset.kind) : -1; };
    let g = null;
    addEventListener('touchstart', e => {
      const lib = document.getElementById('library'); g = null;
      if (!lib || lib.hidden || e.touches.length !== 1 || !lib.contains(e.target) || lib.classList.contains('lib-selecting')) return;
      if (e.target.closest('.lib-actions,input,textarea,.pop,.lg-seg,.tabbar-ios,.lib-kinds')) return;
      for (let n = e.target; n && n !== lib; n = n.parentElement) { if (n.scrollWidth > n.clientWidth + 1 && /auto|scroll/.test(getComputedStyle(n).overflowX)) return; }
      const t = e.touches[0]; g = { x: t.clientX, y: t.clientY, done: false, axis: '' };
    }, { capture: true, passive: true });
    addEventListener('touchmove', e => {
      if (!g || e.touches.length !== 1) return;
      if (g.done) { if (e.cancelable) e.preventDefault(); return; }
      const t = e.touches[0], dx = t.clientX - g.x, dy = t.clientY - g.y;
      // le sens du geste se décide une seule fois, aux 10 premiers points : vertical = défilement, jamais de changement de section
      // Le sens se décide au tout premier mouvement (iOS choisit le défilement à ce moment-là) :
      // de côté → la page ne défile pas du tout pendant le geste ; vers le haut/bas → défilement normal, jamais de changement de section.
      if (!g.axis) { if (dx === 0 && dy === 0) return; g.axis = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y'; }
      if (g.axis !== 'x') { g = null; return; }
      if (e.cancelable) e.preventDefault();
      if (Math.abs(dx) < 44) return;
      g.done = true; const j = curIdx() + (dx < 0 ? 1 : -1);
      if (j < 0 || j >= ORD.length) return;
      const b = tab(ORD[j]); if (b) { if (window.__plumeShutPop) window.__plumeShutPop(); b.click(); }
    }, { capture: true, passive: false });
    addEventListener('touchend', () => { g = null; }, { capture: true, passive: true });
    addEventListener('touchcancel', () => { g = null; }, { capture: true, passive: true });
  }

  /* ---------- Bibliothèque : le menu ⋯ d'un fichier est le même partout (pas de titre en tête, comme Documents) ---------- */
  {
    const pop = () => document.getElementById('pop');
    const fix = () => { const p = pop(); if (!p || p.hidden) return; const o = document.querySelector('[data-cmore][aria-expanded="true"],[data-code-more][aria-expanded="true"]'); if (!o) return; const h = p.querySelector(':scope > .mh:first-child'); if (h && !h.hidden && p.querySelector('[data-im="open"]')) h.hidden = true; };
    const go = () => { const p = pop(); if (p) new MutationObserver(fix).observe(p, { childList: true, attributes: true, attributeFilter: ['hidden'] }); };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', go); else go();
  }

  /* ---------- Bibliothèque : chaque section garde sa propre position de défilement (pas de saut en changeant) ---------- */
  {
    const pos = {}; let from = null;
    const body = () => document.getElementById('lib-body');
    const cur = () => { const on = [...document.querySelectorAll('.library .lib-kinds [data-kind][aria-checked="true"]')].find(e => !e.closest('.lgr') && !e.closest('.lg-tint-in')); return on ? on.dataset.kind : null; };
    addEventListener('click', e => { const b = e.target.closest && e.target.closest('.library .lib-kinds [data-kind]'); if (!b) { from = null; return; } const lb = body(); from = cur(); if (lb && from) pos[from] = lb.scrollTop; }, true);
    addEventListener('click', e => { const b = e.target.closest && e.target.closest('.library .lib-kinds [data-kind]'); if (!b || !from) return; const k = cur(), lb = body(); if (!lb || !k || k === from) return; const y = pos[k] || 0; if (lb.scrollTop !== y) lb.scrollTop = y; from = null; });
  }

  /* ---------- iPhone / iPad : ouvrir un fichier depuis l'accueil ne sort jamais le clavier tout seul ---------- */
  if (!isMac) {
    let libTap = 0;
    const mark = e => { const t = e.target; if (t && t.closest && t.closest('#library')) libTap = performance.now(); };
    addEventListener('pointerdown', mark, true); addEventListener('click', mark, true);
    const typing = el => el && (el.isContentEditable || el.tagName === 'TEXTAREA' || (el.tagName === 'INPUT' && /^(text|search|)$/.test(el.type || '')));
    // Sur iOS, poser le curseur (sélection) dans un texte modifiable suffit à sortir le clavier : bloqué aussi pendant l'ouverture.
    const inEditable = n => { const el = n && (n.nodeType === 1 ? n : n.parentElement); const ed = el && el.closest && el.closest('[contenteditable="true"],[contenteditable=""]'); return ed && !ed.closest('#library') ? ed : null; };
    const SP = Selection.prototype;
    ['addRange', 'collapse', 'setPosition', 'setBaseAndExtent', 'selectAllChildren', 'extend'].forEach(m => {
      const f = SP[m]; if (typeof f !== 'function') return;
      SP[m] = function (a) {
        if (performance.now() - libTap < 1500) { const n = a && a.startContainer ? a.startContainer : a; const ed = inEditable(n); if (ed && document.activeElement !== ed) return; }
        return f.apply(this, arguments);
      };
    });
    const of = HTMLElement.prototype.focus;
    HTMLElement.prototype.focus = function () {
      if (typing(this) && !this.closest('#library') && performance.now() - libTap < 1500) return; // le clavier attendra que tu touches le texte
      return of.apply(this, arguments);
    };
  }

  /* ---------- iPhone / iPad : « survol » seulement avec une souris. Au doigt, il restait collé en gris sur la ligne
     touchée, et Safari gardait le premier toucher pour lui au lieu d'appuyer sur le bouton ---------- */
  if (!isMac) {
    const fix = rs => { for (const r of rs) {
      if (r.selectorText && r.selectorText.includes(':hover')) r.selectorText = r.selectorText.replace(/:hover/g, ':hover:where(.plume-mouse *)');
      if (r.cssRules && r.cssRules.length) fix(r.cssRules);
    } };
    const seen = new WeakSet(), all = () => { for (const s of document.styleSheets) if (!seen.has(s)) { try { fix(s.cssRules); seen.add(s); } catch (e) {} } };
    const go = () => { all(); new MutationObserver(all).observe(document.head, { childList: true }); };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', go); else go();
    addEventListener('pointerover', e => { const m = e.pointerType === 'mouse', c = document.documentElement.classList; if (c.contains('plume-mouse') !== m) c.toggle('plume-mouse', m); }, true);
  }

  /* ---------- Document court : tout tient à l'écran, rien ne défile (la marge du bas ne sert qu'aux longs textes) ---------- */
  {
    const go = () => {
      const ed = document.getElementById('editor'), root = document.documentElement; if (!ed) return; let t = 0;
      const look = () => { t = 0;
        if (document.body.classList.contains('lib-open')) return;
        const last = ed.lastElementChild, top = ed.getBoundingClientRect().top, end = last ? last.getBoundingClientRect().bottom - top : 0;
        const y0 = top + (document.scrollingElement.scrollTop || 0), fits = !root.classList.contains('pages') && y0 + end + 90 <= innerHeight;
        if (fits) root.style.setProperty('--plume-short', Math.max(120, Math.floor(innerHeight - y0 - 90)) + 'px');
        if (root.classList.contains('plume-short') !== fits) root.classList.toggle('plume-short', fits);
      };
      const soon = () => { if (!t) t = setTimeout(look, 60); };
      new ResizeObserver(soon).observe(ed); ed.addEventListener('input', soon); addEventListener('resize', soon);
      new MutationObserver(soon).observe(ed, { childList: true });
      new MutationObserver(soon).observe(document.body, { attributes: true, attributeFilter: ['class'] });
      soon();
    };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', go); else go();
  }

  /* ---------- Menu qui tient en entier : la molette ne fait pas défiler le document derrière ---------- */
  {
    const go = () => { const p = document.getElementById('pop'); if (p) p.addEventListener('wheel', e => { if (!e.ctrlKey && p.scrollHeight <= p.clientHeight + 1 && Math.abs(e.deltaY) > Math.abs(e.deltaX)) e.preventDefault(); }, { passive: false }); };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', go); else go();
  }

  /* ---------- Menu refermé : la capsule qui l'a ouvert se redessine tout de suite (iOS gardait l'ancien état jusqu'au toucher suivant) ---------- */
  {
    const go = () => { const p = document.getElementById('pop'); if (!p) return;
      new MutationObserver(() => { if (!p.hidden) return; requestAnimationFrame(() => document.querySelectorAll('.lib-caps,.tb-group').forEach(g => { if (!g.offsetParent || g.closest('.lgr')) return; g.style.outline = '0 solid transparent'; requestAnimationFrame(() => { g.style.outline = ''; }); })); }).observe(p, { attributes: true, attributeFilter: ['hidden'] }); };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', go); else go();
  }

  /* ---------- iPhone / iPad : l'app rétrécit la page au-dessus du clavier ; le curseur reste visible ---------- */
  if (!isMac) {
    let lastH = innerHeight;
    addEventListener('resize', () => {
      const h = innerHeight, shrank = h < lastH - 80; lastH = h; if (!shrank) return;
      const a = document.activeElement; if (!a || !(a.isContentEditable || a.tagName === 'TEXTAREA')) return;
      requestAnimationFrame(() => { try {
        const sel = getSelection(); if (!sel.rangeCount) return;
        let r = sel.getRangeAt(0).getBoundingClientRect(); if (!r || (!r.height && !r.top)) r = a.getBoundingClientRect();
        const bar = document.querySelector('body > header.bar'), bb = bar && getComputedStyle(bar).position === 'fixed' && bar.getBoundingClientRect().top > h / 2 ? bar.getBoundingClientRect().height + 12 : 24;
        const over = r.bottom - (h - bb); if (over > 0) { const sc = a.closest('.CodeMirror-scroll') || document.scrollingElement; sc.scrollBy(0, over); }
      } catch (e) {} });
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
