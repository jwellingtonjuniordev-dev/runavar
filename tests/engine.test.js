// Testes do motor do jogo (node --test tests/)
const test = require('node:test');
const assert = require('node:assert/strict');
const { RV, world, player, put, pair, openSpot, clearMonsters } = require('./helpers');

// desde a 1.72 há teto de dano por golpe entre jogadores: o golpe fatal pega a vítima com 1 de vida
const fatal = (w, a, t) => { t.hp = 1; w.damage(a, t, 99999, 'phys', { pierce: 1 }); };
test('mundo tem pelo menos 25 mapas e todos geram de forma determinística', () => {
  assert.ok(RV.MAPS.length >= 25);
  const a = RV.generateMap(3), b = RV.generateMap(3);
  assert.deepEqual(Buffer.from(a.ground), Buffer.from(b.ground));
  assert.deepEqual(Buffer.from(a.obj), Buffer.from(b.obj));
});

test('todas as saídas, NPCs, chefes e baús são alcançáveis', () => {
  for (let i = 0, n = RV.MAPS.length; i < n; i++) {
    const m = RV.generateMap(i); if (m.def.evento || m.def.segredo) { assert.ok(m.walkable(...m.temple)); continue; } // arenas de evento não têm saída no mapa
    if (m.def.sobre) { const viz = (x, y) => [[0, 1], [1, 0], [0, -1], [-1, 0]].some(([a, b]) => m.walkable(x + a, y + b)); assert.ok(m.exits.length, m.id); for (const e of [...m.exits, ...m.chests]) assert.ok(viz(e.x, e.y), `${m.id}: ${e.x},${e.y}`); continue; } // 2.0: telhados podem ser separados, cada um com a sua escada
    const [sx, sy] = RV.arrivalTile(m, m.exits[0].x, m.exits[0].y);
    const seen = new Uint8Array(m.w * m.h); const q = [[sx, sy]]; seen[m.i(sx, sy)] = 1;
    while (q.length) { const [x, y] = q.pop(); for (let d = 0; d < 8; d++) { const nx = x + RV.DX[d], ny = y + RV.DY[d]; if (!m.inb(nx, ny) || seen[m.i(nx, ny)]) continue; if (m.exitAt(nx, ny)) { seen[m.i(nx, ny)] = 2; continue; } if (!m.walkable(nx, ny)) continue; seen[m.i(nx, ny)] = 1; q.push([nx, ny]); } }
    const near = (x, y) => [[0, 1], [1, 0], [0, -1], [-1, 0], [1, 1], [-1, -1], [1, -1], [-1, 1]].some(([dx, dy]) => seen[m.i(x + dx, y + dy)] === 1);
    m.exits.forEach((e) => assert.ok(seen[m.i(e.x, e.y)], `${m.id}: saída ${e.side}`));
    (m.npcs || []).forEach((n) => assert.ok(near(n.x, n.y), `${m.id}: NPC ${n.key}`));
    m.spawns.filter((s) => s.boss).forEach((s) => assert.ok(seen[m.i(s.x, s.y)], `${m.id}: chefe ${s.m}`));
    m.chests.forEach((c) => assert.ok(near(c.x, c.y), `${m.id}: baú`));
    assert.ok(m.walkable(...m.temple), `${m.id}: templo andável`);
  }
});

test('cada ligação entre mapas funciona nos dois sentidos', () => {
  const w = world(); const p = player(w, 'Viajante', { level: 1000 }); p.quests.main = 2; p.gold = 1e9; // barcos cobram passagem desde a 1.64
  for (const [a, as, b, bs] of RV.LINKS.slice()) {
    const ma = w.maps[RV.MAP_INDEX[a]], ex = ma.exits.find((e) => e.side === as);
    w.place(p, ma.idx, ...RV.arrivalTile(ma, ex.x, ex.y)); w.useExit(p, ex);
    assert.equal(p.map, RV.MAP_INDEX[b], `${a} -> ${b}`);
    const mb = w.maps[p.map], back = mb.exits.find((e) => e.side === bs);
    assert.ok(Math.max(Math.abs(p.x - back.x), Math.abs(p.y - back.y)) <= 2, `chega perto da saída de volta em ${b}`);
    w.useExit(p, back); assert.equal(p.map, ma.idx, `${b} -> ${a}`);
  }
});

test('troca de mapa descarta eventos da origem e entrega eventos do destino', () => {
  const w = world();
  const traveler = player(w, 'Viajante', { level: 200 });
  const neighbor = player(w, 'Vizinho');
  pair(w, traveler, neighbor, 'vila_brasa');
  traveler.outbox.length = neighbor.outbox.length = 0;
  w.fx(traveler.map, traveler.x, traveler.y, 'fire');
  w.event(traveler.map, traveler.x, traveler.y, ['dd', traveler.x, traveler.y, 'm:rato', 2]);
  assert.equal(traveler.outbox.length, 2);
  assert.equal(neighbor.outbox.length, 2);

  const destination = RV.MAP_INDEX.campos_aurora;
  w.ensureMap(destination);
  const [x, y] = w.findFree(destination, ...w.maps[destination].temple);
  w.changeMap(traveler, destination, x, y);
  w.fx(destination, x, y, 'heal');
  w.flush(traveler);
  const events = traveler.inbox.flatMap((message) => message.ev || []);
  assert.deepEqual(events, [['fx', x, y, 'teleport'], ['fx', x, y, 'heal']]);
  assert.equal(neighbor.outbox.length, 2, 'jogadores que ficaram recebem os efeitos da origem');
});

test('movimento: parede, ocupado e velocidade são validados pelo servidor', () => {
  const w = world(); const a = player(w, 'Andarilho'), b = player(w, 'Obstaculo');
  const mi = RV.MAP_INDEX.campos_aurora; clearMonsters(w, mi); pair(w, a, b, 'campos_aurora');
  const bx = b.x; w.handle(a, { t: 'move', d: 1, s: 1 }); assert.equal(a.x, bx - 1, 'não entra em tile ocupado');
  // speed hack: 10 passos de uma vez → só o primeiro vale
  const sx = a.x; let moved = 0; for (let i = 0; i < 10; i++) { const ox = a.x; w.handle(a, { t: 'move', d: 3, s: 2 + i }); if (a.x !== ox) moved++; }
  assert.ok(moved <= 1, `andou ${moved} casas no mesmo instante`);
  w.run(2000); w.handle(a, { t: 'move', d: 3, s: 20 }); assert.ok(a.x <= sx - 1);
});

test('PvP: zona segura, nível mínimo, modo seguro e Marca Branca', () => {
  const w = world(); const a = player(w, 'Agressor', { level: 20 }), b = player(w, 'Vitima', { level: 20 }), n = player(w, 'Novato', { level: 3 });
  pair(w, a, b, 'campos_aurora'); assert.equal(w.canAttack(a, b, true), false, 'Campos é seguro');
  clearMonsters(w, RV.MAP_INDEX.vale_ventos); pair(w, a, b, 'vale_ventos'); const m = w.maps[a.map]; w.place(n, a.map, ...w.findFree(a.map, a.x, a.y + 1));
  assert.equal(w.canAttack(a, b, true), false, 'modo seguro bloqueia');
  a.secure = false; assert.ok(w.canAttack(a, b, true)); assert.equal(w.canAttack(a, n, true), false, 'nível < 8 protegido');
  w.damage(a, b, 10, 'phys', { pierce: 1 }); assert.equal(w.skullOf(a), 1, 'agressor fica com Marca Branca'); assert.ok(w.canAttack(b, a, true), 'vítima pode revidar com modo seguro');
  w.damage(b, a, 10, 'phys', { pierce: 1 }); assert.equal(w.skullOf(b), 0, 'quem revida não é marcado'); assert.ok(a.pzLock > w.now);
});

test('PvP: dano entre jogadores é reduzido a 60%', () => {
  const w = world(); const a = player(w, 'Bate', { level: 30 }), b = player(w, 'Apanha', { level: 30 }); clearMonsters(w, RV.MAP_INDEX.vale_ventos); pair(w, a, b, 'vale_ventos'); a.secure = false;
  b.arm = 0; const before = b.hp; const d = w.damage(a, b, 50, 'fire'); assert.equal(d, 30); assert.equal(b.hp, before - 30);
});

test('PvP: bloqueio de zona de proteção e de logout após agressão', () => {
  const w = world(); const a = player(w, 'Fujao', { level: 20 }), b = player(w, 'Alvo', { level: 20 }); clearMonsters(w, RV.MAP_INDEX.vila_brasa);
  const vila = w.maps[RV.MAP_INDEX.vila_brasa]; const [tx, ty] = vila.temple;
  // posiciona A na porta do templo (fora da PZ, vizinho de PZ)
  let door = null; for (let y = 0; y < vila.h && !door; y++) for (let x = 0; x < vila.w; x++) if (RV.OBJECTS[vila.o(x, y)]?.k === 'door' && vila.isPZ(x, y - 1)) { door = [x, y]; break; }
  assert.ok(door, 'templo tem porta'); w.changeMap(a, vila.idx, door[0], door[1]); w.place(b, vila.idx, ...w.findFree(vila.idx, door[0], door[1] + 2));
  a.secure = false; w.damage(a, b, 5, 'phys', { pierce: 1 });
  w.now += 1000; w.handle(a, { t: 'move', d: 0, s: 1 }); assert.equal(a.y, door[1], 'não entra no templo em combate');
  w.handle(a, { t: 'logout' }); assert.ok(w.ents.has(a.id), 'logout recusado');
  w.removePlayer(a); assert.ok(w.ents.has(a.id), 'desconectar não tira o corpo do mundo');
  w.now = a.pzLock + 1; a.nextMove = 0; w.handle(a, { t: 'move', d: 0, s: 2 }); assert.equal(a.y, door[1] - 1, 'entra depois do bloqueio');
});

test('mortes injustas: 3 em 24h dão Marca Rubra; morte com Marca Rubra perde tudo', () => {
  const w = world(); const k = player(w, 'Assassino', { level: 40 }); k.secure = false; clearMonsters(w, RV.MAP_INDEX.vale_ventos);
  for (let i = 0; i < 3; i++) { const v = player(w, 'Inocente' + i, { level: 20 }); pair(w, k, v, 'vale_ventos'); fatal(w, k, v); assert.notEqual(v.map, k.map, 'vítima renasceu no templo'); }
  assert.equal(k.frags.length, 3); assert.equal(w.skullOf(k), 2, 'Marca Rubra');
  const hunter = player(w, 'Cacador', { level: 40 }); pair(w, hunter, k, 'vale_ventos');
  assert.ok(w.canAttack(hunter, k, true), 'qualquer um pode atacar quem tem Marca Rubra mesmo com modo seguro');
  const items = Object.keys(k.eq).length + k.bp.length; const gold = k.gold; const deathMap = k.map, dx = k.x, dy = k.y;
  fatal(w, hunter, k);
  assert.equal(Object.keys(k.eq).length + k.bp.length, 0, 'perdeu todos os itens'); assert.equal(k.gold, 0);
  const corpse = w.ground[deathMap].get(dx + ',' + dy).slice(-1)[0]; assert.equal(corpse.items.length, items); assert.equal(corpse.gold, gold);
  assert.equal(hunter.frags.length, 0, 'matar Marca Rubra não é injusto');
});

test('morte normal, abençoada e na arena', () => {
  const w = world(); const k = player(w, 'Matador', { level: 50 }); k.secure = false;
  const v = player(w, 'Morto', { level: 30 }); clearMonsters(w, RV.MAP_INDEX.vale_ventos); pair(w, k, v, 'vale_ventos');
  // quem morre nunca cai de nível; perde parte do progresso dentro do nível
  const span = (lv) => RV.expForLevel(lv + 1) - RV.expForLevel(lv);
  v.exp = RV.expForLevel(30) + Math.floor(span(30) * 0.5); const xp = v.exp; fatal(w, k, v); assert.equal(v.level, 30); assert.equal(v.exp, xp - Math.floor(span(30) * 0.1), 'perde 10% do nível');
  const z = player(w, 'Recem', { level: 30 }); z.exp = RV.expForLevel(30) + 5; pair(w, k, z, 'vale_ventos'); fatal(w, k, z); assert.equal(z.level, 30, 'não cai de nível'); assert.equal(z.exp, RV.expForLevel(30));
  const b = player(w, 'Abencoado', { level: 30 }); b.blessed = true; pair(w, k, b, 'vale_ventos'); const bxp = b.exp, nItems = Object.keys(b.eq).length + b.bp.length;
  fatal(w, k, b); assert.equal(b.level, 30); assert.equal(b.exp, Math.max(RV.expForLevel(30), bxp - Math.floor(span(30) * 0.05))); assert.equal(Object.keys(b.eq).length + b.bp.length, nItems); assert.equal(b.blessed, false, 'bênção consumida');
  k.whiteUntil = 0; k.redUntil = 0; const ar = player(w, 'Duelista', { level: 30 }); pair(w, k, ar, 'arena_marcados'); const axp = ar.exp;
  fatal(w, k, ar); assert.equal(ar.exp, axp); assert.equal(ar.map, RV.MAP_INDEX.arena_marcados); assert.equal(ar.hp, ar.maxHp); assert.equal(w.skullOf(k), 0);
});

test('Terra sem Lei não dá Marca', () => {
  const w = world(); const a = player(w, 'Bandoleiro', { level: 60 }), b = player(w, 'Peregrino', { level: 60 }); clearMonsters(w, RV.MAP_INDEX.ruinas_aldrath);
  pair(w, a, b, 'ruinas_aldrath'); a.secure = false; fatal(w, a, b); assert.equal(w.skullOf(a), 0); assert.equal(a.frags.length, 0);
});

test('corpo de monstro: dono tem prioridade e saque automático', () => {
  const w = world(); const a = player(w, 'Dono'), b = player(w, 'Ladrao'); a.autoloot = false;
  const mi = RV.MAP_INDEX.bosque_sussurrante; const mon = [...w.ents.values()].find((e) => e.kind === 'mon' && e.map === mi && e.key === 'bandido' || e.kind === 'mon' && e.map === mi && e.key === 'goblin');
  for (const e of [...w.ents.values()]) if (e.kind === 'mon' && e.map === mi && e !== mon && Math.abs(e.x - mon.x) <= 3 && Math.abs(e.y - mon.y) <= 3) w.removeEnt(e);
  const adj = () => { for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]]) if (w.free(mi, mon.x + dx, mon.y + dy)) return [mon.x + dx, mon.y + dy]; throw new Error('sem vaga'); };
  w.changeMap(a, mi, ...adj()); w.changeMap(b, mi, ...adj());
  const mx = mon.x, my = mon.y; RV.CONFIG.lootRate = 100; w.damage(a, mon, 99999, 'phys', { pierce: 1 }); RV.CONFIG.lootRate = 1;
  w.handle(b, { t: 'use', x: mx, y: my }); assert.match(b.last(), /ainda não pode saquear/);
  w.handle(a, { t: 'use', x: mx, y: my }); assert.equal(a.open.type, 'tile'); const n = a.bp.length; w.handle(a, { t: 'take', i: 0 }); assert.equal(a.bp.length, n + 1);
  // autoloot
  const c = player(w, 'Coletor'); c.autoloot = true; const mon2 = [...w.ents.values()].find((e) => e.kind === 'mon' && e.map === mi);
  w.changeMap(c, mi, ...w.findFree(mi, mon2.x + 1, mon2.y)); const g = c.gold; RV.CONFIG.lootRate = 100; w.damage(c, mon2, 99999, 'phys', { pierce: 1 }); RV.CONFIG.lootRate = 1;
  assert.ok(c.gold >= g); assert.match(c.logs().join('\n'), /Saque de .*coletado/);
});

test('saque à distância e item que não existe são recusados', () => {
  const w = world(); const a = player(w, 'Esperto'); w.handle(a, { t: 'use', x: a.x + 5, y: a.y }); assert.match(a.last(), /mais perto/);
  w.handle(a, { t: 'take', i: 0 }); w.handle(a, { t: 'useInv', i: 99 }); w.handle(a, { t: 'useEq', slot: 'nada' }); w.handle(a, { t: 'drop', i: -1 });
});

