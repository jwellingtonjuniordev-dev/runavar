// Balanço da 1.64: ritmo de XP, Abismo, morte e PvP, ralos de ouro e missões extras na caça automática
const test = require('node:test');
const assert = require('node:assert/strict');
const { RV, world, player, pair } = require('./helpers');

test('bônus de XP do mapa segue o nível da região, não a posição na lista', () => {
  const b = (id) => RV.mapXpBonus(RV.MAP_INDEX[id]);
  assert.equal(b('campos_aurora'), 1.01);
  assert.ok(b('abismo_1') < b('trono_eclipse'), 'o andar 1 do Abismo não rende mais que o Trono do Eclipse');
  assert.equal(b('trono_eclipse'), 1.75, 'teto de +75%');
  assert.equal(RV.CONFIG.abyssXp, 0.75, 'o Abismo rende 3/4');
  assert.equal(RV.CONFIG.farmXp, 0.4, '1.72: caça rende 40% do que rendia');
  assert.equal(RV.lowLevelXp(1), 4, 'começo do jogo segue mais rápido');
});

test('portal do Abismo abre no nível 15', () => {
  assert.equal(RV.MAP_LEVEL.abismo_1, 15);
});

test('caça automática só a partir do nível 8', () => {
  const w = world(); const mi = RV.MAP_INDEX.campos_aurora;
  const a = player(w, 'Novato', { level: 7 }); w.changeMap(a, mi, ...w.findFree(mi, 20, 20));
  w.handle(a, { t: 'autohunt', v: true }); assert.equal(a.autoHunt, false);
  assert.ok(a.logs().some((t) => /nível 8/.test(t)));
  const b = player(w, 'Aprendiz', { level: 8 }); w.changeMap(b, mi, ...w.findFree(mi, 24, 20));
  w.handle(b, { t: 'autohunt', v: true }); assert.equal(b.autoHunt, true);
});

test('morte para monstro: equipamento fica, perde 1 ou 2 itens da mochila, corpo é do dono por 10 min', () => {
  for (let i = 0; i < 20; i++) {
    const w = world(); const p = player(w, 'Azarado', { level: 40 }); const mi = RV.MAP_INDEX.bosque_sussurrante;
    w.changeMap(p, mi, ...w.findFree(mi, 20, 20)); const x = p.x, y = p.y;
    for (const k of ['pocao_vida', 'pocao_mana', 'espada_curta', 'espada_longa', 'pergaminho_caca']) w.addItem(p, k, 1);
    const eq = Object.keys(p.eq).length, bp = p.bp.length;
    const mon = w.spawnMonster(mi, { m: 'lobo', x: x + 1, y });
    w.playerDeath(p, mon);
    assert.equal(Object.keys(p.eq).length, eq, 'nenhum equipamento cai');
    const lost = bp - p.bp.length; assert.ok(lost >= 1 && lost <= 2, `perdeu ${lost}`);
    const c = (w.ground[mi].get(x + ',' + y) || []).find((g) => g.corpse === 'player');
    assert.ok(c && c.owner === p.id, 'corpo reservado ao dono');
    assert.ok(c.expire - w.now >= 10 * 60e3 - 1 && c.ownerUntil - w.now >= 10 * 60e3 - 1, 'dura 10 minutos');
    const death = p.inbox.find((e) => e.t === 'death');
    assert.match(death.text, /Bosque Sussurrante \(\d+, \d+\).*10 minutos/, 'avisa onde está o corpo e por quanto tempo');
  }
});

test('cidades são zonas sem PvP', () => {
  for (const id of ['vila_brasa', 'porto_salgado', 'oasis_ammar', 'cidadela_pedra']) assert.equal(RV.MAPS[RV.MAP_INDEX[id]].pvp, 'safe', id);
  const w = world(); const a = player(w, 'Bruto', { level: 60 }), b = player(w, 'Passante', { level: 60 }); pair(w, a, b, 'vila_brasa');
  assert.equal(w.canAttack(a, b, true), false);
});

