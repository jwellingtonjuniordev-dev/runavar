const {RV, world, player} = require(require('path').join(__dirname, '..', 'tests', 'helpers.js'));
// Simulador de caça automática (1.64). Uso: node tools/simular-caca.js vocacao nivel mapa minutos [pocoes] [equip1,equip2,...]
// Exemplo: node tools/simular-caca.js guardiao 80 abismo_6 5 80 t1_espada,t1_elmo,t1_couraca
// Mostra experiência, ouro e abates por hora e quantas mortes houve.
const [voc, lvS, mapId, minS, potS, gearS] = process.argv.slice(2);
const lv = +lvS, mins = +minS || 10;
const w = world();
const p = player(w, 'Sim', { voc, level: lv });
// mesmo ajuste do /nivel
p.ml = Math.max(p.ml, Math.floor(lv / (voc === 'guardiao' ? 8 : voc === 'batedor' ? 4 : 2)));
for (const k in p.skills) p.skills[k].lv = Math.max(p.skills[k].lv, 10 + Math.floor(lv * (k === 'melee' && voc === 'guardiao' || k === 'dist' && voc === 'batedor' ? 1 : 0.3)));
p.points = (lv - 1) * 2; p.autoPts = true; w.autoPoints(p); w.recalc(p); p.hp = p.maxHp; p.mp = p.maxMp;
const pots = +potS || 0; if (pots) { w.addItem(p, lv >= 80 ? 'pocao_vida_suprema' : lv >= 30 ? 'pocao_vida_forte' : 'pocao_vida', pots); w.addItem(p, lv >= 80 ? 'pocao_mana_suprema' : lv>=30?'pocao_mana_forte':'pocao_mana', pots); }
if (gearS) for (const k of gearS.split(',')) { const it = RV.ITEMS[k]; if (it) p.eq[it.slot] = { k, n: it.slot==='ammo'?100:1 }; } w.recalc(p);
const mi = RV.MAP_INDEX[mapId]; w.ensureMap(mi); const m = w.maps[mi];
const sp = m.spots && m.spots[0] || m.temple; const [x, y] = w.findFree(mi, sp[0], sp[1]); w.changeMap(p, mi, x, y);
w.handle(p, { t: 'autohunt', v: true });
const xp0 = p.exp, g0 = p.gold, lv0 = p.level; let deaths = 0, lastDeaths = 0, kills0 = p.kills;
for (let t = 0; t < mins * 600; t++) { w.step(100);
  if (p.deaths > lastDeaths) { lastDeaths = p.deaths; deaths++; // volta para a caça
    const [x2, y2] = w.findFree(mi, sp[0], sp[1]); w.changeMap(p, mi, x2, y2); w.handle(p, { t: 'autohunt', v: true }); }
  if (!p.autoHunt) w.handle(p, { t: 'autohunt', v: true });
  if (p.bp.length >= 38) { p.bp = p.bp.filter((s) => /pocao/.test(s.k)); } // simula esvaziar a mochila
}
const potLeft = p.bp.filter((s) => /pocao/.test(s.k)).reduce((a, s) => a + s.n, 0);
console.log(JSON.stringify({ voc, lv: lv0, map: mapId, mins, xpH: Math.round((p.exp - xp0) / mins * 60), lvEnd: p.level, goldH: Math.round((p.gold - g0) / mins * 60), killsH: Math.round((p.kills - kills0) / mins * 60), deaths, potUsed: pots * 2 - potLeft, maxHp: p.maxHp }));
