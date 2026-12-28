// 1.75: magias do nível 50 ao 180, efeitos por tempo, salto e baú de 400 espaços
const test = require('node:test');
const assert = require('node:assert/strict');
const { RV, world, player, put, clearMonsters, openSpot } = require('./helpers');
const V = ['guardiao', 'batedor', 'arcanista', 'ritualista'];
const arena = (voc, level = 200) => { const w = world(), p = player(w, 'M' + voc, { voc, level }); put(w, p, 'fenda_4', 20, 20); clearMonsters(w, p.map); p.hp = p.maxHp; p.mp = p.maxMp = 9000; return [w, p]; };
const alvo = (w, p, dx, dy) => { const e = w.spawnMonster(p.map, { m: 'lobo', x: p.x + dx, y: p.y + dy, summon: 1 }); e.hp = e.maxHp = 1e8; p.target = e.id; return e; };

test('cada vocação aprende cinco magias novas entre os níveis 50 e 180', () => {
  for (const v of V) assert.deepEqual(Object.values(RV.SPELLS).filter((s) => s.voc && s.voc.includes(v) && s.lvl >= 50).map((s) => s.lvl), [50, 75, 100, 140, 180], v);
});
test('toda magia nova funciona no nível certo e é recusada antes', () => {
  for (const [k, s] of Object.entries(RV.SPELLS).filter(([, s]) => s.lvl >= 50)) {
    const [w, p] = arena(s.voc[0]); const e = alvo(w, p, 1, 0); p.dir = 0; const mp = p.mp; w.castSpell(p, k, true); assert.equal(p.mp, mp - RV.spellMana(p.voc, s), k + ' gastou mana'); assert.ok(p.spellCd[k] > w.now, k);
    if (s.f) assert.ok(e.hp < e.maxHp, k + ' acertou'); if (s.buff) assert.ok(w.buffOf(p, s.buff), k); if (s.kind !== 'dash' && !s.f) assert.ok(RV.spellInfo(s).length > 10, k);
    const [w2, q] = arena(s.voc[0], s.lvl - 1); alvo(w2, q, 1, 0); w2.castSpell(q, k, true); assert.equal(q.mp, 9000, k + ' pede nível');
  }
});
test('proteção reduz, a mana paga parte, a força aumenta e tudo acaba no tempo', () => {
  const [w, p] = arena('guardiao'); p.arm = 0; p.res = {}; const e = alvo(w, p, 1, 0); const dano = () => { p.hp = p.maxHp; return w.damage(e, p, 100, 'fire'); };
  assert.equal(dano(), 100); w.addBuff(p, 'guard', 0.35, 8000); assert.equal(dano(), 65); w.addBuff(p, 'guard', 0.15, 8000); assert.equal(dano(), 65, 'o mais fraco não troca o mais forte');
  w._t += 9000; w.step(100); assert.equal(dano(), 100); p.mp = 1000; w.addBuff(p, 'ward', 0.5, 5000); assert.equal(dano(), 50); assert.equal(p.mp, 900); p.mp = 0; assert.equal(dano(), 100, 'sem mana, sem escudo');
  const base = w.damage(p, e, 1000, 'holy'); w.addBuff(p, 'might', 0.2, 5000); assert.ok(Math.abs(w.damage(p, e, 1000, 'holy') / base - 1.2) < 0.01);
  p.buffs = null; p.hp = 1; w.addBuff(p, 'regen', 0.03, 5000); clearMonsters(w, p.map); for (let i = 0; i < 25; i++) w.step(100); assert.ok(p.hp >= p.maxHp * 0.05); w.playerDeath(p, null); assert.equal(p.buffs, null);
  assert.equal(w.serialize(p).buffs, undefined);
});
test('Brado chama as criaturas; saltos afastam ou avançam, sem atravessar parede', () => {
  const [w, p] = arena('guardiao'); const a = alvo(w, p, 3, 0), b = alvo(w, p, -3, 1); a.target = b.target = 0; w.castSpell(p, 'kor grita', true); assert.equal(a.target, p.id); assert.equal(b.target, p.id);
  const [w2, q] = arena('batedor'); const e = alvo(w2, q, 0, -1); const y = q.y; w2.castSpell(q, 'vento salta', true); assert.ok(Math.abs(q.y - e.y) + Math.abs(q.x - e.x) >= 4); assert.ok(q.inbox.some((o) => o.t === 'warp' && o.x === q.x && o.y === q.y)); assert.ok(q.y >= y);
  const [w3, r] = arena('arcanista'); r.dir = 0; const y3 = r.y; w3.castSpell(r, 'fulgor salta', true); assert.equal(r.y, y3 - 4);
  const m = w3.maps[r.map]; for (let x = 0; x < m.w; x++) if (m.walkable(x, 3) && !w3.at(r.map, x, 3)) { w3.place(r, r.map, x, 3); r.dir = 0; r.spellCd = {}; const mp = r.mp; w3.castSpell(r, 'fulgor salta', true); assert.equal(r.y, 3); assert.equal(r.mp, mp, 'sem espaço não gasta'); break; }
});
test('Bênção e Maré alcançam o grupo', () => {
  const [w, p] = arena('ritualista'), a = player(w, 'Aliado', { level: 100 }), f = player(w, 'Alheio', { level: 100 }); for (const x of [a, f]) w.changeMap(x, p.map, ...w.findFree(p.map, p.x + 1, p.y));
  w.handle(p, { t: 'pinvite', id: a.id }); const id = w.nextParty++; w.parties.set(id, { id, leader: p.id, members: new Set([p.id, a.id]), invites: new Map() }); p.party = a.party = id;
  w.castSpell(p, 'sana scutum', true); assert.ok(w.buffOf(a, 'guard') && w.buffOf(p, 'guard')); assert.equal(w.buffOf(f, 'guard'), null);
});
test('baú: 400 espaços, iguais juntos e guardar repetidos', () => {
  const w = world(), p = player(w, 'Colecionador'); assert.equal(RV.depotCap(), 400); p.open = { type: 'depot' }; p.bp = [{ k: 'pocao_vida', n: 30 }, { k: 'rubi', n: 1 }, { k: 'espada_curta', n: 1, r: 2 }]; p.depot = [{ k: 'pocao_vida', n: 90 }, { k: 'espada_curta', n: 1 }];
  w.handle(p, { t: 'storeSame' }); assert.equal(p.depot[0].n, 120); assert.equal(p.bp.length, 2, 'raridade diferente não é igual'); w.handle(p, { t: 'store', i: 0 }); assert.equal(p.depot.length, 3);
  p.depot = Array.from({ length: 400 }, (_, i) => ({ k: 'x' + i, n: 1 })); p.depot[5] = { k: 'pocao_vida', n: 5 }; const n = p.bp.length; w.handle(p, { t: 'store', i: 0 }); assert.equal(p.bp.length, n, 'cheio'); w.addItem(p, 'pocao_vida', 7, true); w.handle(p, { t: 'store', i: p.bp.findIndex((x) => x.k === 'pocao_vida') }); assert.equal(p.depot[5].n, 12, 'cheio, mas junta com o igual');
  assert.equal(p.inbox.filter((o) => o.t === 'cont').pop().cap, 400);
});