test('loja: precisa conversar com o NPC, ter ouro e espaço; quantidades são limitadas', () => {
  const w = world(); const p = player(w, 'Cliente'); const vila = RV.MAP_INDEX.vila_brasa;
  w.handle(p, { t: 'buy', k: 'pocao_vida', n: 1 }); assert.match(p.last(), /conversando com um mercador/);
  const npc = [...w.ents.values()].find((e) => e.kind === 'npc' && e.map === vila && e.key === 'mirela'); w.changeMap(p, vila, ...w.findFree(vila, npc.x, npc.y + 1));
  w.handle(p, { t: 'say', text: 'oi' }); const g = p.gold; w.handle(p, { t: 'buy', k: 'pocao_vida', n: -50 }); assert.equal(p.gold, g - 45, 'quantidade negativa vira 1');
  w.handle(p, { t: 'buy', k: 'anel_vigor', n: 1 }); assert.equal(p.gold, g - 45, 'sem ouro não compra');
  w.handle(p, { t: 'buy', k: 'espada_cinza', n: 1 }); assert.equal(p.gold, g - 45, 'item que a NPC não vende');
  const before = p.gold; w.handle(p, { t: 'sell', k: 'pao', n: 100 }); assert.equal(p.gold, before, 'Mirela não compra pão');
  p.bp.push({ k: 'rubi', n: 3 }); w.handle(p, { t: 'sell', k: 'rubi', n: 100 }); assert.equal(p.gold, before + 750, 'vende só o que tem');
});

test('depósito guarda e devolve itens só quando aberto', () => {
  const w = world(); const p = player(w, 'Guardador'); const vila = w.maps[RV.MAP_INDEX.vila_brasa];
  let dep = null; for (let y = 0; y < vila.h && !dep; y++) for (let x = 0; x < vila.w; x++) if (RV.OBJECTS[vila.o(x, y)]?.k === 'depot') { dep = [x, y]; break; }
  w.handle(p, { t: 'store', i: 0 }); assert.match(p.last(), /Abra um depósito/);
  w.changeMap(p, vila.idx, dep[0], dep[1] + 1); w.handle(p, { t: 'use', x: dep[0], y: dep[1] }); assert.equal(p.open.type, 'depot');
  const k = p.bp[0].k; w.handle(p, { t: 'store', i: 0 }); assert.equal(p.depot[0].k, k); w.handle(p, { t: 'take', i: 0 }); assert.equal(p.depot.length, 0); assert.ok(p.bp.some((i) => i.k === k));
});

test('magias: nível, mana, vocação e exaustão', () => {
  const w = world(); const p = player(w, 'Mago', { voc: 'arcanista', level: 20 });
  w.handle(p, { t: 'say', text: 'kor ash' }); assert.match(p.last(), /vocação não domina/);
  w.handle(p, { t: 'say', text: 'cinis vor' }); assert.match(p.last(), /nível 35/);
  for (const voc of Object.keys(RV.VOCATIONS)) {
    const novice = player(w, 'Cura ' + voc, { voc, level: 1 });
    novice.hp = 10;
    novice.mp = novice.maxMp;
    w.handle(novice, { t: 'say', text: 'sana' });
    assert.ok(novice.hp > 10, voc);
    assert.deepEqual(novice.inbox.find(m => m.t === 'cooldown'),
      { t: 'cooldown', spell: 'sana', duration: 1000 });
  }
  const r = player(w, 'Curandeira', { voc: 'ritualista', level: 20 });
  r.mp = 0; w.handle(r, { t: 'say', text: 'sana' }); assert.match(r.last(), /Mana insuficiente/);
  r.mp = r.maxMp; r.hp = 10; w.handle(r, { t: 'say', text: 'sana' }); assert.ok(r.hp > 10); w.handle(r, { t: 'say', text: 'sana' }); assert.match(r.last(), /exausto/);
});

test('mochila reúne pilhas antigas e preserva cópias ao equipar, aprimorar e mover', () => {
  const w = world();
  const saved = RV.newCharacter('Pilhas', 'guardiao');
  saved.level = 80;
  saved.exp = RV.expForLevel(80);
  saved.bp = [
    { k: 'pocao_vida', n: 100 }, { k: 'pocao_vida', n: 100 }, { k: 'pocao_vida', n: 97 },
    { k: 'espada_curta', n: 1, r: 2 }, { k: 'espada_curta', n: 2, r: 2 },
    { k: 'espada_curta', n: 1, r: 12 }, { k: 'flecha', n: 230 },
  ];
  const p = w.addPlayer(saved, () => {});
  const stack = (k, r) => RV.backpackStack(p.bp, k, r);
  const position = (k, r) => p.bp.indexOf(stack(k, r));
  assert.equal(p.bp.length, 4);
  assert.equal(stack('pocao_vida').n, 297);
  assert.equal(stack('espada_curta', 2).n, 3);
  assert.equal(stack('espada_curta', 12).n, 1);
  w.handle(p, { t: 'useInv', i: position('espada_curta', 2) });
  assert.equal(p.eq.rhand.n, 1);
  assert.equal(stack('espada_curta', 2).n, 2);
  w.handle(p, { t: 'useEq', slot: 'rhand' });
  assert.equal(stack('espada_curta', 2).n, 3);
  const scout = player(w, 'Arqueira', { voc: 'batedor' });
  delete scout.eq.ammo;
  w.addItem(scout, 'flecha', 230);
  w.handle(scout, { t: 'useInv', i: scout.bp.findIndex(it => it.k === 'flecha') });
  assert.equal(scout.eq.ammo.n, 100);
  assert.equal(RV.backpackStack(scout.bp, 'flecha').n, 130);
  p.open = { type: 'depot' };
  w.storeDepot(p, position('pocao_vida'), 10);
  assert.equal(p.depot[0].n, 10);
  assert.equal(stack('pocao_vida').n, 287);
  w.takeFromOpen(p, 0);
  assert.equal(stack('pocao_vida').n, 297);
  w.dropInv(p, position('pocao_vida'), 100);
  assert.equal(stack('pocao_vida').n, 197);
  assert.equal(w.ground[p.map].get(p.x + ',' + p.y).at(-1).items[0].n, 100);

  const m = w.maps[p.map];
  w.changeMap(p, p.map, ...w.findFree(p.map, m.anvil[0] + 1, m.anvil[1]));
  p.gold = 100000;
  w.addItem(p, 'fragmento_abissal', 10);
  w.doUpgrade(p, 'bp', position('espada_curta', 2));
  assert.equal(stack('espada_curta', 2).n, 2);
  assert.equal(stack('espada_curta', 12).n, 2);

  for (const k of Object.keys(RV.ITEMS)) {
    if (p.bp.length === RV.bpCap()) break;
    if (!stack(k)) w.addItem(p, k, 1);
  }
  assert.equal(w.addItem(p, 'pocao_vida', 200), true, 'uma pilha existente cabe na mochila cheia');
  assert.equal(stack('pocao_vida').n, 397);
  assert.equal(w.canAdd(p, 'espada_curta', 1, 3), false, 'raridade diferente requer espaço');
  assert.equal(p.bp.length, RV.bpCap());
});

test('equipamento respeita vocação e nível; poções têm exaustão', () => {
  const w = world(); const p = player(w, 'Cavaleiro'); p.bp.push({ k: 'varinha_brasa', n: 1 }, { k: 'armadura_draconica', n: 1 });
  w.handle(p, { t: 'useInv', i: p.bp.findIndex((i) => i.k === 'varinha_brasa') }); assert.match(p.last(), /vocação/);
  w.handle(p, { t: 'useInv', i: p.bp.findIndex((i) => i.k === 'armadura_draconica') }); assert.match(p.last(), /nível 50/);
  p.hp = 10; w.handle(p, { t: 'hotkeyItem', k: 'pocao_vida' }); const h = p.hp; assert.ok(h > 10); w.handle(p, { t: 'hotkeyItem', k: 'pocao_vida' }); assert.equal(p.hp, h);
});

test('missão principal: fragmentos → coroa → Portal Selado', () => {
  const w = world(); const p = player(w, 'Heroi', { level: 90 }); const vila = RV.MAP_INDEX.vila_brasa;
  const teo = [...w.ents.values()].find((e) => e.kind === 'npc' && e.map === vila && e.key === 'teodric'); w.changeMap(p, vila, ...w.findFree(vila, teo.x, teo.y + 1));
  w.handle(p, { t: 'say', text: 'oi' }); w.handle(p, { t: 'say', text: 'missão' }); assert.equal(p.quests.main, 1);
  w.handle(p, { t: 'say', text: 'missão' }); assert.match(p.last(), /0 de 7/);
  RV.FRAGMENTS.forEach((f) => w.addItem(p, f, 1)); w.handle(p, { t: 'say', text: 'missão' }); assert.equal(p.quests.main, 2); assert.ok(p.bp.some((i) => i.k === 'coroa_cinza')); assert.ok(!p.bp.some((i) => i.k.startsWith('frag_')));
  const ru = w.maps[RV.MAP_INDEX.ruinas_aldrath]; const seal = ru.exits.find((e) => e.sealed);
  const q = player(w, 'SemCoroa', { level: 90 }); w.changeMap(q, ru.idx, ...w.findFree(ru.idx, seal.x, seal.y + 1)); w.useExit(q, seal); assert.equal(q.map, ru.idx, 'sem coroa não passa');
  w.changeMap(p, ru.idx, ...w.findFree(ru.idx, seal.x, seal.y + 1)); w.useExit(p, seal); assert.equal(p.map, RV.MAP_INDEX.trono_eclipse);
  const finalBoss = [...w.ents.values()].find(e => e.key === 'boss_nhalzur' && e.map === p.map);
  w.damage(p, finalBoss, 1e6, 'phys');
  assert.equal(p.quests.main, 3);
});

test('tarefa de caça: atribui, conta e paga uma vez', () => {
  const w = world(); const p = player(w, 'Cacadora', { level: 5 }); const bos = RV.MAP_INDEX.bosque_sussurrante;
  const her = [...w.ents.values()].find((e) => e.kind === 'npc' && e.map === bos); w.changeMap(p, bos, ...w.findFree(bos, her.x, her.y + 1));
  w.handle(p, { t: 'say', text: 'oi' }); assert.ok(p.inbox.some((o) => o.t === 'npc' && o.opts.some((x) => x[1] === 'tarefa')), 'botões do NPC');
  w.handle(p, { t: 'say', text: 'tarefa' }); assert.equal(p.quests.task, null); const menu = p.inbox.filter((o) => o.t === 'npc').pop(); assert.ok(menu.opts.some((x) => x[1] === 'tarefa lobo'));
  w.handle(p, { t: 'say', text: 'tarefa lobo' }); assert.equal(p.quests.task.m, 'lobo');
  p.quests.task.p = p.quests.task.n; const g = p.gold; w.handle(p, { t: 'say', text: 'tarefa' }); assert.equal(p.gold, g + 150); assert.equal(p.quests.task, null); assert.ok(p.bp.some((i) => i.k === 'pergaminho_caca'));
  w.handle(p, { t: 'say', text: 'tchau' }); assert.ok(p.inbox.some((o) => o.t === 'npc' && o.close));
});

test('pontos de atributo: 2 por nível, só gasta o que tem, Yara redistribui', () => {
  const w = world(); const p = player(w, 'Atleta'); p.autoPts = false; w.gainExp(p, RV.expForLevel(6)); assert.equal(p.level, 6); assert.equal(p.points, 10);
  const hp = p.maxHp; w.handle(p, { t: 'attr', k: 'vig' }); assert.equal(p.maxHp, hp + 8); assert.equal(p.points, 9);
  w.handle(p, { t: 'attr', k: '__proto__' }); w.handle(p, { t: 'attr', k: 'toString' }); assert.equal(p.points, 9);
  for (let i = 0; i < 20; i++) w.handle(p, { t: 'attr', k: 'esp' }); assert.equal(p.points, 0); assert.equal(p.attrs.esp, 9);
  const ox = RV.MAP_INDEX.oasis_ammar; const yara = [...w.ents.values()].find((e) => e.kind === 'npc' && e.map === ox && e.key === 'yara');
  w.changeMap(p, ox, ...w.findFree(ox, yara.x, yara.y + 1)); p.gold = 5000; w.handle(p, { t: 'say', text: 'oi' }); w.handle(p, { t: 'say', text: 'redistribuir' });
  assert.equal(p.points, 10); assert.equal(p.gold, 5000 - 600);
});

test('baú de masmorra dá recompensa uma única vez', () => {
  const w = world(); const p = player(w, 'Exploradora'); const mi = RV.MAP_INDEX.minas_ferro; const c = w.maps[mi].chests[0]; clearMonsters(w, mi);
  w.changeMap(p, mi, ...w.findFree(mi, c.x, c.y + 1)); const g = p.gold; w.handle(p, { t: 'use', x: c.x, y: c.y }); assert.equal(p.gold, g + 500); w.handle(p, { t: 'use', x: c.x, y: c.y }); assert.equal(p.gold, g + 500);
});

test('monstros não entram nem atacam em zona de proteção', () => {
  const w = world(); const p = player(w, 'Abrigado', { level: 1 }); const vila = w.maps[RV.MAP_INDEX.vila_brasa]; w.changeMap(p, vila.idx, ...vila.temple);
  const mon = w.spawnMonster(vila.idx, { m: 'lobo', x: vila.temple[0], y: vila.temple[1] + 6 }); w.run(15000);
  assert.equal(vila.isPZ(mon.x, mon.y), false); assert.equal(p.hp, p.maxHp);
});

test('nomes de propriedades do JavaScript não são aceitos como magia, atributo ou vocação', () => {
  const w = world(); const p = player(w, 'Hacker', { level: 10 }); const mp = p.mp, pts = p.points;
  for (const k of ['constructor', '__proto__', 'toString', 'hasOwnProperty', 'valueOf']) { w.handle(p, { t: 'say', text: k }); w.handle(p, { t: 'attr', k }); w.handle(p, { t: 'buy', k, n: 1 }); w.handle(p, { t: 'sell', k, n: 1 }); }
  assert.equal(p.mp, mp); assert.equal(p.points, pts); assert.ok(Number.isFinite(p.hp));
  const c = RV.newCharacter('Torto', 'constructor'); assert.equal(c.voc, 'guardiao');
});

test('serialização preserva o personagem', () => {
  const w = world(); const p = player(w, 'Salvo', { level: 12 }); p.attrs.vig = 3; w.recalc(p); p.gold = 777; p.depot.push({ k: 'rubi', n: 2 });
  const s = JSON.parse(JSON.stringify(w.serialize(p))); const w2 = world(); const q = w2.addPlayer(s, () => {});
  assert.equal(q.level, 12); assert.equal(q.gold, 777); assert.equal(q.attrs.vig, 3); assert.equal(q.depot[0].k, 'rubi'); assert.equal(q.maxHp, p.maxHp);
});

test('movimento: passo na grama e na areia ficou mais rápido', () => {
  const g = RV.GROUNDS[RV.G.grass].s, s = RV.GROUNDS[RV.G.sand].s; const w = world(); const p = player(w, 'Andarilho');
  assert.ok(RV.stepTime(g, p.speed, false) <= 450, 'grama ' + RV.stepTime(g, p.speed, false));
  assert.ok(RV.stepTime(s, p.speed, false) <= 500, 'areia ' + RV.stepTime(s, p.speed, false));
});

test('ataque automático na zona de caça, nunca em cidades; coleta sempre ligada', () => {
  const w = world(); const p = player(w, 'Cacador'); const mi = RV.MAP_INDEX.bosque_sussurrante;
  w.handle(p, { t: 'autoloot', v: false }); assert.equal(p.autoloot, true);
  const mon = [...w.ents.values()].find((e) => e.kind === 'mon' && e.map === mi);
  w.changeMap(p, mi, ...w.findFree(mi, mon.x + 2, mon.y)); w.run(600);
  assert.ok(p.target, 'deveria ter escolhido um alvo'); assert.equal(w.ents.get(p.target).kind, 'mon');
  // Esc desliga por alguns segundos
  w.handle(p, { t: 'attack', id: 0 }); w.run(1000); assert.equal(p.target, 0);
  // na cidade nada acontece
  const q = player(w, 'Morador'); w.run(1000); assert.equal(q.target, 0);
  const others = [...w.players.values()].filter((o) => o !== q); assert.ok(others.length);
});

