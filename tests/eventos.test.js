// 1.72: aviso global, missões diárias, Fenda das Cinzas, Pacto em grupo, Mercador das Brumas e relíquias
const test = require('node:test');
const assert = require('node:assert/strict');
const { RV, world, player, put, clearMonsters } = require('./helpers');
const MIN = 60e3;
const pular = (w, ms) => { w._t += ms; w.step(100); w.step(1000); };
const matar = (w, id, p) => { const mi = RV.MAP_INDEX[id]; for (const e of [...w.ents.values()]) if (e.kind === 'mon' && e.map === mi && !e.dead) { e.splitChild = 1; w.damage(p, e, 1e9, 'holy', { pierce: 1 }); } };
const grupo = (w, a, b) => { w.handle(a, { t: 'pinvite', id: b.id }); w.handle(b, { t: 'paccept', id: a.id }); if (!a.party || a.party !== b.party) { const id = w.nextParty++; w.parties.set(id, { id, leader: a.id, members: new Set([a.id, b.id]), invites: new Map() }); a.party = b.party = id; } };
const banners = (p) => p.inbox.filter((o) => o.t === 'banner');

test('aviso global: aparece a cada 20 minutos e para na data marcada', () => {
  const w = world(), p = player(w, 'Leitor'); const conta = () => banners(p).filter((b) => b.title === 'Balanceamento').length;
  const ate = RV.CONFIG.noticeUntil; RV.CONFIG.noticeUntil = '';
  w.step(1000); pular(w, 19 * MIN); assert.equal(conta(), 0); pular(w, 2 * MIN); assert.equal(conta(), 1); pular(w, 20 * MIN); assert.equal(conta(), 2);
  RV.CONFIG.noticeUntil = '2020-01-01'; pular(w, 25 * MIN); assert.equal(conta(), 2); RV.CONFIG.noticeUntil = ate;
});

test('missões diárias: contam, pagam uma vez, renovam no dia seguinte e ficam salvas', () => {
  const w = world(), p = player(w, 'Diarista', { level: 60 }); const d = w.dailyOf(p), qs = RV.diarias(d, p.name);
  assert.deepEqual(qs.map((q) => q.id), ['caca', 'escalada', 'fenda', 'chefe', 'pacto']);
  const g = p.gold, xp = p.exp; w.dailyAdd(p, 'chefe'); assert.equal(p.gold, g); w.dailyAdd(p, 'chefe'); assert.ok(p.gold > g && p.exp > xp); const g2 = p.gold; w.dailyAdd(p, 'chefe', 5); assert.equal(p.gold, g2);
  assert.equal(w.serialize(p).quests.daily.done.chefe, 1);
  pular(w, 24 * 60 * MIN); assert.deepEqual(w.dailyOf(p).done, {});
  const novato = player(w, 'Novato', { level: 3 }); assert.deepEqual(RV.diarias(w.dailyOf(novato), 'Novato').map((q) => q.id), ['caca', 'chefe'], 'novato só recebe o que consegue fazer');
});

test('Escalada do Abismo: só conta o andar da vez', () => {
  const w = world(), p = player(w, 'Alpinista', { level: 60 }); const q = RV.diarias(w.dailyOf(p), p.name).find((x) => x.id === 'escalada');
  const mata = (n, k) => { const mi = RV.MAP_INDEX['abismo_' + n]; put(w, p, 'abismo_' + n, 20, 20); for (let i = 0; i < k; i++) w.onMonsterKill({ key: RV.MAPS[mi].mons[0][0], map: mi }, new Set([p])); };
  mata(q.base + 1, 5); assert.equal(w.dailyOf(p).p.escalada | 0, 0); mata(q.base, 65); assert.equal(w.dailyOf(p).p.escalada, 60); mata(q.base + 1, 60); mata(q.base + 2, 60); assert.equal(w.dailyOf(p).done.escalada, 1);
});

