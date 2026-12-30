// 1.88: lugares secretos
const test = require('node:test'), assert = require('node:assert');
const { RV, world, player } = require('./helpers.js');
const KIT = ['corda', 'pa', 'facao'];
function perto(w, S, lv) { const p = player(w, 'Caçador', { level: lv ?? S.L + 10 }), mi = RV.MAP_INDEX[S.regiao], s = w.maps[mi].segredo; KIT.forEach((k) => w.addItem(p, k, 1)); w.changeMap(p, mi, ...w.findFree(mi, s.x, s.y + 2)); return { p, mi, s }; }
const usa = (w, p, x, y) => { w._t += 700; w.tick(w._t); w.handle(p, { t: 'use', x, y }); };
const anda = (w, p, d) => { w.run(900); const a = [p.x, p.y, p.map]; w.handle(p, { t: 'move', d, s: p.seq + 1 }); return a[0] !== p.x || a[1] !== p.y || a[2] !== p.map; };
test('sete lugares: a entrada é alcançável na região e todos se completam de ponta a ponta com as quatro vocações', () => {
  assert.equal(RV.SEGREDOS.length, 7);
  for (const d of RV.SEGREDOS) {
    const S = d.segredo, w = world(), { p, mi, s } = perto(w, S), m = w.maps[mi]; p.nextRegen = 0; const forte = () => { p.hp = p.maxHp; }; for (const e of [...w.ents.values()]) if (e.kind === 'mon' && e.map === mi) w.removeEnt(e); w.respawnQ = [];
    if (S.mato) { usa(w, p, s.x, s.y + 1); assert.ok(w.maps[mi].walkable(s.x, s.y + 1), d.id + ' cortou'); w.place(p, mi, s.x, s.y + 1); } else w.place(p, mi, s.x, s.y + 1);
    usa(w, p, s.x, s.y); assert.equal(RV.OBJECTS[m.o(s.x, s.y)].k, 'cova'); assert.ok(anda(w, p, 0)); const si = RV.MAP_INDEX[d.id]; assert.equal(p.map, si, d.id); const g = w.maps[si];
    for (const e of [...w.ents.values()]) if (e.kind === 'mon' && (e.map === mi || (e.map === si && !e.spawn.guarda))) { w.removeEnt(e); } w.respawnQ = [];
    for (const t of g.trancas) { const alc = () => { const v = new Set([p.x + ',' + p.y]), f = [[p.x, p.y]]; while (f.length) { const [x, y] = f.pop(); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const k = (x + a) + ',' + (y + b); if (!v.has(k) && g.walkable(x + a, y + b)) { v.add(k); f.push([x + a, y + b]); } } } return v; }; const v = alc();
      assert.ok(!v.has(g.arca[0] - 1 + ',' + g.arca[1]), d.id + ': a arca não se alcança antes de resolver'); assert.ok(v.has(t.x - 1 + ',' + t.y), d.id + ' tranca');
      if (t.tipo === 'alavancas') for (const c of g.alavancas) { let q; for (let y = 0; y < g.h; y++) for (let x = 0; x < g.w; x++) if (RV.OBJECTS[g.o(x, y)]?.k === 'alav_' + c) q = [x, y]; assert.ok(v.has(q[0] + ',' + (q[1] + 1)), 'alavanca ' + c); w.place(p, si, q[0], q[1] + 1); usa(w, p, ...q); forte(); }
      if (t.tipo === 'chave') { w.place(p, si, t.x - 1, t.y); p.dir = 1; assert.equal(anda(w, p, 1), false, 'trancada'); const b = [...w.ents.values()].find((e) => e.map === si && e.spawn?.guarda); assert.equal(b.name, 'Guardião da Chave'); w.damage(p, b, 1e9, 'fire', { pierce: 1 }); w.respawnQ = []; forte(); }
      w.place(p, si, t.x - 1, t.y); assert.ok(anda(w, p, 1), d.id + ': passou por ' + t.tipo); w.run(600); assert.ok(anda(w, p, 1)); forte(); }
    w.place(p, si, g.arca[0] - 1, g.arca[1]); const ouro = p.gold; usa(w, p, ...g.arca); assert.equal(p.quests.segredos[d.id], 1); assert.equal(p.gold, ouro + S.L * 400); usa(w, p, ...g.arca); assert.equal(p.gold, ouro + S.L * 400, 'só uma vez');
    w.place(p, si, g.corda[0] + 1, g.corda[1]); usa(w, p, ...g.corda); assert.equal(p.map, mi, 'subiu'); assert.ok(m.walkable(p.x, p.y)); if (S.mato) { let saiu = false; for (let i = 0; i < 6 && !saiu; i++) { anda(w, p, 2); saiu = Math.max(Math.abs(p.x - s.x), Math.abs(p.y - s.y)) > 1; } assert.ok(saiu, 'não ficou preso no mato'); }
  }
  for (const v of ['guardiao', 'batedor', 'arcanista', 'ritualista']) for (const d of RV.SEGREDOS) { const it = RV.segPremio(v, d.segredo.L, 'Nome' + v); assert.ok(RV.canUse(v, it.k) && !/^(quest|divino)_/.test(it.k), it.k); }
});
test('ferramentas: sem elas nada acontece; o buraco e o mato voltam sozinhos', () => {
  const w = world(), S = RV.SEGREDOS[1].segredo, { p, mi, s } = perto(w, S), m = w.maps[mi]; for (const e of [...w.ents.values()]) if (e.kind === 'mon' && e.map === mi) w.removeEnt(e); w.respawnQ = []; w.place(p, mi, s.x, s.y + 1); p.bp = p.bp.filter((q) => q.k !== 'pa'); usa(w, p, s.x, s.y); assert.equal(RV.OBJECTS[m.o(s.x, s.y)].k, 'monte'); w.addItem(p, 'pa', 1); usa(w, p, s.x, s.y); assert.ok(p.inbox.some((o) => o.t === 'tiles' && o.l.length)); w.run(125e3); assert.equal(RV.OBJECTS[m.o(s.x, s.y)].k, 'monte');
});
test('nível: quem não tem o nível não desce e não passa pela porta de luz; monstro nunca atravessa porta', () => {
  const w = world(), S = RV.SEGREDOS[3].segredo, { p, mi, s } = perto(w, S, 20); w.place(p, mi, s.x, s.y + 1); usa(w, p, s.x, s.y); anda(w, p, 0); assert.equal(p.map, mi); const si = RV.MAP_INDEX.segredo_neve, g = w.maps[si], t = g.trancas.find((q) => q.tipo === 'nivel'); w.changeMap(p, si, t.x - 1, t.y); assert.equal(anda(w, p, 1), false); assert.match(p.last(), /nível 40/); assert.equal(g.walkable(t.x, t.y), false); assert.equal(g.walkable(t.x, t.y, true), true);
});
test('alavanca errada recomeça e o Atlas não leva a lugares secretos', () => { const w = world(), { p } = perto(w, RV.SEGREDOS[1].segredo), si = RV.MAP_INDEX.segredo_mares, g = w.maps[si], t = g.trancas[0], e = g.alavancas.slice().reverse(); w.changeMap(p, si, 20, 9); for (const c of e) { w.run(700); w.puxaAlavanca(p, 20, 5, c); } assert.ok(g.o(t.x, t.y)); p.explored = { segredo_mares: [[1, 1]] }; assert.equal(w.tpDest(p, si), null); });