test('grupo: convite, aceitar, chat, proteção, XP dividida com bônus, saque e saída', () => {
  const w = world(); const a = player(w, 'Lider', { level: 20 }), b = player(w, 'Amiga', { level: 20, voc: 'ritualista' }), c = player(w, 'Estranho', { level: 20 });
  const near = (x, y) => w.changeMap(x, y.map, ...w.findFree(y.map, y.x + 1, y.y)); near(b, a); near(c, a);
  w.handle(a, { t: 'pinvite', name: 'Amiga' }); assert.equal(b.pendingParty, a.party); assert.ok(b.inbox.some((o) => o.t === 'pinv' && o.from === 'Lider'));
  w.handle(c, { t: 'paccept', id: a.party }); assert.equal(c.party || 0, 0, 'sem convite não entra');
  w.handle(b, { t: 'paccept', id: a.party }); assert.equal(b.party, a.party); assert.ok(w.sameParty(a, b));
  w.handle(b, { t: 'pinvite', name: 'Estranho' }); assert.match(b.last(), /Só o líder/);
  w.handle(a, { t: 'say', ch: 'party', text: 'vamos caçar' }); assert.ok(b.inbox.some((o) => o.t === 'msg' && o.ch === 'party' && o.text === 'vamos caçar')); assert.ok(!c.inbox.some((o) => o.ch === 'party'));
  // proteção: membros não se atacam nem em área sem lei
  clearMonsters(w, RV.MAP_INDEX.ruinas_aldrath); pair(w, a, b, 'ruinas_aldrath'); a.secure = false; assert.equal(w.canAttack(a, b, true), false);
  // XP: só A bate, B (perto) recebe metade + bônus de vocação diferente
  const mi = RV.MAP_INDEX.bosque_sussurrante; const mon = [...w.ents.values()].find((e) => e.kind === 'mon' && e.map === mi);
  w.changeMap(a, mi, ...w.findFree(mi, mon.x + 1, mon.y)); w.changeMap(b, mi, ...w.findFree(mi, mon.x - 1, mon.y));
  const ea = a.exp, eb = b.exp, xp = RV.MONSTERS[mon.key].xp; w.damage(a, mon, 99999, 'phys', { pierce: 1 });
  const ga = a.exp - ea, gb = b.exp - eb; assert.ok(gb > 0, 'membro perto ganha XP'); assert.ok(Math.abs(ga - gb) <= 1); assert.ok(ga + gb >= Math.floor(xp * 1.1) - 2, `total ${ga + gb} >= ${xp}*1.1`);
  // saque: membro pode abrir o corpo do líder durante a prioridade
  const mon2 = [...w.ents.values()].find((e) => e.kind === 'mon' && e.map === mi); a.autoloot = false; w.changeMap(a, mi, ...w.findFree(mi, mon2.x + 1, mon2.y)); w.changeMap(b, mi, ...w.findFree(mi, mon2.x - 1, mon2.y));
  const mx = mon2.x, my = mon2.y; w.damage(a, mon2, 99999, 'phys', { pierce: 1 }); w.handle(b, { t: 'use', x: mx, y: my }); assert.doesNotMatch(b.last(), /ainda não pode saquear/);
  // liderança, expulsão e saída
  w.handle(a, { t: 'plead', id: b.id }); assert.equal(w.partyOf(a).leader, b.id);
  w.handle(b, { t: 'pkick', id: a.id }); assert.equal(a.party, 0); assert.equal(b.party, 0, 'grupo de 1 é desfeito'); assert.equal(w.parties.size, 0);
  // comandos de texto e saída ao deslogar
  near(c, a); w.handle(a, { t: 'say', ch: 'local', text: '/convidar estranho' }); w.handle(c, { t: 'say', ch: 'local', text: '/aceitar' }); assert.ok(w.sameParty(a, c));
  w.removePlayer(c, true); assert.equal(a.party, 0); assert.equal(w.parties.size, 0);
});

test('grupo: compartilha XP a 20 quadrados e informa o mapa de cada membro', () => {
  const w = world(), a = player(w, 'Lider', { level: 20 }), b = player(w, 'Aliada', { level: 20 });
  pair(w, a, b, 'bosque_sussurrante');
  w.handle(a, { t: 'pinvite', id: b.id }); w.handle(b, { t: 'paccept', id: a.party });
  const mi = a.map, [x, y] = [a.x, a.y];
  const mapMember = () => w.partyView(a).m.find(([id]) => id === b.id);
  const kill = () => {
    const mon = [...w.ents.values()].find((e) => e.kind === 'mon' && e.map === mi);
    const xp = b.exp;
    w.damage(a, mon, 99999, 'phys', { pierce: 1 });
    return b.exp - xp;
  };
  // Posições controladas: o limite é entre membros e independe da posição do monstro.
  w.changeMap(b, mi, x + 20, y);
  assert.deepEqual(mapMember().slice(8), [mi, x + 20, y]);
  assert.ok(kill() > 0);
  w.changeMap(b, mi, x + 21, y);
  assert.equal(kill(), 0);
  const other = RV.MAP_INDEX.campos_aurora;
  w.changeMap(b, other, x, y);
  assert.deepEqual(mapMember().slice(8), [other, x, y]);
  assert.equal(kill(), 0);
});

test('caça: XP dos monstros multiplicada e Pergaminho da Caça dá +50%', () => {
  const w = world(); const p = player(w, 'Farmador'); const mi = RV.MAP_INDEX.bosque_sussurrante;
  const kill = () => { const mon = [...w.ents.values()].find((e) => e.kind === 'mon' && e.map === mi && e.key === 'lobo'); w.changeMap(p, mi, ...w.findFree(mi, mon.x + 1, mon.y)); const e0 = p.exp; w.damage(p, mon, 99999, 'phys', { pierce: 1 }); return p.exp - e0; };
  const base = RV.MONSTERS.lobo.xp * RV.mapXpBonus(mi) * RV.lowLevelXp(p.level); const g1 = kill(); assert.equal(g1, Math.floor(base * RV.CONFIG.farmXp));
  w.addItem(p, 'pergaminho_caca', 1, true); w.handle(p, { t: 'useInv', i: p.bp.findIndex((i) => i.k === 'pergaminho_caca') }); assert.ok(p.xpBoostUntil > w.now);
  const g2 = kill(); assert.equal(g2, Math.floor(base * RV.CONFIG.farmXp * 1.5));
});

test('mapas têm mais monstros do que a lista original', () => {
  const def = RV.MAPS.find((m) => m.id === 'bosque_sussurrante'); const orig = def.mons.filter(([k]) => !RV.MONSTERS[k].boss).reduce((a, [, n]) => a + n, 0);
  const w = world(); const mi = RV.MAP_INDEX.bosque_sussurrante; const n = [...w.ents.values()].filter((e) => e.kind === 'mon' && e.map === mi).length; assert.ok(n >= orig * 1.4, `${n} >= ${orig}*1.4`);
});

test('spots de caça: monstros nascem em grupos de 6 a 8 no mesmo lugar', () => {
  const m = RV.generateMap(RV.MAP_INDEX.bosque_sussurrante); assert.ok(m.spots && m.spots.length >= 3);
  const by = new Map(); for (const s of m.spawns) if (s.spot != null) by.set(s.spot, (by.get(s.spot) || []).concat([s]));
  const big = [...by.values()].filter((g) => g.length >= 6); assert.ok(big.length >= 2, 'há spots com 6+ monstros');
  for (const g of by.values()) { const xs = g.map((s) => s.x), ys = g.map((s) => s.y); assert.ok(Math.max(...xs) - Math.min(...xs) <= 9 && Math.max(...ys) - Math.min(...ys) <= 9, 'grupo concentrado'); assert.ok(g.length <= 9); }
});

test('magias de área: cada vocação tem dano em área cedo e acerta vários monstros', () => {
  for (const v of ['guardiao', 'batedor', 'arcanista', 'ritualista']) { const own = Object.entries(RV.SPELLS).filter(([, s]) => s.voc && s.voc.includes(v) && ['aoe', 'wave', 'ball'].includes(s.kind)); assert.ok(own.length >= 3, v); assert.ok(own.some(([, s]) => s.lvl <= 12), v + ' tem área até o nível 12'); }
  const w = world(); const p = player(w, 'Girador', { level: 30 }); const mi = RV.MAP_INDEX.bosque_sussurrante; clearMonsters(w, mi);
  const [x, y] = require('./helpers').openSpot(w, 'bosque_sussurrante'); w.changeMap(p, mi, x, y); p.mp = p.maxMp = 2000;
  const mons = []; for (const [dx, dy] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) { if (!w.free(mi, x + dx, y + dy)) continue; const e = w.spawnMonster(mi, { m: 'lobo', x: x + dx, y: y + dy }); if (e) { e.hp = e.maxHp = 9999; mons.push(e); } }
  assert.ok(mons.length >= 2); for (let k = 0; k < 4; k++) { p.spellCd = {}; w.handle(p, { t: 'say', ch: 'local', text: 'kor vor' }); w.step(100); } assert.ok(mons.filter((e) => e.hp < 9999).length >= 2, 'acertou vários: ' + mons.map((e) => e.hp));
});

test('raridade: drops com raridade, atributos maiores, venda mais cara, mantida ao equipar', () => {
  const w = world(); const p = player(w, 'Colecionador', { voc: 'guardiao', level: 30 });
  w.addItem(p, 'armadura_placas', 1, false, 4); const i = p.bp.findIndex((s) => s.k === 'armadura_placas'); assert.equal(p.bp[i].r, 4);
  const arm0 = p.arm, hp0 = p.maxHp; w.handle(p, { t: 'useInv', i }); assert.equal(p.eq.body.r, 4);
  assert.ok(p.arm >= arm0 + Math.round(RV.ITEMS.armadura_placas.arm * 1.8) - (RV.ITEMS[(p.eq.body && 'armadura_placas')].arm), 'armadura maior'); assert.equal(p.maxHp, hp0 + 100);
  assert.equal(RV.itemStat({ k: 'espada_curta', r: 2 }, 'atk'), Math.round(12 * 1.3));
  let rs = new Set(); for (let k = 0; k < 4000; k++) rs.add(RV.rollRarity(1)); assert.ok(rs.has(0) && rs.has(1) && rs.has(2) && rs.has(3), 'várias raridades aparecem');
  // venda: comum primeiro, raro vale mais
  w.addItem(p, 'espada_curta', 1, false, 0); w.addItem(p, 'espada_curta', 1, false, 2);
  const npc = [...w.ents.values()].find((e) => e.kind === 'npc' && e.key === 'borin'); w.changeMap(p, npc.map, ...w.findFree(npc.map, npc.x + 1, npc.y)); w.handle(p, { t: 'say', text: 'oi' }); w.handle(p, { t: 'say', text: 'trocar' });
  if (RV.NPCS.borin.shop.sell.includes('espada_curta')) { const g = p.gold; w.handle(p, { t: 'sell', k: 'espada_curta', n: 1 }); assert.equal(p.gold, g + RV.ITEMS.espada_curta.sell); assert.equal(p.bp.find((s) => s.k === 'espada_curta').r, 2); }
});

test('missões extras: aceitar por botão, progresso por caça, entregar com recompensa rara', () => {
  const w = world(); const p = player(w, 'Ajudante'); const npc = [...w.ents.values()].find((e) => e.kind === 'npc' && e.key === 'mirela');
  w.changeMap(p, npc.map, ...w.findFree(npc.map, npc.x + 1, npc.y)); w.handle(p, { t: 'say', text: 'oi' });
  assert.ok(p.inbox.filter((o) => o.t === 'npc').pop().opts.some((x) => x[1] === 'extras'));
  w.handle(p, { t: 'say', text: 'extras' }); assert.ok(p.inbox.filter((o) => o.t === 'npc').pop().opts.some((x) => x[1] === 'aceitar celeiro'));
  w.handle(p, { t: 'say', text: 'aceitar celeiro' }); assert.equal(p.quests.side.celeiro.s, 1);
  for (let k = 0; k < 20; k++) w.sideKill(p, 'rato'); w.handle(p, { t: 'say', text: 'extras' }); assert.ok(p.inbox.filter((o) => o.t === 'npc').pop().opts.some((x) => x[1] === 'entregar celeiro'));
  const e0 = p.exp; w.handle(p, { t: 'say', text: 'entregar celeiro' }); assert.equal(p.quests.side.celeiro.s, 2); assert.ok(p.exp > e0); assert.ok(p.bp.some((s) => s.k === 'botas_couro' && s.r === 1));
});

test('pontos automáticos seguem a vocação; caça automática procura, ataca e se cura', () => {
  const w = world(); const a = player(w, 'Arcano', { voc: 'arcanista' }); a.autoPts = true; w.gainExp(a, RV.expForLevel(8)); assert.equal(a.points, 0); assert.ok(a.attrs.foco > a.attrs.vig && a.attrs.esp > 0);
  const g = player(w, 'Tanque', { voc: 'guardiao' }); g.autoPts = true; w.gainExp(g, RV.expForLevel(8)); assert.ok(g.attrs.vig > g.attrs.forca && g.attrs.forca > 0);
  const h = player(w, 'Cacador', { level: 20 }); w.handle(h, { t: 'autohunt', v: true }); assert.equal(h.autoHunt, false, 'não liga na cidade');
  const mi = RV.MAP_INDEX.bosque_sussurrante; const mon = [...w.ents.values()].find((e) => e.kind === 'mon' && e.map === mi);
  w.changeMap(h, mi, ...w.findFree(mi, mon.x + 6, mon.y)); w.handle(h, { t: 'autohunt', v: true }); assert.equal(h.autoHunt, true);
  w.run(1500); assert.ok(h.target, 'escolheu alvo');
  h.hp = Math.floor(h.maxHp * 0.3); const hp = h.hp; w.addItem(h, 'pocao_vida', 3); h.itemCd = {}; w.run(700); assert.ok(h.hp > hp, 'curou-se');
});

test('caça automática em mapa de farm conta para a tarefa de caça e para missões extras de abate (1.64)', () => {
  const w = world();
  const p = player(w, 'Caçadora', { level: 20 });
  const mapId = 'bosque_sussurrante', mi = RV.MAP_INDEX[mapId];
  const [x, y] = openSpot(w, mapId);
  w.changeMap(p, mi, x, y);
  p.quests.task = { m: 'rato', p: 0, n: 10 };
  p.quests.side = { celeiro: { s: 1, p: 0 } };

  const killRat = () => {
    const mon = w.spawnMonster(mi, { m: 'rato', x: x + 1, y });
    mon.dmgBy.set(p.id, { d: mon.hp });
    w.die(mon, p);
  };

  w.handle(p, { t: 'autohunt', v: true });
  const exp = p.exp;
  w.playerTick(p);
  assert.equal(p.autoHunt, true);
  killRat();
  assert.ok(p.exp > exp);
  assert.equal(p.quests.task.p, 1);
  assert.equal(p.quests.side.celeiro.p, 1, 'desde a 1.64 a caça automática conta abates de missão extra em zona de caça');

  w.handle(p, { t: 'autohunt', v: false });
  killRat();
  assert.equal(p.quests.task.p, 2);
  assert.equal(p.quests.side.celeiro.p, 2);
});

test('Hollis: Cão de Cinza conta até 50 nos Ermos e entrega a recompensa uma vez', () => {
  const w = world();
  const p = player(w, 'Merlin', { level: 69, voc: 'arcanista' });
  const npc = [...w.ents.values()].find(e => e.kind === 'npc' && e.key === 'ermitao');
  w.taskTalk(p, npc, 'tarefa cao infernal');
  assert.deepEqual(p.quests.task, { m: 'cao_infernal', n: 50, p: 0 });
  p.level = 70;
  const mi = RV.MAP_INDEX.ermos_cinza;
  clearMonsters(w, mi);
  const [x, y] = openSpot(w, 'ermos_cinza');
  w.changeMap(p, mi, x, y);
  const defeat = (m) => {
    const mon = w.spawnMonster(mi, { m, x: x + 1, y });
    w.damage(p, mon, 5000, 'energy');
    assert.ok(mon.dead);
  };
  w.handle(p, { t: 'autohunt', v: true });
  defeat('cinzento');
  assert.equal(p.quests.task.p, 0);
  for (let i = 0; i < 50; i++) defeat('cao_infernal');
  assert.equal(p.quests.task.p, 50);
  w.handle(p, { t: 'autohunt', v: false });
  defeat('cao_infernal');
  assert.equal(w.serialize(p).quests.task.p, 50);
  w.changeMap(p, npc.map, ...w.findFree(npc.map, npc.x + 1, npc.y));
  const gold = p.gold;
  w.taskTalk(p, npc);
  w.taskTalk(p, npc);
  assert.equal(p.quests.task, null);
  assert.equal(p.gold, gold + 4500);
  assert.equal(w.count(p, 'botas_vento'), 1);
});

