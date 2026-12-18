/* Plume — pont entre la page et l'app native (injecté avant la page).
   Donne à la page ce que claude.ai lui donnait (window.claude.use) et ce que seule l'app sait faire. */
(() => {
  'use strict';
  if (window.__plumeNative) return;
  const H = window.webkit && window.webkit.messageHandlers;
  if (!H || !H.plumeSave) return;

  const isMac = /Macintosh/.test(navigator.userAgent) && !('ontouchend' in document);
  window.plumeApp = { native: true, platform: isMac ? 'mac' : 'ios' };
  document.documentElement.classList.add('plume-app');
  if (isMac) document.documentElement.classList.add('plume-mac');

  /* Styles propres à l'app :
     - Mac : la fenêtre n'a plus de barre de titre opaque, la page descend ses barres sous les boutons de la fenêtre.
     - Bibliothèque : le halo de couleur monte jusqu'en haut de l'écran (pas de bande unie sous l'heure). */
  const css = document.createElement('style');
  css.textContent = `html.plume-mac{--app-sat:20px}
html.plume-app body.lib-open #status-band{display:none!important}`;
  document.documentElement.appendChild(css);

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

  /* Les autres capacités de claude.ai (dictée, synchro par claude.ai…) n'existent pas ici : null = désactivé proprement. */
  window.claude = {
    use: async name => name === 'downloads' ? downloads : name === 'sample' ? sample : null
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
