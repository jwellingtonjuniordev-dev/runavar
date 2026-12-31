// Margens orgânicas (1.62): arredondar lagos e rios não pode mudar nada além de transformar água em terra.
const test = require('node:test');
const assert = require('node:assert/strict');
const { RV } = require('./helpers');

test('margens orgânicas só transformam água rasa em terra e não mexem em saídas, NPCs, baús e monstros', () => {
  let total = 0;
  const n = RV.MAPS.filter((d) => !d.abyss).length;
  for (let i = 0; i < n; i++) {
    RV.comSitios = false; RV.SOFT_WATER = false; const a = RV.generateMap(i);
    RV.SOFT_WATER = true; const b = RV.generateMap(i);
    total += b._softened || 0;
    const id = RV.MAPS[i].id;
    assert.deepEqual([b.exits, b.npcs, b.spawns, b.chests, b.temple], [a.exits, a.npcs, a.spawns, a.chests, a.temple], `${id}: algo além do chão mudou`);
    for (let y = 0; y < a.h; y++) for (let x = 0; x < a.w; x++) {
      const ga = a.g(x, y), gb = b.g(x, y);
      if (ga !== gb) assert.ok(['water', 'deepwater'].includes(RV.GROUNDS[ga].k) && (RV.GROUNDS[ga].k === 'deepwater' ? RV.GROUNDS[gb].k === 'water' : true), `${id} ${x},${y}: só água pode mudar (rasa vira terra; funda vira rasa)`);
      if (a.walkable(x, y)) assert.ok(b.walkable(x, y), `${id} ${x},${y}: casa andável virou bloqueada`);
    }
  }
  assert.ok(total > 100, 'esperava várias margens arredondadas');
  RV.SOFT_WATER = true;
});

test('margens orgânicas são iguais a cada geração (servidor e cliente veem o mesmo mapa)', () => {
  const i = RV.MAPS.findIndex((d) => d.id === 'recifes_coral');
  const a = RV.generateMap(i), b = RV.generateMap(i);
  assert.deepEqual(Array.from(a.ground), Array.from(b.ground));
});