test('todos os contratos de caça podem ser aceitos, contados e entregues no nível mínimo e em níveis altos', () => {
  const w = world();
  const p = player(w, 'Contratos', { level: 100 });
  const npc = [...w.ents.values()].find(e => e.key === 'ermitao');
  const maps = RV.MAPS.map((_, i) => RV.generateMap(i));
  for (const level of [0, 200, 5000]) for (const q of RV.TASKS) {
    p.level = q.lvl - 1;
    p.exp = RV.expForLevel(Math.max(1, p.level));
    const [mi, spawn] = maps.map((m, i) => [i, m.spawns.find(s => s.m === q.m)]).find(([i, s]) => s && RV.mapLevel(i) <= q.lvl) || [];
    assert.ok(spawn, q.m);
    w.changeMap(p, npc.map, ...w.findFree(npc.map, npc.x + 1, npc.y));
    p.talk = npc.id;
    const command = 'tarefa ' + q.m.replace(/_/g, ' ');
    if (p.level >= 1) {
      w.npcHear(p, command);
      assert.equal(p.quests.task, null, q.m);
    }
    p.level = level || q.lvl;
    p.exp = RV.expForLevel(p.level);
    w.npcHear(p, command);
    assert.equal(p.quests.task?.m, q.m);
    w.changeMap(p, mi, ...w.findFree(mi, spawn.x, spawn.y));
    for (let i = 0; i < q.n; i++) {
      const mon = w.spawnMonster(mi, { m: q.m, x: spawn.x, y: spawn.y });
      w.damage(p, mon, 100000, 'energy');
    }
    assert.equal(p.quests.task.p, q.n, q.m);
    w.changeMap(p, npc.map, ...w.findFree(npc.map, npc.x + 1, npc.y));
    p.talk = npc.id;
    const gold = p.gold;
    w.npcHear(p, 'entregar tarefa');
    w.npcHear(p, 'entregar tarefa');
    assert.equal(p.quests.task, null, q.m);
    assert.equal(p.gold - gold, q.gold, q.m);
  }
});

test('todas as missões extras têm objetivos disponíveis e entregam a recompensa uma vez', () => {
  const w = world();
  const p = player(w, 'Missoes', { level: 100 });
  const maps = RV.MAPS.map((_, i) => RV.generateMap(i));
  for (const level of [0, 200, 5000]) {
    p.quests.side = {};
    p.faction = '';
    for (const q of RV.SIDEQUESTS) {
      p.bp = RV.newCharacter(p.name, p.voc).bp;
      p.level = q.lvl - 1;
      p.exp = RV.expForLevel(Math.max(1, p.level));
      const npc = [...w.ents.values()].find(e => e.key === q.npc);
      assert.ok(npc, q.id);
      const visit = () => {
        w.changeMap(p, npc.map, ...w.findFree(npc.map, npc.x + 1, npc.y));
        p.talk = npc.id;
      };
      visit();
      const command = 'aceitar ' + q.id;
      if (p.level >= 1) {
        w.npcHear(p, command);
        assert.equal(p.quests.side[q.id], undefined, q.id);
      }
      p.level = level || q.lvl;
      p.exp = RV.expForLevel(p.level);
      w.npcHear(p, command);
      assert.equal(p.quests.side[q.id]?.s, 1, q.id);
      assert.equal(w.sideDone(p, q), false, q.id);
      const kill = (key, count, mi = maps.findIndex((m, i) => RV.mapLevel(i) <= q.lvl && m.spawns.some(s => s.m === key))) => {
        const sp = maps[mi]?.spawns.find(s => s.m === key);
        assert.ok(sp, q.id + ' ' + key);
        w.changeMap(p, mi, ...w.findFree(mi, sp.x, sp.y));
        assert.ok(RV.mapLevel(mi) <= q.lvl, q.id + ' ' + maps[mi].id);
        for (let i = 0; i < count; i++) {
          const mon = w.spawnMonster(mi, { m: key, x: sp.x, y: sp.y });
          w.damage(p, mon, 100000, 'energy');
        }
      };
      if (q.type === 'steps') {
        for (const step of q.steps) {
          const mi = RV.MAP_INDEX[step.map];
          if (step.t === 'reach') {
            assert.ok(RV.mapLevel(mi) <= q.lvl, q.id);
            w.changeMap(p, mi, ...w.findFree(mi, ...maps[mi].temple));
          }
          if (step.t === 'kill') kill(step.m, step.n, mi);
        }
      } else if (q.type === 'kill') kill(q.m, q.n);
      else {
        assert.ok(maps.some((map, i) => RV.mapLevel(i) <= q.lvl &&
          map.spawns.some(sp => RV.MONSTERS[sp.m].loot.some(([key]) => key === q.k))), q.id);
        w.addItem(p, q.k, q.n, true);
      }
      assert.equal(w.sideDone(p, q), true, q.id);
      visit();
      const cmd = 'entregar ' + q.id + (q.choice ? ' ' + Object.keys(q.choice)[0] : '');
      const gold = p.gold;
      w.npcHear(p, cmd);
      w.npcHear(p, cmd);
      assert.equal(p.quests.side[q.id].s, 2, q.id);
      assert.equal(p.gold - gold, q.gold, q.id);
    }
  }
});

test('evento de combate informa a direção da magia e o movimento da habilidade', () => {
  const cases = [
    ['guardiao', 'kor ash', 'melee'],
    ['batedor', 'sagitta', 'dist'],
    ['arcanista', 'ignis', 'magic'],
    ['ritualista', 'gelu', 'magic'],
  ];
  for (const [voc, spell, style] of cases) {
    const w = world();
    const p = player(w, 'Combatente', { level: 30, voc });
    const map = RV.MAP_INDEX.ruinas_aldrath;
    const [x, y] = openSpot(w, 'ruinas_aldrath');
    w.changeMap(p, map, x, y);
    const mon = w.spawnMonster(map, { m: 'dragao', x: x + 1, y });
    p.target = mon.id;
    p.dir = 3;
    w.castSpell(p, spell, true);
    assert.deepEqual(p.outbox.find((event) => event[0] === 'cs')?.slice(3), [1, style, spell], voc);
    assert.equal(p.dir, 3, 'a direção visual não altera a direção no motor');
  }
});

test('Coração de Dragão conta 10 abates com Fagulha manual no nível 200', () => {
  const w = world();
  const p = player(w, 'Merlin', { level: 200, voc: 'arcanista' });
  const city = RV.MAP_INDEX.cidadela_pedra;
  const npc = [...w.ents.values()].find(e => e.key === 'teodric' && e.map === city);
  const visit = () => {
    w.changeMap(p, city, ...w.findFree(city, npc.x + 1, npc.y));
    p.talk = npc.id;
  };
  visit();
  w.handle(p, { t: 'say', text: 'aceitar dragoes' });
  const mi = RV.MAP_INDEX.ruinas_aldrath;
  const [x, y] = openSpot(w, 'ruinas_aldrath');
  w.changeMap(p, mi, x, y);
  w.handle(p, { t: 'autohunt', v: true });
  const defeat = (key, manual) => {
    const mon = w.spawnMonster(mi, { m: key, x: x + 1, y });
    mon.hp = 1;
    w.handle(p, { t: 'attack', id: mon.id });
    p.spellCd.ignis = 0;
    p.mp = p.maxMp;
    if (manual) w.handle(p, { t: 'say', text: 'ignis' });
    else w.castSpell(p, 'ignis');
    assert.ok(mon.dead, key);
  };
  defeat('dragao_jovem', true);
  defeat('dragao', false); // 1.64: abate na caça automática dentro da zona de caça também conta
  assert.equal(p.quests.side.dragoes.p, 1);
  for (let i = 2; i <= 10; i++) {
    defeat('dragao', true);
    assert.equal(p.quests.side.dragoes.p, i);
  }
  defeat('dragao', true);
  assert.equal(w.serialize(p).quests.side.dragoes.p, 10);
  visit();
  const gold = p.gold;
  w.handle(p, { t: 'say', text: 'entregar dragoes' });
  w.handle(p, { t: 'say', text: 'entregar dragoes' });
  assert.equal(p.quests.side.dragoes.s, 2);
  assert.equal(p.gold - gold, 25000);
});

test('as seis missões entregam os oito conjuntos e aplicam o bônus ao equipar', () => {
  const w = world();
  const deMissao = Object.entries(RV.QUEST_SETS).filter(([, s]) => !s.divino); assert.equal(deMissao.length, 8);
  for (const [id, set] of deMissao) {
    const p = player(w, set.name, { level: set.lvl, voc: set.voc });
    const expected = [...set.pieces, set.weapon];
    const quests = RV.SIDEQUESTS.filter(q => q.setTier === set.lvl);
    assert.equal(quests.length, 3);
    for (const [stage, q] of quests.entries()) {
      const npc = [...w.ents.values()].find(e => e.key === q.npc);
      const visit = () => {
        w.changeMap(p, npc.map, ...w.findFree(npc.map, npc.x + 1, npc.y));
        p.talk = npc.id;
      };
      visit();
      if (stage === 0) {
        const last = quests[2];
        w.npcHear(p, 'aceitar ' + last.id);
        assert.equal(p.quests.side?.[last.id], undefined);
      }
      w.npcHear(p, 'aceitar ' + q.id);
      const [, kill] = q.steps;
      const map = RV.MAP_INDEX[kill.map];
      const spawn = w.maps[map].spawns.find(s => s.m === kill.m);
      w.changeMap(p, map, ...w.findFree(map, spawn.x, spawn.y));
      for (let i = 0; i < kill.n; i++) {
        const mon = w.spawnMonster(map, { m: kill.m, x: spawn.x, y: spawn.y });
        w.damage(p, mon, 100000, 'energy');
      }
      assert.equal(w.sideDone(p, q), true);
      visit();
      if (stage === 0) {
        const backpack = p.bp;
        p.bp = Object.keys(RV.ITEMS).slice(0, RV.bpCap() - 2).map(k => ({ k, n: 1 }));
        w.npcHear(p, 'entregar ' + q.id);
        assert.equal(p.quests.side[q.id].s, 1, 'a entrega aguarda espaço para as três peças');
        p.bp = backpack;
      }
      w.npcHear(p, 'entregar ' + q.id);
      w.npcHear(p, 'entregar ' + q.id);
      assert.equal(p.quests.side[q.id].s, 2);
      const reward = q.rewardsBy[p.voc];
      assert.deepEqual(reward.map(i => i.r), stage === 0 ? [2, 2, 2] : [stage === 1 ? 3 : 5]);
      for (const item of reward) assert.equal(p.bp.filter(o => o.k === item.k && o.r === item.r).length, 1);
    }
    const original = w.serialize(p);
    for (const key of expected) {
      const def = RV.ITEMS[key];
      assert.equal(def.set, id);
      assert.equal(def.lvl, set.lvl);
      assert.ok(Object.keys(RV.VOCATIONS).every(voc => RV.canUse(voc, key) === (voc === p.voc)));
    }
    assert.equal(RV.rarityOf(original.bp.find(i => i.k === set.weapon)).name, 'Mítico');
    const equip = (key) => w.handle(p, { t: 'useInv', i: p.bp.findIndex(i => i.k === key) });
    const extra = (v, base, field) => v - base - Object.values(p.eq).reduce((sum, item) => sum + RV.rarityOf(item)[field], 0);
    const baseHp = p.maxHp, baseMp = p.maxMp;
    for (const [index, key] of expected.entries()) {
      equip(key);
      assert.equal(RV.equippedQuestSets(p.voc, p.level, p.eq).get(id), index + 1);
      const mult = index < 2 ? 0 : index < 4 ? 1 : 2;
      assert.equal(extra(p.maxHp, baseHp, 'hp'), mult * set.hp);
      assert.equal(extra(p.maxMp, baseMp, 'mp'), mult * set.mp);
    }
    assert.equal(RV.equippedQuestSets(p.voc, set.lvl - 1, p.eq).get(id), undefined);
    const otherVoc = Object.keys(RV.VOCATIONS).find(voc => voc !== p.voc);
    assert.equal(RV.equippedQuestSets(otherVoc, p.level, p.eq).get(id), undefined);
    w.handle(p, { t: 'useEq', slot: 'rhand' });
    assert.equal(RV.equippedQuestSets(p.voc, p.level, p.eq).get(id), 4);
    assert.equal(extra(p.maxHp, baseHp, 'hp'), set.hp);
    assert.equal(extra(p.maxMp, baseMp, 'mp'), set.mp);
    w.removePlayer(p, true);
  }
});

test('auto-caça ignora a parede e avança para o alvo acessível mais próximo', () => {
  const cases = [['guardiao', 'espada_curta'], ['batedor', 'arco'], ['arcanista', 'varinha_brasa'], ['ritualista', 'cetro_gelo']];
  for (const [voc, weapon] of cases) {
    const w = world();
    const p = player(w, voc, { voc, level: 50 });
    const mi = RV.MAP_INDEX.bosque_sussurrante;
    clearMonsters(w, mi);
    const m = w.maps[mi], x = 20, y = 20;
    for (let dy = -9; dy <= 9; dy++) for (let dx = -9; dx <= 9; dx++) {
      m.setG(x + dx, y + dy, RV.G.grass);
      m.setO(x + dx, y + dy, dx === 1 && Math.abs(dy) <= 3 ? RV.O.w_stone : 0);
      m.flags[m.i(x + dx, y + dy)] = 0;
    }
    w.changeMap(p, mi, x, y);
    p.eq.rhand = { k: weapon };
    if (voc === 'batedor') p.eq.ammo = { k: 'flecha', n: 100 };
    const enemies = [-1, 0, 1].map((dy) => w.spawnMonster(mi, { m: 'rato', x: x + 2, y: y + dy }));
    const first = w.spawnMonster(mi, { m: 'rato', x: x - 7, y });
    const second = w.spawnMonster(mi, { m: 'rato', x: x - 8, y });
    for (const enemy of [...enemies, first, second]) {
      enemy.stunUntil = w.now + 30000;
      enemy.hp = enemy.maxHp = 9999;
    }
    assert.ok(enemies.every((enemy) => !w.los(mi, p, enemy)));
    // A parede pode aparecer na linha de visão depois de selecionar um alvo.
    p.target = enemies[1].id;
    w.handle(p, { t: 'autohunt', v: true });
    w.step();
    assert.equal(p.target, first.id, voc + ' deve trocar de alvo no primeiro tick');
    w.run(4000);
    assert.ok(p.x < x, voc + ' deve avançar na direção do alvo acessível');
    assert.ok(p.inbox.some((msg) => msg.ev?.some(([kind, id, tx, ty]) =>
      kind === 'sw' && id === p.id && tx === first.x && ty === first.y)), voc + ' deve atacar o alvo acessível');
    assert.ok(enemies.every((enemy) => enemy.hp === enemy.maxHp));
  }
});

test('auto-caça reconsidera o monstro assim que sai de trás da parede', () => {
  const w = world();
  const p = player(w, 'Arcano', { voc: 'arcanista', level: 50 });
  const mi = RV.MAP_INDEX.bosque_sussurrante;
  clearMonsters(w, mi);
  const m = w.maps[mi], x = 20, y = 20;
  m.spots = [];
  for (let dx = 0; dx <= 3; dx++) {
    m.setG(x + dx, y, RV.G.grass);
    m.setO(x + dx, y, dx === 1 ? RV.O.w_stone : 0);
    m.flags[m.i(x + dx, y)] = 0;
  }
  w.changeMap(p, mi, x, y);
  const hidden = w.spawnMonster(mi, { m: 'rato', x: x + 2, y });
  hidden.stunUntil = w.now + 30000;
  hidden.hp = hidden.maxHp = 9999;
  w.handle(p, { t: 'autohunt', v: true });
  w.step();
  assert.equal(p.target, 0);
  m.setO(x + 1, y, 0);
  w.run(400);
  assert.equal(p.target, hidden.id);
});

test('mapas: nível mínimo para entrar e caçar; cidades abertas', () => {
  const w = world(); const p = player(w, 'Novato'); const mi = RV.MAP_INDEX.vila_brasa; const ex = w.maps[mi].exits.find((e) => RV.MAPS[e.to].id === 'bosque_sussurrante');
  assert.equal(RV.mapLevel(RV.MAP_INDEX.vila_brasa), 0); assert.equal(RV.mapLevel(RV.MAP_INDEX.bosque_sussurrante), 3);
  w.changeMap(p, mi, ...w.findFree(mi, ex.x, ex.y)); w.useExit(p, ex); assert.equal(p.map, mi, 'nível 1 não entra no bosque'); assert.match(p.last(), /exige nível 3/);
  p.level = 3; w.useExit(p, ex); assert.equal(p.map, RV.MAP_INDEX.bosque_sussurrante);
});

test('tutorial fica marcado na conta', () => {
  const w = world(); const p = player(w, 'Aluno'); w.handle(p, { t: 'flag', k: 'guia' }); assert.equal(p.flags.guia, 1); assert.equal(w.serialize(p).flags.guia, 1);
  w.handle(p, { t: 'flag', k: '__proto__' }); assert.equal(Object.keys(p.flags).length, 1);
});

