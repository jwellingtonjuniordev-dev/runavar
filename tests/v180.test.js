// 1.80: painel de gestão, conjunto divino, convite e o Covil de Fenrir
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs'), path = require('path'), os = require('os');
const { RV, world, player, put, clearMonsters } = require('./helpers');
const { start } = require('../server/server.js');
const VOCS = Object.keys(RV.VOCATIONS), F = RV.FENRIR;
test.afterEach(() => { RV.ADM = RV.ADM_PADRAO(); });
const grupo = (w, ps) => { const id = w.nextParty++; w.parties.set(id, { id, leader: ps[0].id, members: new Set(ps.map((p) => p.id)), invites: new Map() }); ps.forEach((p) => { p.party = id; }); };
const erro = (p) => (p.inbox.filter((m) => m.t === 'evErr').pop() || {}).text || '';
const luta = (lvs, vocs = VOCS) => {
  const w = world(), ps = lvs.map((level, i) => player(w, ['Ana', 'Bia', 'Caio', 'Davi'][i], { level, voc: vocs[i % 4] })); w.step(1000); if (ps.length > 1) grupo(w, ps); w.addItem(ps[0], 'convite_fenrir', 1, true);
  ps.forEach((p) => assert.equal(w.fenrirOpen(p), true, erro(p))); const run = Object.values(w.runs)[0], t = (n) => { for (let i = 0; i < n; i++) { ps.forEach((p) => { p.hp = p.maxHp; }); w.step(1000); } }; for (let i = 0; i < 40 && run.fase === 'espera'; i++) t(1);
  return { w, ps, run, t, chefe: () => w.ents.get(run.chefe), mata() { w.damage(ps[0], w.ents.get(run.chefe), 1e9, 'holy', { pierce: 1 }); t(2); } };
};

