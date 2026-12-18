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

  /* ---------- Couleur de fond de la page → zones autour (heure, batterie, barre de titre du Mac) ---------- */
  let last = '', probe = null;
  const report = () => {
    if (!document.body) return;
    if (!probe) {
      probe = document.createElement('div');
      probe.setAttribute('aria-hidden', 'true');
      probe.style.cssText = 'position:fixed;width:0;height:0;pointer-events:none;visibility:hidden;background:var(--bg,Canvas)';
      document.body.appendChild(probe);
    }
    const c = getComputedStyle(probe).backgroundColor;
    if (c && c !== last && !/rgba\(.*,\s*0\)$/.test(c)) { last = c; H.plumeColor.postMessage({ c }); }
  };
  const start = () => {
    report();
    new MutationObserver(() => setTimeout(report, 30)).observe(document.documentElement, { attributes: true, attributeFilter: ['class', 'style', 'data-theme', 'data-section'] });
    matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => setTimeout(report, 60));
    setInterval(report, 2000);
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