test('caça automática: com o spot limpo (só corpos), segue para outro spot com monstros vivos', () => {
  const r0 = RV.CONFIG.farmRespawnMs, r1 = RV.CONFIG.respawnMs; RV.CONFIG.farmRespawnMs = RV.CONFIG.respawnMs = 1e9;
  try {
    const w = world(); const p = player(w, 'Robo', { level: 60, voc: 'guardiao' }); const mi = RV.MAP_INDEX.bosque_sussurrante; const m = w.maps[mi]; const s0 = m.spots[0];
    const far = m.spots.reduce((a, s) => (Math.abs(s[0] - s0[0]) + Math.abs(s[1] - s0[1]) > Math.abs(a[0] - s0[0]) + Math.abs(a[1] - s0[1]) ? s : a));
    for (const e of [...w.ents.values()]) if (e.kind === 'mon' && e.map === mi && !(Math.abs(e.x - far[0]) <= 5 && Math.abs(e.y - far[1]) <= 5)) w.damage(p, e, 1e6, 'phys', { pierce: 1 });
    w.changeMap(p, mi, ...w.findFree(mi, s0[0], s0[1])); const k0 = p.kills; w.handle(p, { t: 'autohunt', v: true });
    const seen = new Set(); for (let s = 0; s < 90; s++) { w.run(1000); p.hp = p.maxHp; seen.add(p.x + ',' + p.y); }
    assert.ok(seen.size > 10, 'não ficou parado indo e voltando: ' + seen.size); assert.ok(p.kills > k0, 'achou e matou monstros no outro spot');
  } finally { RV.CONFIG.farmRespawnMs = r0; RV.CONFIG.respawnMs = r1; }
});

test('negociação: botão ao se aproximar, oferta, confirmação dupla e troca de itens e ouro', () => {
  const w = world(); const a = player(w, 'Vendedor', { level: 10 }), b = player(w, 'Comprador', { level: 10 });
  const far = w.findFree(a.map, a.x + 8, a.y); w.changeMap(b, a.map, ...far); w.handle(a, { t: 'treq', id: b.id }); assert.match(a.last(), /Chegue mais perto/);
  w.handle(a, { t: 'pinvite', id: b.id }); assert.match(a.last(), /Chegue mais perto/); assert.equal(b.pendingParty || 0, 0, 'longe não convida para grupo');
  w.changeMap(b, a.map, ...w.findFree(a.map, a.x + 1, a.y));
  w.addItem(a, 'espada_curta', 1, false, 3); a.gold = 500; b.gold = 1000;
  w.handle(a, { t: 'treq', id: b.id }); assert.ok(b.inbox.some((o) => o.t === 'treq' && o.from === 'Vendedor'));
  w.handle(b, { t: 'tacc', id: a.id }); assert.ok(a.trade && a.trade === b.trade);
  const i = a.bp.findIndex((x) => x.k === 'espada_curta'); w.handle(a, { t: 'toffer', add: i }); w.handle(b, { t: 'toffer', gold: 300 });
  w.handle(a, { t: 'tok' }); const st = a.inbox.filter((o) => o.t === 'trade').pop(); assert.equal(st.okMe, true); assert.equal(st.theirs.length, 0); assert.equal(st.tg, 300);
  w.handle(b, { t: 'toffer', gold: 250 }); assert.equal(a.inbox.filter((o) => o.t === 'trade').pop().okMe, false, 'mudança desfaz a confirmação');
  w.handle(a, { t: 'tok' }); w.handle(b, { t: 'tok' });
  assert.ok(b.bp.some((x) => x.k === 'espada_curta' && x.r === 3)); assert.ok(!a.bp.some((x) => x.k === 'espada_curta')); assert.equal(a.gold, 750); assert.equal(b.gold, 750); assert.equal(a.trade, 0);
  // itens de missão não entram; afastar cancela
  w.handle(a, { t: 'treq', id: b.id }); w.handle(b, { t: 'tacc', id: a.id }); w.addItem(a, 'frag_ferro', 1); w.handle(a, { t: 'toffer', add: a.bp.findIndex((x) => x.k === 'frag_ferro') }); assert.match(a.last(), /missão/);
  w.changeMap(b, a.map, ...w.findFree(a.map, a.x + 9, a.y)); w.run(1200); assert.equal(a.trade, 0); assert.equal(b.trade, 0);
});

test('bônus de experiência para níveis baixos', () => {
  assert.equal(RV.lowLevelXp(1), 4); assert.equal(RV.lowLevelXp(15), 3); assert.equal(RV.lowLevelXp(45), 1.5); assert.equal(RV.lowLevelXp(100), 1);
  const w = world(); const lo = player(w, 'Novico', { level: 5 }), hi = player(w, 'Veterano', { level: 80 }); const mi = RV.MAP_INDEX.bosque_sussurrante;
  const kill = (p) => { const mon = [...w.ents.values()].find((e) => e.kind === 'mon' && e.map === mi && e.key === 'lobo'); w.changeMap(p, mi, ...w.findFree(mi, mon.x + 1, mon.y)); const e0 = p.exp; w.damage(p, mon, 99999, 'phys', { pierce: 1 }); return p.exp - e0; };
  const a = kill(lo), b = kill(hi); assert.ok(a >= b * 3.8 && a <= b * 4.3, `nível 5 ganha ~4x: ${a} vs ${b}`);
});

test('heróis atravessam árvores, arbustos e pedras; monstros, água e paredes continuam bloqueando', () => {
  const w = world(); const mi = RV.MAP_INDEX.vila_brasa, m = w.maps[mi]; const O = RV.O;
  for (const k of ['tree', 'pine', 'bush', 'boulder', 'cactus', 'crystal']) assert.ok(RV.OBJECTS[O[k]].nat, k + ' é natural');
  for (const k of ['w_stone', 'w_hedge', 'barrel', 'table', 'depot', 'statue', 'fountain', 'tent']) assert.ok(!RV.OBJECTS[O[k]].nat, k + ' é construção');
  // acha um chão livre com vizinho à direita livre para testar
  let x = 0, y = 0; for (let yy = 4; yy < m.h - 4 && !x; yy++) for (let xx = 4; xx < m.w - 4; xx++) if (m.walkable(xx, yy) && m.walkable(xx + 1, yy) && !m.isPZ(xx, yy) && !m.isPZ(xx + 1, yy) && !m.exitAt(xx + 1, yy) && !w.at(mi, xx, yy) && !w.at(mi, xx + 1, yy)) { x = xx; y = yy; break; }
  m.setO(x + 1, y, O.tree);
  assert.equal(m.walkable(x + 1, y), false); assert.equal(m.walkable(x + 1, y, true), true);
  const p = player(w, 'Andarilho'); w.changeMap(p, mi, x, y); w.run(500); w.handle(p, { t: 'move', d: 1, seq: 1 }); w.run(400);
  assert.deepEqual([p.x, p.y], [x + 1, y], 'herói entrou na árvore');
  m.setO(x + 1, y, O.w_stone); assert.equal(m.walkable(x + 1, y, true), false, 'parede bloqueia herói');
  m.setO(x + 1, y, O.barrel); assert.equal(m.walkable(x + 1, y, true), false, 'construção bloqueia herói');
  m.setO(x + 1, y, 0); const g0 = m.g(x + 1, y); m.setG(x + 1, y, RV.G.water); assert.equal(m.walkable(x + 1, y, true), false, 'água bloqueia herói'); m.setG(x + 1, y, g0);
  assert.equal(m.walkable(-1, 0, true), false, 'borda do mapa bloqueia');
  // monstro não entra na árvore
  m.setO(x + 1, y, O.tree); const mon = [...w.ents.values()].find((e) => e.kind === 'mon'); w.place(p, mi, ...w.findFree(mi, ...m.temple)); w.place(mon, mi, x, y);
  assert.equal(w.moveEnt(mon, 1), false, 'monstro fica preso fora da árvore');
});


test('1.14: cura só da Ritualista (individual e em grupo), mana menor para guardião e regeneração maior', () => {
  const w = world(); const r = player(w, 'Sacerdotisa', { voc: 'ritualista', level: 30 }); const g = player(w, 'Escudeiro', { voc: 'guardiao', level: 30 }); const b = player(w, 'Arqueira', { voc: 'batedor', level: 30 });
  for (const v of ['guardiao', 'batedor', 'arcanista']) for (const [k, sp] of Object.entries(RV.SPELLS)) if (/^heal/.test(sp.kind)) assert.ok(!sp.voc || !sp.voc.includes(v), k + ' não deve curar ' + v);
  pair(w, r, g, 'campos_aurora'); { const [x, y] = w.findFree(r.map, r.x, r.y + 1); w.changeMap(b, r.map, x, y); }
  w.partyInvite(r, g); w.partyAccept(g, g.pendingParty); w.partyInvite(r, b); w.partyAccept(b, b.pendingParty);
  assert.ok(r.party && r.party === g.party && g.party === b.party, 'grupo formado');
  // cura individual no aliado selecionado
  g.hp = 50; r.mp = r.maxMp;
  w.handle(r, { t: 'attack', id: g.id });
  w.playerTick(r);
  assert.equal(r.target, g.id, 'o alvo de cura permanece selecionado entre comandos');
  const hp = g.hp;
  for (const p of [r, g]) { p.inbox.length = 0; p.outbox.length = 0; }
  w.handle(r, { t: 'say', text: 'sana vel' });
  assert.ok(g.hp > hp, 'curou o aliado selecionado');
  for (const p of [r, g]) {
    w.flush(p);
    const events = p.inbox.flatMap((m) => m.ev || []);
    assert.deepEqual(events.filter(([type]) => type === 'cs'), [['cs', r.id, 'heal', 1, 'magic', 'sana vel']]);
    assert.deepEqual(events.filter(([type]) => type === 'fx'), [['fx', g.x, g.y, 'heal', 'recovery']]);
  }
  // cura do grupo
  w.run(3500); g.hp = 50; b.hp = 50; r.mp = r.maxMp; w.handle(r, { t: 'say', text: 'sana grex' }); assert.ok(g.hp > 50 && b.hp > 50, 'curou o grupo');
  // guardião gasta metade da mana nas magias de área
  assert.equal(RV.spellMana('guardiao', RV.SPELLS['kor vor']), 30); assert.equal(RV.spellMana('guardiao', RV.SPELLS['kor ash']), 30); assert.equal(RV.spellMana('arcanista', RV.SPELLS['ignis vor']), 80);
  assert.ok(RV.VOCATIONS.guardiao.regenHp >= 2 * Math.max(RV.VOCATIONS.batedor.regenHp, RV.VOCATIONS.arcanista.regenHp, RV.VOCATIONS.ritualista.regenHp));
});

test('1.34: cura em círculo usa a área exibida e emite um efeito por casa', () => {
  const w = world();
  const ritualist = player(w, 'Ritualista', { voc: 'ritualista', level: 50 });
  const inside = player(w, 'Perto');
  const corner = player(w, 'Diagonal');
  const mapId = 'campos_aurora';
  const mi = RV.MAP_INDEX[mapId];
  clearMonsters(w, mi);
  const m = w.maps[mi];
  let spot;
  for (let y = 2; y < m.h - 4 && !spot; y++) for (let x = 2; x < m.w - 4; x++) {
    if ([[0, 0], [1, 0], [3, 3]].every(([dx, dy]) => w.free(mi, x + dx, y + dy))) { spot = [x, y]; break; }
  }
  assert.ok(spot);
  const [x, y] = spot;
  w.changeMap(ritualist, mi, x, y);
  w.changeMap(inside, mi, x + 1, y);
  w.changeMap(corner, mi, x + 3, y + 3);
  inside.hp = corner.hp = 10;
  ritualist.outbox.length = 0;
  w.handle(ritualist, { t: 'say', text: 'sana orbis' });
  assert.ok(inside.hp > 10);
  assert.equal(corner.hp, 10);
  const onAlly = ritualist.outbox.filter(([type, fx, fy]) => type === 'fx' && fx === inside.x && fy === inside.y);
  assert.deepEqual(onAlly, [['fx', inside.x, inside.y, 'heal', 'recovery']]);
});

test('1.34: impacto e controle chegam aos dois jogadores e o bloqueio expira', () => {
  const w = world();
  const mage = player(w, 'Arcanista', { voc: 'arcanista', level: 50 });
  const victim = player(w, 'Ritualista', { voc: 'ritualista', level: 50 });
  clearMonsters(w, RV.MAP_INDEX.vale_ventos);
  pair(w, mage, victim, 'vale_ventos');
  mage.secure = false;
  w.handle(mage, { t: 'attack', id: victim.id });
  for (const p of [mage, victim]) { p.inbox.length = 0; p.outbox.length = 0; }
  const hp = victim.hp;
  w.handle(mage, { t: 'say', text: 'fulgor nexus' });
  assert.ok(victim.hp < hp && victim.cond.paralyze > w.now);
  for (const p of [mage, victim]) {
    w.flush(p);
    const snapshots = p.inbox.filter((m) => m.t === 's');
    const onTarget = snapshots.flatMap((m) => m.ev || []).filter(([type, x, y]) => type === 'fx' && x === victim.x && y === victim.y);
    assert.deepEqual(onTarget, [['fx', victim.x, victim.y, 'trovao', 'impact']]);
    assert.equal(snapshots.flatMap((m) => m.a || []).find((row) => row[0] === victim.id)?.[12], RV.COMBAT_STATUS.rooted);
    p.inbox.length = 0;
  }
  assert.equal(w.moveEnt(victim, 1), false);
  w.now = victim.cond.paralyze;
  for (const p of [mage, victim]) {
    w.flush(p);
    const rows = p.inbox.flatMap((m) => m.a || []);
    assert.equal(rows.find((row) => row[0] === victim.id)?.[12], 0);
  }
});

test('1.14: itens só da própria vocação, lojas com itens para todas e equipamento antigo guardado', () => {
  const w = world(); const b = player(w, 'Caçadora', { voc: 'batedor', level: 40 });
  b.bp.push({ k: 'espada_longa', n: 1 }); w.handle(b, { t: 'useInv', i: b.bp.length - 1 }); assert.match(b.last(), /vocação/);
  b.bp.push({ k: 'arco_longo', n: 1 }); w.handle(b, { t: 'useInv', i: b.bp.length - 1 }); assert.equal(b.eq.rhand.k, 'arco_longo');
  for (const v of Object.keys(RV.VOCATIONS)) { const sold = new Set(); for (const n of Object.values(RV.NPCS)) if (n.shop) n.shop.buy.forEach((k) => { if (RV.ITEMS[k].slot && RV.ITEMS[k].voc && RV.ITEMS[k].voc.includes(v)) sold.add(k); }); assert.ok(sold.size >= 6, v + ' tem ' + sold.size + ' itens próprios à venda'); }
  // personagem antigo com arma de outra vocação
  const save = RV.newCharacter('Antigo', 'arcanista'); save.eq.rhand = { k: 'espada_curta', n: 1 }; const p = w.addPlayer(save, () => {}); assert.ok(!p.eq.rhand, 'tirou a espada'); assert.ok(p.bp.some((x) => x.k === 'espada_curta'));
});

test('1.14: magias de área miram no grupo maior e controle deixa monstros lentos ou atordoados', () => {
  const w = world(); const mi = RV.MAP_INDEX.bosque_sussurrante; const m = w.maps[mi]; clearMonsters(w, mi);
  const a = player(w, 'Mira', { voc: 'arcanista', level: 40 });
  let sx = 0, sy = 0; find: for (let y = 4; y < m.h - 4; y++) for (let x = 6; x < m.w - 4; x++) { let ok = true; for (let dy = -2; dy <= 2 && ok; dy++) for (let dx = -5; dx <= 3 && ok; dx++) if (!w.free(mi, x + dx, y + dy) || m.isPZ(x + dx, y + dy) || m.exitAt(x + dx, y + dy) || m.blocksProjectile(x + dx, y + dy)) ok = false; if (ok) { sx = x; sy = y; break find; } }
  assert.ok(sx, 'achou campo aberto'); w.changeMap(a, mi, sx, sy);
  const mk = (x, y) => w.spawnMonster(mi, { m: 'urso', x, y });
  const lone = mk(a.x + 2, a.y); const pack = [mk(a.x - 3, a.y), mk(a.x - 3, a.y + 1), mk(a.x - 4, a.y), mk(a.x - 3, a.y - 1)].filter((e) => e.x <= a.x - 3);
  a.target = lone.id; const hp0 = pack.map((e) => e.hp); a.mp = a.maxMp; w.handle(a, { t: 'say', text: 'ignis orbis' });
  assert.ok(pack.filter((e, i) => e.hp < hp0[i]).length >= 3, 'acertou o grupo, não o monstro sozinho');
  w.run(4000); a.mp = a.maxMp; w.handle(a, { t: 'say', text: 'fulgor tardus' }); assert.ok(pack.some((e) => e.slowUntil > w.now), 'lentidão');
  w.run(1100); a.mp = a.maxMp; w.handle(a, { t: 'say', text: 'fulgor nexus' }); const st = pack.find((e) => e.stunUntil > w.now); assert.ok(st, 'atordoou');
  const pos = [st.x, st.y]; w.run(1500); assert.deepEqual([st.x, st.y], pos, 'atordoado não anda');
  for (const v of ['arcanista', 'batedor']) { const own = Object.values(RV.SPELLS).filter((s) => s.voc && s.voc.includes(v)); assert.ok(own.some((s) => s.stun) && own.some((s) => s.slow), v + ' tem controle e lentidão'); }
});

