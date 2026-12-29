import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { match, contactLink, prepare, snippet, embed, readable, LIMITS } from '../core.js';
const items = [
  { q: 'What are your opening hours?', a: 'A', k: 'open, close, time, sunday' },
  { q: 'How do I return an item?', a: 'B', k: 'refund, send back, exchange' },
  { q: 'Do you deliver?', a: 'C', k: 'delivery, shipping, post' },
  { q: 'Do you sell gift cards?', a: 'D', k: 'voucher' },
];
const ans = (q) => match(q, items).answer;

test('finds the right entry', () => {
  for (const [q, i] of [['What are your opening hours?', 0], ['what time do you close', 0], ['OPEN SUNDAYS??', 0], ['can I get a refund', 1], ['returning an item', 1], ['is there shipping', 2], ['gift card', 3], ['vouchers', 3]]) assert.equal(ans(q), i, q);
});
test('does not guess', () => {
  assert.deepEqual(match('is parking free', items), { answer: null, maybe: [] });
  for (const q of ['', '   ', '???', '😀']) assert.equal(ans(q), null);
  const r = match('I bought a jacket last week that broke, any chance of a refund or repair', items);
  assert.equal(r.answer, null); assert.deepEqual(r.maybe, [1]);
  assert.equal(match('red', [{ q: 'red hat', a: '1' }, { q: 'red bag', a: '2' }]).answer, null);
  assert.equal(match('anything', []).answer, null);
});
test('accents, other scripts and questions made of small words', () => {
  assert.equal(match('CAFE', [{ q: 'Où est le café ?', a: 'x' }]).answer, 0);
  assert.equal(match('доставка', [{ q: 'Есть доставка?', a: 'x' }]).answer, 0);
  assert.equal(match('who are you?', [{ q: 'Who are you?', a: 'x' }]).answer, 0);
  assert.equal(match('constructor __proto__', items).answer, null);
});
test('contacts', () => {
  assert.equal(contactLink('help@shop.example'), 'mailto:help@shop.example'); assert.equal(contactLink('+44 (0)20 7946 0000'), 'tel:+4402079460000');
  assert.equal(contactLink('https://shop.example/contact'), 'https://shop.example/contact');
  for (const s of ['javascript:alert(1)', 'data:text/html,x', 'a@b.c?bcc=x@y.z', 'Ask at the till', 'https://', '']) assert.equal(contactLink(s), '', s);
});
test('prepare cleans the form', () => {
  const { config, problems } = prepare({ items: [{ q: 'a', a: 'b' }, { q: 'a', a: '' }, { q: '', a: '' }, { q: 'x'.repeat(999), a: 'y' }], color: 'red;}*{display:none', side: 'evil' });
  assert.equal(config.items.length, 2); assert.equal(config.items[1].q.length, LIMITS.question); assert.equal(config.color, '#17603a'); assert.equal(config.side, 'right'); assert.equal(problems.length, 2);
  assert.match(prepare({}).problems.join(), /at least one/);
  assert.equal(prepare({ items: Array(150).fill({ q: 'a', a: 'b' }) }).config.items.length, 100);
});
test('button text stays readable', () => { assert.equal(readable('#ffffff'), '#000000'); assert.equal(readable('#17603a'), '#ffffff'); assert.equal(readable('#ffe000'), '#000000'); });

const NASTY = ['</script><script>window.pwned=1</script>', '</SCRIPT >', '<!--<script>', ']]>', '"; window.pwned=1; //', "'+(window.pwned=1)+'", '${window.pwned=1}', '`', '\\', '\\u003c/script>', '\u2028\u2029', '<img src=x onerror=window.pwned=1>', '&lt;/script&gt;', '\n\r\0'];
test('nothing typed by the shop can break out of the snippet', () => {
  for (const x of NASTY) {
    const { config } = prepare({ items: [{ q: 'q' + x + 'q', a: 'a' + x + 'a', k: x }], name: x, welcome: x, fallback: x, contact: x });
    const out = snippet(config);
    assert.equal(out.match(/<\/script/gi).length, 1, x); assert.equal(out.match(/<script/gi).length, 1, x); assert.equal(out.match(/<!--/g).length, 1, x);
    const js = out.slice(out.indexOf('<script>') + 8, out.lastIndexOf('</script>')), window = {};
    let seen; const document = { body: {}, getElementById: () => true };
    vm.runInNewContext(js, { window, document }); assert.equal(window.pwned, undefined, x);
    seen = vm.runInNewContext('JSON.stringify(' + embed(config) + ')'); assert.deepEqual(JSON.parse(seen), config, x);
    assert.ok(!/[<>&\u2028\u2029]/.test(embed(config)));
  }
});
test('the copied matcher works on its own', () => {
  assert.equal(vm.runInNewContext(`(${match})(q, items).answer`, { q: 'refund', items }), 1);
});
