// 3.0.1: pescar com um toque na água
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('fs'), path = require('path');
const { RV, world, player, put } = require('./helpers.js');
const c = fs.readFileSync(path.join(__dirname, '..', 'client/client.js'), 'utf8');
test('tocar na água pesca: o clique do mapa manda usar a casa de água', () => {
  const f = c.slice(c.indexOf('function clicaMapa('), c.indexOf("view.addEventListener('contextmenu'")); assert.match(f, /ehAgua\(x, y\)[^\n]+useAt\(x, y\)/); assert.ok(f.indexOf('ehAgua') < f.lastIndexOf('walkTo(x, y)')); assert.match(c, /\['Pescar', \(\) => useAt\(x, y\)\]/);
  for (const k of ['water', 'deepwater']) assert.ok(RV.GROUNDS.some((g) => g && g.k === k), k);
});
test('o mesmo toque pesca com a vara e explica sem ela', () => {
  const w = world(), p = player(w, 'Isca', { level: 20 }), mi = RV.MAP_INDEX.campos_aurora; w.ensureMap && w.ensureMap(mi); const m = w.maps[mi]; let q = null;
  for (let y = 2; y < m.h - 2 && !q; y++) for (let x = 2; x < m.w - 2; x++) if (RV.GROUNDS[m.g(x, y)].k === 'water' && !m.o(x, y) && m.walkable(x + 1, y)) { q = [x, y]; break; }
  put(w, p, 'campos_aurora', q[0] + 1, q[1]); w.handle(p, { t: 'use', x: q[0], y: q[1] }); assert.match(p.last(), /Vara de Pesca/); p.bp.push({ k: 'vara_pesca', n: 1 }); w.handle(p, { t: 'use', x: q[0], y: q[1] }); assert.match(p.last(), /pescou|isca/i);
});