test('lojas: qualquer mercador compra o que tem preço de venda; itens de missão não', () => {
  const w = world(); const p = player(w, 'Vendedor', { voc: 'ritualista' });
  const npc = [...w.ents.values()].find((e) => e.kind === 'npc' && e.key === 'mirela'); w.changeMap(p, npc.map, ...w.findFree(npc.map, npc.x + 1, npc.y)); w.handle(p, { t: 'say', text: 'oi' }); w.handle(p, { t: 'say', text: 'trocar' });
  w.addItem(p, 'arco_longo', 1); w.addItem(p, 'pele_lobo', 3); w.addItem(p, 'frag_ferro', 1);
  let g = p.gold; w.handle(p, { t: 'sell', k: 'arco_longo', n: 1 }); assert.equal(p.gold, g + RV.ITEMS.arco_longo.sell, 'Mirela compra arco');
  g = p.gold; w.handle(p, { t: 'sell', k: 'pele_lobo', n: 3 }); assert.equal(p.gold, g + 3 * RV.ITEMS.pele_lobo.sell);
  g = p.gold; w.handle(p, { t: 'sell', k: 'frag_ferro', n: 1 }); assert.equal(p.gold, g); assert.ok(p.bp.some((x) => x.k === 'frag_ferro'));
  for (const [k, n] of Object.entries(RV.NPCS)) if (n.shop && !n.viajante) assert.ok(n.shop.buy.filter((x) => RV.ITEMS[x] && RV.ITEMS[x].buy > 0).length >= 5, k + ' vende pelo menos 5 itens');
});

test('1.15: masmorra de dois pisos com Z, missão A Chama Fria em grupo do início ao fim', () => {
  const w = world(); const vi = RV.MAP_INDEX.vila_brasa, c1 = RV.MAP_INDEX.cripta_brasa, c2 = RV.MAP_INDEX.cripta_brasa_2;
  assert.equal(RV.mapZ(vi), 0); assert.equal(RV.mapZ(c1), -1); assert.equal(RV.mapZ(c2), -2);
  const down = w.maps[vi].exits.find((e) => e.to === c1); assert.ok(down, 'escada da vila para a cripta'); assert.equal(RV.OBJECTS[w.maps[vi].o(down.x, down.y)].k, 'stairs_down');
  assert.ok(w.maps[c1].exits.some((e) => e.to === c2 && e.side === 'down'), 'escada do piso 1 para o piso 2');
  const a = player(w, 'Tocha', { voc: 'guardiao', level: 8 }), b = player(w, 'Brasa', { voc: 'ritualista', level: 8 });
  const npc = [...w.ents.values()].find((e) => e.kind === 'npc' && e.key === 'lucena'); assert.ok(npc && npc.map === vi, 'Irmã Lucena na vila');
  for (const p of [a, b]) { w.changeMap(p, vi, ...w.findFree(vi, npc.x + 1, npc.y)); w.handle(p, { t: 'say', text: 'oi' }); w.handle(p, { t: 'say', text: 'aceitar chama_fria' }); assert.equal(p.quests.side.chama_fria.s, 1); }
  w.partyInvite(a, b); w.partyAccept(b, b.pendingParty); assert.ok(a.party && a.party === b.party);
  // descem pela escada da vila (usando a saída de verdade)
  for (const p of [a, b]) { w.place(p, vi, ...w.findFree(vi, down.x + 1, down.y)); w.useExit(p, down); assert.equal(p.map, c1); assert.equal(w.serialize(p).z, -1); }
  assert.equal(a.quests.side.chama_fria.step, 1);
  // acólitos mortos pelo guardião contam para a ritualista do grupo que está perto
  clearMonsters(w, c1); const [sx, sy] = openSpot(w, 'cripta_brasa'); w.place(a, c1, sx, sy); w.place(b, c1, ...w.findFree(c1, sx, sy + 1));
  for (let i = 0; i < 6; i++) { const m = w.spawnMonster(c1, { m: 'acolito_cinza', x: sx + 2, y: sy }); w.damage(a, m, 1e6, 'phys', { pierce: 1 }); }
  assert.equal(a.quests.side.chama_fria.step, 2); assert.equal(b.quests.side.chama_fria.step, 2, 'grupo recebeu as mortes');
  const down2 = w.maps[c1].exits.find((e) => e.to === c2);
  for (const p of [a, b]) { w.place(p, c1, ...w.findFree(c1, down2.x + 1, down2.y)); w.useExit(p, down2); assert.equal(p.map, c2); assert.equal(w.serialize(p).z, -2); }
  assert.equal(a.quests.side.chama_fria.step, 3);
  clearMonsters(w, c2); const [bx, by] = openSpot(w, 'cripta_brasa_2'); w.place(a, c2, bx, by); w.place(b, c2, ...w.findFree(c2, bx, by + 1));
  const boss = w.spawnMonster(c2, { m: 'boss_oco', x: bx + 2, y: by }); w.damage(a, boss, 400, 'phys', { pierce: 1 }); w.damage(b, boss, 1e6, 'ice');
  assert.equal(a.quests.side.chama_fria.step, 4); assert.equal(b.quests.side.chama_fria.step, 4);
  // voltam à vila e entregam
  for (const p of [a, b]) { const xp0 = p.exp, g0 = p.gold; w.changeMap(p, vi, ...w.findFree(vi, npc.x + 1, npc.y)); w.handle(p, { t: 'say', text: 'oi' }); w.handle(p, { t: 'say', text: 'entregar chama_fria' }); assert.equal(p.quests.side.chama_fria.s, 2); assert.ok(p.exp > xp0 && p.gold > g0); }
  assert.ok(a.bp.some((x) => x.k === 'espada_longa') && b.bp.some((x) => x.k === 'cetro_orvalho'), 'recompensa da vocação');
});

test('1.15: monstros preparam ataques visíveis (dá para desviar) e fogem com pouca vida', () => {
  const w = world(); const c1 = RV.MAP_INDEX.cripta_brasa; clearMonsters(w, c1); const p = player(w, 'Esquiva', { level: 10 });
  const [sx, sy] = openSpot(w, 'cripta_brasa'); w.changeMap(p, c1, sx, sy); p.outbox.length = 0;
  const m = w.spawnMonster(c1, { m: 'acolito_cinza', x: sx + 3, y: sy }); m.target = p.id;
  assert.ok(w.monsterSpell(m, p, RV.MONSTERS.acolito_cinza.spells[0]), 'começou a preparar'); assert.ok(m.charge && m.charge.tiles.some(([x, y]) => x === p.x && y === p.y));
  assert.ok(p.outbox.some((e) => Array.isArray(e) && e[0] === 'wn'), 'cliente recebeu as casas marcadas');
  const hp = p.hp; const [ex, ey] = [...[[0, 3], [0, -3], [-3, 0], [3, 3]]].map(([dx, dy]) => [sx + dx, sy + dy]).find(([x, y]) => w.free(c1, x, y)) || [sx, sy + 3]; w.place(p, c1, ex, ey);
  w.run(1200); assert.equal(p.hp >= hp - 20, true, 'saiu de cima e não levou a explosão');
  // fuga
  const f = w.spawnMonster(c1, { m: 'acolito_cinza', x: ex + 1, y: ey }); f.target = p.id; f.hp = Math.floor(f.maxHp * 0.1); const d0 = Math.max(Math.abs(f.x - p.x), Math.abs(f.y - p.y)); w.run(2500);
  assert.ok(f.fled, 'avisou que fugiu'); assert.ok(f.dead || Math.max(Math.abs(f.x - p.x), Math.abs(f.y - p.y)) >= d0, 'se afastou');
});

test('1.27: o aviso dura até o ataque do chefe, inclusive após atordoamento', () => {
  const w = world(), mapId = 'cripta_brasa_2', mi = RV.MAP_INDEX[mapId];
  clearMonsters(w, mi);
  const p = player(w, 'Sentinela', { level: 20 });
  const [x, y] = openSpot(w, mapId);
  w.changeMap(p, mi, x, y);
  const boss = w.spawnMonster(mi, { m: 'boss_oco', x: x + 1, y });
  const spell = RV.MONSTERS.boss_oco.spells.find((entry) => entry.k === 'blast');
  p.outbox.length = 0;

  assert.ok(w.monsterSpell(boss, p, spell));
  assert.deepEqual(p.outbox.find((event) => event[0] === 'wn' && event[1] === x && event[2] === y),
    ['wn', x, y, 900, boss.id, 'ice']);
  const initialDeadline = boss.charge.at;
  boss.stunUntil = initialDeadline + 400;
  w.now = initialDeadline - 100;
  p.outbox.length = 0;
  w.monsterThink(boss);
  assert.deepEqual(p.outbox.find((event) => event[0] === 'ch'), ['ch', boss.id, 500]);
  assert.ok(p.outbox.some((event) => event[0] === 'wn' && event[3] === 500));
  assert.equal(boss.charge.at, boss.stunUntil);

  w.now = initialDeadline;
  p.outbox.length = 0;
  w.monsterThink(boss);
  assert.equal(p.outbox.length, 0, 'o ataque não saiu no prazo anterior');

  w.now = boss.stunUntil;
  w.monsterThink(boss);
  assert.equal(boss.charge, null);
  const release = p.outbox.findIndex((event) => event[0] === 'cr');
  const impact = p.outbox.findIndex((event) => event[0] === 'fx');
  assert.deepEqual(p.outbox[release], ['cr', boss.id]);
  assert.ok(impact > release, 'a resolução chega antes do impacto visual');
});

test('1.28: dois ataques ativos chegam ao segundo jogador ao entrar na área', () => {
  const w = world(), mapId = 'cripta_brasa_2', mi = RV.MAP_INDEX[mapId];
  clearMonsters(w, mi);
  const a = player(w, 'Sentinela', { level: 20 }), b = player(w, 'Reforco', { level: 20 });
  const [x, y] = openSpot(w, mapId);
  w.changeMap(a, mi, x, y);
  const oco = w.spawnMonster(mi, { m: 'boss_oco', x: x + 1, y });
  const ixquema = w.spawnMonster(mi, { m: 'boss_ixquema', x, y: y + 1 });
  assert.ok(w.monsterSpell(oco, a, RV.MONSTERS.boss_oco.spells.find((entry) => entry.k === 'blast')));
  assert.ok(w.monsterSpell(ixquema, a, RV.MONSTERS.boss_ixquema.spells[0]));
  w.flush(a);
  const expected = [oco.id, ixquema.id];
  assert.deepEqual(a.inbox.findLast((event) => event.aw).aw[1].map(([owner]) => owner), expected);

  w.changeMap(b, mi, ...w.findFree(mi, x - 1, y));
  b.inbox.length = 0;
  w.now += 350;
  w.flush(b);
  const [serverNow, attacks] = b.inbox.find((event) => event.aw).aw;
  assert.deepEqual(attacks.map(([owner]) => owner), expected);
  assert.ok(attacks.every(([, start, end, , tiles]) =>
    serverNow > start && serverNow < end && tiles.some(([tx, ty]) => tx === x && ty === y)));
  assert.ok(!b.inbox.some((event) => event.ev?.some(([kind]) => kind === 'wn')));
  b.inbox.length = 0;
  w.flush(b);
  assert.ok(!b.inbox.some((event) => event.aw), 'não reenvia a mesma área em cada atualização');

  w.now = ixquema.charge.at;
  w.monsterThink(ixquema);
  w.flush(b);
  assert.deepEqual(b.inbox.findLast((event) => event.aw).aw[1].map(([owner]) => owner), [oco.id]);
  w.now = oco.charge.at;
  w.monsterThink(oco);
  w.flush(b);
  assert.deepEqual(b.inbox.findLast((event) => event.aw).aw[1], []);
});

test('1.33: explosão de monstro morto aparece para quem chega depois', () => {
  const w = world(), mapId = 'cripta_brasa_2', mi = RV.MAP_INDEX[mapId];
  clearMonsters(w, mi);
  const a = player(w, 'Sentinela', { level: 50 }), b = player(w, 'Reforco', { level: 50 });
  const [x, y] = openSpot(w, mapId);
  w.changeMap(a, mi, x, y);
  const monster = w.spawnMonster(mi, { m: 'ab4_1', x: x + 1, y });
  assert.ok(RV.MONSTERS[monster.key].deathBlast);
  w.die(monster, a);
  const deadline = w.blasts[0].at;
  w.now += 350;
  w.changeMap(b, mi, ...w.findFree(mi, x + 1, y));
  b.inbox.length = 0;
  w.flush(b);
  const [time, warning] = b.inbox.find(event => event.aw).aw;
  assert.equal(warning[0][0], -monster.id);
  assert.equal(warning[0][2], deadline);
  assert.equal(deadline - time, 550);
  assert.ok(warning[0][4].some(([tx, ty]) => tx === b.x && ty === b.y));
  assert.ok(!b.inbox.some(event => event.ev?.some(([kind]) => kind === 'wn')));
  w.tick(deadline);
  assert.deepEqual(b.inbox.findLast(event => event.aw).aw[1], []);
});

test('1.16: viajando pelo guia o herói ignora monstros (sem alvo automático, sem perseguir, passa por eles) e o bloqueio de nível avisa', () => {
  const w = world(); const mi = RV.MAP_INDEX.bosque_sussurrante; clearMonsters(w, mi); const p = player(w, 'Viajante', { level: 30 });
  const [x, y] = openSpot(w, 'bosque_sussurrante'); w.changeMap(p, mi, x, y); w.run(300);
  const mon = w.spawnMonster(mi, { m: 'lobo', x: x + 1, y }); assert.deepEqual([mon.x, mon.y], [x + 1, y]);
  w.handle(p, { t: 'travel', v: 1 }); w.run(900); assert.equal(p.target, 0, 'não escolheu alvo sozinho');
  w.handle(p, { t: 'move', d: 1, s: 5 }); assert.deepEqual([p.x, p.y], [x + 1, y], 'passou pelo lobo'); assert.deepEqual([mon.x, mon.y], [x, y], 'lobo trocou de lugar'); assert.equal(w.at(mi, x, y), mon); assert.equal(w.at(mi, x + 1, y), p);
  w.handle(p, { t: 'travel', v: 0 }); w.run(1000); assert.ok(p.target, 'sem viagem volta a atacar sozinho');
  // sem viagem, não passa por monstros
  const m2 = w.spawnMonster(mi, { m: 'lobo', x: p.x + 1, y: p.y }); if (m2.x === p.x + 1 && m2.y === p.y) { w.run(400); const px = p.x; w.handle(p, { t: 'move', d: 1, s: 6 }); assert.equal(p.x, px); }
  // nível baixo na escada: avisa com mensagem própria
  const lo = player(w, 'Novato', { level: 1 }); const vi = RV.MAP_INDEX.vila_brasa; const ex = w.maps[vi].exits.find((e) => e.to === RV.MAP_INDEX.cripta_brasa); lo.outbox.length = 0;
  w.changeMap(lo, vi, ...w.findFree(vi, ex.x + 1, ex.y)); w.useExit(lo, ex); assert.equal(lo.map, vi);
  const gate = lo.inbox.find((o) => o && o.t === 'gate'); assert.ok(gate && gate.need === 3, 'mensagem de nível');
});

test('1.16.1: caça automática não fica travada por uma viagem antiga', () => {
  const w = world(); const mi = RV.MAP_INDEX.campos_aurora; const p = player(w, 'Caçador', { level: 10 }); const [x, y] = openSpot(w, 'campos_aurora'); w.changeMap(p, mi, x, y);
  // viagem ligada e o cliente some sem desligar (recarregou a página, perdeu a conexão)
  w.handle(p, { t: 'travel', v: 1 }); w.handle(p, { t: 'autohunt', v: true }); assert.equal(p.traveling, false, 'ligar a caça encerra a viagem'); assert.ok(p.inbox.some((o) => o.t === 'travelOff'));
  w.handle(p, { t: 'travel', v: 1 }); w.run(7000); assert.equal(p.traveling, false, 'viagem sem passos expira');
  w.handle(p, { t: 'travel', v: 1 }); w.reattach(p, () => {}); assert.equal(p.traveling, false, 'reconectar limpa a viagem');
  w.handle(p, { t: 'autohunt', v: true });
  const xp0 = p.exp; const x0 = p.x, y0 = p.y; w.run(30000); assert.ok(p.exp > xp0 || p.x !== x0 || p.y !== y0, 'caça automática andou ou ganhou experiência');
});