test('Fenda das Cinzas: abre na hora, cinco andares, prêmio, limite diário e volta ao lugar de antes', () => {
  const w = world(), p = player(w, 'Fendeiro', { level: 40 }); put(w, p, 'campos_aurora', 20, 20); const antes = [p.map, p.x, p.y];
  w.step(1000); assert.equal(w.fendaJoin(p), false, 'fechada'); w.fendaOpen(w.now); assert.ok(banners(p).some((b) => /se abriu/.test(b.text)));
  assert.equal(w.fendaJoin(p), true); assert.equal(RV.MAPS[p.map].id, 'fenda_1'); const gold = p.gold; pular(w, 21e3);
  for (let a = 1; a <= 5; a++) { const run = w.runs.fenda_1; assert.equal(run.andar, a); assert.ok(w.evMobs('fenda_1') >= 9, 'criaturas no andar ' + a);
    if (a === 5) assert.ok([...w.ents.values()].some((e) => e.key === 'senhor_fenda_1')); p.hp = p.maxHp; matar(w, 'fenda_1', p); w.step(1000); w.step(1000); if (a < 5) for (let i = 0; i < 6; i++) w.step(1000); }
  assert.ok(p.gold > gold); assert.equal(w.dailyOf(p).done.fenda, 1); assert.equal(p.stats.fendas, 1);
  for (let i = 0; i < 30 && w.runs.fenda_1; i++) w.step(1000); /* mede ao voltar: depois a mira automática o leva atrás de um bicho */ assert.equal(p.map, antes[0]); assert.ok(Math.abs(p.x - antes[1]) <= 3 && Math.abs(p.y - antes[2]) <= 3); assert.equal(w.runs.fenda_1, undefined);
  w.dailyOf(p).ent.fenda = RV.CONFIG.fendaDaily; w.fendaOpen(w.now); assert.equal(w.fendaJoin(p), false, 'limite por dia');
});

test('Fenda: cair não custa nada, na terceira queda sai; o tempo encerra; faixas de nível', () => {
  const w = world(), p = player(w, 'Azarado', { level: 120 }); w.step(1000); w.fendaOpen(w.now); w.fendaJoin(p); assert.equal(RV.MAPS[p.map].id, 'fenda_3');
  const xp = p.exp, n = p.bp.length; w.playerDeath(p, null); assert.equal(RV.MAPS[p.map].id, 'fenda_3'); w.playerDeath(p, null); w.playerDeath(p, null); assert.notEqual(RV.MAPS[p.map].id, 'fenda_3'); assert.equal(p.exp, xp); assert.equal(p.bp.length, n); assert.equal(w.fendaJoin(p), false, 'caiu três vezes');
  const q = player(w, 'Lento', { level: 60 }); w.fendaOpen(w.now); w.fendaJoin(q); pular(w, 13 * MIN); for (let i = 0; i < 12; i++) w.step(1000); assert.notEqual(RV.MAPS[q.map].id, 'fenda_2'); assert.equal(w.evMobs('fenda_2'), 0, 'arena limpa');
  assert.equal(RV.fendaPara(10), null); assert.equal(RV.fendaPara(5000).id, 'fenda_4');
});

test('Pacto: sozinho não abre; dois precisam pisar nos selos juntos; chefe e prêmio', () => {
  const w = world(), a = player(w, 'Ana', { level: 50 }), b = player(w, 'Bento', { level: 45, voc: 'ritualista' }), c = player(w, 'Fora', { level: 50 }); w.step(1000);
  assert.equal(w.pactoOpen(a, 'pacto_1'), false); grupo(w, a, b); assert.equal(w.pactoOpen(b, 'pacto_1'), false, 'só o líder abre'); assert.equal(w.pactoOpen(a, 'pacto_1'), true); assert.ok(b.inbox.some((o) => o.t === 'evAsk'));
  for (let i = 0; i < 20; i++) w.step(1000); assert.equal(w.runs.pacto_1a.fase, 'espera', 'um só não começa'); assert.equal(w.pactoOpen(c, 'pacto_1'), false);
  assert.equal(w.pactoOpen(b, 'pacto_1'), true); assert.equal(a.map, b.map); for (let i = 0; i < 18; i++) { a.hp = a.maxHp; b.hp = b.maxHp; w.step(1000); } const run = w.runs.pacto_1a; assert.equal(run.fase, 'ondas');
  for (let o = 0; o < 3; o++) { matar(w, 'pacto_1a', a); w.step(1000); w.step(1000); } assert.equal(run.fase, 'selos');
  const [s1, s2] = w.maps[a.map].selos; clearMonsters(w, a.map); w.place(a, a.map, ...s1); for (let i = 0; i < 8; i++) { a.hp = a.maxHp; b.hp = b.maxHp; w.step(1000); } assert.equal(run.fase, 'selos', 'um selo só não basta');
  w.place(b, b.map, ...s2); for (let i = 0; i < 8 && run.fase === 'selos'; i++) { a.hp = a.maxHp; b.hp = b.maxHp; clearMonsters(w, a.map); w.step(1000); } assert.equal(run.fase, 'chefe');
  const g = b.gold; matar(w, 'pacto_1a', a); w.step(1000); w.step(1000); assert.ok(b.gold > g); assert.equal(w.dailyOf(b).done.pacto, 1); assert.equal(a.stats.pactos, 1);
  for (let i = 0; i < 28; i++) w.step(1000); assert.ok(!RV.MAPS[a.map].evento); assert.deepEqual(w.runs, {});
});

