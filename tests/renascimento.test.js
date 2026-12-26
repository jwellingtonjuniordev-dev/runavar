// 1.69: comuns renascem em ~6 s, chefes em 3 min, e só um jogador a menos de 3 casas segura o renascimento
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs'), path = require('path');
const { RV, world, player } = require('./helpers');

function mata(boss, dist) {
  const w = world(); const p = player(w, 'Cacador', { level: 50 });
  const t = [...w.ents.values()].find((e) => e.kind === 'mon' && w.isFarmZone(e.map) && !!RV.MONSTERS[e.key].boss === boss && e.spawn.x > 12 && !RV.MONSTERS[e.key].final);
  w.place(p, t.map, t.spawn.x, t.spawn.y); w.damage(p, t, 1e9, 'phys');
  const r = w.respawnQ.at(-1); w.place(p, t.map, t.spawn.x - dist, t.spawn.y);
  return { w, p, r, espera: r.at - w.now };
}
test('comum renasce entre 4,2 e 7,8 s; chefe em 3 minutos', () => {
  for (let i = 0; i < 10; i++) { const { espera } = mata(false, 6); assert.ok(espera >= 4200 && espera <= 7800, String(espera)); }
  assert.equal(mata(true, 6).espera, 180e3);
});
test('a 3 casas renasce; a 2 casas espera e volta logo que o jogador se afasta', () => {
  const passa = (o, ms) => { o.p.hp = o.p.maxHp = 1e9; o.p.x0 = 0; o.w.tick(o.w.now + ms); };
  const longe = mata(false, 3); passa(longe, 7900); assert.ok(!longe.w.respawnQ.includes(longe.r), 'renasceu a 3 casas');
  const perto = mata(false, 2); passa(perto, 7900); assert.ok(perto.w.respawnQ.includes(perto.r), 'segura a 2 casas');
  assert.equal(perto.r.at - perto.w.now, 2000);
  perto.w.place(perto.p, perto.p.map, perto.r.s.x - 5, perto.r.s.y); passa(perto, 2100); assert.ok(!perto.w.respawnQ.includes(perto.r));
});
test('servidor instalado com o padrão antigo dos chefes passa a usar 3 minutos', () => {
  const raiz = path.join(__dirname, '..');
  assert.equal(JSON.parse(fs.readFileSync(path.join(raiz, 'server', 'config.json'), 'utf8')).bossRespawnMs, 180000);
  assert.match(fs.readFileSync(path.join(raiz, 'server', 'server.js'), 'utf8'), /OLD_DEFAULTS = \{ bossRespawnMs: 300000 \}/);
});
