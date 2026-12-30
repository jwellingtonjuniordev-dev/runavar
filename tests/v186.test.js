// 1.86: telhados, cidades mais cheias, moradores e traje
const test = require('node:test'), assert = require('node:assert');
const { RV, world, player } = require('./helpers.js');
const cidades = RV.MAPS.filter((d) => d.kind === 'town').map((d) => RV.MAP_INDEX[d.id]);
test('cidades enfeitadas continuam inteiras: portas, saídas, NPCs, baús e templo alcançáveis', () => {
  const w = world();
  for (const mi of cidades) { const m = w.maps[mi], visto = new Set([m.temple.join()]), fila = [m.temple]; while (fila.length) { const [x, y] = fila.pop(); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const k = (x + a) + ',' + (y + b); if (!visto.has(k) && m.walkable(x + a, y + b, true)) { visto.add(k); fila.push([x + a, y + b]); } } }
    for (const b of m.buildings) assert.ok(visto.has(b.door.join()), m.id + ' porta ' + b.door); for (const e of m.exits) assert.ok(visto.has(e.x + ',' + e.y), m.id + ' saída ' + e.toName); for (const n of m.npcs) assert.ok(visto.has(n.x + ',' + n.y), m.id + ' ' + n.key);
    let perdidas = 0; for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) if (m.walkable(x, y, true) && !visto.has(x + ',' + y)) perdidas++; assert.ok(perdidas <= 49, m.id + ' casas isoladas: ' + perdidas); assert.ok(m.buildings.length >= 5); }
});
test('moradores: quatro por cidade, passeiam perto de casa, param para conversar e respondem', () => {
  const w = world(), p = player(w, 'Visitante'); const mor = [...w.ents.values()].filter((e) => e.anda); assert.equal(mor.length, 4 * cidades.length); const e = mor.find((x) => x.map === RV.MAP_INDEX.vila_brasa);
  w.changeMap(p, e.map, ...w.findFree(e.map, e.x + 1, e.y)); const ini = e.x + ',' + e.y, pos = new Set(); for (let i = 0; i < 120; i++) { w.run(1000); pos.add(e.x + ',' + e.y); assert.ok(Math.abs(e.x - e.home[0]) <= 7 && Math.abs(e.y - e.home[1]) <= 7); } assert.ok(pos.size > 5, 'andou: ' + pos.size + ' ' + ini);
  w.changeMap(p, e.map, ...w.findFree(e.map, e.x + 1, e.y)); w.handle(p, { t: 'say', ch: 'local', text: 'oi' }); const f = w.ents.get(p.talk); assert.ok(f && f.kind === 'npc'); if (f.anda) { const a = [f.x, f.y]; w.run(10000); assert.deepEqual([f.x, f.y], a); }
  assert.equal(w.damage(p, e, 100, 'phys'), 0);
});
test('traje: cores válidas entram no visual e são salvas; lixo vira cor original', () => {
  const w = world(), p = player(w, 'Vaidoso'); w.step(); w.handle(p, { t: 'traje', c: [10, 4, 0] }); assert.match(RV.lookOf(p.voc, p.outfit), /:10\.4\.0$/); assert.deepEqual(w.serialize(p).outfit.cores, [10, 4, 0]);
  w.run(1500); w.handle(p, { t: 'traje', c: ['<x>', 999, -1] }); assert.deepEqual(p.outfit.cores, [0, 0, 0]); assert.doesNotMatch(RV.lookOf(p.voc, p.outfit), /\.0/); w.run(1500); w.handle(p, { t: 'traje' }); assert.deepEqual(p.outfit.cores, [0, 0, 0]);
});
test('o visual do herói não muda com o equipamento', () => { const src = require('fs').readFileSync(require('path').join(__dirname, '../client/arte-dcss.js'), 'utf8'); assert.ok(src.includes('const inWorld = !!SP.vitrine')); });