test('matar alguém 50 níveis abaixo deixa a Marca rubra na hora', () => {
  const w = world(); const a = player(w, 'Valentao', { level: 120 }), b = player(w, 'Fraco', { level: 60 }); pair(w, a, b, 'bosque_sussurrante');
  b.dmgBy.set(a.id, { d: 999, t: w.now }); w.playerDeath(b, a);
  assert.ok(a.redUntil > w.now, 'Marca rubra');
  const c = player(w, 'Duelista', { level: 100 }), d = player(w, 'Rival', { level: 80 }); pair(w, c, d, 'bosque_sussurrante');
  d.dmgBy.set(c.id, { d: 999, t: w.now }); w.playerDeath(d, c);
  assert.ok(!(c.redUntil > w.now), 'diferença menor que 50 segue a regra antiga');
});

test('Fragmentos Abissais a partir do nível 50, mais do andar 20 em diante; andares fundos batem mais forte; chefe final mais duro', () => {
  RV.abismoAte && RV.abismoAte(31);
  const frag = (k) => RV.MAPS[RV.MAP_INDEX['abismo_' + k]].mons.some(([key]) => RV.MONSTERS[key].loot.some((l) => l[0] === 'fragmento_abissal'));
  assert.equal(frag(4), false, 'andar 4 é de nível 43'); assert.equal(frag(5), true); assert.equal(frag(20), true); assert.equal(frag(30), true);
  const chance = (k) => Math.max(...RV.MAPS[RV.MAP_INDEX['abismo_' + k]].mons.map(([key]) => RV.MONSTERS[key]).filter((m) => !m.boss).map((m) => m.loot.find((l) => l[0] === 'fragmento_abissal')[1]));
  assert.ok(chance(30) > chance(21), 'mais fundo, mais fragmentos');
  assert.ok(chance(5) < chance(12) && chance(12) < chance(19) && chance(19) <= 0.01 && chance(20) >= 0.02, 'cresce sempre, com salto no andar 20');
  for (const d of RV.MAPS) if (!d.evento && RV.MAP_LEVEL[d.id] < 50) for (const [k] of d.mons) assert.ok(!RV.MONSTERS[k].loot.some((l) => l[0] === 'fragmento_abissal'), d.id + ' é de nível baixo: ' + k);
  for (const d of RV.MAPS) if (d.mons.length) for (const [k] of d.mons) assert.ok(RV.MONSTERS[k].loot.filter((l) => l[0] === 'fragmento_abissal').length <= 1, k + ' com a pedra repetida');
  assert.ok(RV.MONSTERS[RV.MAPS[RV.MAP_INDEX.caldeirao].mons[0][0]].loot.some((l) => l[0] === 'fragmento_abissal'), 'regiões comuns também');
  const forca = (k) => { const ms = RV.MAPS[RV.MAP_INDEX['abismo_' + k]].mons.map(([key]) => RV.MONSTERS[key]).filter((m) => !m.boss); return ms.reduce((s, m) => s + m.atk / (0.45 * m.lvl + 10), 0) / ms.length; };
  assert.ok(forca(30) > forca(5) * 1.3, 'andar 30 bate bem mais forte, para o mesmo nível');
  assert.ok(RV.MONSTERS.boss_nhalzur.hp >= 60000);
});

test('ralos de ouro: barco cobra a partir do nível 20 e o aprimoramento encarece', () => {
  assert.equal(RV.boatFare(10), 0); assert.equal(RV.boatFare(100), 300);
  const w = world(); const p = player(w, 'Marujo', { level: 100 }); p.gold = 0;
  const ma = w.maps[RV.MAP_INDEX.porto_salgado], ex = ma.exits.find((e) => e.side === 'boat');
  w.place(p, ma.idx, ...RV.arrivalTile(ma, ex.x, ex.y)); w.useExit(p, ex);
  assert.equal(p.map, ma.idx, 'sem moedas não embarca');
  p.gold = 1000; w.useExit(p, ex); assert.equal(p.map, RV.MAP_INDEX.recifes_coral); assert.equal(p.gold, 700);
  const c0 = RV.upCost({ k: 'espada_cinza' }), c9 = RV.upCost({ k: 'espada_cinza', r: 90 });
  assert.ok(c9.gold >= c0.gold * 100, 'do +9 ao +10 custa 100x o primeiro aprimoramento');
});
