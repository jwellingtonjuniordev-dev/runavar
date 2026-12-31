// 2.3: flechas puxadas da mochila e troca para a lança quando acabam
const test = require('node:test'), assert = require('node:assert/strict');
const { RV, world, player, openSpot, clearMonsters } = require('./helpers.js');
function cena(opts = {}) {
  const w = world(), p = player(w, 'Arqueira', { voc: 'batedor', level: opts.level || 30 });
  const mi = RV.MAP_INDEX.ermos_cinza, [x, y] = openSpot(w, 'ermos_cinza'); clearMonsters(w, mi); w.changeMap(p, mi, x, y);
  const m = w.spawnMonster(mi, { m: 'lobo', x: x + 1, y }); m.hp = m.maxHp = 1e9;
  p.bp = opts.bp || []; p.eq.rhand = { k: 'arco', n: 1, r: 2 }; p.eq.ammo = opts.ammo; if (!opts.ammo) delete p.eq.ammo; w.recalc(p); p.inbox.length = 0;
  return { w, p, m, atira: (n = 1) => { let ok; for (let i = 0; i < n; i++) ok = w.playerAttack(p, m); return ok; }, qtd: (k) => p.bp.filter((s) => s.k === k).reduce((a, s) => a + s.n, 0), avisos: () => p.inbox.filter((o) => o.t === 'semFlechas') };
}
test('acabou a pilha em uso: puxa até 100 da mochila, do mesmo tipo primeiro', () => {
  const c = cena({ ammo: { k: 'flecha', n: 1 }, bp: [{ k: 'flecha_flamejante', n: 50 }, { k: 'flecha', n: 130 }, { k: 'lanca', n: 1 }] });
  assert.ok(c.atira()); assert.deepEqual([c.p.eq.ammo.k, c.p.eq.ammo.n, c.qtd('flecha')], ['flecha', 100, 30]);
  assert.ok(c.atira(100)); assert.deepEqual([c.p.eq.ammo.k, c.p.eq.ammo.n], ['flecha', 30]);
  assert.ok(c.atira(30)); assert.deepEqual([c.p.eq.ammo.k, c.p.eq.ammo.n], ['flecha_flamejante', 50]);
  assert.equal(c.p.eq.rhand.k, 'arco'); assert.equal(c.avisos().length, 0);
});
test('acabaram todas: usa a lança mais forte, guarda o arco e avisa uma vez', () => {
  const c = cena({ ammo: { k: 'flecha', n: 2 }, bp: [{ k: 'lanca', n: 3 }, { k: 'lanca', n: 2, r: 23 }, { k: 'lanca', n: 1, r: 1 }] });
  assert.ok(c.atira(2)); assert.deepEqual([c.p.eq.rhand.k, c.p.eq.rhand.r, c.p.eq.rhand.n], ['lanca', 23, 1]); assert.equal(c.p.eq.ammo, undefined);
  assert.equal(c.p.bp.find((s) => s.r === 23).n, 1); assert.deepEqual(c.p.bp.find((s) => s.k === 'arco'), { k: 'arco', n: 1, r: 2 });
  assert.equal(c.avisos().length, 1); assert.match(c.p.last(), /Suas flechas acabaram/); assert.ok(c.atira(5), 'segue atacando com a lança'); assert.equal(c.avisos().length, 1);
});
test('flechas e lança dentro das bolsas também contam', () => {
  const c = cena({ ammo: { k: 'flecha', n: 1 } }); c.p.bolsas = [{ k: 'bolsa_couro', tipo: '', itens: [{ k: 'flecha', n: 1 }, { k: 'lanca', n: 1 }] }];
  c.atira(); assert.equal(c.p.eq.ammo.n, 1); c.atira(); assert.equal(c.p.eq.rhand.k, 'lanca'); assert.equal(c.p.bolsas[0].itens.length, 0);
});
test('flecha acima do nível fica guardada; sem lança o aviso não se repete a cada golpe', () => {
  const c = cena({ level: 10, bp: [{ k: 'flecha_runica', n: 80 }] });
  for (let i = 0; i < 8; i++) assert.equal(c.atira(), false); assert.equal(c.qtd('flecha_runica'), 80); assert.equal(c.p.eq.rhand.k, 'arco'); assert.equal(c.avisos().length, 1);
});
test('o combate segue sozinho depois da troca', () => {
  const c = cena({ ammo: { k: 'flecha', n: 2 }, bp: [{ k: 'lanca', n: 1 }] }); c.p.hp = c.p.maxHp = 1e9; c.p.target = c.m.id;
  // dano acumulado (o monstro recupera vida entre os golpes)
  let dano = 0; const bate = c.w.damage; c.w.damage = function (src, t, ...r) { const d = bate.call(this, src, t, ...r); if (src === c.p && t === c.m) dano += d; return d; };
  c.w.run(8000); assert.equal(c.p.eq.rhand.k, 'lanca'); const meio = dano; c.w.run(60000); assert.ok(dano > meio, 'a lança causa dano');
});
