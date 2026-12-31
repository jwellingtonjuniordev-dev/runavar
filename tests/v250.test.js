// 2.5: ajustes do segundo plano (baú, chefes, reinício, aviso no telefone), arco que volta e lanças novas
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('fs'), os = require('os'), path = require('path');
const { RV, world, player, clearMonsters, openSpot } = require('./helpers.js');
const cena = (mapa = 'bosque_sussurrante', opts = {}) => { const w = world(), salvos = []; w.onSave = (s) => salvos.push(s); const p = player(w, 'Viajante', { voc: 'batedor', level: 80, ...opts }); p.acc = 'conta1'; const mi = RV.MAP_INDEX[mapa], [x, y] = openSpot(w, mapa); clearMonsters(w, mi); w.changeMap(p, mi, x, y); return { w, p, mi, salvos }; };
test('mochila sem espaço em segundo plano: vai para o baú e a caça continua; só para com o baú cheio', () => {
  const { w, p, salvos } = cena(); w.handle(p, { t: 'autohunt', v: true }); w.removePlayer(p); w.overflow(p, [{ k: 'cota_malha', n: 1 }]); w.run(1500);
  assert.ok(w.players.has(p.id)); assert.equal(p.depot.find((s) => s.k === 'cota_malha').n, 1); assert.equal((p.overflow || []).length, 0); assert.equal(w.resumoFundo(p).bau, 1);
  while (p.depot.length < RV.depotCap()) p.depot.push({ k: 'faca', n: 1, r: p.depot.length + 100 }); w.overflow(p, [{ k: 'espada_longa', n: 1 }]); w.run(1500); assert.ok(!w.players.has(p.id)); const s = salvos.at(-1); assert.equal(s.resumo.motivo, 'mochila'); assert.equal(s.overflow[0].k, 'espada_longa', 'nada se perde');
});
test('chefe e herói em segundo plano se ignoram; com alguém no comando tudo segue igual', () => {
  const { w, p, mi } = cena('caldeirao'); const b = w.spawnMonster(mi, { m: 'boss_vorrak', x: p.x + 1, y: p.y }); w.handle(p, { t: 'autohunt', v: true }); w.removePlayer(p); const v = b.hp, h = p.hp; w.run(15000); assert.equal(b.hp, v); assert.equal(b.target | 0, 0); assert.ok(p.hp >= h); assert.notEqual(p.target, b.id); assert.equal(w.damage(p, b, 500, 'fire'), 0);
  w.reattach(p, () => {}); p.maxHp = p.hp = 1e7; w.place(p, mi, ...w.findFree(mi, b.x + 1, b.y)); w.handle(p, { t: 'attack', id: b.id });
  let dano = 0; const bate = w.damage; w.damage = function (src, t, ...r) { const d = bate.call(this, src, t, ...r); if (src === p && t === b) dano += d; return d; }; // soma o dano: o chefe pode recuperar a vida antes da conferência
  w.run(12000); assert.ok(dano > 0); assert.ok(p.dmgBy.has(-1) || b.target === p.id, 'o chefe reage');
});
test('o arco volta quando há 20 flechas de novo; menos que isso ou escolha do jogador não mexe', () => {
  const { w, p } = cena(); p.eq.rhand = { k: 'arco_lunar', n: 1, r: 3 }; delete p.eq.ammo; p.bp = [{ k: 'lanca_mares', n: 1 }, { k: 'lanca', n: 1, r: 1 }, { k: 'arco', n: 1 }]; w.semFlechas(p); assert.equal(p.eq.rhand.k, 'lanca_mares');
  w.addItem(p, 'flecha', 19); w.run(1500); assert.equal(p.eq.rhand.k, 'lanca_mares'); const s = JSON.parse(JSON.stringify(w.serialize(p))); assert.deepEqual(s.arcoGuardado, { k: 'arco_lunar', r: 3 });
  w.addItem(p, 'flecha', 1); w.run(1500); assert.deepEqual([p.eq.rhand.k, p.eq.rhand.r, p.eq.ammo.n], ['arco_lunar', 3, 20]); assert.ok(p.bp.some((i) => i.k === 'lanca_mares')); assert.equal(p.arcoGuardado, null);
  delete p.eq.ammo; w.semFlechas(p); w.handle(p, { t: 'useInv', i: p.bp.findIndex((i) => i.k === 'arco') }); w.run(1500); w.addItem(p, 'flecha', 50); w.run(1500); assert.equal(p.eq.rhand.k, 'arco', 'o jogador escolheu');
});
test('lanças: progressão, desenho, só do Batedor e abaixo de um arco do mesmo nível', () => {
  const L = ['lanca', 'lanca_ferro', 'lanca_mares', 'lanca_obsidiana', 'lanca_cinza'], esc = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'assets', 'dcss', 'escolhas.json'), 'utf8')); let a = 0, n = -1;
  const its = Object.values(RV.ITEMS); for (const k of L) { const i = RV.ITEMS[k], lv = i.lvl || 1; assert.ok(i.atk > a && lv > n, k); a = i.atk; n = lv; assert.deepEqual(i.voc, ['batedor']); assert.ok(esc.itens[k] && esc.boneco.item[k], k);
    if (k !== 'lanca') { const ate = (f) => Math.max(...its.filter((x) => f(x) && (x.lvl || 0) <= lv && !x.divino).map((x) => x.atk)); const arco = ate((x) => x.ammo) + ate((x) => x.slot === 'ammo'); assert.ok(i.atk < arco * 0.85 && i.atk > arco * 0.6, `${k} ${i.atk}/${arco}`); } }
  assert.ok(RV.RECIPES.some((r) => r.k === 'lanca_cinza'));
});
test('aviso no telefone: só quando a caça termina, para a conta certa, sem repetir', async () => {
  const { w, p } = cena(), avisos = []; w.onNotify = (k, d) => avisos.push([k, d]); w.handle(p, { t: 'autohunt', v: true }); w.removePlayer(p); w.saiDoFundo(p, 'tempo'); assert.deepEqual(avisos, [['heroi', { acc: 'conta1', name: 'Viajante', motivo: 'tempo' }]]);
  const q = player(w, 'Outra', { level: 20 }); q.acc = 'c2'; w.removePlayer(q); w.saiDoFundo(q, 'tempo'); const r = player(w, 'Terceira', { level: 20 }); r.acc = 'c3'; w.removePlayer(r); w.fechaFundo('c3'); assert.equal(avisos.length, 1, 'espera de 2 min e troca de herói não avisam');
  const { setupPush } = require('../server/push.js'), crypto = require('crypto'), e = crypto.createECDH('prime256v1'); e.generateKeys(); let n = 0; const push = setupPush({ RV, world: w, log() {}, store: {}, fetchImpl: async () => { n++; return { status: 201 }; } });
  await push.subscribe('conta1', { sub: { endpoint: 'https://push.exemplo/x', keys: { p256dh: e.getPublicKey().toString('base64url'), auth: crypto.randomBytes(16).toString('base64url') } } });
  for (const motivo of ['morte', 'tempo']) w.onNotify('heroi', { acc: 'conta1', name: 'Viajante', motivo }); w.onNotify('heroi', { acc: 'sem-inscricao', name: 'X', motivo: 'tempo' }); await new Promise((f) => setTimeout(f, 200)); assert.equal(n, 1);
});
test('servidor reinicia: o passe continua valendo, o disco não o contém e "Sair" o cancela', async () => {
  const { start } = require('../server/server.js'), dir = fs.mkdtempSync(path.join(os.tmpdir(), 'rv250-')); let srv, url; const cfg = { backups: false, registerPerHour: 50, connectionsPerMinute: 500 };
  const liga = async () => { srv = start({ port: 0, host: '127.0.0.1', dataDir: dir, quiet: true, config: cfg }); url = `ws://127.0.0.1:${(await srv.ready).port}/ws`; };
  const cli = () => new Promise((ok, no) => { const ws = new WebSocket(url), c = { ws, m: [], send: (o) => ws.send(JSON.stringify(o)), espera: async (t) => { for (let i = 0; i < 150; i++) { const x = c.m.find((q) => q.t === t); if (x) return x; await new Promise((f) => setTimeout(f, 20)); } throw new Error('sem ' + t); } }; ws.onmessage = (e) => c.m.push(JSON.parse(e.data)); ws.onopen = () => ok(c); ws.onerror = no; });
  try {
    await liga(); let c = await cli(); c.send({ t: 'login', name: 'Reinicia', pass: 'segredo1', create: { voc: 'batedor', outfit: {} } }); const um = await c.espera('passe'); assert.equal(um.v, RV.VERSION); await srv.close();
    const le = (d) => fs.readdirSync(d, { withFileTypes: true }).map((f) => (f.isDirectory() ? le(path.join(d, f.name)) : fs.readFileSync(path.join(d, f.name), 'latin1'))).join('\n'); assert.ok(!le(dir).includes(um.k), 'o passe não fica no disco');
    await liga(); c = await cli(); c.send({ t: 'volta', k: um.k }); assert.equal((await c.espera('welcome')).name, 'Reinicia'); const dois = await c.espera('passe'); assert.notEqual(dois.b, um.b); assert.equal(dois.k, undefined); c.send({ t: 'logout' }); await c.espera('bye'); c.ws.close(); await srv.close();
    await liga(); c = await cli(); c.send({ t: 'volta', k: um.k }); await c.espera('voltaErr'); c.ws.close();
  } finally { await srv.close(); fs.rmSync(dir, { recursive: true, force: true }); }
});