test('conjunto divino: cinco peças por vocação e nenhuma outra fonte no jogo', () => {
  const todas = VOCS.flatMap((v) => RV.DIVINOS[v]); assert.equal(todas.length, 20); const s = new Set(todas);
  for (const v of VOCS) { assert.deepEqual(RV.DIVINOS[v].map((k) => RV.ITEMS[k].slot).sort(), ['body', 'feet', 'head', 'legs', 'rhand']); assert.ok(RV.DIVINOS[v].every((k) => RV.canUse(v, k) && RV.ITEMS[k].preso && !RV.ITEMS[k].sell && !RV.ITEMS[k].buy)); }
  const extras = ['convite_fenrir', 'pelo_luar', 'garra_gelida', 'lagrima_palida', 'elo_corrente']; [...extras].forEach((k) => s.add(k));
  for (const [k, m] of Object.entries(RV.MONSTERS)) assert.ok((m.loot || []).every(([i]) => !s.has(i)), k);
  for (const [k, n] of Object.entries(RV.NPCS)) assert.ok(!(n.shop && [...n.shop.buy, ...n.shop.sell].some((i) => s.has(i))), k);
  assert.ok(RV.RECIPES.every((r) => !RV.ITEMS[r.k].divino)); assert.ok(RV.RELIQUIAS.every((k) => !s.has(k))); assert.ok(RV.SIDEQUESTS.every((q) => ![(q.item || [])[0], ...Object.values(q.itemBy || {})].some((k) => RV.ITEMS[k] && RV.ITEMS[k].divino)));
  for (let i = 0; i < 40; i++) assert.ok(RV.mercStock().every((x) => !s.has(x.k)));
});
test('conjunto divino: bônus com 3 e 5 peças, a partir do nível 80', () => {
  for (const v of VOCS) { const w = world(), p = player(w, 'Deus', { level: 80, voc: v }), set = RV.QUEST_SETS['divino_' + v]; p.eq = {}; w.recalc(p); const h = p.maxHp, m = p.maxMp; RV.DIVINOS[v].forEach((k, i) => { p.eq[RV.ITEMS[k].slot] = { k, n: 1 }; w.recalc(p); const x = i === 4 ? 2 : i >= 2 ? 1 : 0; assert.equal(p.maxHp, h + set.hp * x); assert.equal(p.maxMp, m + set.mp * x); }); }
});
test('peças divinas não caem na morte, nem vão ao chão, ao Mercado, ao Correio ou à troca', () => {
  const w = world(), k = RV.DIVINOS.guardiao[4], p = player(w, 'Dono', { level: 90, voc: 'guardiao' }), q = player(w, 'Outro', { level: 90 }); w.step(1000);
  p.bp = [{ k, n: 1, r: 4 }, { k: 'convite_fenrir', n: 2 }]; w.handle(p, { t: 'drop', i: 0, n: 1 }); assert.equal(w.count(p, k), 1);
  w.marketSell(p, 0, 1, 10); assert.equal(w.count(p, k), 1); assert.equal(((w.meta || {}).market || []).length, 0);
  w.mailSend(p, { to: 'Outro', txt: 'oi', items: [0], gold: 0 }); assert.equal(w.count(p, k), 1);
  w.trades = w.trades || new Map(); const tr = { a: p.id, b: q.id, off: { [p.id]: { items: [], gold: 0 }, [q.id]: { items: [], gold: 0 } }, ok: {} }; w.tradeOf = () => tr; w.tradeSync = () => {}; w.tradeOffer(p, { add: 0 }); assert.equal(tr.off[p.id].items.length, 0); delete w.tradeOf; delete w.tradeSync;
  p.eq.rhand = { k, n: 1, r: 3 }; p.redUntil = w.now + 1e9; put(w, p, 'ermos_cinza', 30, 30); p.hp = 0; w.playerDeath(p, null); assert.equal([...p.bp, ...Object.values(p.eq)].filter((i) => i.k === k).length, 2); assert.equal(w.count(p, 'convite_fenrir'), 2);
});
test('A Corrente Partida: entrega os materiais, forja o convite e volta no dia seguinte', () => {
  const w = world(), p = player(w, 'Ferro', { level: 80 }), q = RV.SIDEQUESTS.find((x) => x.id === 'corrente_partida'); w.step(1000); const npc = [...w.ents.values()].find((e) => e.key === 'borin' && RV.MAPS[e.map].id === 'vila_brasa');
  const faz = () => { w.changeMap(p, npc.map, ...w.findFree(npc.map, npc.x + 1, npc.y)); w.sideTalk(p, npc, 'aceitar ' + q.id); if ((w.sideState(p)[q.id] || {}).s !== 1) return false; for (const e of q.steps) if (e.t === 'kill') { const a = p.map; p.map = RV.MAP_INDEX[e.map]; for (let i = 0; i < e.n; i++) w.sideKill(p, e.m); p.map = a; } w.sideTalk(p, npc, 'entregar ' + q.id); return true; };
  for (const e of q.steps) if (e.m) { const m = RV.MAPS[RV.MAP_INDEX[e.map]]; assert.ok(RV.MAP_LEVEL[e.map] <= 80 && m.mons.some(([k]) => k === e.m), e.m); }
  assert.ok(faz()); const r = RV.RECIPES.find((x) => x.k === 'convite_fenrir'); for (const [k, n] of r.need) assert.equal(w.count(p, k), n, k); assert.equal(r.lvl, 0);
  w.nearAnvil = () => true; p.gold = r.gold; w.doCraft(p, 'convite_fenrir'); assert.equal(w.count(p, 'convite_fenrir'), 1); assert.equal(w.count(p, 'elo_corrente'), 0);
  assert.equal(faz(), false, 'mesmo dia'); assert.equal(w.count(p, 'elo_corrente'), 0, 'só uma vez por dia'); w._t = (w._t || w.now) + 864e5; w.now = w._t; assert.ok(faz()); assert.equal(w.count(p, 'elo_corrente'), 1);
});
test('Covil de Fenrir: quem pode entrar', () => {
  const w = world(), so = (n, level) => { const p = player(w, n, { level }); w.addItem(p, 'convite_fenrir', 1, true); return p; }; w.step(1000);
  const a = so('Fraco', 199); assert.equal(w.fenrirOpen(a), false); assert.match(erro(a), /200/); const b = so('Forte', 200); assert.equal(w.fenrirOpen(b), true); const c = player(w, 'Vazio', { level: 300 }); assert.equal(w.fenrirOpen(c), false); assert.match(erro(c), /Convite/);
  const d = so('Lider', 90), e = player(w, 'Novato', { level: 79 }), f = player(w, 'Junto', { level: 80 }); grupo(w, [d, e, f]); assert.equal(w.fenrirOpen(f), false, 'só o líder abre'); assert.equal(w.fenrirOpen(d), true); assert.equal(w.fenrirOpen(e), false, 'abaixo de 80'); assert.equal(w.fenrirOpen(f), true);
  assert.equal(w.count(d, 'convite_fenrir'), 1, 'o convite só é gasto quando a luta começa'); for (let i = 0; i < 25; i++) w.step(1000); assert.equal(w.count(d, 'convite_fenrir'), 0);
});
test('Covil de Fenrir: grupo que não chega não perde o convite', () => {
  const w = world(), a = player(w, 'Ana', { level: 90 }), b = player(w, 'Bia', { level: 90 }); w.step(1000); grupo(w, [a, b]); w.addItem(a, 'convite_fenrir', 1, true); assert.ok(w.fenrirOpen(a)); for (let i = 0; i < 250; i++) w.step(1000); assert.equal(w.count(a, 'convite_fenrir'), 1); assert.ok(!RV.MAPS[a.map].evento); assert.equal(Object.keys(w.runs).length, 0);
});
test('Covil de Fenrir: a força segue o grupo, de 80 a 200, e sozinho é 200', () => {
  assert.equal(RV.fenrirForca([80, 80], false), 80); assert.equal(RV.fenrirForca([100, 160], false), 130); assert.equal(RV.fenrirForca([400, 400], false), 200); assert.equal(RV.fenrirForca([300], true), 200);
  const o = luta([80, 80]), s = luta([200]); assert.equal(o.run.L, 80); assert.equal(s.run.L, 200); assert.ok(o.chefe().maxHp < s.chefe().maxHp && o.chefe().forca < s.chefe().forca);
  for (const f of [0.7, 0.45, 0.2]) { s.chefe().hp = s.chefe().maxHp * f; s.t(1); } assert.equal(s.run.uivos, 3); assert.ok([...s.w.ents.values()].some((e) => e.key === 'cria_fenrir'));
});
test('Fenrir entrega uma peça a cada herói do grupo, da vocação dele, sem repetir até fechar o conjunto', () => {
  const o = luta([80, 80, 80, 80]); o.mata(); assert.ok(o.run.fim); for (const p of o.ps) { const d = p.bp.filter((i) => RV.ITEMS[i.k].divino); assert.equal(d.length, 1, p.voc); assert.ok(RV.DIVINOS[p.voc].includes(d[0].k)); assert.equal(RV.rarIdx(d[0].r), 2); } o.t(35); assert.ok(o.ps.every((p) => !RV.MAPS[p.map].evento), 'saíram');
  const s = luta([200], ['ritualista']); s.mata(); const p = s.ps[0]; assert.equal(RV.divinosQueTem(p), 1); for (let i = 0; i < 4; i++) s.w.divinoPremio(p, 200); assert.equal(RV.divinosQueTem(p), 5); const n = p.bp.length, g = p.gold; assert.deepEqual(s.w.divinoPremio(p, 200), []); assert.ok(p.gold > g && p.bp.length <= n + 1);
  RV.ADM.pecas = 5; const q = player(s.w, 'Nova', { level: 200, voc: 'arcanista' }); s.w.divinoPremio(q, 80); assert.equal(RV.divinosQueTem(q), 5); assert.equal(s.w.divinoPremio(q, 200).length, 5, 'a força maior melhora a raridade');
});
test('ajustes do administrador: valem na conta da experiência e das quedas, são validados e ficam salvos', () => {
  const w = world(), id = 'bosque_sussurrante', mi = RV.MAP_INDEX[id], b0 = RV.mapXpBonus(mi); assert.ok(w.admSet({ maps: [id], mult: 3 })); assert.ok(Math.abs(RV.mapXpBonus(mi) / b0 - 3) < 1e-9);
  assert.equal(w.admSet({ maps: [id], mult: 'x' }), false); assert.equal(w.admSet({ item: 'constructor', mult: 2 }), false); assert.ok(w.admSet({ maps: ['constructor', 'fenda_1'], mult: 5 })); assert.deepEqual(Object.keys(RV.ADM.xp), [id]);
  assert.ok(w.admSet({ raro: 1e9, sorte: 5, pecas: 3 })); assert.equal(RV.ADM.raro, 50); assert.equal(RV.admDrop('espada_longa', 0.01), 0.5); assert.equal(RV.admDrop('pele_lobo', 0.4), 0.4); assert.equal(RV.admDrop('espada_longa', 0.9), 1);
  const salvo = JSON.parse(JSON.stringify(w.meta)); RV.ADM = RV.ADM_PADRAO(); const w2 = world(); w2.meta = salvo; w2.admLoad(); assert.equal(RV.ADM.xp[id], 3); assert.equal(RV.ADM.pecas, 3); w2.admSet({ maps: [id], mult: 1 }); assert.deepEqual(RV.ADM.xp, {});
});
test('painel de gestão no servidor: token, itens dentro e fora do jogo, personagem novo e histórico', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'rv180-')), srv = start({ port: 0, host: '127.0.0.1', dataDir: dir, quiet: true, config: { adminToken: 'token-de-teste-180', backups: false, registerPerHour: 50 } });
  try {
    const { port } = await srv.ready, u = `http://127.0.0.1:${port}/api/`, H = { 'content-type': 'application/json', 'x-admin-token': 'token-de-teste-180' }, post = async (a, b, h = H) => { const r = await fetch(u + 'admin/' + a, { method: 'POST', headers: h, body: JSON.stringify(b) }); return [r.status, await r.json()]; }, get = async (a) => (await fetch(u + 'admin/' + a, { headers: H })).json();
    for (const a of ['xp', 'quedas', 'queda-item', 'dar-item', 'personagem']) assert.equal((await post(a, {}, { 'content-type': 'application/json' }))[0], 401, a);
    const reg = await fetch(u + 'register', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ acc: 'Contateste', name: 'Heroina', pass: 'segredo123', voc: 'batedor', email: 'a@example.com' }) }); assert.equal(reg.status, 201);
    const g = await get('gestao'); assert.ok(g.mapas.length > 40 && g.mapas.every((m) => m.caca)); assert.ok(g.itens.some((i) => i.k === 'divino_batedor_weapon'));
    assert.equal((await post('xp', { maps: [], mult: 2 }))[0], 400); assert.equal((await post('xp', { maps: ['campos_aurora', 'bosque_sussurrante'], mult: 2 }))[0], 200); assert.equal(RV.ADM.xp.campos_aurora, 2);
    assert.equal((await post('quedas', { raro: 3, sorte: 2, pecas: 2 }))[0], 200); assert.equal((await post('queda-item', { k: 'fragmento_abissal', mult: 4 }))[0], 200); assert.equal(RV.ADM.itens.fragmento_abissal, 4);
    assert.equal((await post('dar-item', { name: 'Ninguem', k: 'pao', n: 1 }))[0], 404); assert.equal((await post('dar-item', { name: 'Heroina', k: 'constructor', n: 1 }))[0], 400); assert.equal((await post('dar-item', { name: 'Heroina', k: 'pao', n: 5000 }))[0], 400);
    const [st, d] = await post('dar-item', { name: 'heroina', k: 'arco_longo', n: 2, r: 4, up: 3 }); assert.equal(st, 200, JSON.stringify(d)); const f = JSON.parse(fs.readFileSync(fs.readdirSync(dir, { recursive: true }).map((x) => path.join(dir, x)).find((x) => /heroina[^/]*\.json$/i.test(x) && !/acc|conta/i.test(path.dirname(x).slice(dir.length))), 'utf8')); assert.equal(f.bp.filter((i) => i.k === 'arco_longo').reduce((a, i) => a + i.n, 0), 2); assert.equal(f.bp.find((i) => i.k === 'arco_longo').r, 34);
    const on = srv.world.addPlayer ? srv.world.findOnline('Heroina') : null; assert.ok(!on);
    const c = await get('contas?q=conta'); assert.deepEqual(c.contas, [{ acc: 'Contateste', chars: ['Heroina'] }]);
    assert.equal((await post('personagem', { acc: 'Naoexiste', name: 'Abelha', voc: 'arcanista' }))[0], 404); assert.equal((await post('personagem', { acc: 'Contateste', name: 'Heroina', voc: 'arcanista' }))[0], 400); assert.equal((await post('personagem', { acc: 'Contateste', name: 'Abelha', voc: 'constructor' }))[0], 400);
    const [s2, p2] = await post('personagem', { acc: 'contateste', name: 'Abelha', voc: 'arcanista', sex: 'f', level: 85 }); assert.equal(s2, 200, JSON.stringify(p2)); assert.deepEqual((await get('contas?q=conta')).contas[0].chars, ['Heroina', 'Abelha']);
    const ws = new WebSocket(`ws://127.0.0.1:${port}/ws`), ms = []; ws.onmessage = (e) => ms.push(JSON.parse(e.data)); await new Promise((r) => { ws.onopen = r; }); const espera = async (fn) => { for (let i = 0; i < 100; i++) { const x = ms.find(fn); if (x) return x; await new Promise((r) => setTimeout(r, 30)); } throw new Error('sem resposta: ' + ms.map((m) => m.t + ' ' + (m.msg || ''))); };
    ws.send(JSON.stringify({ t: 'login', acc: 'Contateste', pass: 'segredo123' })); await espera((m) => m.t === 'chars'); ws.send(JSON.stringify({ t: 'play', name: 'Abelha' })); const wel = await espera((m) => m.t === 'welcome'); assert.equal(wel.adm.raro, 3); const p = srv.world.findOnline('Abelha'); assert.equal(p.level, 85); assert.ok(p.hp > 0 && p.hp <= p.maxHp);
    assert.equal((await post('dar-item', { name: 'Abelha', k: 'pocao_vida', n: 50 }))[0], 200); assert.ok(srv.world.count(p, 'pocao_vida') >= 50); await espera((m) => m.t === 'banner'); await post('quedas', { raro: 1, sorte: 1, pecas: 1 }); assert.equal((await espera((m) => m.t === 'adm')).adm.raro, 1); ws.close();
    assert.ok((await get('gestao')).hist.length >= 6);
  } finally { await srv.close(); fs.rmSync(dir, { recursive: true, force: true }); }
});