test('Mercador das Brumas: alerta mundial na cidade, peça única com raridade e preço, vai embora', () => {
  const w = world(), p = player(w, 'Comprador', { level: 200 }), q = player(w, 'Longe'); w.step(1000); const e = w.mercCome(w.now, 'porto_salgado');
  assert.ok(banners(q).some((b) => /Porto Salgado/.test(b.text))); assert.ok(e.stock.length >= 10);
  put(w, p, 'porto_salgado', e.x + 1, e.y); w.handle(p, { t: 'say', text: 'oi' }); w.npcHear(p, 'oi'); w.npcHear(p, 'trocar'); const loja = p.inbox.filter((o) => o.t === 'shop').pop(); assert.ok(loja.raro);
  const s = e.stock.find((x) => RV.ITEMS[x.k].relic); p.gold = s.price - 1; w.buy(p, s.k, 1); assert.equal(w.count(p, s.k), 0); p.gold = s.price * 5; w.buy(p, s.k, 5); assert.equal(w.count(p, s.k), 1); assert.equal(p.gold, s.price * 4); assert.equal(p.bp.find((x) => x.k === s.k).r, s.r); w.buy(p, s.k, 1); assert.equal(w.count(p, s.k), 1, 'peça única');
  pular(w, 31 * MIN); assert.equal(w.merc, null); assert.ok(![...w.ents.values()].some((x) => x.key === 'mercador')); const antes = banners(q).length;
  pular(w, 95 * MIN); assert.ok(w.merc); assert.notEqual(RV.MAPS[w.merc.map].kind, 'town', 'depois da cidade, um lugar fora dela'); assert.ok(!banners(q).slice(antes).some((b) => /Mercador/.test(b.title)));
  pular(w, 121 * MIN); assert.ok(w.merc.cidade); assert.ok(banners(q).slice(antes).some((b) => /Mercador/.test(b.title)));
});

test('Mercador das Brumas: nunca chega colado noutro NPC, em nenhuma cidade', () => {
  const w = world(); w.step(1000); for (const d of RV.MAPS.filter((x) => x.kind === 'town')) for (let i = 0; i < 25; i++) { const e = w.mercCome(w.now, d.id); assert.ok([...w.ents.values()].every((x) => x.kind !== 'npc' || x === e || x.map !== e.map || Math.max(Math.abs(x.x - e.x), Math.abs(x.y - e.y)) >= 4), d.id); }
});

test('relíquias: 20 por vocação, só a vocação usa, raras fora das lojas comuns', () => {
  const rel = Object.keys(RV.ITEMS).filter((k) => RV.ITEMS[k].relic); for (const v of Object.keys(RV.VOCATIONS)) { const l = rel.filter((k) => RV.ITEMS[k].voc[0] === v); assert.equal(l.length, 20, v); assert.ok(new Set(l.map((k) => RV.ITEMS[k].slot)).size >= 8, v + ' cobre todos os lugares'); }
  const lojas = new Set(Object.values(RV.NPCS).flatMap((n) => (n.shop ? n.shop.buy : []))); for (const k of rel) assert.equal(lojas.has(k), !RV.RELIQUIAS.includes(k), k);
  for (const k of rel) if (RV.ITEMS[k].buy) assert.ok(RV.ITEMS[k].sell < RV.ITEMS[k].buy, k);
});

test('quem salvou antes da 1.72 num andar fundo volta ao mesmo andar; quem saiu no evento volta para casa', () => {
  const w = world(), p = player(w, 'Fundo', { level: 300 }); RV.abismoAte(60); w.ensureMap(RV.MAP_INDEX.abismo_55); w.changeMap(p, RV.MAP_INDEX.abismo_55, 20, 20); const s = w.serialize(p); assert.equal(s.mapId, 'abismo_55');
  const velho = Object.assign({}, s, { map: s.map - RV.MAP_SHIFT.by }); delete velho.mapId; assert.equal(RV.mapaDoSave(velho), RV.MAP_INDEX.abismo_55); assert.equal(RV.mapaDoSave({ map: 5 }), 5);
  w.fendaOpen(w.now); w.fendaJoin(p); const e = w.serialize(p); w.removePlayer(p, true); const v = w.addPlayer(e, () => {}); assert.equal(RV.MAPS[v.map].kind, 'town');
});

