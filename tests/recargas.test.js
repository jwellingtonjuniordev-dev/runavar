// 1.70: uma recarga não trava as outras. Cada magia espera só a própria; itens esperam por efeito.
const test = require('node:test');
const assert = require('node:assert/strict');
const { RV, world, player } = require('./helpers');

function heroi(voc, level) { const w = world(); const p = player(w, 'Recarga', { voc, level }); const mi = RV.MAP_INDEX.bosque_sussurrante; w.changeMap(p, mi, ...w.findFree(mi, 20, 20)); p.mp = p.maxMp = 1e5; p.maxHp = 1e5; p.hp = 1000; return { w, p }; }
const fala = (w, p, text) => w.handle(p, { t: 'say', ch: 'local', text });
const tem = (p, k) => p.bp.filter((s) => s.k === k).reduce((n, s) => n + s.n, 0);

test('magias diferentes no mesmo instante; a mesma magia espera a própria recarga', () => {
  const { w, p } = heroi('arcanista', 200);
  const m = w.spawnMonster(p.map, { m: 'lobo', x: p.x + 1, y: p.y }); m.hp = m.maxHp = 1e9; w.handle(p, { t: 'attack', id: m.id });
  const magias = ['sana', 'ignis', 'fulgor', 'ignis orbis', 'fulgor vor', 'cinis vor', 'vento ash'];
  for (const s of magias) fala(w, p, s);
  for (const s of magias) assert.equal(p.spellCd[s], w.now + RV.SPELLS[s].cd, s);
  const mp = p.mp; fala(w, p, 'ignis'); assert.equal(p.mp, mp, 'fagulha ainda em recarga');
});
test('com magia em recarga usa vida, mana e comida juntas; duas de vida esperam', () => {
  const { w, p } = heroi('guardiao', 40); p.mp = 100;
  for (const k of ['pocao_vida', 'pocao_vida_forte', 'pocao_mana', 'pao']) w.addItem(p, k, 5);
  const n = Object.fromEntries(['pocao_vida', 'pocao_vida_forte', 'pocao_mana', 'pao'].map((k) => [k, tem(p, k)]));
  fala(w, p, 'sana');
  for (const k in n) w.handle(p, { t: 'hotkeyItem', k });
  assert.deepEqual(Object.keys(n).map((k) => n[k] - tem(p, k)), [1, 0, 1, 1]);
  assert.deepEqual(p.inbox.filter((e) => e.t === 'cooldown' && e.item).map((e) => e.item), ['heal', 'mana', 'food']);
  w.now += 1001; w.handle(p, { t: 'hotkeyItem', k: 'pocao_vida_forte' }); assert.equal(tem(p, 'pocao_vida_forte'), 4);
});
test('a caça automática mantém uma magia por segundo', () => {
  const { w, p } = heroi('arcanista', 60); fala(w, p, 'sana');
  assert.equal(w.canCast(p, 'ignis'), false); w.now += 1000; assert.equal(w.canCast(p, 'ignis'), true);
});
