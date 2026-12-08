// Fuzz: milhares de mensagens aleatórias/malformadas não podem derrubar o mundo nem quebrar invariantes
const test = require('node:test');
const assert = require('node:assert/strict');
const { RV, world, player } = require('./helpers');

const TYPES = ['move', 'turn', 'attack', 'say', 'useInv', 'useEq', 'drop', 'use', 'look', 'lookInv', 'take', 'store', 'closeCont', 'buy', 'sell', 'secure', 'mode', 'chase', 'hotkeyItem', 'attr', 'autoloot', 'logout', 'autohunt', 'autopts', 'flag', 'treq', 'tacc', 'tdec', 'toffer', 'tok', 'tcancel', 'pinvite', 'paccept', 'pdecline', 'pleave', 'pkick', 'plead', 'xyz', null, 42];
const WEIRD = [0, 1, -1, 7, 8, 1e9, -1e9, NaN, Infinity, '3', 'abc', null, undefined, {}, [], true, '__proto__', 'constructor', 'sana', 'oi', 'trocar', 'missão', 'tarefa', '/ir minas', '/nivel 999', 'kor vor', 'pocao_vida', 'head', 'rhand'];
const pick = (a) => a[Math.floor(Math.random() * a.length)];

test('fuzz de 30.000 mensagens com 6 jogadores', () => {
  RV.CONFIG.testCommands = true;
  const w = world(); const ps = []; for (let i = 0; i < 6; i++) ps.push(player(w, 'Fuzz' + i, { level: 1 + i * 15, voc: Object.keys(RV.VOCATIONS)[i % 4] }));
  for (let i = 0; i < 30000; i++) {
    const p = pick(ps); if (!w.ents.has(p.id)) continue;
    const m = { t: pick(TYPES), d: pick(WEIRD), s: i, id: Math.random() < 0.5 ? pick([...w.ents.keys()]) : pick(WEIRD), text: pick(WEIRD), ch: pick(['local', 'world', 'trade', 'pm', 'x']), to: pick(['Fuzz1', 'ninguem', null]), i: pick(WEIRD), slot: pick(WEIRD), x: p.x + Math.floor(Math.random() * 3) - 1, y: p.y + Math.floor(Math.random() * 3) - 1, k: pick(WEIRD), n: pick(WEIRD), v: pick(WEIRD) };
    w.handle(p, m); if (i % 7 === 0) w.step(100);
  }
  RV.CONFIG.testCommands = false;
  // invariantes
  for (const e of w.ents.values()) {
    assert.ok(Number.isFinite(e.hp) && e.hp <= e.maxHp, `${e.name} hp ${e.hp}/${e.maxHp}`);
    assert.equal(w.occ[e.map][w.maps[e.map].i(e.x, e.y)], e.id, `ocupação de ${e.name}`);
    if (e.kind === 'player') { assert.ok(Number.isFinite(e.mp) && e.mp >= 0 && e.mp <= e.maxMp, `mp ${e.mp}`); assert.ok(Number.isFinite(e.gold) && e.gold >= 0); assert.ok(e.bp.length <= 20); for (const it of e.bp) assert.ok(RV.ITEMS[it.k] && it.n > 0 && it.n <= 100, JSON.stringify(it));
      for (const v of Object.values(e.attrs)) assert.ok(Number.isInteger(v) && v >= 0); assert.ok(e.points >= 0); }
  }
});
