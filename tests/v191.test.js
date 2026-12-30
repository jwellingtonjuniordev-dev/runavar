// 1.91: trajes com acessórios e montarias
const test = require('node:test'), assert = require('node:assert'), { RV, world, player, pair } = require('./helpers.js');
const jun = (w, p, key) => { const n = [...w.ents.values()].find((e) => e.key === key); w.changeMap(p, n.map, ...w.findFree(n.map, n.x + 1, n.y)); return n; };
const da = (w, p, q) => { p.depth = Math.max(p.depth || 0, q.fundo || 0); if (q.ach) p.ach = { ...(p.ach || {}), [q.ach]: 1 }; if (q.mata) (p.bestiary = p.bestiary || {})[q.mata[0][0]] = q.mata[1]; for (const k in q.itens || {}) p.bp.push({ k, n: q.itens[k] }); p.gold += q.ouro || 0; };

test('todo traje e toda montaria pedem coisas que existem', () => {
  for (const t of RV.TRAJES) { assert.equal(t.pede.length, 3); assert.ok(!t.voc || RV.VOCATIONS[t.voc]); for (const c of [...t.c, t.d]) assert.ok(RV.TRAJE_CORES[c], t.id); }
  for (const v of Object.keys(RV.VOCATIONS)) assert.ok(RV.TRAJES.filter((t) => t.voc === v).length >= 3, v);
  for (const q of [...RV.TRAJES.flatMap((t) => t.pede), ...Object.values(RV.MOUNTS).map((m) => m.pede)]) { assert.ok(q); for (const k in q.itens || {}) assert.ok(RV.ITEMS[k], k); for (const k of q.mata ? q.mata[0] : []) assert.ok(RV.MONSTERS[k], k); if (q.ach) assert.ok(RV.ACHIEVEMENTS.some((a) => a.id === q.ach), q.ach); }
  for (const m of RV.MAPS) if (m.kind === 'town') assert.ok(true);
  const w = world(); for (const k of ['alfaiate', 'estribeiro']) assert.ok([...w.ents.values()].filter((e) => e.key === k).length >= 4, k);
});
test('traje e acessórios são ganhos em ordem, pagos e aparecem para todos', () => {
  const w = world(), p = player(w, 'Bela', { level: 95 }), t = RV.TRAJES[0]; p.gold = 0; w.handle(p, { t: 'trajeEntrega', id: t.id }); assert.ok(!p.trajes[t.id], 'longe da alfaiate'); jun(w, p, 'alfaiate');
  w.handle(p, { t: 'trajeEntrega', id: t.id }); assert.ok(!p.trajes[t.id], 'sem material'); da(w, p, t.pede[0]); w.handle(p, { t: 'trajeEntrega', id: t.id }); assert.equal(p.trajes[t.id], 1); assert.equal(p.gold, 0); assert.equal(w.count(p, 'presa'), 0);
  p.trajeT = 0; w.handle(p, { t: 'traje', c: [0, 0, 0], id: t.id, a: 6 }); assert.equal(p.outfit.a, 0, 'acessório que não ganhou'); da(w, p, t.pede[1]); w.handle(p, { t: 'trajeEntrega', id: t.id }); da(w, p, t.pede[2]); w.handle(p, { t: 'trajeEntrega', id: t.id }); assert.equal(p.trajes[t.id], 7); assert.equal(p.outfit.a, 6);
  assert.ok(RV.lookOf(p.voc, p.outfit).endsWith(':0.0.0.1.6')); p.trajeT = 0; w.handle(p, { t: 'traje', c: [3, 0, 2], id: t.id, a: 2 }); assert.ok(RV.lookOf(p.voc, p.outfit).endsWith(':3.0.2.1.2'));
  const s = JSON.parse(JSON.stringify(w.serialize(p))); assert.equal(s.trajes[t.id], 7); w.removePlayer ? w.removePlayer(p) : 0; const w2 = world(), q = w2.addPlayer(s, () => {}); assert.ok(RV.lookOf(q.voc, q.outfit).endsWith(':3.0.2.1.2'));
});
test('traje de outra vocação, id estranho e dados salvos falsos não valem', () => {
  const w = world(), p = player(w, 'Zeca', { level: 95 }), alheio = RV.TRAJES.find((t) => t.voc === 'arcanista'); jun(w, p, 'alfaiate'); alheio.pede.forEach((q) => da(w, p, q)); w.handle(p, { t: 'trajeEntrega', id: alheio.id }); assert.deepEqual(p.trajes, {});
  for (const id of ['__proto__', 'constructor', 'toString', null, {}, 7]) { w.handle(p, { t: 'trajeEntrega', id }); w.handle(p, { t: 'montaEntrega', k: id }); p.trajeT = 0; w.handle(p, { t: 'traje', c: 1, id, a: 6 }); p.montaT = 0; w.handle(p, { t: 'monta', k: id }); } assert.ok(!p.outfit.t); assert.equal(p.mount, '');
  const s = JSON.parse(JSON.stringify(w.serialize(p))); s.outfit.t = 'muralha'; s.outfit.a = 6; s.mounts = ['montaria_lobo', 'nada', 'montaria_lobo']; const q = world().addPlayer(s, () => {}); assert.ok(!q.outfit.t); assert.deepEqual(q.mounts, ['montaria_lobo']);
});
test('montaria: entrega, velocidade, botão, golpe de jogador derruba', () => {
  const w = world(), a = player(w, 'Ana', { level: 60 }), b = player(w, 'Beto', { level: 60 }), k = 'montaria_cavalo'; const v = a.speed; jun(w, a, 'estribeiro'); w.handle(a, { t: 'montaEntrega', k }); assert.deepEqual(a.mounts, []);
  da(w, a, RV.MOUNTS[k].pede); w.handle(a, { t: 'montaEntrega', k }); assert.equal(a.mount, k); assert.equal(a.speed, v + RV.MOUNTS[k].speed); assert.ok(a.ach.montaria);
  w.step(1000); w.handle(a, { t: 'monta' }); assert.equal(a.mount, ''); w.step(1000); w.handle(a, { t: 'monta' }); assert.equal(a.mount, k); assert.ok(w.entRow(a)[0][11].startsWith(k + '|'));
  pair(w, a, b, 'ermos_cinzentos' in RV.MAP_INDEX ? 'ermos_cinzentos' : RV.MAPS.find((m) => m.pvp && m.kind === 'outdoor').id); w.damage(b, a, 50, 'phys'); assert.equal(a.mount, ''); assert.equal(a.speed, v); a.pzLock = w.now + 5000; a.montaT = 0; w.handle(a, { t: 'monta' }); assert.equal(a.mount, '');
});
test('desenho: todo traje aponta para tecido e acessórios que existem', () => {
  const src = require('fs').readFileSync(require('path').join(__dirname, '../client/montarias.js'), 'utf8'); for (const t of RV.TRAJES) { assert.match(src, new RegExp(`\\b${t.cab}[(:]`)); assert.match(src, new RegExp(`\\b${t.cos}[(:]`)); assert.match(src, new RegExp(`\\b${t.pad}: \\(x`)); } for (const k in RV.MOUNTS) assert.ok(src.includes(k + ': {'), k);
});
