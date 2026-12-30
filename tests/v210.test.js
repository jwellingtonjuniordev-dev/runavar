// 2.1: progressão da Forja, efeitos e corpo alongado
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path'), { RV, world, player, put, clearMonsters } = require('./helpers.js');
const forja = (w, p) => { w.nearAnvil = () => true; p.gold = 1e9; };
test('forja: do nível 1 ao 35 sempre há o que forjar, com quantidade razoável de barras por etapa', () => {
  let xp = 0; const usos = {}; const lingotes = RV.RECIPES.filter((r) => r.k.startsWith('barra_'));
  while (RV.craftLevelFor(xp) < 35) { const lv = RV.craftLevelFor(xp), r = lingotes.filter((q) => q.lvl <= lv).pop(); usos[r.k] = (usos[r.k] || 0) + 1; xp += RV.forjaXp(r); }
  for (const k in usos) assert.ok(usos[k] <= 75, `${k}: ${usos[k]}`); assert.ok(RV.RECIPES.every((r) => r.lvl <= 35)); for (let l = 1; l < 40; l++) assert.equal(RV.craftLevelFor(RV.craftXpDe(l)), l);
});
test('forja: jogador no nível 3 com minério de ferro sobe', () => {
  const w = world(), p = player(w, 'Ferreiro', { level: 30 }); forja(w, p); p.craft = { forge: { xp: 60, lv: 3 } }; p.bp = [{ k: 'minerio', n: 30 }];
  w.handle(p, { t: 'craft', k: 'barra_ferro' }); assert.equal(w.count(p, 'barra_ferro'), 1); assert.equal(p.craft.forge.xp, 80); w.handle(p, { t: 'craft', k: 'barra_ferro', n: 50 }); assert.equal(w.count(p, 'barra_ferro'), 10); assert.equal(w.count(p, 'minerio'), 0); assert.ok(p.craft.forge.lv >= 5);
  const g = p.gold; w.handle(p, { t: 'craft', k: 'barra_ferro', n: 50 }); assert.equal(p.gold, g); for (const n of [-5, 'x', NaN, 1e9, {}]) w.handle(p, { t: 'craft', k: 'barra_ferro', n }); assert.equal(p.gold, g);
});
test('magias: todas têm animação que existe e as palavras vão para quem está perto', () => {
  const src = fs.readFileSync(path.join(__dirname, '../client/efeitos.js'), 'utf8'), tem = (k) => new RegExp(`(^|[ {])${k}: `, 'm').test(src); for (const s of Object.values(RV.SPELLS)) if (s.fx) assert.ok(tem(s.fx), s.fx); for (const k of ['fire', 'ice', 'energy', 'terra', 'poison', 'death', 'holy', 'heal', 'mana', 'hit', 'blood', 'block', 'puff', 'wind', 'teleport', 'levelup']) assert.ok(tem(k), k);
  const w = world(), p = player(w, 'Mago', { level: 200, voc: 'guardiao' }), mi = RV.MAP_INDEX.campos_aurora; clearMonsters(w, mi); w.changeMap(p, mi, 30, 30); p.mp = p.maxMp; p.outbox.length = 0; w.castSpell(p, 'kor vor', true); const cs = p.outbox.find((e) => e[0] === 'cs'); assert.equal(cs[5], 'kor vor'); assert.ok(p.outbox.filter((e) => e[0] === 'fx' && e[3] === 'corte').length >= 4);
});
