import { match, prepare, snippet, widget, LIMITS } from './core.js';
const $ = (id) => document.getElementById(id);
const el = (t, text, cls) => { const e = document.createElement(t); if (text != null) e.textContent = text; if (cls) e.className = cls; return e; };
const KEY = 'botsale-draft', FIELDS = ['fallback', 'contact', 'name', 'welcome', 'color', 'side'];
const START = () => ({
  items: [
    { q: 'What are your opening hours?', a: 'Replace this with your opening hours.', k: 'open, close, closed, time, today, weekend' },
    { q: 'How do I return something?', a: 'Replace this with your returns policy.', k: 'refund, exchange, send back, broken' },
    { q: 'Do you deliver?', a: 'Replace this with where you deliver and what it costs.', k: 'delivery, shipping, postage' },
  ],
  fallback: 'I do not have an answer for that. You can contact us:', contact: 'hello@example.com', name: 'Shop questions', welcome: 'Hello. Ask a question, or pick one below.', color: '#17603a', side: 'right',
});
let state = START();
try { const s = JSON.parse(localStorage.getItem(KEY)); if (s && Array.isArray(s.items)) state = { ...state, ...s, items: s.items.filter((i) => i && typeof i === 'object').slice(0, LIMITS.items) }; } catch { /* no saved draft */ }

let uid = 0;
function entry(it) {
  const box = el('fieldset'), n = ++uid;
  box.append(el('legend'));
  for (const [key, label, tag, max] of [['q', 'Question', 'input', LIMITS.question], ['a', 'Answer', 'textarea', LIMITS.answer], ['k', 'Other words people might use', 'input', LIMITS.keywords]]) {
    const l = el('label', label), f = el(tag); f.id = `${key}${n}`; l.htmlFor = f.id; f.maxLength = max; f.value = typeof it[key] === 'string' ? it[key] : ''; if (tag === 'textarea') f.rows = 2;
    f.oninput = () => { it[key] = f.value; changed(); }; box.append(l, f);
  }
  const b = el('button', 'Remove', 'remove'); b.type = 'button';
  b.onclick = () => { state.items = state.items.filter((x) => x !== it); draw(); $('add').focus(); };
  box.append(b); return box;
}
function draw() {
  $('items').replaceChildren(...state.items.map(entry));
  [...$('items').children].forEach((f, i) => { f.firstChild.textContent = `Entry ${i + 1}`; f.querySelector('.remove').setAttribute('aria-label', `Remove entry ${i + 1}`); });
  $('add').disabled = state.items.length >= LIMITS.items;
  for (const k of FIELDS) $(k).value = state[k];
  render();
}
function render() {
  const { config, problems } = prepare(state);
  $('preview').replaceChildren(); widget(config, match, $('preview'));
  $('problems').replaceChildren(...problems.map((p) => el('li', p)));
  const ok = config.items.length > 0;
  $('code').value = ok ? snippet(config) : ''; $('copy').disabled = !ok;
}
let timer;
function changed() {
  clearTimeout(timer); $('copy').disabled = true;
  timer = setTimeout(() => { render(); try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* storage is off */ } }, 250);
}
for (const k of FIELDS) $(k).addEventListener('input', () => { state[k] = $(k).value; changed(); });
$('form').onsubmit = (e) => e.preventDefault();
$('add').onclick = () => { state.items.push({ q: '', a: '', k: '' }); draw(); $('items').lastElementChild.querySelector('input').focus(); };
$('reset').onclick = () => { if (!confirm('Replace your questions and settings with the starting example?')) return; clearTimeout(timer); state = START(); try { localStorage.removeItem(KEY); } catch { /* storage is off */ } draw(); };
$('copy').onclick = async () => {
  try { await navigator.clipboard.writeText($('code').value); $('copied').textContent = 'Copied'; } catch { $('code').focus(); $('code').select(); $('copied').textContent = 'Press Ctrl+C or Cmd+C to copy.'; }
  setTimeout(() => { $('copied').textContent = ''; }, 4000);
};
draw();