test('duelo: teto por golpe e cura reduzida; armadura e arma pesam', () => {
  const w = world(), a = player(w, 'Forte', { level: 200 }), b = player(w, 'Alvo', { level: 200, voc: 'arcanista' }); put(w, a, 'bosque_sussurrante', 20, 20); w.changeMap(b, a.map, ...w.findFree(a.map, a.x + 1, a.y));
  b.hp = b.maxHp; const d = w.damage(a, b, 1e6, 'holy'); assert.ok(d <= Math.ceil(b.maxHp * RV.pvpCap(b)) && d > 0); b.hp = 1; w.heal(b, 1e6); assert.ok(b.hp <= 1 + b.maxHp * RV.CONFIG.pvpHealCap);
  w._t += 11e3; w.now = w._t; w.heal(b, 1e6); assert.equal(b.hp, b.maxHp);
  const p = player(w, 'Armado', { level: 100 }); p.eq.rhand = { k: 'espada_curta', n: 1 }; const fraco = RV.weaponPower(p); p.eq.rhand = { k: 'montante_aurora', n: 1 }; const forte = RV.weaponPower(p); p.eq.rhand.r = 4; assert.ok(forte > fraco && RV.weaponPower(p) > forte);
});

test('caça automática usa a poção suprema quando o nível permite', () => {
  for (const [level, usa] of [[100, true], [50, false]]) { const w = world(), p = player(w, 'Caca' + level, { level }); put(w, p, 'bosque_sussurrante', 20, 20); clearMonsters(w, p.map); p.bp = [{ k: 'pocao_vida_suprema', n: 5 }]; p.autoHunt = true; p.hp = Math.floor(p.maxHp * 0.2); p.mp = 0; for (let i = 0; i < 10; i++) w.step(300); assert.equal((p.bp[0]?.n ?? 0) < 5, usa, 'nível ' + level); }
});

test('1.73: teto do duelo muda com o nível; reflexo e curandeiro têm limite', () => {
  assert.equal(RV.pvpCap({ voc: 'batedor', level: 10 }), 0.2); assert.equal(RV.pvpCap({ voc: 'batedor', level: 500 }), 0.125); const meio = RV.pvpCap({ voc: 'batedor', level: 40 }); assert.ok(meio < 0.2 && meio > 0.16);
  const w = world(), p = player(w, 'Espelho', { level: 200 }); put(w, p, 'fenda_4', 20, 20); const k = RV.BESTIARIO.find((x) => RV.MONSTERS[x].reflect && RV.MONSTERS[x].boss), b = w.spawnMonster(p.map, { m: k, x: 20, y: 17, summon: 1 }); b.hp = b.maxHp = 1e9;
  p.arm = 0; p.hp = p.maxHp; for (let i = 0; i < 5; i++) w.damage(p, b, 1e6, 'phys'); assert.ok(p.maxHp - p.hp > 0 && p.maxHp - p.hp <= Math.ceil(p.maxHp * RV.CONFIG.reflectCap), 'uma vez por segundo, com limite');
  const c = w.spawnMonster(p.map, { m: RV.BESTIARIO.find((x) => RV.MONSTERS[x].healer), x: 21, y: 16, summon: 1 }); b.hp = b.maxHp / 2; const h = b.hp; b.nextTr = c.nextTr = 1e15; p.hp = p.maxHp; for (let i = 0; i < 3; i++) { w.now += 100; w.monsterThink(c); } assert.ok(b.hp - h <= b.maxHp * 0.01, 'chefe quase não é curado por ajudante');
});

test('1.73: a Fenda acompanha o nível de quem entra', () => {
  const vida = (level) => { const w = world(), p = player(w, 'F' + level, { level }); w.step(1000); w.fendaOpen(w.now); w.fendaJoin(p); pular(w, 21e3); const id = RV.MAPS[p.map].id; for (let i = 0; i < 4; i++) { w.evClear(id); p.hp = p.maxHp; for (let j = 0; j < 7; j++) w.step(1000); } return [...w.ents.values()].find((e) => e.key === 'senhor_fenda_1'); };
  const a = vida(15), b = vida(45); assert.ok(a && b && a.maxHp * 2 < b.maxHp && a.forca < b.forca);
});
