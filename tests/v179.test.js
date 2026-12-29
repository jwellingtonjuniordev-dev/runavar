// 1.79: tutorial em conta nova, conjuntos novos, provas em grupo, missões solo, dúvidas e opiniões
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs'), path = require('path');
const { RV, world, player, put, clearMonsters } = require('./helpers');
const ler = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
const matar = (w, id, p) => { const mi = RV.MAP_INDEX[id]; for (const e of [...w.ents.values()]) if (e.kind === 'mon' && e.map === mi && !e.dead) { e.splitChild = 1; w.damage(p, e, 1e9, 'holy', { pierce: 1 }); } };
const VOCS = Object.keys(RV.VOCATIONS);

test('tutorial: a marca de "já vi" é do personagem, nunca do aparelho', () => {
  const c = ler('client/client.js'); assert.ok(!c.includes("'guiaVisto'")); assert.match(c, /function guideSeen\(\) \{ return !!\(S\.st && S\.st\.fl/);
  const w = world(), p = player(w, 'Novata'); assert.ok(!(p.flags || {}).tut); w.handle(p, { t: 'flag', k: 'tut' }); assert.equal(w.serialize(p).flags.tut, 1); assert.ok(!(player(w, 'Outra').flags || {}).tut);
});
test('conjuntos novos: seis peças por vocação, sem passar o que já existe acima do nível', () => {
  const pecas = { guardiao: 'alvorecer', batedor: 'gaviao', arcanista: 'aurora', ritualista: 'mares' };
  for (const v of VOCS) { const ks = Object.keys(RV.ITEMS).filter((k) => RV.ITEMS[k].relic && k.endsWith('_' + pecas[v]) && RV.ITEMS[k].voc[0] === v && [90, 95, 140].includes(RV.ITEMS[k].lvl)); assert.equal(ks.length, 6, v + ' ' + ks);
    assert.deepEqual(ks.map((k) => RV.ITEMS[k].slot).sort(), ['body', 'feet', 'head', 'legs', 'lhand', 'rhand']); }
  const poder = (k) => { const p = { level: 200, eq: { rhand: { k, n: 1 } }, attrs: {} }; const i = RV.ITEMS[p.eq.rhand.k]; return i.atk || (i.dmg[0] + i.dmg[1]) / 2; };
  for (const [a, b] of [['maca_alvorecer', 'montante_aurora'], ['arco_gaviao', 'besta_sussurro'], ['varinha_aurora', 'varinha_tormenta'], ['cetro_mares', 'cetro_floresta']]) assert.ok(poder(a) < poder(b), a);
});
test('missões solo: seis, alcançáveis, com prêmio para cada vocação e que se completam', () => {
  const qs = RV.SIDEQUESTS.filter((q) => q.solo && !q.repete); assert.equal(qs.length, 6);
  for (const q of qs) for (const v of VOCS) {
    const w = world(), p = player(w, 'So', { level: q.lvl, voc: v }); assert.ok(RV.canUse(v, q.itemBy[v]), q.id + v); assert.ok(RV.ITEMS[q.itemBy[v]].lvl <= q.lvl + 12, q.id);
    const mi = RV.MAPS.findIndex((m) => m.npcs.some(([k]) => k === q.npc)); w.ensureMap(mi); const npc = [...w.ents.values()].find((e) => e.key === q.npc && e.map === mi); assert.ok(npc, q.npc);
    w.changeMap(p, mi, ...w.findFree(mi, npc.x + 1, npc.y)); w.sideTalk(p, npc, 'aceitar ' + q.id); const s = p.quests.side[q.id]; assert.equal(s.s, 1);
    for (const e of q.steps) { if (e.map) { const m = RV.MAPS[RV.MAP_INDEX[e.map]]; assert.ok((RV.MAP_LEVEL[e.map] || 1) <= q.lvl, q.id + ' mapa'); if (e.m) assert.ok(m.mons.some(([k]) => k === e.m), e.m + ' vive em ' + e.map); }
      if (e.t === 'reach') w.sideReach(p, RV.MAP_INDEX[e.map]); if (e.t === 'kill') { const antes = p.map; p.map = RV.MAP_INDEX[e.map]; for (let i = 0; i < e.n; i++) w.sideKill(p, e.m); p.map = antes; } }
    const g = p.gold; w.sideTalk(p, npc, 'entregar ' + q.id); assert.equal(p.quests.side[q.id].s, 2, q.id); assert.ok(p.gold > g && w.count(p, q.itemBy[v]) === 1);
  }
});
const abrir = (id, lv, extra = 0) => {
  const w = world(), ps = ['Ana', 'Bento', 'Caio'].slice(0, 2 + extra).map((n) => player(w, n, { level: lv })), [a, b] = ps; w.step(1000);
  const pt = w.nextParty++; w.parties.set(pt, { id: pt, leader: a.id, members: new Set(ps.map((x) => x.id)), invites: new Map() }); ps.forEach((x) => { x.party = pt; });
  assert.equal(w.pactoOpen(a, id), true); assert.equal(w.pactoOpen(b, id), true); const run = w.runs[id + 'a'], mi = a.map;
  const t = (n = 1) => { for (let i = 0; i < n; i++) { ps.forEach((x) => { x.hp = x.maxHp; }); w.step(1000); } };
  t(18); for (let i = 0; i < 3; i++) { matar(w, run.id, a); t(2); } return { w, a, b, run, mi, t, sel: w.maps[mi].selos, limpa: () => clearMonsters(w, mi) };
};
const chefes = (o) => [...o.w.ents.values()].filter((e) => e.map === o.mi && e.pactoBoss && !e.dead);
const fecha = (o) => { matar(o.w, o.run.id, o.a); o.t(2); assert.ok(o.run.fim, 'cumprida'); assert.equal(o.a.stats.pactos, 1); };
test('As Quatro Chamas: uma dupla consegue, um sozinho não', () => {
  const o = abrir('pacto_4', 16); assert.equal(o.run.fase, 'selos'); const vai = (p, i) => o.w.place(p, o.mi, ...o.sel[i]);
  o.w.place(o.b, o.mi, 20, 16); for (let i = 0; i < 4; i++) { vai(o.a, i); o.limpa(); o.t(2); } assert.equal(o.run.fase, 'selos', 'sozinho não vale, mesmo rápido'); o.w.place(o.a, o.mi, 20, 18); for (let i = 0; i < 12; i++) { o.limpa(); o.t(1); }
  vai(o.a, 0); vai(o.b, 1); o.t(1); o.limpa(); vai(o.a, 2); vai(o.b, 3); o.t(1); assert.equal(o.run.fase, 'chefe'); assert.equal(chefes(o).length, 1); fecha(o);
});
test('A Vigília do Altar: só conta com dois heróis no centro', () => {
  const o = abrir('pacto_5', 52), segura = (n, ps) => { for (let i = 0; i < n; i++) { ps.forEach((p, k) => o.w.place(p, o.mi, o.sel[0][0] + k, o.sel[0][1])); o.limpa(); o.t(1); } };
  o.w.place(o.b, o.mi, 9, 10); segura(20, [o.a]); assert.equal(o.run.feito | 0, 0); segura(33, [o.a, o.b]); assert.equal(o.run.fase, 'chefe'); fecha(o);
});
test('Os Irmãos: quem cai sozinho volta, sem pagar de novo', () => {
  const o = abrir('pacto_6', 68); o.t(1); assert.equal(o.run.fase, 'chefe'); let [x] = chefes(o); assert.equal(chefes(o).length, 2);
  o.w.damage(o.a, x, 1e9, 'holy', { pierce: 1 }); o.t(5); assert.equal(chefes(o).length, 1); o.t(18); assert.equal(chefes(o).length, 2, 'voltou'); const v = chefes(o).find((e) => e.semPremio); assert.ok(v && v.key === x.key);
  const xp = o.a.exp, lv = o.a.level; o.w.damage(o.a, v, 1e9, 'holy', { pierce: 1 }); assert.equal(o.a.exp, xp); assert.equal(o.a.level, lv); fecha(o);
});
test('As Runas Trocadas: três voltas em lugares diferentes', () => {
  const o = abrir('pacto_7', 114); for (const [i, j] of [[0, 3], [1, 2], [0, 1]]) { assert.equal(o.run.fase, 'selos'); for (let k = 0; k < 5; k++) { if (o.run.fase !== 'selos') break; o.w.place(o.a, o.mi, ...o.sel[i]); o.w.place(o.b, o.mi, ...o.sel[j]); o.limpa(); o.t(1); } } assert.equal(o.run.fase, 'chefe'); fecha(o);
});
test('O Cerco das Cinzas: 75 segundos com ondas a cada 10', () => {
  const o = abrir('pacto_8', 200); let nasceu = 0; for (let i = 0; i < 70 && o.run.fase === 'selos'; i++) { nasceu += o.w.evMobs(o.run.id); o.limpa(); o.t(1); } assert.ok(nasceu > 20); assert.equal(o.run.fase, 'selos'); o.t(8); assert.equal(o.run.fase, 'chefe'); fecha(o);
});
test('opinião: valida, limita, guarda, mostra só as próprias e nunca derruba o servidor', () => {
  const w = world(), p = player(w, 'Critica', { level: 9 }), q = player(w, 'Outro'); const ult = (x, t) => x.inbox.filter((o) => o.t === t).pop(), manda = (tipo, txt) => { w.handle(p, { t: 'opiniao', tipo, txt }); return ult(p, 'opOk').ok; };
  assert.equal(manda('constructor', 'texto comprido aqui'), 0); assert.equal(manda('melhoria', 'curto'), 0); assert.equal(manda('melhoria', 'Quero mais montarias <b>já</b>'), 1); assert.equal(manda('erro', 'outra logo em seguida'), 0);
  for (let i = 0; i < 4; i++) { w._t += 61e3; w.now = w._t; assert.equal(manda('reclamacao', 'mensagem numero ' + i), 1); } w._t += 61e3; w.now = w._t; assert.equal(manda('elogio', 'a sexta do mesmo dia'), 0);
  assert.equal(w.meta.opinioes.length, 5); assert.equal(w.meta.opinioes[0].by, 'Critica'); w.handle(q, { t: 'opMinhas' }); assert.deepEqual(ult(q, 'opMinhas').l, []); assert.equal(ult(p, 'opMinhas').l.length, 5); w.meta.opinioes[4].resp = 'Valeu!'; w.handle(p, { t: 'opMinhas' }); assert.equal(ult(p, 'opMinhas').l[0].nova, 1); w.handle(p, { t: 'opMinhas' }); assert.equal(ult(p, 'opMinhas').l[0].nova, 0, 'avisa uma vez só');
  w.handle(p, { t: 'opiniao' }); w.handle(p, { t: 'opiniao', tipo: {}, txt: [] });
});
test('dúvidas: no site e no jogo, com os números que o jogo usa', () => {
  const t = JSON.stringify(RV.FAQ); assert.ok(RV.FAQ.length >= 12); assert.match(ler('site/index.html'), /id="faqList"/); assert.match(ler('client/index.html'), /id="ajudaBtn"/);
  assert.ok(t.includes(RV.CONFIG.pactoDaily + ' entradas por dia')); assert.ok(t.includes((RV.CONFIG.maxCharsPerAccount || 5) + ' personagens')); const w = world(); assert.ok(t.includes(RV.depotCap ? '400' : ''), 'baú'); assert.ok(w);
});
