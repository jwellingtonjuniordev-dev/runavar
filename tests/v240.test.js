// 2.4: herói em segundo plano (telefone bloqueado ou em outro aplicativo)
const test = require('node:test'), assert = require('node:assert/strict');
const { RV, world, player, clearMonsters, openSpot } = require('./helpers.js');
const H = 3600e3;
function cena(opts = {}) {
  const w = world(), salvos = []; w.onSave = (s) => salvos.push(s); const p = player(w, 'Viajante', { voc: 'guardiao', level: 40, ...opts }); p.acc = 'conta1';
  const mi = RV.MAP_INDEX.bosque_sussurrante, [x, y] = openSpot(w, 'bosque_sussurrante'); clearMonsters(w, mi); w.changeMap(p, mi, x, y); if (opts.caca !== false) w.handle(p, { t: 'autohunt', v: true }); w.now ||= Date.now();
  return { w, p, salvos, mi, dentro: () => w.players.has(p.id), pula: (ms) => { w._t += ms; w.step(100); w.run(1000); } };
}
const volta = (p) => p.inbox.filter((o) => o.t === 'resumo').map((o) => o.r);
test('com a caça ligada, cair a conexão deixa o herói caçando; ele ganha experiência e o resumo conta', () => {
  const c = cena(); const { w, p } = c; for (let i = 1; i <= 3; i++) w.spawnMonster(c.mi, { m: 'lobo', x: p.x + i, y: p.y });
  w.removePlayer(p); assert.ok(c.dentro()); assert.equal(p.send, null); assert.equal(p.bg.tipo, 'caca'); const xp = p.exp; w.run(70000); assert.ok(p.exp > xp, 'caçou'); assert.ok(c.dentro());
  const nova = []; w.reattach(p, (o) => nova.push(o)); assert.equal(p.bg, null); assert.equal(p.autoHunt, true); const r = nova.find((o) => o.t === 'resumo').r;
  assert.equal(r.motivo, 'ativo'); assert.equal(r.xp, p.exp - xp); assert.ok(r.kills >= 1); assert.ok(r.ms >= 70000); assert.ok(nova.some((o) => o.t === 'welcome' && o.volta));
});
test('para sozinho depois de 2 horas, salva o resumo e o mostra só na próxima entrada', () => {
  const c = cena(); const { w, p } = c; w.removePlayer(p); c.pula(2 * H - 60000); assert.ok(c.dentro()); c.pula(60000); assert.ok(!c.dentro());
  const s = JSON.parse(JSON.stringify(c.salvos.at(-1))); assert.equal(s.resumo.motivo, 'tempo'); const inbox = []; const q = w.addPlayer(s, (o) => inbox.push(o)); assert.equal(volta({ inbox })[0].motivo, 'tempo'); assert.equal(w.serialize(q).resumo, undefined);
});
test('sem caça automática espera dois minutos e sai; troca rápida de aplicativo não mostra resumo', () => {
  const c = cena({ caca: false }); const { w, p } = c; w.removePlayer(p); assert.equal(p.bg.tipo, 'espera'); w.run(30000); const nova = []; w.reattach(p, (o) => nova.push(o)); assert.ok(!nova.some((o) => o.t === 'resumo'));
  w.removePlayer(p); w.run(119000); assert.ok(c.dentro()); w.run(3000); assert.ok(!c.dentro()); assert.equal(c.salvos.at(-1).resumo, undefined);
});
test('proteções: vida baixa sem poção, mochila cheia e morte encerram; com poção continua', () => {
  const fim = (f, opts) => { const c = cena(opts); c.p.bp = []; f(c.p, 0); c.w.removePlayer(c.p); f(c.p, 1); c.w.run(1500); return c.dentro() ? 'segue' : c.salvos.at(-1).resumo.motivo; };
  assert.equal(fim((p, d) => { if (d) p.hp = Math.floor(p.maxHp * 0.2); }), 'vida');
  assert.equal(fim((p, d) => { if (!d) p.bp.push({ k: 'pocao_vida', n: 50 }); else p.hp = Math.floor(p.maxHp * 0.2); }), 'segue');
  assert.equal(fim((p, d) => { if (d) p.overflow = [{ k: 'faca', n: 1 }]; }), 'mochila');
  const c = cena(); c.w.removePlayer(c.p); c.w.playerDeath(c.p, null); c.w.run(1500); assert.ok(!c.dentro()); assert.equal(c.salvos.at(-1).resumo.motivo, 'morte'); assert.equal(c.salvos.at(-1).resumo.mortes, 1);
});
test('quem está preso em combate com outro jogador não escapa: o corpo fica até o bloqueio acabar', () => {
  const c = cena({ caca: false }); const { w, p } = c; w.run(100); p.pzLock = w.now + 5 * 60e3; w.removePlayer(p); w.run(200e3); assert.ok(c.dentro()); w.run(110e3); assert.ok(!c.dentro());
});
test('um herói em segundo plano por conta; "Sair" tira na hora', () => {
  const c = cena(); const { w, p } = c; w.removePlayer(p); const s = RV.newCharacter('Outro', 'batedor'); s.acc = 'conta1'; const q = w.addPlayer(s, () => {}); assert.ok(!c.dentro()); assert.equal(c.salvos.at(-1).resumo.motivo, 'outro');
  w.handle(q, { t: 'logout' }); assert.ok(!w.players.has(q.id));
});
test('salvar durante a caça guarda o resumo (servidor desligado no meio)', () => {
  const c = cena(); const { w, p } = c; w.removePlayer(p); w.run(65000); const s = JSON.parse(JSON.stringify(w.serialize(p))), w2 = world(), inbox = []; w2.addPlayer(s, (o) => inbox.push(o)); assert.equal(volta({ inbox })[0].motivo, 'servidor');
});
