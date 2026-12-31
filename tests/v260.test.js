// 2.6: rios com ponte, muralhas, ruínas, casas com interior e acampamentos
const test = require('node:test'), assert = require('node:assert/strict');
const { RV, world, player } = require('./helpers.js');
const ABERTAS = RV.MAPS.map((d, i) => [d, i]).filter(([d]) => d.kind === 'outdoor' && !d.sobre && !d.evento && !d.segredo);
const chega = (m) => { const D = new Set([m.i(...m.temple)]), f = [m.temple]; while (f.length) { const [x, y] = f.pop(); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const i = m.i(x + a, y + b); if (m.walkable(x + a, y + b) && !D.has(i)) { D.add(i); f.push([x + a, y + b]); } } } return D; };
test('toda região aberta ganhou lugares, sempre iguais no servidor e no aparelho', () => {
  const tipos = new Set(); for (const [d, i] of ABERTAS) { const m = RV.generateMap(i), n = RV.generateMap(i); assert.ok(m.sitios.length >= 2, d.id); m.sitios.forEach((s) => tipos.add(s.tipo)); assert.deepEqual(m.ground, n.ground, d.id); assert.deepEqual(m.obj, n.obj, d.id); }
  for (const t of Object.keys(RV.SITIOS)) assert.ok(tipos.has(t), t);
});
test('nada ficou preso: saídas, moradores, baús, grupos de caça, portas e pontes se alcançam a pé', () => {
  for (const [d, i] of ABERTAS) { RV.comSitios = false; const antes = RV.generateMap(i); RV.comSitios = true; const Da = chega(antes); const m = RV.generateMap(i), D = chega(m), alc = (S, x, y) => [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => S.has(m.i(x + a, y + b))), perto = (x, y) => !alc(Da, x, y) || alc(D, x, y), velho = (x, y) => [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => D.has(m.i(x + a, y + b)));
    for (const e of m.exits) if (!e.alto) assert.ok(perto(e.x, e.y), `${d.id} saída ${e.side}`); for (const q of [...(m.npcs || []), ...m.chests, ...m.spawns]) assert.ok(perto(q.x, q.y), `${d.id} ${q.key || q.m || 'baú'} ${q.x},${q.y}`);
    for (const s of m.spawns) assert.ok(m.walkable(s.x, s.y), `${d.id} ${s.m}`);
    for (const b of m.buildings || []) assert.ok(D.has(m.i(...b.door)), d.id + ' porta'); for (const s of m.sitios) { assert.ok(s.x0 >= 5 && s.y0 >= 5 && s.x1 < m.w - 5 && s.y1 < m.h - 5, 'longe das bordas entre regiões'); }
    for (let k = 0; k < m.obj.length; k++) if (RV.OBJECTS[m.obj[k]]?.k === 'corrimao') assert.ok(RV.GROUNDS[m.ground[k]].block, 'corrimão só sobre a água'); }
});
test('placa do lugar pode ser lida e quem salvou onde hoje há parede volta para um lugar livre', () => {
  const i = RV.MAP_INDEX.bosque_sussurrante, m = RV.generateMap(i), nomes = Object.values(RV.SITIOS), pl = Object.values(m.signs).filter((t) => nomes.includes(t)); assert.ok(pl.length >= 2);
  const w = world(), p = player(w, 'Velho', { level: 30 }); const s = w.serialize(p), b = m.buildings.at(-1); s.map = i; s.mapId = m.id; s.x = b.x0; s.y = b.y0; w.removePlayer(p, true); const q = w.addPlayer(s, () => {}); assert.ok(w.maps[q.map].walkable(q.x, q.y, true));
});
