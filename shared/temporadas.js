// RUNAVAR — temporadas e eventos por data (carregado depois de sistemas.js)
// ------------------------------------------------------------------------------------------------
// Cada temporada tem início e fim (mês, dia) e pode trazer criaturas, itens, presente diário e enfeites
// nas cidades. Para testar fora da data: "forceSeason": "natal" no config.json ("nenhuma" desliga).
// Para criar outra temporada, acrescente em RV.TEMPORADAS e, se precisar, uma regra em seasonTick.
(function () {
const RV = (globalThis.RV = globalThis.RV || {});
const W = RV.World && RV.World.prototype;

RV.TEMPORADAS = [
  { id: 'natal', nome: 'Inverno das Luzes', de: [12, 1], ate: [1, 6], cidade: 'neve', desc: 'Neve nas cidades, um Ladrão de Presentes à solta e um presente por dia para cada Marcado.' },
];
const dentro = (t, d) => { const m = d.getUTCMonth() + 1, dd = d.getUTCDate(); const v = m * 100 + dd, a = t.de[0] * 100 + t.de[1], b = t.ate[0] * 100 + t.ate[1]; return a <= b ? v >= a && v <= b : v >= a || v <= b; };
RV.temporada = (now = Date.now()) => { const f = RV.CONFIG && RV.CONFIG.forceSeason; if (f === 'nenhuma') return null; if (f) return RV.TEMPORADAS.find((t) => t.id === f) || null; const d = new Date(now); return RV.TEMPORADAS.find((t) => dentro(t, d)) || null; };

// ---------------------------------------------------------------- Inverno das Luzes (Natal)
const I = (k, o) => (RV.ITEMS[k] = o);
I('presente_inverno', { name: 'Presente de Inverno', stack: 1, use: 'gift', sell: 0, desc: 'Abra para ganhar uma surpresa: moedas, poções, pergaminhos, Sinos de Prata ou, com sorte, um equipamento raro ou a Rena da Geada.', spr: { k: 'gem', c: '#c02030', c2: '#f0d040' } });
I('sino_prata', { name: 'Sino de Prata', stack: 1, use: 'bell', sell: 30, desc: 'Junte 10 e use um para chamar a Rena da Geada (montaria).', spr: { k: 'gem', c: '#d0d8e0', c2: '#f0f0ff' } });
I('biscoito_gengibre', { name: 'Biscoito de Gengibre', stack: 1, use: 'food', val: 900, sell: 5, spr: { k: 'food', c: '#b07030' } });
RV.MOUNTS.montaria_rena = { name: 'Rena da Geada', speed: 40, look: { t: 'quad', c: '#7a5030', b: '#e8dcc8', e: 'horn' } };
I('montaria_rena', { name: 'Rena da Geada', mount: 'montaria_rena', sell: 0, spr: { k: 'gem', c: '#7a5030', c2: '#e8dcc8' } });

// o Ladrão de Presentes aparece em três faixas de nível, cada uma num lugar
const LADRAO = { name: 'Ladrão de Presentes', boss: 1, event: 1, season: 'natal', speed: 200, look: 8, keep: 2, flee: 0.15,
  spr: { t: 'hum', skin: '#9ac070', hk: 'hat', head: '#c02030', body: '#2a6a3a', legs: '#c02030', feet: '#3a2a1a', wpn: 'club', cape: '#f0f0f0' } };
const NEVE = { name: 'Boneco de Neve Furioso', season: 'natal', speed: 160, look: 6, spr: { t: 'blob', c: '#f0f4ff', eyes: '#202030' } };
RV.NATAL_SPOTS = [];
[[15, 'campos_aurora'], [70, 'picos_gelo'], [250, 'abismo_20']].forEach(([L, map], i) => {
  const hp = Math.round(5 * Math.pow(L, 1.15) * 6), atk = Math.round(0.45 * L + 10);
  RV.MONSTERS['boneco_neve_' + i] = Object.assign({}, NEVE, { hp: Math.round(hp / 8), xp: Math.round(hp / 8), atk: Math.round(atk * 0.8), arm: 2 + Math.round(L * 0.1), lvl: L, desc: `Lodo · nível ${L} · surge ao lado do Ladrão de Presentes.`, loot: [['biscoito_gengibre', 0.4, 1], ['$', 1, L * 2]] });
  const cor = [['#2a6a3a', '#c02030'], ['#2a4a8a', '#e0e0f0'], ['#3a1a4a', '#d0a020']][i];
  RV.MONSTERS['ladrao_presentes_' + i] = Object.assign({}, LADRAO, { spr: Object.assign({}, LADRAO.spr, { body: cor[0], head: cor[1], legs: cor[1], big: i === 2 ? 1 : 0 }), hp, xp: Math.round(hp * 1.2), atk, arm: 4 + Math.round(L * 0.15), lvl: L,
    spells: [{ k: 'summon', ch: 0.08, m: 'boneco_neve_' + i }, { k: 'aoe', ch: 0.1, r: 2, d: [Math.round(L * 0.5), Math.round(L * 0.9)], el: 'ice', cast: 'Neve nos seus olhos!' }],
    loot: [['presente_inverno', 1, 4], ['sino_prata', 1, 3], ['biscoito_gengibre', 0.8, 3], ['$', 1, L * 15]],
    desc: `Chefe de temporada · nível ${L} · rouba presentes, foge quando ferido e chama Bonecos de Neve Furiosos.` });
  RV.NATAL_SPOTS.push({ key: 'ladrao_presentes_' + i, map, L });
});
if (RV.ACHIEVEMENTS) RV.ACHIEVEMENTS.push({ id: 'espirito_inverno', nome: 'Espírito do Inverno', desc: 'Abra 25 Presentes de Inverno.', titulo: 'Portador das Luzes', ok: (p) => ((p.stats || {}).gifts | 0) >= 25 });

if (!W) return; // cliente sem o motor (site): só os dados acima
const today = () => new Date().toISOString().slice(0, 10);
const rnd = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
// presentes e sinos (chamado por useInv)
W.useSeasonItem = function (p, i, it) {
  const s = p.bp[i];
  if (it.use === 'bell') {
    if (this.count(p, 'sino_prata') < 10) { this.msg(p, 'log', `Você tem ${this.count(p, 'sino_prata')} de 10 Sinos de Prata. Junte 10 para chamar a Rena da Geada.`); return; }
    if ((p.mounts || []).includes('montaria_rena')) { this.msg(p, 'log', 'A Rena da Geada já é sua. Os sinos podem ser vendidos.'); return; }
    this.removeItem(p, 'sino_prata', 10); p.dirty.inv = 1; this.fx(p.map, p.x, p.y, 'ice'); this.learnMount(p, 'montaria_rena'); return;
  }
  // presente
  s.n--; if (s.n <= 0) p.bp.splice(i, 1); p.dirty.inv = 1; (p.stats = p.stats || {}).gifts = (p.stats.gifts | 0) + 1;
  const x = Math.random(); let txt;
  if (x < 0.02 && !(p.mounts || []).includes('montaria_rena')) { this.learnMount(p, 'montaria_rena'); txt = 'a Rena da Geada!'; }
  else if (x < 0.07) { const pool = Object.keys(RV.ITEMS).filter((k) => RV.canRarity(k) && RV.canUse(p.voc, k) && (RV.ITEMS[k].lvl || 1) <= p.level && (RV.ITEMS[k].lvl || 1) >= p.level * 0.5);
    if (pool.length) { const k = pool[Math.floor(Math.random() * pool.length)]; const r = Math.random() < 0.3 ? 3 : 2; this.addItem(p, k, 1, true, r); txt = RV.itemName({ k, r }); } }
  if (!txt) {
    if (x < 0.15) { this.addItem(p, 'sino_prata', 2, true); txt = '2 Sinos de Prata'; }
    else if (x < 0.30) { this.addItem(p, p.level >= 40 ? 'pergaminho_mestre' : 'pergaminho_caca', 1, true); txt = 'um pergaminho de caça'; }
    else if (x < 0.55) { const k = p.level >= 80 ? 'pocao_vida_suprema' : p.level >= 30 ? 'pocao_vida_forte' : 'pocao_vida'; this.addItem(p, k, 3, true); txt = `3× ${RV.ITEMS[k].name}`; }
    else if (x < 0.65) { this.addItem(p, 'biscoito_gengibre', 5, true); txt = '5 Biscoitos de Gengibre'; }
    else { const g = 200 + p.level * rnd(20, 40); p.gold += g; txt = `${g} moedas`; }
  }
  this.fx(p.map, p.x, p.y, 'holy'); this.msg(p, 'log', `Você abriu o Presente de Inverno: ${txt}`);
};
// a cada poucos segundos: presente do dia e o Ladrão de Presentes
W.seasonTick = function (now) {
  const t = RV.temporada(now); if (!t) return;
  if (t.id === 'natal') {
    const d = today();
    for (const p of this.players.values()) { if (!p.send || p.dead) continue; p.flags = p.flags || {};
      if (p.flags.giftDay !== d) { p.flags.giftDay = d; this.addItem(p, 'presente_inverno', 1, true); this.msg(p, 'log', 'Inverno das Luzes: você ganhou o Presente de Inverno de hoje! Abra na mochila. Volte amanhã para outro.'); } }
    const every = (RV.CONFIG.natalEveryMin ?? 120) * 60e3; this.natal = this.natal || { next: now + 60e3, alive: {} };
    if (now >= this.natal.next) {
      this.natal.next = now + every; const onde = [];
      for (const sp of RV.NATAL_SPOTS) { const mi = RV.MAP_INDEX[sp.map]; if (mi == null || !this.ensureMap(mi)) continue; const cur = this.ents.get(this.natal.alive[sp.key]); if (cur && !cur.dead) continue;
        const m = this.maps[mi]; const s0 = m.spots && m.spots.length ? m.spots[Math.floor(Math.random() * m.spots.length)] : [m.w >> 1, m.h >> 1]; const [x, y] = this.findFree(mi, s0[0], s0[1]);
        const e = this.spawnMonster(mi, { m: sp.key, x, y, summon: 1 }); e.summoned = 1; this.natal.alive[sp.key] = e.id; onde.push(`${RV.MAPS[mi].name} (nível ${sp.L})`); }
      if (onde.length) this.broadcast({ t: 'msg', ch: 'world', text: `Inverno das Luzes: o Ladrão de Presentes apareceu em ${onde.join('; ')}! Ele carrega presentes e Sinos de Prata.`, sys: 1 });
    }
  }
};
})();
