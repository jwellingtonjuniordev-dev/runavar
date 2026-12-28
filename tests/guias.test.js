// 1.76: mudança de classe, forja, guias de materiais e tela cheia no celular em pé
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs'), path = require('path');
const { RV, world, player, put } = require('./helpers');
const naBigorna = (w, p) => { const t = RV.MAP_INDEX.vila_brasa, [x, y] = w.maps[t].anvil; w.changeMap(p, t, ...w.findFree(t, x, y + 1)); assert.ok(w.nearAnvil(p)); };

test('um só Minério de Ferro: o minerado vale para a mudança de classe, a forja e a missão', () => {
  const nomes = {}; for (const [k, it] of Object.entries(RV.ITEMS)) (nomes[it.name] ||= []).push(k);
  for (const [n, ks] of Object.entries(nomes)) assert.equal(ks.filter((k) => !RV.ALIAS[k]).length, 1, n + ' repetido: ' + ks);
  const w = world(), p = player(w, 'Mineiro', { level: 30 }); w.addItem(p, 'minerio_ferro', 7, true); w.addItem(p, 'minerio', 5, true); assert.equal(w.count(p, 'minerio'), 12);
  const s = w.serialize(p); s.bp = [{ k: 'minerio_ferro', n: 4 }, { k: 'minerio', n: 1 }]; s.depot = [{ k: 'minerio_ferro', n: 9 }]; w.removePlayer(p, true); const v = w.addPlayer(s, () => {}); assert.equal(w.count(v, 'minerio'), 5); assert.deepEqual(v.depot.map((x) => [x.k, x.n]), [['minerio', 9]]);
  for (const r of RV.RECIPES) for (const [k] of r.need) assert.ok(!RV.ALIAS[k], r.k);
});
test('mudança de classe: todo material cai de criatura que o herói de nível 30 alcança', () => {
  for (const [voc, d] of Object.entries(RV.PROMOTIONS)) for (const [k, n] of d.items) { const s = RV.bestSource(k, 30); assert.ok(s && s.lvl <= 30, voc + ' ' + k); assert.ok(n / (s.ch * s.n) <= 80, `${voc}: ${k} em até 80 criaturas`); }
});
test('mudança de classe: diz o que falta, o baú não conta e a missão não trava o ataque automático', () => {
  const w = world(), p = player(w, 'Aprendiz', { level: 30, voc: 'ritualista' }); w.handle(p, { t: 'promotion', action: 'start' }); assert.equal(w.missionActive(p), false);
  const t = RV.MAP_INDEX.vila_brasa; w.changeMap(p, t, ...w.maps[t].temple); w.addItem(p, 'seda_aranha', 10, true); p.depot = [{ k: 'perola', n: 5 }]; w.handle(p, { t: 'promotion', action: 'finish' }); assert.equal(p.quests.promotion, 'active');
  assert.ok(p.inbox.some((o) => o.t === 'msg' && /2× Pérola/.test(o.text))); w.addItem(p, 'perola', 2, true); w.handle(p, { t: 'promotion', action: 'finish' }); assert.equal(p.quests.promotion, 'done'); assert.ok(p.inbox.some((o) => o.t === 'banner'));
  const s = w.serialize(p), esp = p.attrs.esp; w.removePlayer(p, true); const v = w.addPlayer(s, () => {}); assert.equal(v.quests.promotion, 'done'); assert.equal(v.attrs.esp, esp);
});
test('forja: toda receita consome o certo, entrega o item e não dá lucro na venda', () => {
  for (const r of RV.RECIPES) { const w = world(), p = player(w, 'Ferreiro', { level: 100 }); naBigorna(w, p); p.craft = { forge: { xp: 1e6, lv: 200 } }; p.bp = []; p.gold = r.gold; for (const [k, n] of r.need) w.addItem(p, k, n, true); w.doCraft(p, r.k); assert.equal(p.gold, 0); assert.deepEqual(p.bp.map((x) => [x.k, x.n]), [[r.k, r.n]]);
    assert.ok((RV.ITEMS[r.k].sell || 0) * r.n <= r.gold + r.need.reduce((a, [k, n]) => a + (RV.ITEMS[k].sell || 0) * n, 0), r.k); }
});
test('aprimorar: não troca de item se a mochila mudou, e todo equipamento ganha alguma coisa', () => {
  const w = world(), p = player(w, 'Aprimorador', { level: 100 }); naBigorna(w, p); p.gold = 1e9; p.bp = [{ k: 'espada_longa', n: 1 }, { k: 'elmo_ferro', n: 1 }, { k: 'fragmento_abissal', n: 50 }];
  w.handle(p, { t: 'upgrade', w: 'bp', s: 0, k: 'elmo_ferro', r: 0 }); assert.equal(p.bp[0].r | 0, 0); assert.equal(w.count(p, 'fragmento_abissal'), 50); w.handle(p, { t: 'upgrade', w: 'bp', s: 1, k: 'elmo_ferro', r: 0 }); assert.ok(p.bp.some((x) => x.k === 'elmo_ferro' && x.r === 10));
  for (const k of Object.keys(RV.ITEMS).filter(RV.canRarity)) { const a = { k, r: 0 }, z = { k, r: 100 }; assert.ok(RV.upBonus(z) > 0 || ['atk', 'dmg', 'def', 'arm'].some((f) => RV.ITEMS[k][f] && String(RV.itemStat(z, f)) !== String(RV.itemStat(a, f))), k); }
  p.eq.ring = { k: 'anel_vigor', n: 1 }; w.recalc(p); const v = p.maxHp; p.eq.ring.r = 50; w.recalc(p); assert.equal(p.maxHp, v + 40);
});
test('guia de minérios: as regiões indicadas têm pedras e dão o minério com Mineração 1', () => {
  const w = world(); for (const o of RV.ORES) for (const id of RV.ORE_MAPS[o.k]) { const mi = RV.MAP_INDEX[id], m = w.maps[mi]; assert.ok(RV.oresAt(mi, 1).some(([k]) => k === o.k), id + ' ' + o.k); let n = 0; for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) if (RV.isMineable(m, RV.OBJECTS[m.o(x, y)])) n++; assert.ok(n >= 20, id + ' pedras ' + n); }
});
test('tela cheia em pé: o servidor envia até 10 casas para cima e para baixo', () => {
  const w = world(), p = player(w, 'Alto', { level: 50 }), q = player(w, 'Longe', { level: 50 }); put(w, p, 'fenda_1', 20, 17); w.place(q, q.map, q.x, q.y); w.changeMap(q, p.map, 20, 27); p.inbox.length = 0; w.step(200); w.step(200);
  assert.ok(JSON.stringify(p.inbox).includes('"Longe"')); assert.match(fs.readFileSync(path.join(__dirname, '../client/client.js'), 'utf8'), /function fullPortrait/); assert.match(fs.readFileSync(path.join(__dirname, '../client/style.css'), 'utf8'), /telaCheia #viewWrap\{position:absolute;inset:0/);
});
