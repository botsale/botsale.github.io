export const LIMITS = { items: 100, question: 300, keywords: 300, answer: 2000, name: 60, welcome: 300, fallback: 500, contact: 300 };

/**
 * Pick an answer by counting shared words. No AI: it can only return entries from the list.
 * This function is copied into the exported snippet as is, so it must not use anything outside itself.
 */
export function match(query, items) {
  const STOP = new Set('a an and are as at be been but by can could did do does for from had has have how i if in is it its me my of on or our please so that the their there they this to us was we were what when where which who will with would you your'.split(' '));
  const split = (s) => (String(s).toLowerCase().normalize('NFKD').replace(/\p{M}/gu, '').replace(/['’]/g, '').match(/[\p{L}\p{N}]+/gu) || []).slice(0, 200);
  const stem = (w) => w.length > 4 && w.endsWith('ies') ? w.slice(0, -3) + 'y' : w.length > 3 && w.endsWith('s') && !w.endsWith('ss') ? w.slice(0, -1) : w;
  const words = (s) => { const all = split(s), key = all.filter((w) => !STOP.has(w)); return [...new Set((key.length ? key : all).map(stem))]; };
  const near = (a, b) => a === b ? 1 : Math.min(a.length, b.length) >= 4 && (a.startsWith(b) || b.startsWith(a)) ? 0.8 : 0;
  const asked = words(query);
  if (!asked.length) return { answer: null, maybe: [] };
  const ranked = items.map((item, index) => {
    const question = words(item.q), extra = words(item.k || '');
    let hit = 0;
    for (const w of asked) hit += Math.max(0, ...question.map((x) => near(w, x)), ...extra.map((x) => near(w, x)));
    const covered = question.reduce((n, x) => n + Math.max(...asked.map((w) => near(w, x))), 0) / (question.length || 1);
    return { index, score: hit / asked.length, covered };
  }).filter((r) => r.score > 0).sort((a, b) => b.score - a.score || b.covered - a.covered || a.index - b.index);
  const best = ranked[0], next = ranked[1];
  const tie = best && next && next.score === best.score && next.covered === best.covered;
  if (best && !tie && (best.score >= 0.5 || (best.score >= 0.3 && best.covered >= 0.5))) return { answer: best.index, maybe: [] };
  return { answer: null, maybe: ranked.slice(0, 3).map((r) => r.index) };
}

/** Work out what a contact is. Only mail, phone and web links ever become links. */
export function contactLink(text) {
  const s = String(text).trim();
  if (/^[^\s@<>"'?&%:/]+@[^\s@<>"'?&%:/]+\.[^\s@<>"'?&%:/]+$/.test(s)) return 'mailto:' + s;
  if (/^\+?[\d\s().-]{6,24}$/.test(s) && s.replace(/\D/g, '').length >= 6) return 'tel:' + s.replace(/[^\d+]/g, '');
  if (/^https?:\/\//i.test(s)) { try { return new URL(s).href; } catch { return ''; } }
  return '';
}
export const readable = (hex) => {
  const [r, g, b] = [1, 3, 5].map((i) => { const c = parseInt(hex.slice(i, i + 2), 16) / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.179 ? '#000000' : '#ffffff';
};

/** Clean the form values. Returns the config the widget uses plus a list of problems. */
export function prepare(form) {
  const problems = [], cut = (v, key) => { const s = String(v ?? '').trim(); if (s.length > LIMITS[key]) problems.push(`The ${key} text "${s.slice(0, 30)}…" is over ${LIMITS[key]} characters and was cut.`); return s.slice(0, LIMITS[key]).toWellFormed?.() ?? s.slice(0, LIMITS[key]); };
  const items = [];
  (form.items || []).forEach((it, i) => {
    const q = cut(it.q, 'question'), a = cut(it.a, 'answer'), k = cut(it.k, 'keywords');
    if (!q && !a && !k) return;
    if (!q || !a) return void problems.push(`Entry ${i + 1} needs ${q ? 'an answer' : 'a question'}, so it is left out.`);
    items.push({ q, a, k });
  });
  if (items.length > LIMITS.items) { problems.push(`Only the first ${LIMITS.items} entries are used.`); items.length = LIMITS.items; }
  if (!items.length) problems.push('Add at least one question with an answer.');
  const color = /^#[0-9a-f]{6}$/i.test(form.color) ? form.color.toLowerCase() : '#17603a';
  const contact = cut(form.contact, 'contact');
  return { problems, config: { name: cut(form.name, 'name') || 'Questions', welcome: cut(form.welcome, 'welcome') || 'Ask a question, or pick one below.', fallback: cut(form.fallback, 'fallback') || 'I do not have an answer for that.', contact, link: contactLink(contact), color, text: readable(color), side: form.side === 'left' ? 'left' : 'right', items } };
}

/**
 * Draw the chat. Also copied into the snippet as is. All shop text goes in through textContent.
 * With a mount element it draws an open chat there, for the preview. Otherwise it adds a button to the page.
 */
export function widget(config, match, mount) {
  if (!mount && document.getElementById('faq-chat-widget')) return;
  const host = document.createElement('div');
  if (!mount) host.id = 'faq-chat-widget';
  const root = host.attachShadow({ mode: 'open' });
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const style = el('style');
  style.textContent = `:host{all:initial;--c:${config.color};--t:${config.text}}*{box-sizing:border-box}
.wrap{font:16px/1.45 system-ui,-apple-system,"Segoe UI",Arial,sans-serif;color:#1d1d1d}
.float{position:fixed;bottom:16px;${config.side}:16px;z-index:2147483000;display:flex;flex-direction:column;align-items:flex-${config.side === 'left' ? 'start' : 'end'};gap:10px}
.panel{width:min(360px,calc(100vw - 32px));height:min(500px,calc(100vh - 100px));display:flex;flex-direction:column;background:#fff;border:1px solid #777;border-radius:10px;overflow:hidden}
.float .panel{box-shadow:0 8px 30px #0004}.panel[hidden]{display:none}.fill .panel{width:100%;height:500px}
.head{background:var(--c);color:var(--t);padding:12px 14px;font-weight:700;overflow-wrap:anywhere}.head small{display:block;font-weight:400;font-size:13px}
.log{flex:1;overflow:auto;padding:14px;display:flex;flex-direction:column;gap:8px;align-items:flex-start}
.log p{margin:0;padding:8px 12px;border-radius:10px;background:#eee;max-width:88%;white-space:pre-wrap;overflow-wrap:anywhere}.log p.me{align-self:flex-end;background:var(--c);color:var(--t)}
.log p b{display:block;font-size:13px}.log a{color:#0645ad;overflow-wrap:anywhere}
button,input{font:inherit}button{cursor:pointer}.pick{text-align:left;background:#fff;color:#1d1d1d;border:1px solid #777;border-radius:8px;padding:7px 11px;max-width:100%;overflow-wrap:anywhere}.pick:hover{background:#f3f3f3}
form{display:flex;gap:8px;padding:10px;border-top:1px solid #ccc;margin:0}input{flex:1;min-width:0;border:1px solid #777;border-radius:8px;padding:9px;color:#1d1d1d;background:#fff}
.go,.open{background:var(--c);color:var(--t);border:1px solid #0005;border-radius:8px;padding:9px 14px;font-weight:700}.open{border-radius:24px;padding:12px 20px}
:focus-visible{outline:3px solid #1a6fe0;outline-offset:2px}`;
  const wrap = el('div', mount ? 'wrap fill' : 'wrap float'), panel = el('div', 'panel'), head = el('div', 'head', config.name), log = el('div', 'log'), form = el('form'), input = el('input'), go = el('button', 'go', 'Send');
  head.append(el('small', '', 'Automatic answers from a fixed list'));
  panel.setAttribute('role', 'region'); panel.setAttribute('aria-label', config.name);
  log.setAttribute('role', 'log'); log.setAttribute('aria-live', 'polite'); log.tabIndex = 0; log.setAttribute('aria-label', 'Chat messages');
  input.setAttribute('aria-label', 'Your question'); input.placeholder = 'Your question'; input.maxLength = 300; input.autocomplete = 'off';
  const add = (node) => { log.append(node); log.scrollTop = log.scrollHeight; };
  const picks = (list) => list.forEach((i) => {
    const b = el('button', 'pick', config.items[i].q); b.type = 'button';
    b.onclick = () => { add(el('p', 'me', config.items[i].q)); add(el('p', '', config.items[i].a)); input.focus(); }; add(b);
  });
  const contact = () => {
    const p = el('p', '', config.fallback);
    if (config.contact) {
      p.append(' ');
      if (config.link) { const a = el('a', '', config.contact); a.href = config.link; a.rel = 'noopener'; p.append(a); } else p.append(config.contact);
    }
    add(p);
  };
  form.onsubmit = (e) => {
    e.preventDefault();
    const text = input.value.trim(); if (!text) return;
    input.value = ''; add(el('p', 'me', text));
    const r = match(text, config.items);
    if (r.answer !== null) { const p = el('p'); p.append(el('b', '', config.items[r.answer].q), config.items[r.answer].a); add(p); }
    else if (r.maybe.length) { add(el('p', '', 'I am not sure which of these you mean:')); picks(r.maybe); contact(); }
    else contact();
  };
  add(el('p', '', config.welcome)); picks(config.items.slice(0, 4).map((_, i) => i)); log.scrollTop = 0;
  form.append(input, go); panel.append(head, log, form); wrap.append(panel);
  if (!mount) {
    const open = el('button', 'open', 'Ask a question'); open.type = 'button'; open.setAttribute('aria-expanded', 'false'); panel.hidden = true;
    const show = (on) => { panel.hidden = !on; open.textContent = on ? 'Close' : 'Ask a question'; open.setAttribute('aria-expanded', String(on)); (on ? input : open).focus(); };
    open.onclick = () => show(panel.hidden);
    panel.addEventListener('keydown', (e) => { if (e.key === 'Escape') show(false); });
    wrap.append(open);
  }
  root.append(style, wrap); (mount || document.body).append(host);
}

/** JSON that is safe inside a script tag: no <, >, & or line separators can appear. */
export const embed = (value) => JSON.stringify(value).replace(/[<>&\u2028\u2029]/g, (c) => '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0'));

export function snippet(config) {
  return `<!-- FAQ chat made with botsale.github.io (MIT). Paste before the closing body tag. -->
<script>
(function () {
  var config = ${embed(config)};
  var match = ${match};
  var widget = ${widget};
  var start = function () { widget(config, match); };
  if (document.body) start(); else document.addEventListener('DOMContentLoaded', start);
})();
</script>
`;
}
