// 2.8: cidades mobiliadas, salas com tema nas masmorras, grutas e consertos nos desenhos dos heróis
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('fs'), path = require('path');
const { RV, world, player } = require('./helpers.js');
const MAPAS = RV.MAPS.slice().map((d, i) => [d, i]).filter(([d]) => ['town', 'dungeon', 'cave'].includes(d.kind) && !d.evento && !d.sobre && !d.segredo && (!d.abyss || d.abyss <= 25));
test('cidades, masmorras e grutas ganharam lugares, iguais no servidor e no aparelho', () => {
  const tipos = new Set(); for (const [d, i] of MAPAS) { if (d.id === 'bairro_lareiras') continue; const m = RV.generateMap(i), n = RV.generateMap(i); assert.ok(m.lugares && m.lugares.length >= (d.abyss ? 1 : 3), d.id); m.lugares.forEach((l) => tipos.add(l.tipo)); assert.deepEqual(m.obj, n.obj, d.id); assert.deepEqual(m.ground, n.ground, d.id); if (d.kind === 'dungeon') assert.ok(new Set(m.lugares.map((l) => l.tipo)).size >= 4, `${d.id} repete salas`); }
  for (const t of ['templo', 'deposito', 'ferreiro', 'mercearia', 'alquimia', 'caca', 'taverna', 'biblioteca', 'casa', 'feira', 'jardim', 'poco', ...RV.LUGARES_MASMORRA, 'cogumelos', 'cristais', 'ninho', 'mineiros']) assert.ok(tipos.has(t), t);
});
test('nada ficou preso: tudo o que se alcançava a pé e continua livre ainda se alcança; ninguém nasce dentro de móvel', () => {
  for (const [d, i] of MAPAS) { RV.comSitios = false; const a = RV.generateMap(i); RV.comSitios = true; const m = RV.generateMap(i), A = RV.alcanceDe(a), D = RV.alcanceDe(m), lado = (x, y) => [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].some(([p, q]) => m.inb(x + p, y + q) && D[m.i(x + p, y + q)]);
    for (let k = 0; k < A.length; k++) if (A[k] && m.walkable(k % m.w, (k / m.w) | 0)) assert.ok(D[k], `${d.id} ${k % m.w},${(k / m.w) | 0}`);
    for (const s of m.spawns) assert.equal(m.walkable(s.x, s.y), a.walkable(s.x, s.y), `${d.id} ${s.m}`); for (const n of m.npcs || []) assert.ok(lado(n.x, n.y), `${d.id} ${n.key}`); for (const e of m.exits) if (A[m.i(e.x, e.y)]) assert.ok(D[m.i(e.x, e.y)], `${d.id} saída`); for (const c of m.chests) assert.ok(lado(c.x, c.y), `${d.id} baú`); }
});
test('paredes das cidades fechadas: só a porta abre', () => {
  for (const id of ['vila_brasa', 'porto_salgado', 'oasis_ammar', 'cidadela_pedra']) { const m = RV.generateMap(RV.MAP_INDEX[id]); for (const b of m.buildings) for (let y = b.y0; y < b.y0 + b.h; y++) for (let x = b.x0; x < b.x0 + b.w; x++) if (x === b.x0 || y === b.y0 || x === b.x0 + b.w - 1 || y === b.y0 + b.h - 1) assert.ok(m.o(x, y), `${id} furo em ${x},${y}`); }
});
test('dá para falar com os vendedores entrando pela porta', () => {
  const w = world(), p = player(w, 'Freguês', { level: 30 }); for (const id of ['vila_brasa', 'cidadela_pedra']) { const i = RV.MAP_INDEX[id], m = w.maps[i] || RV.generateMap(i); for (const n of m.npcs) { const b = m.buildings.find((q) => n.x > q.x0 && n.x < q.x0 + q.w - 1 && n.y > q.y0 && n.y < q.y0 + q.h - 1); if (!b) continue; w.changeMap(p, i, ...b.door); const D = RV.alcanceDe(m); let ok = false; for (let y = -2; y <= 2 && !ok; y++) for (let x = -2; x <= 2 && !ok; x++) ok = m.inb(n.x + x, n.y + y) && !!D[m.i(n.x + x, n.y + y)] && w.los(i, { x: n.x + x, y: n.y + y }, n); assert.ok(ok, `${id} ${n.key}`); } }
});
test('heróis: a referência continua intacta e as folhas ajustadas têm o mesmo formato', () => {
  const R = path.join(__dirname, '..', 'assets'), dim = (f) => { const b = fs.readFileSync(f); return [b.readUInt32BE(16), b.readUInt32BE(20)]; };
  for (const n of ['guardiao_m', 'guardiao_f', 'arcanista_m', 'arcanista_f', 'ritualista_f']) { assert.deepEqual(dim(path.join(R, 'arte', 'herois-ajustados', n + '.png')), [120, 432]); assert.ok(fs.existsSync(path.join(R, 'herois-referencia', n + '.png'))); }
});
test('o site monta os mapas só com os módulos que carrega (sem sistemas.js)', () => {
  const vm = require('vm'), raiz = path.join(__dirname, '..'), srv = fs.readFileSync(path.join(raiz, 'server', 'server.js'), 'utf8'), lista = srv.slice(srv.indexOf("readCached('core'")).match(/'shared\/[\w-]+\.js'/g).map((q) => q.slice(1, -1)); const fim = lista.indexOf('shared/interiores.js'); assert.ok(fim > 0);
  const ctx = vm.createContext({ console }); ctx.globalThis = ctx; for (const f of lista.slice(0, fim + 1)) vm.runInContext(fs.readFileSync(path.join(raiz, f), 'utf8'), ctx, { filename: f });
  for (const id of ['vila_brasa', 'minas_ferro', 'catacumbas', 'bosque_sussurrante']) { const a = ctx.RV.generateMap(ctx.RV.MAP_INDEX[id]), b = RV.generateMap(RV.MAP_INDEX[id]); assert.deepEqual([...a.obj], [...b.obj], id); }
});
