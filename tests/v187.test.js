// 1.87: casas, móveis, aluguel, casas de guilda, boneco de treino e bênçãos
const test = require('node:test'), assert = require('node:assert');
const { RV, world, player } = require('./helpers.js');
const mi = RV.MAP_INDEX.bairro_lareiras;
const porta = (w, p, c) => w.changeMap(p, mi, c.door[0], c.door[1] + (c.lado === 'n' ? -1 : 1));
const dirs = (c) => (c.lado === 'n' ? 2 : 0);
function dono(w, nome = 'Dono', i = 0, extra = {}) { const p = player(w, nome, { level: 60 }); p.gold = 1e6; Object.assign(p, extra); const c = w.maps[mi].casas.filter((x) => !x.guilda)[i]; porta(w, p, c); w.handle(p, { t: 'casa', id: c.id, a: 'comprar' }); return { p, c }; }
const entra = (w, p, c) => { for (let i = 0; i < 2; i++) { w.run(1000); w.handle(p, { t: 'move', d: dirs(c), s: p.seq + 1 }); } };

test('bairro: 28 casas inteiras, sem sobreposição, todas com porta para a rua e alcançáveis', () => {
  const m = world().maps[mi]; assert.equal(m.casas.length, 28); assert.equal(m.casas.filter((c) => c.guilda).length, 4); const v = new Set([m.temple.join()]), f = [m.temple]; while (f.length) { const [x, y] = f.pop(); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const k = (x + a) + ',' + (y + b); if (!v.has(k) && m.walkable(x + a, y + b)) { v.add(k); f.push([x + a, y + b]); } } }
  for (const c of m.casas) { assert.ok(v.has(c.door.join()), c.n); for (const d of m.casas) if (d !== c) assert.ok(c.x0 + c.w <= d.x0 || d.x0 + d.w <= c.x0 || c.y0 + c.h <= d.y0 || d.y0 + d.h <= c.y0, c.n + ' x ' + d.n); } assert.ok(m.exits.every((e) => v.has(e.x + ',' + e.y)));
  assert.ok(world().maps[RV.MAP_INDEX.vila_brasa].exits.some((e) => e.to === mi));
});
test('comprar: cobra, uma por conta, exige nível e porta; estranho não entra, convidado entra', () => {
  const w = world(), { p, c } = dono(w, 'Dono', 0, { acc: 'conta1' }); assert.equal(p.gold, 1e6 - RV.casaPreco(c)); entra(w, p, c); assert.equal(w.casaEm(mi, p.x, p.y), c);
  const q = player(w, 'Vizinha', { level: 60 }); q.gold = 1e6; porta(w, q, c); entra(w, q, c); assert.equal(w.casaEm(mi, q.x, q.y), null); assert.ok(q.inbox.some((o) => o.t === 'casa' && o.c.dono === 'Dono'));
  w.handle(p, { t: 'casa', id: c.id, a: 'convidar', nome: 'Vizinha' }); entra(w, q, c); assert.equal(w.casaEm(mi, q.x, q.y), c); w.handle(p, { t: 'casa', id: c.id, a: 'tirar', nome: 'Vizinha' }); assert.equal(w.casaEm(mi, q.x, q.y), null, 'foi para a rua');
  const d = w.maps[mi].casas[1]; const p2 = player(w, 'Irmao', { level: 60 }); p2.acc = 'conta1'; p2.gold = 1e6; porta(w, p2, d); w.handle(p2, { t: 'casa', id: d.id, a: 'comprar' }); assert.equal(w.meta.casas[d.id], undefined, 'mesma conta');
  const n = player(w, 'Novato', { level: 5 }); n.gold = 1e6; porta(w, n, d); w.handle(n, { t: 'casa', id: d.id, a: 'comprar' }); assert.equal(n.gold, 1e6); w.changeMap(q, RV.MAP_INDEX.vila_brasa, 18, 16); w.handle(q, { t: 'casa', id: d.id, a: 'comprar' }); assert.equal(w.meta.casas[d.id], undefined, 'longe da porta');
  w.handle(q, { t: 'casa', id: '__proto__', a: 'comprar' }); w.handle(q, { t: 'casa' }); w.handle(q, { t: 'casa', id: c.id, a: 'recolher', k: 'constructor' });
});
test('móveis e chão ficam salvos ao reiniciar; só o dono mobilia; a porta não fecha', () => {
  const w = world(), { p, c } = dono(w); entra(w, p, c); w.addItem(p, 'movel_mesa', 1); w.addItem(p, 'movel_estante', 1); w.addItem(p, 'presa', 7); p.dir = dirs(c); const usa = (k) => w.handle(p, { t: 'useInv', i: p.bp.findIndex((s) => s.k === k) }); usa('movel_mesa'); assert.equal(Object.keys(w.meta.casas[c.id].moveis).length, 1); usa('movel_estante'); assert.equal(w.count(p, 'movel_estante'), 1, 'lugar ocupado');
  w.handle(p, { t: 'drop', i: p.bp.findIndex((s) => s.k === 'presa'), n: 7 }); assert.equal(w.meta.casas[c.id].chao.length, 1); w.run(30 * 60e3); assert.ok(w.ground[mi].get(p.x + ',' + p.y), 'não some com o tempo');
  const meta = JSON.parse(JSON.stringify(w.meta)), save = w.serialize(p), w2 = world(); w2.meta = meta; const p2 = w2.addPlayer(save, () => {}); w2.run(1000); assert.equal(w2.casaEm(mi, p2.x, p2.y).id, c.id, 'acordou em casa'); const [k] = Object.entries(meta.casas[c.id].moveis)[0], [x, y] = k.split(',').map(Number); assert.equal(RV.OBJECTS[w2.maps[mi].o(x, y)].k, 'table'); assert.equal(w2.ground[mi].get(p2.x + ',' + p2.y)[0].items[0].n, 7);
  w2.handle(p2, { t: 'use', x: p2.x, y: p2.y }); w2.handle(p2, { t: 'take', i: 0 }); assert.equal(w2.count(p2, 'presa'), 7); assert.equal(w2.meta.casas[c.id].chao.length, 0); w2.handle(p2, { t: 'casa', id: c.id, a: 'recolher', k }); assert.equal(w2.count(p2, 'movel_mesa'), 1); assert.equal(w2.maps[mi].o(x, y), 0);
});
test('aluguel: sai sozinho, atraso de sete dias devolve a casa e as coisas vão para o baú, mesmo fora do jogo', () => {
  const w = world(), { p, c } = dono(w); const g = p.gold; w._t += 15 * 864e5; w.run(200); assert.equal(p.gold, g - RV.casaAluguel(c)); entra(w, p, c); w.addItem(p, 'movel_cama', 1); p.dir = dirs(c); w.handle(p, { t: 'useInv', i: p.bp.findIndex((s) => s.k === 'movel_cama') }); w.handle(p, { t: 'casa', id: c.id, a: 'pagar' }); const save = w.serialize(p); w.removePlayer(p, true);
  w._t += 40 * 864e5; w.run(200); assert.equal(w.meta.casas[c.id], undefined); const v = w.addPlayer(save, () => {}); assert.ok(v.depot.some((s) => s.k === 'movel_cama')); assert.equal(w.casaEm(v.map, v.x, v.y), null); assert.deepEqual(w.meta.guardaCasa, {});
});
test('devolver: metade do preço e tudo no baú', () => { const w = world(), { p, c } = dono(w); const g = p.gold; w.handle(p, { t: 'casa', id: c.id, a: 'sair' }); assert.equal(p.gold, g + Math.floor(RV.casaPreco(c) / 2)); assert.equal(w.meta.casas[c.id], undefined); });
test('casa de guilda: só o líder compra, os membros entram, some com a guilda', () => {
  const w = world(), p = player(w, 'Lider', { level: 60 }), q = player(w, 'Membro', { level: 60 }), c = w.maps[mi].casas.find((x) => x.guilda); p.gold = q.gold = 1e7; w.meta = { guilds: { 7: { id: 7, name: 'Lareira', tag: 'LAR', members: { Lider: 2, Membro: 0 } } } }; p.guild = q.guild = 7; porta(w, q, c); w.handle(q, { t: 'casa', id: c.id, a: 'comprar' }); assert.ok(!w.meta.casas?.[c.id]);
  porta(w, p, c); w.handle(p, { t: 'casa', id: c.id, a: 'comprar' }); assert.ok(w.meta.casas[c.id]); w.changeMap(p, RV.MAP_INDEX.vila_brasa, 18, 16); entra(w, q, c); assert.equal(w.casaEm(mi, q.x, q.y), c); w.handle(q, { t: 'casa', id: c.id, a: 'sair' }); assert.ok(w.meta.casas[c.id], 'membro não devolve'); delete w.meta.guilds[7]; w.run(61e3); assert.equal(w.meta.casas[c.id], undefined);
});
test('boneco de treino: melhora a habilidade parado ao lado e para ao andar', () => {
  const w = world(), { p, c } = dono(w); entra(w, p, c); w.addItem(p, 'movel_boneco', 1); p.dir = dirs(c); w.handle(p, { t: 'useInv', i: p.bp.findIndex((s) => s.k === 'movel_boneco') }); const k = Object.keys(w.meta.casas[c.id].moveis)[0]; assert.ok(k); const [x, y] = k.split(',').map(Number); w.handle(p, { t: 'use', x, y }); const t0 = p.skills.melee.t + p.skills.melee.lv * 1e6; w.run(20e3); assert.ok(p.skills.melee.t + p.skills.melee.lv * 1e6 > t0); w.handle(p, { t: 'move', d: (dirs(c) + 2) % 4, s: p.seq + 1 }); w.run(3000); assert.equal(p.treina, null);
});
test('bênçãos: uma por templo, preço por nível, cada uma alivia a perda; as cinco protegem os itens', () => {
  const w = world(), p = player(w, 'Devoto', { level: 50 }); p.gold = 1e6; const fala = (key, mapa) => { const m = RV.MAP_INDEX[mapa], e = [...w.ents.values()].find((n) => n.key === key && n.map === m); w.changeMap(p, m, ...w.findFree(m, e.x, e.y + 1)); p.talk = e.id; w.handle(p, { t: 'say', ch: 'local', text: 'abençoar' }); };
  fala('teodric', 'vila_brasa'); assert.deepEqual(p.bencaos, ['vila_brasa']); assert.equal(p.gold, 1e6 - 2000); fala('teodric', 'vila_brasa'); assert.equal(p.bencaos.length, 1); fala('teodric', 'porto_salgado'); fala('ermitao', 'bosque_sussurrante'); assert.equal(p.bencaos.length, 3); assert.equal(w.serialize(p).bencaos.length, 3);
  fala('lucena', 'vila_brasa'); assert.equal(p.bencaos.length, 5); assert.equal(p.gold, 1e6 - 6000 - 6000);
  const mata = (n) => { p.bencaos = Object.keys(RV.BENCAOS).slice(0, n); p.level = 50; p.exp = RV.expForLevel(50) + Math.floor((RV.expForLevel(51) - RV.expForLevel(50)) * 0.5); w.changeMap(p, RV.MAP_INDEX.vale_ventos, ...w.findFree(RV.MAP_INDEX.vale_ventos, 30, 30)); const e = p.exp; p.hp = 1; p.dmgBy.clear(); w.damage(null, p, 1e6, 'fire', { pierce: 1 }); return (e - p.exp) / (RV.expForLevel(51) - RV.expForLevel(50)); };
  assert.ok(Math.abs(mata(0) - 0.1) < 0.001); assert.ok(Math.abs(mata(3) - 0.07) < 0.001); const n = p.bp.length; assert.ok(Math.abs(mata(5) - 0.05) < 0.001); assert.equal(p.bp.length, n); assert.deepEqual(p.bencaos, []);
});
