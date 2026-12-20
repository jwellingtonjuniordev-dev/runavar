// Correções de segurança e estabilidade da 1.63 (auditoria de código)
const test = require('node:test');
const assert = require('node:assert/strict');
const { RV, world, player, pair, clearMonsters } = require('./helpers');

test('chat: canal desconhecido vira local e o anti-flood segura rajadas', () => {
  const w = world(); const p = player(w, 'Falador', { level: 10 }); const o = player(w, 'Ouvinte', { level: 10 }); pair(w, p, o, 'vila_brasa');
  w.handle(p, { t: 'say', text: 'oi', ch: '<img src=x onerror=alert(1)>' });
  assert.equal(p.chatLog.at(-1)[1], 'local', 'canal inválido não é gravado');
  for (let i = 0; i < 10; i++) w.handle(p, { t: 'say', text: 'spam ' + i, ch: 'local' });
  assert.ok(p.logs().some((t) => /rápido demais/.test(t)), 'avisou o flood');
  assert.ok(p.chatLog.filter((c) => /^spam/.test(c[2])).length <= 6, 'no máximo 6 falas em 5 s');
  w.run(5200); w.handle(p, { t: 'say', text: 'de novo', ch: 'local' });
  assert.equal(p.chatLog.at(-1)[2], 'de novo', 'depois da pausa volta a falar');
});

test('canal Comércio também exige nível 2', () => {
  const w = world(); const p = player(w, 'Novato', { level: 1 }); w.handle(p, { t: 'say', text: 'vendo espada', ch: 'trade' });
  assert.ok(p.logs().some((t) => /nível 2/.test(t)));
});

test('saque: corpos reservados a outro jogador ficam de fora, mesmo embaixo da pilha', () => {
  const w = world(); const a = player(w, 'Cacador', { level: 20 }); const b = player(w, 'Ladrao', { level: 20 }); pair(w, a, b, 'campos_aurora'); clearMonsters(w, a.map);
  const tx = b.x + 1, ty = b.y;
  w.addCorpse(b.map, tx, ty, { corpse: 'm:rato', items: [{ k: 'carne', n: 3 }], gold: 50, owner: a.id, ownerUntil: w.now + 60000 });
  w.addCorpse(b.map, tx, ty, { corpse: 'm:rato', items: [{ k: 'osso', n: 1 }], gold: 7, owner: 0, ownerUntil: 0 });
  const gold0 = b.gold; w.useTile(b, tx, ty);
  assert.equal(b.gold - gold0, 7, 'só pegou o ouro do corpo livre');
  assert.equal(w.lootLocked(b, { owner: a.id, ownerUntil: w.now + 1000 }), true);
  assert.equal(w.lootLocked(a, { owner: a.id, ownerUntil: w.now + 1000 }), false);
});

test('morrer fecha o depósito ou o corpo que estava aberto', () => {
  const w = world(); const p = player(w, 'Azarado', { level: 5 }); p.open = { type: 'depot', x: 1, y: 1 };
  w.playerDeath(p, null); assert.equal(p.open, null);
});

test('guerra de guildas termina quando o prazo acaba', () => {
  const w = world(); const a = player(w, 'Guerreiro A', { level: 30 }); const b = player(w, 'Guerreiro B', { level: 30 });
  a.guild = 1; b.guild = 2; w.meta = w.meta || {}; const M = w.meta; M.wars = M.wars || [];
  const war = { id: 99, a: 1, b: 2, on: true, ka: 0, kb: 0, ends: Date.now() + 60000 };
  w.atWar(a, b); // cria a estrutura de dados das guerras
  const wars = (w.meta.wars = w.meta.wars || []); wars.push(war);
  assert.ok(w.atWar(a, b), 'em guerra dentro do prazo');
  war.ends = Date.now() - 1; assert.equal(w.atWar(a, b) || null, null, 'fora do prazo não está mais em guerra');
});