test('1.17: mochila de 40 espaços e pergunta para mandar ao baú quando enche', () => {
  const w = world(); const p = player(w, 'Carregador'); while (p.bp.length < RV.bpCap()) p.bp.push({ k: 'espada_curta', n: 1 }); assert.equal(RV.bpCap(), 40);
  const d0 = p.depot.length; w.addItem(p, 'machado_mao', 1, true); assert.ok(p.inbox.some((o) => o.t === 'bpFull'), 'perguntou'); assert.equal(p.overflow.length, 1);
  w.handle(p, { t: 'bpFull', to: 'bau' }); assert.equal(p.depot.length, d0 + 1); assert.equal(p.depot[p.depot.length - 1].k, 'machado_mao'); assert.equal((p.overflow || []).length, 0);
  w.handle(p, { t: 'autoBau', v: 1 }); w.addItem(p, 'maca', 1, true); assert.equal(p.depot[p.depot.length - 1].k, 'maca', 'baú automático');
  const s = w.serialize(p); assert.equal(s.opts.autoBau, 1);
});

test('1.17: teleporte para cidades (fora de combate) e andares do Abismo alcançados', () => {
  const w = world(); const p = player(w, 'Andarilho', { level: 60 }); const porto = RV.MAP_INDEX.porto_salgado, campos = RV.MAP_INDEX.campos_aurora;
  w.changeMap(p, 0, ...w.maps[0].temple); w.run(9000);
  w.handle(p, { t: 'tp', map: porto }); assert.equal(p.map, porto, 'chegou à cidade'); const [tx, ty] = w.maps[porto].temple; assert.ok(Math.max(Math.abs(p.x - tx), Math.abs(p.y - ty)) <= 5);
  w.handle(p, { t: 'tp', map: RV.MAP_INDEX.bosque_sussurrante }); assert.equal(p.map, porto, 'região de caça não é teleporte');
  w.run(9000); p.hitAt = w.now; w.handle(p, { t: 'tp', map: 0 }); assert.equal(p.map, porto, 'em combate não teleporta'); assert.ok(p.inbox.some((o) => o.t === 'tpFail'));
  // Abismo: só andares já alcançados
  w.run(9000); const a3 = RV.MAP_INDEX.abismo_3; w.handle(p, { t: 'tp', map: a3 }); assert.equal(p.map, porto);
  w.changeMap(p, a3, ...w.findFree(a3, 20, 20)); assert.equal(p.depth, 3); w.run(9000); w.changeMap(p, porto, ...w.maps[porto].temple); w.run(9000); w.handle(p, { t: 'tp', map: a3 }); assert.equal(p.map, a3, 'volta direto ao andar 3');
});

test('1.17: mais de 500 tipos de criaturas, cada uma com características, e sem limite de nível', () => {
  assert.ok(Object.keys(RV.MONSTERS).length >= 500, 'quantidade'); const gen = RV.BESTIARIO; assert.equal(new Set(gen.map((k) => RV.MONSTERS[k].name)).size, gen.length, 'nomes únicos');
  for (const k of gen) { const md = RV.MONSTERS[k]; assert.ok(md.traits.length >= 1 && md.desc && md.hp > 0 && md.spr && md.spr.t, k); }
  for (const md of Object.values(RV.MONSTERS)) assert.ok(md.desc, md.name + ' tem descrição');
  assert.ok(RV.MAPS.filter((d) => d.abyss).length >= 41);
  const w = world(); const p = player(w, 'Lenda', { level: 500 }); w.gainExp(p, RV.expForLevel(650) - p.exp + 10); assert.ok(p.level >= 650, 'sobe além do 500');
});

test('1.17: características das criaturas funcionam (dividir, explodir, refletir, resistir, furtivo, lentidão)', () => {
  const w = world(); const p = player(w, 'Testador', { level: 400 }); const mi = RV.MAP_INDEX.abismo_10; clearMonsters(w, mi); const [x, y] = openSpot(w, 'abismo_10'); w.changeMap(p, mi, x, y);
  const find = (f) => RV.BESTIARIO.find((k) => f(RV.MONSTERS[k]) && !RV.MONSTERS[k].boss);
  const ks = find((m) => m.split); const a = w.spawnMonster(mi, { m: ks, x: x + 3, y }); const before = [...w.ents.values()].filter((e) => e.key === ks && !e.dead).length; w.damage(p, a, 1e7, 'phys', { pierce: 1 }); assert.equal([...w.ents.values()].filter((e) => e.key === ks && !e.dead).length, before - 1 + 2, 'dividiu em dois');
  clearMonsters(w, mi); w.place(p, mi, x, y);
  const ke = find((m) => m.deathBlast); const b = w.spawnMonster(mi, { m: ke, x: x + 1, y }); p.outbox = []; w.damage(p, b, 1e7, 'phys', { pierce: 1 }); p.arm = 0; p.nextRegen = 1e15; const hp0 = p.hp; w.run(1200); assert.ok(p.hp < hp0 || p.dead, 'explosão acertou quem ficou perto');
  const kr = find((m) => m.reflect); const c = w.spawnMonster(mi, { m: kr, x: x + 2, y: y + 2 }); p.hp = p.maxHp; const h1 = p.hp; w.damage(p, c, 500, 'phys', { pierce: 1 }); assert.ok(p.hp < h1, 'refletiu');
  const kres = find((m) => m.res && m.el === 'fire'); if (kres) { const d = w.spawnMonster(mi, { m: kres, x: x - 2, y }); const hpA = d.hp; w.damage(p, d, 100, 'fire'); const fire = hpA - d.hp; const hpB = d.hp; w.damage(p, d, 100, 'ice'); assert.ok(hpB - d.hp > fire, 'fraco contra gelo, resiste a fogo'); }
  const ks2 = find((m) => m.stealth); const s = w.spawnMonster(mi, { m: ks2, x: x + 6, y }); const snap = () => { p.inbox.length = 0; w.run(200); return p.inbox.filter((o) => o.t === 's').some((o) => (o.a || []).some((r) => r[0] === s.id)); };
  if (s.x === x + 6) { s.target = 0; w.place(p, mi, x, y); assert.equal(snap(), false, 'invisível de longe'); }
  const kl = find((m) => m.slowHit); const l = w.spawnMonster(mi, { m: kl, x: p.x + 1, y: p.y }); w.onHitTraits(l, RV.MONSTERS[kl], p, 10); assert.ok(p.slowUntil > w.now, 'deixou lento');
});

test('1.18: ofícios — minerar, pescar e forjar na bigorna', () => {
  const w = world(); const p = player(w, 'Artesão', { level: 30 }); p.bp.push({ k: 'picareta', n: 1 }, { k: 'vara_pesca', n: 1 });
  // pedra numa caverna
  const mi = RV.MAP_INDEX.minas_ferro, m = w.maps[mi]; let rock = null; for (let y = 1; y < m.h - 1 && !rock; y++) for (let x = 1; x < m.w - 1; x++) { const o = m.o(x, y); if (o && ['rock', 'stalagmite'].includes(RV.OBJECTS[o].k)) { const nb = [[1, 0], [-1, 0], [0, 1], [0, -1]].find(([a, b]) => w.free(mi, x + a, y + b)); if (nb) { rock = [x, y, x + nb[0], y + nb[1]]; break; } } }
  assert.ok(rock, 'achou uma pedra'); w.changeMap(p, mi, rock[2], rock[3]);
  for (let i = 0; i < 60 && !p.bp.some((s) => /^minerio(_|$)/.test(s.k)); i++) { clearMonsters(w, mi); w.run(1600); w.handle(p, { t: 'use', x: rock[0], y: rock[1] }); }
  assert.ok(p.bp.some((s) => /^minerio(_|$)/.test(s.k)), 'minerou'); assert.ok(p.craft.mine.xp > 0);
  // água
  const vi = 1; let water = null; for (const [i, mm] of w.maps.entries()) { if (water) break; for (let y = 1; y < mm.h - 1 && !water; y++) for (let x = 1; x < mm.w - 1; x++) { const g = RV.GROUNDS[mm.g(x, y)]; if (g.k === 'water') { const nb = [[1, 0], [-1, 0], [0, 1], [0, -1]].find(([a, b]) => w.free(i, x + a, y + b) && !mm.exitAt(x + a, y + b)); if (nb) { water = [i, x, y, x + nb[0], y + nb[1]]; break; } } } }
  assert.ok(water, 'achou água'); w.changeMap(p, water[0], water[3], water[4]); const fisgou = () => p.bp.some((s) => ['peixe', 'peixe_dourado', 'enguia_brilhante', 'perola'].includes(s.k)); for (let i = 0; i < 90 && !fisgou(); i++) { clearMonsters(w, water[0]); w.run(2100); if (p.map !== water[0] || p.x !== water[3] || p.y !== water[4]) { p.hp = p.maxHp; w.changeMap(p, water[0], water[3], water[4]); } w.handle(p, { t: 'use', x: water[1], y: water[2] }); } // volta à beira se um monstro o afastou
  assert.ok(p.bp.some((s) => ['peixe', 'peixe_dourado', 'enguia_brilhante', 'perola'].includes(s.k)), 'pescou');
  // forja
  const v = w.maps[0]; const [ax, ay] = v.anvil; const spot = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([a, b]) => [ax + a, ay + b]).find(([x, y]) => w.free(0, x, y)); w.changeMap(p, 0, ...spot);
  w.addItem(p, 'minerio_cobre', 3); const g0 = p.gold = 1000; w.handle(p, { t: 'craft', k: 'barra_cobre' }); assert.equal(w.count(p, 'barra_cobre'), 1); assert.equal(p.gold, g0 - 10);
  w.handle(p, { t: 'craft', k: 'barra_ferro' }); assert.match(p.last(), /Forja nível 3/); assert.ok(p.craft.forge.xp > 0);
  p.craft.forge.lv = 10; w.handle(p, { t: 'craft', k: 'espada_longa' }); assert.match(p.last(), /Faltam materiais/);
});

test('1.18: mercado entre jogadores, com venda para quem está offline', () => {
  const w = world(); const a = player(w, 'Vendedora', { level: 20 }), b = player(w, 'Comprador', { level: 20 }); const t = w.maps[0].temple;
  w.changeMap(a, 0, ...w.findFree(0, ...t)); w.changeMap(b, 0, ...w.findFree(0, t[0] + 2, t[1])); a.gold = 100; b.gold = 5000;
  a.bp.push({ k: 'arco_longo', n: 1, r: 2 }); w.handle(a, { t: 'mkSell', i: a.bp.length - 1, price: 1000 }); assert.equal(a.gold, 80, 'taxa de 2%'); assert.ok(!a.bp.some((s) => s.k === 'arco_longo'));
  const off = w.meta.market[0]; w.handle(b, { t: 'mkBuy', id: off.id }); assert.equal(b.gold, 4000); assert.ok(b.bp.some((s) => s.k === 'arco_longo' && s.r === 2), 'item com raridade'); assert.equal(a.gold, 1080); assert.equal(a.stats.sold, 1);
  // vendedora offline
  b.bp.push({ k: 'perola', n: 5 }); w.handle(b, { t: 'mkSell', i: b.bp.length - 1, n: 5, price: 400 }); const save = w.serialize(b); w.removePlayer(b, true);
  const c = player(w, 'Outra', { level: 5 }); w.changeMap(c, 0, ...w.findFree(0, ...t)); c.gold = 1000; w.handle(c, { t: 'mkBuy', id: w.meta.market[0].id }); assert.equal(w.count(c, 'perola'), 5);
  const b2 = w.addPlayer(save, () => {}); assert.equal(b2.gold, save.gold + 400, 'recebeu ao voltar'); assert.ok(!w.meta.credits.comprador);
  // fora da cidade não dá
  w.changeMap(c, RV.MAP_INDEX.campos_aurora, 30, 30); c.bp.push({ k: 'pao', n: 1 }); w.handle(c, { t: 'mkSell', i: c.bp.length - 1, price: 5 }); assert.match(c.last(), /cidades/);
});

test('1.18: guildas, chat e guerra sem marca', () => {
  const w = world(); const a = player(w, 'Fundador', { level: 40 }), b = player(w, 'Recruta', { level: 40 }), c = player(w, 'Rival', { level: 40 });
  a.gold = c.gold = 20000; w.handle(a, { t: 'gCreate', name: 'Ordem da Brasa', tag: 'OB' }); assert.ok(a.guild); assert.equal(a.gold, 10000);
  w.handle(a, { t: 'gInvite', name: 'Recruta' }); w.handle(b, { t: 'gAccept', id: a.guild }); assert.equal(b.guild, a.guild);
  w.handle(b, { t: 'say', ch: 'guild', text: 'olá guilda' }); assert.ok(a.inbox.some((o) => o.t === 'msg' && o.ch === 'guild' && o.text === 'olá guilda'));
  w.handle(c, { t: 'gCreate', name: 'Clã Rubro', tag: 'CR' }); w.handle(a, { t: 'gWar', tag: 'CR' }); const war = w.meta.wars[0]; w.handle(c, { t: 'gWarAccept', id: war.id }); assert.ok(war.on);
  const mi = RV.MAP_INDEX.campos_aurora; w.changeMap(a, mi, 30, 30); w.changeMap(c, mi, ...w.findFree(mi, 31, 30));
  w.damage(a, c, 10, 'phys', { pierce: 1 }); assert.equal(w.skullOf(a), 0, 'guerra: sem marca branca');
  fatal(w, a, c); assert.equal(war.ka, 1, 'placar da guerra');
  w.handle(b, { t: 'gLeave' }); assert.ok(!b.guild); assert.ok(!Object.keys(w.meta.guilds[a.guild].members).includes('Recruta'));
});

test('chefes e conquistas continuam disponíveis e a montaria antiga vale', () => {
  const w = world(); const p = player(w, 'Heroína', { level: 120 }); p.send = () => {}; p.inbox.length = 0;
  const boss = w.startEvent('campos_aurora'); assert.ok(boss && boss.eventBoss); w.changeMap(p, boss.map, ...w.findFree(boss.map, boss.x + 1, boss.y)); const g0 = p.gold;
  w.damage(p, boss, 1e7, 'phys', { pierce: 1 }); assert.equal(p.stats.events, 1); assert.ok(p.gold >= g0 + 1500);
  w.run(3500); assert.ok(p.ach.evento && p.ach.nivel_100, 'conquistas'); w.handle(p, { t: 'title', v: 'Centenário' }); assert.equal(p.title, 'Centenário');
  w.handle(p, { t: 'title', v: 'o Eterno' }); assert.equal(p.title, '', 'título não conquistado não vale');
  // 1.91: as montarias voltaram; o item antigo na mochila ensina a montaria
  const speed = p.speed; p.mounts = []; p.bp.push({ k: 'montaria_lobo', n: 1 });
  w.handle(p, { t: 'useInv', i: p.bp.length - 1 }); assert.equal(w.count(p, 'montaria_lobo'), 0); assert.deepEqual(p.mounts, ['montaria_lobo']);
  w.handle(p, { t: 'monta', k: 'montaria_lobo' }); assert.equal(p.mount, 'montaria_lobo'); assert.equal(p.speed, speed + RV.MOUNTS.montaria_lobo.speed);
  assert.deepEqual(w.serialize(p).mounts, ['montaria_lobo']);
});

test('1.19: O Pacto Cinzento — escolha com consequência e facções', () => {
  const w = world(); const npc = [...w.ents.values()].find((e) => e.kind === 'npc' && e.key === 'lucena');
  const mk = (name) => { const p = player(w, name, { level: 12 }); p.quests.side = { chama_fria: { s: 2 } }; w.changeMap(p, npc.map, ...w.findFree(npc.map, npc.x + 1, npc.y)); w.handle(p, { t: 'say', text: 'oi' }); w.handle(p, { t: 'say', text: 'aceitar pacto_cinzento' }); const s = p.quests.side.pacto_cinzento; assert.equal(s.s, 1); s.step = 3; return p; };
  const v = mk('Leal'), a = mk('Traidor');
  w.handle(v, { t: 'say', text: 'entregar pacto_cinzento' }); assert.equal(v.quests.side.pacto_cinzento.s, 1, 'pergunta antes de decidir');
  w.handle(v, { t: 'say', text: 'entregar pacto_cinzento vigilia' }); assert.equal(v.faction, 'vigilia'); assert.ok(v.bp.some((x) => x.k === 'amuleto_vigilia'));
  w.handle(a, { t: 'say', text: 'entregar pacto_cinzento acolitos' }); assert.equal(a.faction, 'acolitos'); assert.ok(a.bp.some((x) => x.k === 'manto_pacto'));
  // Lucena fecha as portas para quem escolheu os Acólitos
  a.inbox.length = 0; w.handle(a, { t: 'say', text: 'extras' }); assert.ok(a.inbox.some((o) => o.t === 'msg' && /não tem nada para você/.test(o.text)));
  // Acólitos não atacam quem fez o pacto
  const c1 = RV.MAP_INDEX.cripta_brasa; clearMonsters(w, c1); const [x, y] = openSpot(w, 'cripta_brasa');
  w.changeMap(a, c1, x, y); const m = w.spawnMonster(c1, { m: 'acolito_cinza', x: x + 2, y }); w.run(1500); assert.notEqual(m.target, a.id, 'acólito ignora aliado');
  w.changeMap(v, c1, ...w.findFree(c1, x, y + 1)); w.changeMap(a, 0, ...w.maps[0].temple); w.run(1500); assert.equal(m.target, v.id, 'acólito ataca a Vigília');
  assert.equal(w.serialize(a).faction, 'acolitos');
});

test('1.19: missões em grupo nas regiões ligam NPC, masmorra e chefe', () => {
  for (const id of ['forja_roubada', 'bruxa_lodo', 'sono_farao', 'inverno_eterno']) { const q = RV.SIDEQUESTS.find((x) => x.id === id); assert.ok(q && q.type === 'steps'); assert.ok(q.steps.some((s) => s.t === 'kill' && RV.MONSTERS[s.m].boss), id + ' tem chefe'); const w = world(); const dmap = RV.MAP_INDEX[q.steps[0].map]; assert.ok(w.maps[dmap].spawns.some((sp) => sp.m === q.steps.find((s) => RV.MONSTERS[s.m] && RV.MONSTERS[s.m].boss).m), id + ': o chefe nasce na masmorra'); }
});

test('cores dos desenhos das criaturas são textos (#rrggbb), nunca números', () => {
  const COR = ['c', 'skin', 'head', 'body', 'legs', 'feet', 'robe', 'cape', 'shield', 'eyes', 'orb', 'metal'];
  for (const [id, md] of Object.entries(RV.MONSTERS)) for (const k of (md.spr && (md.spr.t === 'hum' || md.spr.t === 'skel') ? COR : ['c'])) { const v = md.spr && md.spr[k]; if (v) assert.equal(typeof v, 'string', `${id}.${k} = ${v}`); }
});

test('1.20: Abismo sem fim gera andares em ordem, iguais no servidor e no cliente', () => {
  const w = world(); const p = player(w, 'Mergulhador', { level: 5000 }); const i40 = RV.MAP_INDEX.abismo_40;
  const ex = w.maps[i40].exits.find((e) => e.side === 'down'); assert.ok(ex, 'andar 40 tem escada para baixo');
  w.place(p, i40, ...RV.arrivalTile(w.maps[i40], ex.x, ex.y)); w.useExit(p, ex);
  assert.equal(RV.MAPS[p.map].abyss, 41); assert.equal(p.depth, 41);
  for (let k = 41; k < 46; k++) { const m = w.maps[p.map]; const d = m.exits.find((e) => e.side === 'down'); w.place(p, p.map, ...RV.arrivalTile(m, d.x, d.y)); w.useExit(p, d); }
  assert.equal(RV.MAPS[p.map].abyss, 46); assert.ok(w.maps[p.map].spawns.length > 0, 'andar novo tem criaturas');
  assert.ok(RV.mapLevel(p.map) > RV.mapLevel(i40), 'mais fundo, mais difícil');
  // o índice de um andar fundo leva ao mesmo andar (como no cliente, que só recebe o índice)
  const idx = RV.ABISMO.base + (60 - 41); assert.ok(RV.garanteMapa(idx)); assert.equal(RV.MAPS[idx].id, 'abismo_60');
  // um jogador salvo num andar fundo volta para lá depois de reiniciar
  const save = JSON.parse(JSON.stringify(w.serialize(p))); const w2 = world(); const p2 = w2.addPlayer(Object.assign(save, { name: 'Mergulhador2' }), () => {});
  assert.equal(RV.MAPS[p2.map].abyss, 46);
});

test('1.20: aprimorar equipamento na bigorna com Fragmentos Abissais', () => {
  const w = world(); const vi = RV.MAP_INDEX.vila_brasa; const m = w.maps[vi]; const [ax, ay] = m.anvil;
  const p = player(w, 'Ferreira', { level: 300 }); p.gold = 1e7; w.place(p, vi, ...w.findFree(vi, ax + 1, ay));
  p.eq.rhand = { k: 'espada_curta', n: 1, r: 2 }; w.addItem(p, 'fragmento_abissal', 200, true);
  const base = RV.itemStat(p.eq.rhand, 'atk'); const orig = Math.random; Math.random = () => 0;
  try { for (let i = 0; i < 7; i++) w.handle(p, { t: 'upgrade', w: 'eq', s: 'rhand' }); } finally { Math.random = orig; }
  assert.equal(RV.upOf(p.eq.rhand), 7); assert.equal(RV.rarIdx(p.eq.rhand.r), 2, 'raridade preservada');
  assert.ok(RV.itemStat(p.eq.rhand, 'atk') > base); assert.match(RV.itemName(p.eq.rhand), /\+7$/);
  Math.random = () => 0.999; try { w.handle(p, { t: 'upgrade', w: 'eq', s: 'rhand' }); } finally { Math.random = orig; }
  assert.equal(RV.upOf(p.eq.rhand), 7, 'falha não perde o nível');
});

test('1.20: filtro de palavrões, denúncia com histórico do chat e silêncio do administrador', () => {
  const w = world(); const a = player(w, 'Educado', { level: 5 }), b = player(w, 'Boquirroto', { level: 5 }); pair(w, a, b, 'vila_brasa'); const got = [];
  w.onSay(b, 'que porra de chefe', 'world');
  assert.equal(RV.filtraChat('que porra de chefe'), 'que p**** de chefe');
  assert.equal(RV.filtraChat('o veado e a piranha do pântano'), 'o veado e a piranha do pântano', 'palavras comuns passam');
  assert.ok(b.chatLog.some(([, , t]) => t.includes('p****')), 'histórico guarda o texto filtrado');
  w.handle(a, { t: 'report', name: 'Boquirroto', why: 'ofensa', txt: 'xingou no mundo' });
  const r = w.meta.reports.at(-1); assert.equal(r.name, 'Boquirroto'); assert.equal(r.by, 'Educado'); assert.ok(r.chat.length >= 1);
  w.handle(a, { t: 'report', name: 'Boquirroto', why: 'ofensa' }); assert.equal(w.meta.reports.length, 1, 'uma denúncia por minuto');
  b.mutedUntil = w.now + 60e3; const n = b.chatLog.length; w.onSay(b, 'oi de novo', 'world'); assert.equal(b.chatLog.length, n, 'silenciado não fala');
  assert.ok(w.serialize(b).mutedUntil > 0, 'silêncio é salvo');
});

test('1.22: Inverno das Luzes — presente diário, presentes, sinos e Ladrão de Presentes', () => {
  assert.equal(RV.temporada(Date.UTC(2026, 11, 24)).id, 'natal'); assert.equal(RV.temporada(Date.UTC(2027, 0, 3)).id, 'natal'); assert.equal(RV.temporada(Date.UTC(2027, 6, 1)), null);
  RV.CONFIG.forceSeason = 'natal';
  try {
    const w = world(); const p = player(w, 'Natalino', { level: 30 }); p.send = () => {}; const now = Date.now();
    w.seasonTick(now); assert.equal(w.count(p, 'presente_inverno'), 1, 'presente do dia'); w.seasonTick(now + 5000); assert.equal(w.count(p, 'presente_inverno'), 1, 'só um por dia');
    w.addItem(p, 'presente_inverno', 30, true); const g0 = p.gold;
    for (let i = 0; i < 31; i++) { const k = p.bp.findIndex((s) => s.k === 'presente_inverno'); p.itemCd = {}; w.useInv(p, k); }
    assert.equal(w.count(p, 'presente_inverno'), 0); assert.equal(p.stats.gifts, 31); assert.ok(p.gold > g0 || p.bp.length > 1, 'presentes dão coisas');
    w.checkAch(p); assert.ok(p.ach.espirito_inverno, 'conquista Espírito do Inverno');
    p.mounts = []; w.addItem(p, 'sino_prata', 10, true); const n0 = w.count(p, 'sino_prata'); w.useInv(p, p.bp.findIndex((s) => s.k === 'sino_prata'));
    assert.deepEqual(p.mounts, []); assert.equal(w.count(p, 'sino_prata'), n0);
    const msgs = []; const orig = w.broadcast.bind(w); w.broadcast = (m) => { msgs.push(m.text); orig(m); };
    w.seasonTick(now + 120e3); const ladroes = [...w.ents.values()].filter((e) => /^ladrao_presentes_/.test(e.key) && !e.dead);
    assert.equal(ladroes.length, 3, 'três Ladrões, um por faixa de nível'); assert.ok(msgs.some((t) => /Ladrão de Presentes apareceu/.test(t)));
    w.seasonTick(now + 240e3); assert.equal([...w.ents.values()].filter((e) => /^ladrao_presentes_/.test(e.key) && !e.dead).length, 3, 'não duplica');
  } finally { delete RV.CONFIG.forceSeason; }
});

test('1.22: amigos (aviso ao entrar) e correio com itens e moedas para quem está offline', async () => {
  const w = world(); const a = player(w, 'Remetente', { level: 20 }), b = player(w, 'Destinataria', { level: 20 }); pair(w, a, b, 'vila_brasa');
  const logs = (p) => { const out = []; const o = w.msg.bind(w); w.msg = (pp, ch, t) => { if (pp === p) out.push(t); o(pp, ch, t); }; return out; };
  a.send = b.send = () => {}; w.socialTick();
  w.handle(a, { t: 'fAdd', name: 'destinataria' });
  assert.deepEqual(w.friendNames(a), [], 'aguarda resposta');
  assert.deepEqual(w.meta.friendRequests.destinataria, ['Remetente']);
  w.handle(b, { t: 'fAnswer', name: a.name, accept: false });
  assert.deepEqual(w.friendNames(a), []);
  w.handle(a, { t: 'fAdd', name: b.name });
  w.handle(b, { t: 'fAnswer', name: a.name, accept: true });
  assert.deepEqual(w.friendNames(a), ['Destinataria']);
  assert.deepEqual(w.friendNames(b), ['Remetente']);
  assert.ok(w.meta.fans.destinataria.includes('Remetente'));
  const la = logs(a); w.removePlayer(b, true); w.socialTick(); assert.ok(la.some((t) => /Destinataria saiu/.test(t)), 'avisa quando o amigo sai');
  // correio para quem está offline (o servidor confere se o nome existe)
  w.nameExists = async (n) => (n.toLowerCase() === 'destinataria' ? 'Destinataria' : false);
  w.addItem(a, 'pocao_vida', 5, true); a.gold = 1000; const i = a.bp.findIndex((s) => s.k === 'pocao_vida'); const nPot = a.bp[i].n;
  w.handle(a, { t: 'mailSend', to: 'Destinataria', txt: 'Boa caçada!', gold: 300, items: [i] }); await new Promise((r) => setTimeout(r, 10));
  assert.equal(a.gold, 1000 - 300 - 15, 'moedas enviadas + custo'); assert.ok(!a.bp.some((s) => s.k === 'pocao_vida'), 'poções saíram da mochila');
  const c = w.meta.mail.destinataria[0]; assert.equal(c.from, 'Remetente'); assert.equal(c.gold, 300); assert.equal(c.items[0].k, 'pocao_vida'); assert.equal(c.items[0].n, nPot);
  w.handle(a, { t: 'mailSend', to: 'Ninguem Existe', txt: 'oi' }); await new Promise((r) => setTimeout(r, 10)); assert.ok(!w.meta.mail['ninguem existe']);
  // ela volta, recebe o aviso e pega a carta
  const b2 = player(w, 'Destinataria', { level: 20 }); b2.send = () => {}; const lb = logs(b2); w.socialTick();
  assert.ok(lb.some((t) => /1 carta nova/.test(t))); assert.ok(la.some((t) => /Destinataria entrou/.test(t)));
  const g0 = b2.gold, p0 = w.count(b2, 'pocao_vida'); w.handle(b2, { t: 'mailTake', id: c.id }); assert.equal(b2.gold, g0 + 300); assert.equal(w.count(b2, 'pocao_vida'), p0 + nPot);
  w.handle(b2, { t: 'mailDel', id: c.id }); assert.ok(!w.meta.mail.destinataria, 'carta apagada');
  w.meta = JSON.parse(JSON.stringify(w.meta));
  assert.deepEqual(w.friendNames(a), ['Destinataria'], 'amizades confirmadas persistem nos metadados do mundo');
});
test('Atlas: só regiões exploradas ganham teleporte e viagens de farm ligam a caça ao chegar', () => {
  const w = world();
  const p = player(w, 'Exploradora', { level: 50 });
  const city = RV.MAP_INDEX.vila_brasa;
  const farm = RV.MAP_INDEX.campos_aurora;
  const map = w.maps[farm];
  assert.equal(w.tpDest(p, farm), null);
  w.handle(p, { t: 'tp', map: farm });
  assert.equal(p.map, city);
  w.handle(p, { t: 'travel', v: 1, map: farm, purpose: 'farm' });
  assert.equal(p.autoHunt, false);
  w.changeMap(p, farm, ...w.findFree(farm, ...map.temple));
  w.handle(p, { t: 'travel', v: 0, arrived: true });
  assert.equal(p.autoHunt, true);
  assert.equal(w.tpDest(p, farm), null, 'primeira chegada não revela a região inteira');

  const sectors = new Set(p.scouting[map.id]);
  for (let y = 2; y < map.h && sectors.size < 3; y++) for (let x = 2; x < map.w && sectors.size < 3; x++) {
    const key = Math.floor(x / 8) + ':' + Math.floor(y / 8);
    if (sectors.has(key) || !w.free(farm, x, y, true)) continue;
    sectors.add(key); w.place(p, farm, x, y); w.explore(p);
  }
  assert.equal(w.serialize(p).explored[map.id], true);
  assert.equal(w.tpDest(p, farm), 'farm');
  w.changeMap(p, city, ...w.findFree(city, ...w.maps[city].temple));
  w.handle(p, { t: 'travel', v: 1, map: farm, purpose: 'quest' });
  w.handle(p, { t: 'tp', map: farm });
  assert.equal(p.map, farm);
  w.handle(p, { t: 'travel', v: 0, arrived: true });
  assert.equal(p.autoHunt, false, 'uma viagem de missão nunca ativa a caça');
  w.handle(p, { t: 'autohunt', v: true });
  assert.equal(p.autoHunt, true, 'o botão pode ativar a caça quando o destino também é uma área de caça');
});

test('evoluções das quatro vocações consomem materiais e suspendem a caça', () => {
  const w = world();
  const city = RV.MAP_INDEX.vila_brasa, farm = RV.MAP_INDEX.campos_aurora;
  for (const [voc, def] of Object.entries(RV.PROMOTIONS)) {
    const p = player(w, RV.VOCATIONS[voc].name, { voc, level: 29 });
    w.handle(p, { t: 'promotion', action: 'start' });
    assert.equal(p.quests.promotion, undefined);
    p.level = 30;
    w.changeMap(p, farm, ...w.findFree(farm, ...w.maps[farm].temple));
    w.handle(p, { t: 'autohunt', v: true });
    assert.equal(p.autoHunt, true);
    w.handle(p, { t: 'promotion', action: 'start' });
    assert.equal(p.autoHunt, false);
    w.handle(p, { t: 'autohunt', v: true });
    assert.equal(p.autoHunt, true);
    w.handle(p, { t: 'promotion', action: 'finish' });
    assert.equal(p.quests.promotion, 'active');
    for (const [key, count] of def.items) w.addItem(p, key, count, true);
    w.changeMap(p, city, ...w.findFree(city, ...w.maps[city].temple));
    assert.ok(w.maps[city].isPZ(p.x, p.y));
    const attr = p.attrs[def.attr];
    w.handle(p, { t: 'promotion', action: 'finish' });
    assert.equal(p.quests.promotion, 'done');
    assert.equal(p.attrs[def.attr], attr + 5);
    for (const [key] of def.items) assert.equal(w.count(p, key), 0);
    w.handle(p, { t: 'promotion', action: 'finish' });
    assert.equal(p.attrs[def.attr], attr + 5, 'a mesma promoção não pode ser repetida');
  }
});

test('cores legadas podem ser lidas sem alterar as estatísticas do equipamento', () => {
  const w = world();
  const p = player(w, 'Ritualista', { voc: 'ritualista', level: 50 });
  p.outfit.custom = true;
  assert.equal(RV.outfitDyes(p.outfit), 15);
  p.bp.push({ k: 'tunica_ritual', n: 1 });
  const armor = p.arm;
  w.handle(p, { t: 'useInv', i: p.bp.length - 1 });
  assert.equal(p.eq.body.k, 'tunica_ritual');
  assert.ok(p.arm > armor);
});
