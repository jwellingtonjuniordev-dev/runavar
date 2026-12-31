// RUNAVAR — sistemas sociais e de economia (1.18)
// Ofícios (mineração, pesca, forja), mercado entre jogadores, guildas e guerras, placar da arena,
// chefes de evento e conquistas com títulos. Os dados que não pertencem a um personagem
// (ofertas do mercado, guildas, guerras, créditos de vendas) ficam em world.meta e o servidor os salva.
(function () {
const RV = globalThis.RV;
const rnd = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
const cheb = (a, b) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));
const low = (s) => String(s || '').trim().toLowerCase();

// ---------------------------------------------------------------- itens novos
const I = (k, o) => { RV.ITEMS[k] = o; };
I('picareta', { name: 'Picareta', stack: 0, tool: 'mine', buy: 300, sell: 60, spr: { k: 'pickaxe', c: '#8c9aaa', c2: '#97613b' } });
I('vara_pesca', { name: 'Vara de Pesca', stack: 0, tool: 'fish', buy: 200, sell: 40, spr: { k: 'spear', c: '#8a6a3a', c2: '#e0e0e0' } });
const ORES = [['minerio_cobre', 'Minério de Cobre', '#c87a3a', 0], ['minerio', 'Minério de Ferro', '#9a9aa0', 15], ['minerio_prata', 'Minério de Prata', '#e0e0f0', 40], ['minerio_mithril', 'Minério de Mithril', '#80e0ff', 80], ['minerio_obsidiana', 'Minério de Obsidiana', '#5a3a7a', 140]];
I('minerio_ferro', { name: 'Minério de Ferro', stack: 1, sell: 25, mat: 1, spr: { k: 'gem', c: '#9a9aa0', c2: '#3a3a3a' } }); // só para ler mochilas antigas
ORES.forEach(([k, n, c]) => RV.ITEMS[k] || I(k, { name: n, stack: 1, sell: 0, mat: 1, spr: { k: 'gem', c, c2: '#3a3a3a' } }));
['cobre', 'ferro', 'prata', 'mithril', 'obsidiana'].forEach((m, i) => I('barra_' + m, { name: 'Barra de ' + m[0].toUpperCase() + m.slice(1), stack: 1, sell: 0, mat: 1, spr: { k: 'gem', c: ORES[i][2], c2: '#ffffff' } }));
const FISH = [['peixe', 'Peixe', 0], ['peixe_dourado', 'Peixe Dourado', 20], ['enguia_brilhante', 'Enguia Brilhante', 50]];
I('peixe', { name: 'Peixe', stack: 1, use: 'food', val: 300, sell: 2, spr: { k: 'food', c: '#8ab0c0' } });
I('peixe_dourado', { name: 'Peixe Dourado', stack: 1, use: 'food', val: 600, sell: 20, spr: { k: 'food', c: '#e0c040' } });
I('enguia_brilhante', { name: 'Enguia Brilhante', stack: 1, use: 'mana', val: [80, 140], sell: 40, spr: { k: 'food', c: '#80e0ff' } });
I('peixe_assado', { name: 'Peixe Assado', stack: 1, use: 'heal', val: [120, 180], sell: 0, spr: { k: 'food', c: '#c08040' } });
I('perola', { name: 'Pérola', stack: 1, sell: 150, mat: 1, spr: { k: 'gem', c: '#f0f0ff', c2: '#c0c0e0' } });
// Itens legados para interpretar mochilas e depósitos de personagens antigos.
RV.MOUNTS = {
  montaria_lobo: { name: 'Lobo de Montaria', speed: 25, look: { t: 'quad', c: '#6a6a72', b: '#a0a0a8', e: 'pointy' } },
  montaria_javali: { name: 'Javali de Guerra', speed: 30, look: { t: 'quad', c: '#5a3a2a', b: '#8a6a4a', e: 'tusk' } },
  montaria_lagarto: { name: 'Lagarto das Dunas', speed: 35, look: { t: 'quad', c: '#c8a050', b: '#e8d090', e: 'croc', long: 1 } },
  montaria_urso: { name: 'Urso Couraçado', speed: 30, look: { t: 'quad', c: '#4a3a2a', b: '#7a6a5a', e: 'round' } },
  montaria_draco: { name: 'Draco Jovem', speed: 45, look: { t: 'dragon', c: '#a03a2a', w: '#5a1a10', b: '#e0b060' } },
  montaria_abissal: { name: 'Corcel Abissal', speed: 55, look: { t: 'quad', c: '#1a1a2a', b: '#60ffc0', e: 'pointy', spots: 1 } },
};
for (const [k, m] of Object.entries(RV.MOUNTS)) I(k, { name: m.name, mount: k, sell: 0, spr: { k: 'gem', c: m.look.c, c2: m.look.b } });
// ferramentas de mineração e pesca na Vila de Brasa
if (RV.NPCS.mirela && RV.NPCS.mirela.shop) RV.NPCS.mirela.shop.buy.push('picareta', 'vara_pesca');
if (RV.NPCS.borin && RV.NPCS.borin.shop) RV.NPCS.borin.shop.buy.push('picareta');

// ---------------------------------------------------------------- receitas da forja (bigorna)
RV.RECIPES = [
  { k: 'convite_fenrir', n: 1, need: [['garra_gelida', 2], ['pelo_luar', 3], ['lagrima_palida', 1], ['elo_corrente', 1]], gold: 50000, lvl: 0 }, // 1.80
  { k: 'barra_cobre', n: 1, need: [['minerio_cobre', 3]], gold: 10, lvl: 0 },
  { k: 'barra_ferro', n: 1, need: [['minerio', 3]], gold: 25, lvl: 3 },
  { k: 'barra_prata', n: 1, need: [['minerio_prata', 3]], gold: 60, lvl: 10 },
  { k: 'barra_mithril', n: 1, need: [['minerio_mithril', 3]], gold: 150, lvl: 18 },
  { k: 'barra_obsidiana', n: 1, need: [['minerio_obsidiana', 3]], gold: 400, lvl: 28 },
  { k: 'peixe_assado', n: 3, need: [['peixe', 3]], gold: 0, lvl: 0 },
  { k: 'espada_longa', n: 1, need: [['barra_ferro', 4]], gold: 200, lvl: 4 },
  { k: 'escudo_ferro', n: 1, need: [['barra_ferro', 3]], gold: 150, lvl: 3 },
  { k: 'elmo_ferro', n: 1, need: [['barra_ferro', 2]], gold: 120, lvl: 3 },
  { k: 'cota_malha', n: 1, need: [['barra_ferro', 5]], gold: 300, lvl: 6 },
  { k: 'arco_longo', n: 1, need: [['barra_cobre', 3], ['barra_ferro', 1]], gold: 200, lvl: 3 },
  { k: 'varinha_fagulha', n: 1, need: [['barra_cobre', 2], ['perola', 1]], gold: 300, lvl: 5 },
  { k: 'cetro_orvalho', n: 1, need: [['barra_cobre', 2], ['perola', 1]], gold: 300, lvl: 5 },
  { k: 'machado_guerra', n: 1, need: [['barra_prata', 3], ['barra_ferro', 2]], gold: 600, lvl: 11 },
  { k: 'escudo_torre', n: 1, need: [['barra_prata', 4]], gold: 900, lvl: 13 },
  { k: 'maca_estrela', n: 1, need: [['barra_prata', 5], ['perola', 1]], gold: 1500, lvl: 15 },
  { k: 'pocao_vida_forte', n: 5, need: [['enguia_brilhante', 1], ['peixe_dourado', 1]], gold: 50, lvl: 6 },
  { k: 't1_espada', n: 1, need: [['barra_mithril', 6]], gold: 5000, lvl: 20 }, { k: 't1_arco', n: 1, need: [['barra_mithril', 5]], gold: 5000, lvl: 20 },
  { k: 't1_varinha', n: 1, need: [['barra_mithril', 4], ['perola', 3]], gold: 5000, lvl: 20 }, { k: 't1_cetro', n: 1, need: [['barra_mithril', 4], ['perola', 3]], gold: 5000, lvl: 20 },
  { k: 't1_couraca', n: 1, need: [['barra_mithril', 7]], gold: 6000, lvl: 23 }, { k: 't1_manto', n: 1, need: [['barra_mithril', 5], ['perola', 2]], gold: 6000, lvl: 23 },
  { k: 'lanca_ferro', n: 1, need: [['barra_ferro', 4]], gold: 250, lvl: 5 }, { k: 'lanca_obsidiana', n: 1, need: [['barra_obsidiana', 5]], gold: 12000, lvl: 30 },
  { k: 'lanca_cinza', n: 1, need: [['barra_obsidiana', 8], ['rubi', 6]], gold: 30000, lvl: 35 },
  { k: 't2_espada', n: 1, need: [['barra_obsidiana', 6]], gold: 15000, lvl: 32 }, { k: 't2_couraca', n: 1, need: [['barra_obsidiana', 7]], gold: 18000, lvl: 35 },
];
// 2.1: a experiência da receita acompanha o material gasto. Antes ela era quase igual para tudo, e quem abria o nível 3
// precisava de 90 minérios de cobre para poder usar o primeiro minério de ferro; do 15 ao 30 eram mais de mil.
const FORJA_XP = { barra_cobre: 8, barra_ferro: 20, barra_prata: 60, barra_mithril: 150, barra_obsidiana: 350, perola: 20 };
RV.forjaXp = (r) => FORJA_XP[r.k] || Math.max(6 + r.lvl, Math.round(r.need.reduce((a, [k, n]) => a + (FORJA_XP[k] || 0) * n, 0) * 0.6), Math.round((r.gold || 0) / 500));
RV.craftXpDe = (lv) => 15 * (lv - 1) * (lv - 1); // experiência total que abre o nível

// ---------------------------------------------------------------- conquistas e títulos
const A = (id, nome, titulo, desc, ok) => ({ id, nome, titulo, desc, ok });
RV.ACHIEVEMENTS = [
  A('primeiro_sangue', 'Primeiro Sangue', 'Desperto', 'Derrote sua primeira criatura.', (p) => kills(p) >= 1),
  A('cacador_100', 'Caçador', 'Caçador', 'Derrote 100 criaturas.', (p) => kills(p) >= 100),
  A('cacador_1000', 'Flagelo das Feras', 'Flagelo', 'Derrote 1.000 criaturas.', (p) => kills(p) >= 1000),
  A('cacador_10000', 'Lenda da Caçada', 'Lenda da Caçada', 'Derrote 10.000 criaturas.', (p) => kills(p) >= 10000),
  A('nivel_25', 'Marcado Experiente', 'Experiente', 'Chegue ao nível 25.', (p) => p.level >= 25),
  A('nivel_50', 'Veterano', 'Veterano', 'Chegue ao nível 50.', (p) => p.level >= 50),
  A('nivel_100', 'Centenário', 'Centenário', 'Chegue ao nível 100.', (p) => p.level >= 100),
  A('nivel_250', 'Ascendido', 'Ascendido', 'Chegue ao nível 250.', (p) => p.level >= 250),
  A('nivel_500', 'Eterno', 'o Eterno', 'Chegue ao nível 500.', (p) => p.level >= 500),
  A('bestiario_50', 'Naturalista', 'Naturalista', 'Registre 50 criaturas diferentes no Bestiário.', (p) => species(p) >= 50),
  A('bestiario_150', 'Estudioso das Feras', 'Estudioso', 'Registre 150 criaturas diferentes.', (p) => species(p) >= 150),
  A('bestiario_300', 'Enciclopédia Viva', 'Enciclopédia Viva', 'Registre 300 criaturas diferentes.', (p) => species(p) >= 300),
  A('bestiario_500', 'Conhece Todas', 'Mestre do Bestiário', 'Registre 500 criaturas diferentes.', (p) => species(p) >= 500),
  A('abismo_10', 'Descida', 'Mergulhador', 'Chegue ao andar 10 do Abismo das Eras.', (p) => (p.depth || 0) >= 10),
  A('abismo_25', 'Profundezas', 'Abissal', 'Chegue ao andar 25 do Abismo.', (p) => (p.depth || 0) >= 25),
  A('abismo_40', 'Fundo do Abismo', 'Senhor do Abismo', 'Chegue ao andar 40 do Abismo.', (p) => (p.depth || 0) >= 40),
  A('coroa', 'A Coroa Partida', 'Portador da Coroa', 'Conclua a missão principal.', (p) => (p.quests && p.quests.main) >= 3),
  A('missoes_5', 'Prestativo', 'Prestativo', 'Conclua 5 missões extras.', (p) => sideDone(p) >= 5),
  A('minerador', 'Minerador', 'Minerador', 'Chegue ao nível 20 em Mineração.', (p) => craft(p, 'mine') >= 20),
  A('pescador', 'Pescador', 'Pescador', 'Chegue ao nível 20 em Pesca.', (p) => craft(p, 'fish') >= 20),
  A('ferreiro', 'Ferreiro', 'Mestre Ferreiro', 'Chegue ao nível 20 em Forja.', (p) => craft(p, 'forge') >= 20),
  A('mercador', 'Mercador', 'Mercador', 'Venda 10 itens no Mercado.', (p) => (p.stats && p.stats.sold) >= 10),
  A('guilda', 'Irmandade', 'Irmão de Armas', 'Entre numa guilda.', (p) => !!p.guild),
  A('arena_10', 'Gladiador', 'Gladiador', 'Vença 10 lutas na arena.', (p) => (p.stats && p.stats.arenaWins) >= 10),
  A('evento', 'Caçador de Arautos', 'Caçador de Arautos', 'Ajude a derrotar um chefe de evento.', (p) => (p.stats && p.stats.events) >= 1),
];
const kills = (p) => Object.values(p.bestiary || {}).reduce((a, b) => a + b, 0);
const species = (p) => Object.keys(p.bestiary || {}).length;
const sideDone = (p) => Object.values((p.quests && p.quests.side) || {}).filter((s) => s && s.s === 2).length;
const craft = (p, k) => ((p.craft || {})[k] || {}).lv || 1;
RV.craftLevelFor = (xp) => Math.floor(1 + Math.sqrt(xp / 15));

// ---------------------------------------------------------------- extensões do mundo
const W = RV.World.prototype;
const metaInit = (w) => { if (!w.meta) w.meta = {}; const m = w.meta; m.market = m.market || []; m.credits = m.credits || {}; m.guilds = m.guilds || {}; m.wars = m.wars || []; m.nextId = m.nextId || 1; m.event = m.event || { next: 0 }; return m; };
const touch = (w) => { w.metaDirty = 1; };

W.handleSys = function (p, m) {
  switch (m.t) {
    case 'craft': return this.doCraft(p, m.k, m.n);
    case 'report': return this.report(p, String(m.name || ''), String(m.why || ''), String(m.txt || ''));
    case 'opiniao': return this.opiniao(p, String(m.tipo || ''), String(m.txt || ''));
    case 'opMinhas': return this.opMinhas(p);
    case 'forgeOpen': return this.sendTo(p, { t: 'forge', upgrade: true });
    case 'encanta': return this.encanta(p, m);
    case 'upgrade': return this.doUpgrade(p, m.w === 'eq' ? 'eq' : 'bp', m.w === 'eq' ? String(m.s || '') : m.s | 0, m.k === undefined ? null : [String(m.k), m.r | 0]);
    case 'title': p.title = (RV.ACHIEVEMENTS.find((a) => a.titulo === m.v && (p.ach || {})[a.id]) || {}).titulo || ''; p.dirty.stats = 1; return;
    case 'mkList': return this.sendTo(p, { t: 'market', offers: metaInit(this).market.slice(-400), mine: p.name });
    case 'mkSell': return this.marketSell(p, m.i | 0, m.n | 0, m.price | 0);
    case 'mkBuy': return this.marketBuy(p, m.id | 0);
    case 'mkCancel': return this.marketCancel(p, m.id | 0);
    case 'gCreate': return this.guildCreate(p, String(m.name || ''), String(m.tag || ''));
    case 'gInvite': return this.guildInvite(p, String(m.name || ''));
    case 'gAccept': return this.guildAccept(p, m.id | 0);
    case 'gLeave': return this.guildLeave(p);
    case 'gKick': return this.guildKick(p, String(m.name || ''));
    case 'gRank': return this.guildRank(p, String(m.name || ''), m.rank | 0);
    case 'gInfo': return this.sendGuild(p);
    case 'gWar': return this.guildWar(p, String(m.tag || ''));
    case 'gWarAccept': return this.guildWarAccept(p, m.id | 0);
    case 'achList': return this.sendTo(p, { t: 'ach', got: p.ach || {}, title: p.title || '', craft: p.craft || {} });
  }
};

// ---------------------------------------------------------------- ofícios
W.craftXp = function (p, k, xp) { p.craft = p.craft || {}; const c = (p.craft[k] = p.craft[k] || { xp: 0, lv: 1 }); c.xp += xp; const lv = RV.craftLevelFor(c.xp); if (lv > c.lv) { c.lv = lv; this.msg(p, 'log', `Você avançou para o nível ${lv} em ${{ mine: 'Mineração', fish: 'Pesca', forge: 'Forja' }[k]}.`); this.fx(p.map, p.x, p.y, 'holy'); } p.dirty.stats = 1; };
// minérios possíveis num mapa com certo nível de Mineração; as Minas de Ferro sempre têm ferro (1.76)
RV.ORES = ORES.map(([k, name, , need]) => ({ k, name, need }));
RV.oresAt = (map, lv) => { const ml = RV.mapLevel(map) || 1; return ORES.filter(([k, , , need]) => need <= Math.max(lv * 3, ml) || (k === 'minerio' && RV.MAPS[map].id === 'minas_ferro')); };
// regiões com muitas pedras onde cada minério já sai com Mineração 1 (conferidas em tests/guias.test.js)
RV.ORE_MAPS = { minerio_cobre: ['campos_aurora', 'costa_naufragios'], minerio: ['minas_ferro', 'recifes_coral', 'picos_gelo'], minerio_prata: ['ermos_cinza', 'caldeirao', 'abismo_cristal'], minerio_mithril: ['abismo_17', 'abismo_18'], minerio_obsidiana: ['abismo_17', 'abismo_18'] };
// criaturas que deixam cair um item, com o mapa mais fácil de cada uma: [{ m, name, map, lvl, ch, n }]
const fontes = {};
RV.sourcesOf = (k) => fontes[k] ||= (() => {
  const out = []; RV.MAPS.forEach((d, map) => { if (d.evento || d.segredo || (d.abyss || 0) > 40) return; for (const [m] of d.mons || []) { const md = RV.MONSTERS[m], l = md && (md.loot || []).find((x) => x[0] === k); if (l) out.push({ m, name: md.name, boss: md.boss ? 1 : 0, map, lvl: RV.mapLevel(map) || 1, get ch() { return RV.admDrop(k, l[1]); }, n: l[2] || 1 }); } });
  return out.sort((a, b) => a.lvl - b.lvl || b.ch * b.n - a.ch * a.n);
})();
// a melhor região para o nível do herói: entre as permitidas, a que rende mais por criatura
RV.bestSource = (k, level) => { const all = RV.sourcesOf(k).filter((s) => !s.boss), ok = all.filter((s) => s.lvl <= level); return (ok.length ? ok : all.slice(0, 1)).reduce((a, b) => (!a || b.ch * b.n > a.ch * a.n * 1.2 ? b : a), null); };

const mineableObjects = new Set(['rock', 'boulder', 'stalagmite', 'crystal', 'lavarock']);
RV.isMineable = (map, object) => map?.def.kind !== 'town' && mineableObjects.has(object?.k);
W.useSys = function (p, x, y, od) {
  const m = this.maps[p.map], now = this.now, key = `${p.map}:${x},${y}`; this.nodes = this.nodes || new Map();
  if (od && od.k === 'anvil') { this.sendTo(p, { t: 'forge', recipes: RV.RECIPES.map((r) => r.k) }); this.msg(p, 'log', 'Bigorna: escolha o que forjar.'); return true; }
  if (RV.isMineable(m, od)) {
    if (!this.count(p, 'picareta')) { this.msg(p, 'log', 'Para minerar, leve uma Picareta (vende na Mercadora Mirela e no ferreiro Borin).'); return true; }
    if (now < (p.toolAt || 0)) return true; p.toolAt = now + 1500;
    if ((this.nodes.get(key) || 0) > now) { this.msg(p, 'log', 'Este veio está esgotado. Volte mais tarde.'); return true; }
    const lv = craft(p, 'mine'), ml = RV.mapLevel(p.map) || 1; const pool = RV.oresAt(p.map, lv);
    if (Math.random() < 0.35 + Math.min(0.4, lv / 100)) { const [k] = pool[Math.min(pool.length - 1, Math.floor(Math.random() * pool.length * (0.6 + Math.random() * 0.6)))]; this.addItem(p, k, 1, true); this.msg(p, 'log', `Você minerou ${RV.ITEMS[k].name}.`); this.craftXp(p, 'mine', 4 + ORES.findIndex((o) => o[0] === k) * 3); if (Math.random() < 0.25) this.nodes.set(key, now + 60000); }
    else { this.msg(p, 'log', 'A picareta bate na pedra... nada desta vez.'); this.craftXp(p, 'mine', 1); }
    this.fx(p.map, x, y, 'hit'); return true;
  }
  const g = RV.GROUNDS[m.g(x, y)]; if (g && (g.k === 'water' || g.k === 'deepwater')) {
    if (!this.count(p, 'vara_pesca')) { this.msg(p, 'log', 'Para pescar, leve uma Vara de Pesca (vende na Mercadora Mirela).'); return true; }
    if (now < (p.toolAt || 0)) return true; p.toolAt = now + 2000; const lv = craft(p, 'fish');
    if (Math.random() < 0.3 + Math.min(0.4, lv / 80)) { const roll = Math.random() * (1 + lv / 25); const k = roll > 1.6 && Math.random() < 0.3 ? 'perola' : roll > 1.2 ? 'enguia_brilhante' : roll > 0.8 ? 'peixe_dourado' : 'peixe'; this.addItem(p, k, 1, true); this.msg(p, 'log', `Você pescou ${RV.ITEMS[k].name}!`); this.craftXp(p, 'fish', { peixe: 4, peixe_dourado: 8, enguia_brilhante: 12, perola: 20 }[k]); }
    else { this.msg(p, 'log', 'Nada mordeu a isca.'); this.craftXp(p, 'fish', 1); }
    this.fx(p.map, x, y, 'ice'); return true;
  }
  return false;
};
W.nearAnvil = function (p) { const m = this.maps[p.map]; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const o = m.inb(p.x + dx, p.y + dy) && m.o(p.x + dx, p.y + dy); if (o && RV.OBJECTS[o].k === 'anvil') return true; } return false; };
// aprimorar na bigorna: Fragmentos Abissais + moedas; até +5 nunca falha, depois a chance cai (mínimo 30%); falhar só gasta o material
// 1.90: encantar na bigorna. Troca o encantamento anterior; nunca falha.
W.encanta = function (p, m) {
  const onde = m.w === 'eq' ? 'eq' : 'bp', inst = onde === 'eq' ? (Object.hasOwn(p.eq, String(m.s)) ? p.eq[String(m.s)] : null) : p.bp[m.s | 0], id = String(m.id), g = m.g | 0, diz = (t) => { this.msg(p, 'log', t); this.sendTo(p, { t: 'upRes' }); };
  if (!inst || inst.k !== String(m.k) || (inst.r | 0) !== (m.r | 0)) return diz('A mochila mudou. Escolha o item de novo.'); if (!Object.hasOwn(RV.ENC, id) || g < 1 || g > 3) return; const e = RV.ENC[id], it = RV.ITEMS[inst.k]; if (!RV.canRarity(inst.k) || it.slot !== e.slot) return diz('Esse encantamento não serve nesta peça.');
  if (!this.nearAnvil(p)) return diz('Fique ao lado de uma bigorna para encantar.'); const c = RV.encCusto(id, g), at = RV.encDe(inst); if (at && at.id === id && at.g === g) return diz('Esta peça já tem esse encantamento.'); if (p.level < c.lvl) return diz(`Requer nível ${c.lvl}.`);
  if (this.count(p, c.k) < c.n) return diz(`Faltam materiais: ${c.n}x ${RV.ITEMS[c.k].name}.`); if (c.ess && this.count(p, 'essencia') < c.ess) return diz(`Faltam materiais: ${c.ess}x ${RV.ITEMS.essencia.name}.`); if (p.gold < c.gold) return diz(`Faltam moedas: ${c.gold}.`);
  const r = (inst.r | 0) % 1000 + 1000 * (10 * e.n + g); if (onde === 'bp' && inst.n > 1 && !this.canAdd(p, inst.k, 1, r, false)) return diz('Libere um espaço para separar o item aprimorado.');
  this.removeItem(p, c.k, c.n); if (c.ess) this.removeItem(p, 'essencia', c.ess); p.gold -= c.gold; const novo = { ...inst, n: 1, r }; if (onde === 'eq') inst.r = r; else { if (--inst.n === 0) p.bp.splice(p.bp.indexOf(inst), 1); RV.mergeBackpackItem(p.bp, novo); }
  p.dirty.inv = 1; p.dirty.stats = 1; this.recalc(p); this.craftXp(p, 'forge', 15 * g); this.fx(p.map, p.x, p.y, 'holy'); diz(`Encantado: ${RV.itemName(novo)}.`); this.onSave(this.serialize(p));
};
W.doUpgrade = function (p, where, s, want) {
  const inst = where === 'eq' ? (Object.prototype.hasOwnProperty.call(p.eq, s) ? p.eq[s] : null) : p.bp[s];
  // a mochila pode ter mudado entre o toque e o pedido: só aprimora se ainda for o item que o jogador viu (1.76)
  if (want && (!inst || inst.k !== want[0] || (inst.r | 0) !== want[1])) { this.msg(p, 'log', 'A mochila mudou. Escolha o item de novo.'); this.sendTo(p, { t: 'upRes' }); return; }
  if (!inst || !inst.k || !RV.canRarity(inst.k)) { this.msg(p, 'log', 'Escolha uma arma, escudo ou peça de armadura.'); return; }
  if (!this.nearAnvil(p)) { this.msg(p, 'log', 'Fique ao lado de uma bigorna para aprimorar.'); return; }
  const u = RV.upOf(inst); if (u >= RV.UP_MAX) { this.msg(p, 'log', `${RV.itemName(inst)} já está no máximo (+${RV.UP_MAX}).`); return; }
  const c = RV.upCost(inst); if (this.count(p, 'fragmento_abissal') < c.frag) { this.msg(p, 'log', `Faltam Fragmentos Abissais: precisa de ${c.frag}. Veja onde achar em Guias, Pedras e minerais.`); return; }
  if (p.gold < c.gold) { this.msg(p, 'log', `Faltam moedas: ${c.gold}.`); return; }
  const nextRarity = (Math.floor((inst.r | 0) / 1000) * 1000) + RV.rarIdx(inst.r) + 10 * (u + 1); // mantém o encantamento
  const split = where === 'bp' && inst.n > 1;
  if (split && !this.canAdd(p, inst.k, 1, nextRarity)) {
    this.msg(p, 'log', 'Libere um espaço para separar o item aprimorado.');
    return;
  }
  this.removeItem(p, 'fragmento_abissal', c.frag); p.gold -= c.gold; p.dirty.inv = 1; this.craftXp(p, 'forge', 10 + u * 3);
  if (Math.random() < c.chance) { const improved = { ...inst, n: 1, r: nextRarity };
    if (where === 'bp') {
      if (--inst.n === 0) p.bp.splice(p.bp.indexOf(inst), 1);
      RV.mergeBackpackItem(p.bp, improved);
    } else inst.r = nextRarity; this.fx(p.map, p.x, p.y, 'holy'); this.msg(p, 'log', `Sucesso! Agora é ${RV.itemName(improved)}.`); if (where === 'eq') { this.recalc(p); p.dirty.stats = 1; } (p.stats = p.stats || {}).upgrades = (p.stats.upgrades | 0) + 1; }
  else { this.fx(p.map, p.x, p.y, 'fire'); this.msg(p, 'log', `O aprimoramento falhou. ${RV.itemName(inst)} continua igual; o material foi gasto.`); }
  this.sendTo(p, { t: 'upRes' });
};
W.doCraft = function (p, k, vezes) {
  const r = RV.RECIPES.find((x) => x.k === k); if (!r) return; const max = Math.max(1, Math.min(50, vezes | 0)); let feitas = 0, nome = '';
  if (!this.nearAnvil(p)) { this.msg(p, 'log', 'Fique ao lado de uma bigorna para forjar.'); return; }
  while (feitas < max) {
    const para = (t) => { if (!feitas) this.msg(p, 'log', t); return true; };
    if (craft(p, 'forge') < r.lvl) { para(`Precisa de Forja nível ${r.lvl}.`); break; }
    const falta = r.need.find(([mk, n]) => this.count(p, mk) < n); if (falta) { para(`Faltam materiais: ${falta[1]}× ${RV.ITEMS[falta[0]].name}.`); break; }
    if (p.gold < r.gold) { para(`Faltam moedas: ${r.gold}.`); break; }
    for (const [mk, n] of r.need) this.removeItem(p, mk, n); p.gold -= r.gold; p.dirty.inv = 1;
    const rr = RV.canRarity(r.k) ? RV.rollRarity(1 + craft(p, 'forge') / 40) : 0; this.addItem(p, r.k, r.n, true, rr); feitas++; nome = RV.itemName({ k: r.k, r: rr }); this.craftXp(p, 'forge', RV.forjaXp(r));
    (p.stats = p.stats || {}).crafted = (p.stats.crafted | 0) + 1;
  }
  if (feitas) { this.msg(p, 'log', `Você forjou ${feitas * r.n > 1 ? feitas * r.n + '× ' : ''}${nome}.`); this.fx(p.map, p.x, p.y, 'fire'); }
};

// ---------------------------------------------------------------- moderação
// filtro de palavrões: troca a palavra por asteriscos, mantendo a primeira letra
const PALAVROES = ['porra', 'caralho', 'merda', 'buceta', 'puta', 'puto', 'putinha', 'fdp', 'pqp', 'vsf', 'vtnc', 'arrombado', 'arrombada', 'cuzao', 'cuzão', 'viado', 'otario', 'otário', 'babaca', 'desgraçado', 'desgraçada', 'vagabunda', 'vagabundo', 'corno', 'retardado', 'retardada', 'foda', 'fodase', 'foda-se', 'fuck', 'fucking', 'shit', 'bitch', 'cunt', 'nigger', 'nigga', 'faggot', 'retard', 'whore', 'slut', 'asshole'];
const norm = (w) => w.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/0/g, 'o').replace(/1/g, 'i').replace(/3/g, 'e').replace(/4|@/g, 'a').replace(/5|\$/g, 's').replace(/(.)\1+/g, '$1');
const PSET = new Set(PALAVROES.map(norm));
RV.filtraChat = (text) => text.replace(/[\p{L}\p{N}@$-]+/gu, (w) => (PSET.has(norm(w)) ? w[0] + '*'.repeat(Math.max(2, w.length - 1)) : w));
RV.MOTIVOS = { ofensa: 'Ofensa ou assédio', trapaca: 'Trapaça ou robô', golpe: 'Golpe em negociação', nome: 'Nome impróprio', spam: 'Spam ou propaganda', outro: 'Outro' };
W.report = function (p, name, why, txt) {
  if (!RV.own(RV.MOTIVOS, why)) why = 'outro'; name = name.slice(0, 30).trim(); if (!name || name.toLowerCase() === p.name.toLowerCase()) return;
  if (p.reportAt > this.now - 60e3) { this.msg(p, 'log', 'Espere um minuto antes de outra denúncia.'); return; } p.reportAt = this.now;
  const M = metaInit(this); M.reports = M.reports || []; const o = this.findOnline(name);
  M.reports.push({ id: M.nextId++, at: this.now, by: p.name, name: o ? o.name : name, why, txt: txt.slice(0, 300), map: RV.MAPS[(o || p).map].id, chat: o && o.chatLog ? o.chatLog.slice(-15) : [] });
  if (M.reports.length > 300) M.reports.splice(0, M.reports.length - 300); touch(this);
  this.msg(p, 'log', `Denúncia contra ${o ? o.name : name} enviada à administração. Obrigado. Você também pode silenciar o jogador para não ver mais as mensagens dele.`);
};

// 1.79: reclamações e ideias dos jogadores. Ficam em meta.opinioes, aparecem no painel do administrador e podem ser respondidas.
RV.OPINIOES = { melhoria: 'Ideia de melhoria', reclamacao: 'Reclamação', erro: 'Erro no jogo', elogio: 'Elogio' };
W.opiniao = function (p, tipo, txt) {
  const M = metaInit(this), dizer = (ok, text) => { this.sendTo(p, { t: 'opOk', ok, text }); return ok; }; M.opinioes = M.opinioes || [];
  if (!RV.own(RV.OPINIOES, tipo)) return dizer(0, 'Escolha o tipo da mensagem.');
  txt = txt.replace(/[\u0000-\u0009\u000b-\u001f]/g, '').trim().slice(0, 600); if (txt.length < 10) return dizer(0, 'Escreva pelo menos 10 letras.');
  const hoje = M.opinioes.filter((o) => o.by === p.name && this.now - o.at < 864e5); if (hoje.length >= 5) return dizer(0, 'Você já enviou 5 mensagens hoje. Volte amanhã.');
  if (hoje.some((o) => this.now - o.at < 60e3)) return dizer(0, 'Espere um minuto antes de enviar outra.');
  M.opinioes.push({ id: M.nextId++, at: this.now, by: p.name, lv: p.level, voc: p.voc, map: RV.MAPS[p.map].id, tipo, txt, v: RV.VERSION });
  if (M.opinioes.length > 500) { const i = M.opinioes.findIndex((o) => o.lida); M.opinioes.splice(i < 0 ? 0 : i, 1); } touch(this); // guarda as não lidas por mais tempo
  dizer(1, 'Mensagem enviada. Obrigado por ajudar o Runavar!'); this.opMinhas(p); return 1;
};
// envia as últimas mensagens do jogador; resposta que ele ainda não viu vai marcada como nova (uma vez só)
W.opMinhas = function (p) {
  const l = ((this.meta || {}).opinioes || []).filter((o) => o.by === p.name).slice(-5).reverse();
  this.sendTo(p, { t: 'opMinhas', l: l.map((o) => ({ at: o.at, tipo: o.tipo, txt: o.txt, lida: o.lida ? 1 : 0, resp: o.resp || '', nova: o.resp && !o.visto ? 1 : 0 })) });
  for (const o of l) if (o.resp && !o.visto) { o.visto = 1; touch(this); }
};

// ---------------------------------------------------------------- montarias
// ---------------------------------------------------------------- mercado
W.inTown = function (p) { return this.maps[p.map].def.kind === 'town'; };
W.marketSell = function (p, i, n, price) {
  const M = metaInit(this); if (!this.inTown(p)) { this.msg(p, 'log', 'O Mercado só funciona dentro das cidades.'); return; }
  const s = p.bp[i]; if (!s) return; const it = RV.ITEMS[s.k]; if (!it || it.quest || it.mount || it.preso) { this.msg(p, 'log', 'Esse item não pode ir ao Mercado.'); return; }
  n = Math.max(1, Math.min(s.n, n || s.n)); price = Math.max(1, Math.min(1e9, price)); if (M.market.filter((o) => o.seller === p.name).length >= 30) { this.msg(p, 'log', 'Você já tem 30 ofertas no Mercado.'); return; }
  const fee = Math.max(1, Math.floor(price * 0.02)); if (p.gold < fee) { this.msg(p, 'log', `A taxa de anúncio é ${fee} moedas (2%).`); return; }
  p.gold -= fee; const item = { k: s.k, n }; if (s.r) item.r = s.r; s.n -= n; if (s.n <= 0) p.bp.splice(i, 1); p.dirty.inv = 1;
  const o = { id: M.nextId++, seller: p.name, item, price, at: this.now }; M.market.push(o); touch(this);
  this.msg(p, 'log', `Oferta publicada: ${n > 1 ? n + '× ' : ''}${RV.itemName(item)} por ${price} moedas (taxa ${fee}).`); this.handleSys(p, { t: 'mkList' });
};
W.marketBuy = function (p, id) {
  const M = metaInit(this), nao = (x) => { this.msg(p, 'log', x); this.sendTo(p, { t: 'lojaMsg', ok: 0, x }); }; if (!this.inTown(p)) return nao('O Mercado só funciona dentro das cidades.');
  const i = M.market.findIndex((o) => o.id === id); if (i < 0) { this.msg(p, 'log', 'Essa oferta não existe mais.'); return this.handleSys(p, { t: 'mkList' }); }
  const o = M.market[i]; if (o.seller === p.name) return this.marketCancel(p, id); if (p.gold < o.price) return nao(`Faltam moedas: esta oferta custa ${o.price}.`);
  if (this.cabePeso && !this.cabePeso(p, o.item.k, o.item.n)) return nao(`Este lote pesa ${Math.ceil(RV.peso(o.item.k) * o.item.n)} kg e só cabem ${Math.max(0, Math.floor(RV.cargaMax(p) - RV.cargaTotal(p)))} kg. Venda ou guarde alguma coisa no baú.`);
  if (!this.canAdd(p, o.item.k, o.item.n, o.item.r)) return nao('Sua mochila está cheia.');
  M.market.splice(i, 1); p.gold -= o.price; this.addItem(p, o.item.k, o.item.n, true, o.item.r); p.dirty.inv = 1; touch(this);
  const sel = this.findOnline(o.seller); if (sel) { sel.gold += o.price; sel.dirty.inv = 1; (sel.stats = sel.stats || {}).sold = (sel.stats.sold | 0) + 1; this.msg(sel, 'log', `Mercado: ${p.name} comprou ${RV.itemName(o.item)} por ${o.price} moedas.`); }
  else { M.credits[low(o.seller)] = (M.credits[low(o.seller)] || { gold: 0, sold: 0 }); M.credits[low(o.seller)].gold += o.price; M.credits[low(o.seller)].sold++; if (this.onNotify) this.onNotify('sale', { name: o.seller, buyer: p.name, item: RV.itemName(o.item), price: o.price }); }
  this.msg(p, 'log', `Você comprou ${RV.itemName(o.item)} por ${o.price} moedas.`); this.handleSys(p, { t: 'mkList' });
};
W.marketCancel = function (p, id) { const M = metaInit(this); const i = M.market.findIndex((o) => o.id === id && o.seller === p.name); if (i < 0) return; const o = M.market[i]; M.market.splice(i, 1); touch(this); this.addItem(p, o.item.k, o.item.n, true, o.item.r); this.msg(p, 'log', 'Oferta retirada; o item voltou.'); this.handleSys(p, { t: 'mkList' }); };
// vendas feitas enquanto o vendedor estava fora: entram no login
W.payCredits = function (p) { const M = metaInit(this); const c = M.credits[low(p.name)]; if (!c) return; delete M.credits[low(p.name)]; touch(this); p.gold += c.gold; (p.stats = p.stats || {}).sold = (p.stats.sold | 0) + c.sold; p.dirty.inv = 1; this.msg(p, 'log', `Mercado: enquanto você estava fora, ${c.sold} venda(s) renderam ${c.gold} moedas.`); };

// ---------------------------------------------------------------- guildas
const RANKS = ['Membro', 'Vice-líder', 'Líder'];
W.guildOf = function (p) { const g = p.guild && metaInit(this).guilds[p.guild]; return g || null; };
W.guildCreate = function (p, name, tag) {
  const M = metaInit(this); name = name.trim().replace(/\s+/g, ' '); tag = tag.trim().toUpperCase();
  if (p.guild) { this.msg(p, 'log', 'Você já está numa guilda.'); return; }
  if (!/^[A-Za-zÀ-ÿ' ]{3,24}$/.test(name) || !/^[A-Z0-9]{2,4}$/.test(tag)) { this.msg(p, 'log', 'Nome de 3 a 24 letras e sigla de 2 a 4 letras ou números.'); return; }
  if (RV.nomeReservado(name) || RV.nomeReservado(tag)) { this.msg(p, 'log', 'Esse nome é reservado à administração. Escolha outro.'); return; }
  if (Object.values(M.guilds).some((g) => low(g.name) === low(name) || g.tag === tag)) { this.msg(p, 'log', 'Já existe uma guilda com esse nome ou sigla.'); return; }
  const cost = RV.CONFIG.guildCost ?? 10000; if (p.gold < cost) { this.msg(p, 'log', `Fundar uma guilda custa ${cost} moedas.`); return; }
  p.gold -= cost; p.dirty.inv = 1; const id = M.nextId++; M.guilds[id] = { id, name, tag, members: { [p.name]: 2 }, created: Date.now(), wins: 0 }; p.guild = id; touch(this); p.dirty.stats = 1;
  this.broadcast({ t: 'msg', ch: 'world', text: `${p.name} fundou a guilda ${name} [${tag}].`, sys: 1 }); this.sendGuild(p);
};
W.guildInvite = function (p, name) { const g = this.guildOf(p); if (!g || g.members[p.name] < 1) { this.msg(p, 'log', 'Só líder e vice convidam.'); return; } const t = this.findOnline(name); if (!t || !t.send) { this.msg(p, 'log', 'Esse jogador não está online.'); return; } if (t.guild) { this.msg(p, 'log', `${t.name} já tem guilda.`); return; } t.guildInvite = g.id; this.sendTo(t, { t: 'gInv', id: g.id, name: g.name, tag: g.tag, from: p.name }); this.msg(p, 'log', `Convite enviado a ${t.name}.`); };
W.guildAccept = function (p, id) { const g = metaInit(this).guilds[id]; if (!g || p.guildInvite !== id || p.guild) return; p.guildInvite = 0; g.members[p.name] = 0; p.guild = id; touch(this); p.dirty.stats = 1; this.guildNote(g, `${p.name} entrou na guilda.`); this.sendGuild(p); };
W.guildLeave = function (p) { const g = this.guildOf(p); if (!g) return; const wasLeader = g.members[p.name] === 2; delete g.members[p.name]; p.guild = 0; p.dirty.stats = 1; touch(this); const rest = Object.keys(g.members);
  if (!rest.length) { delete metaInit(this).guilds[g.id]; this.msg(p, 'log', `A guilda ${g.name} foi desfeita.`); } else { if (wasLeader) { const nx = rest.sort((a, b) => g.members[b] - g.members[a])[0]; g.members[nx] = 2; this.guildNote(g, `${nx} agora lidera a guilda.`); } this.guildNote(g, `${p.name} saiu da guilda.`); this.msg(p, 'log', 'Você saiu da guilda.'); } this.sendTo(p, { t: 'guild', g: null }); };
W.guildKick = function (p, name) { const g = this.guildOf(p); if (!g || g.members[p.name] < 1) return; const k = Object.keys(g.members).find((n) => low(n) === low(name)); if (!k || g.members[k] >= g.members[p.name]) { this.msg(p, 'log', 'Você não pode expulsar esse membro.'); return; } delete g.members[k]; const t = this.findOnline(k); if (t) { t.guild = 0; t.dirty.stats = 1; this.sendTo(t, { t: 'guild', g: null }); this.msg(t, 'log', `Você foi removido da guilda ${g.name}.`); } touch(this); this.guildNote(g, `${k} foi removido da guilda.`); };
W.guildRank = function (p, name, rank) { const g = this.guildOf(p); if (!g || g.members[p.name] !== 2) return; const k = Object.keys(g.members).find((n) => low(n) === low(name)); if (!k || k === p.name) return; rank = Math.max(0, Math.min(2, rank)); if (rank === 2) g.members[p.name] = 1; g.members[k] = rank; touch(this); this.guildNote(g, `${k} agora é ${RANKS[rank]}.`); };
W.guildNote = function (g, text) { for (const n of Object.keys(g.members)) { const t = this.findOnline(n); if (t && t.send) { this.sendTo(t, { t: 'msg', ch: 'guild', text, sys: 1 }); this.sendGuild(t); } } };
W.sendGuild = function (p) { const g = this.guildOf(p); if (!g) return this.sendTo(p, { t: 'guild', g: null }); const wars = metaInit(this).wars.filter((w) => w.a === g.id || w.b === g.id).map((w) => { const o = metaInit(this).guilds[w.a === g.id ? w.b : w.a]; return { id: w.id, vs: o ? `${o.name} [${o.tag}]` : '?', on: w.on, us: w.a === g.id ? w.ka : w.kb, them: w.a === g.id ? w.kb : w.ka, ends: w.ends, pending: !w.on && w.b === g.id }; });
  this.sendTo(p, { t: 'guild', g: { id: g.id, name: g.name, tag: g.tag, rank: g.members[p.name], members: Object.entries(g.members).map(([n, r]) => ({ n, r, on: !!(this.findOnline(n) || {}).send })), wars } }); };
W.guildChat = function (p, text) { const g = this.guildOf(p); if (!g) { this.msg(p, 'log', 'Você não está numa guilda.'); return; } for (const n of Object.keys(g.members)) { const t = this.findOnline(n); if (t && t.send) this.sendTo(t, { t: 'msg', ch: 'guild', from: p.name, lvl: p.level, text }); } };
// guerras: líderes declaram, o outro aceita; durante 24 h os membros das duas guildas lutam sem ganhar marca
W.guildWar = function (p, tag) { const M = metaInit(this); const g = this.guildOf(p); if (!g || g.members[p.name] !== 2) { this.msg(p, 'log', 'Só o líder declara guerra.'); return; } const o = Object.values(M.guilds).find((x) => x.tag === tag.toUpperCase()); if (!o || o.id === g.id) { this.msg(p, 'log', 'Guilda não encontrada.'); return; }
  if (M.wars.some((w) => [w.a, w.b].includes(g.id) && [w.a, w.b].includes(o.id))) { this.msg(p, 'log', 'Já existe uma guerra (ou convite) entre vocês.'); return; }
  const w = { id: M.nextId++, a: g.id, b: o.id, on: false, ka: 0, kb: 0, ends: 0 }; M.wars.push(w); touch(this); this.guildNote(g, `Declaração de guerra enviada a ${o.name} [${o.tag}].`); this.guildNote(o, `${g.name} [${g.tag}] declarou guerra! O líder pode aceitar na janela da Guilda.`); };
W.guildWarAccept = function (p, id) { const M = metaInit(this); const g = this.guildOf(p); const w = M.wars.find((x) => x.id === id); if (!g || !w || w.b !== g.id || g.members[p.name] !== 2 || w.on) return; w.on = true; w.ends = Date.now() + 24 * 3600e3; touch(this); const a = M.guilds[w.a];
  this.broadcast({ t: 'msg', ch: 'world', text: `Guerra! ${a.name} [${a.tag}] contra ${g.name} [${g.tag}] por 24 horas.`, sys: 1 }); this.guildNote(a, 'A guerra começou.'); this.guildNote(g, 'A guerra começou.'); };
W.atWar = function (a, b) { if (!a.guild || !b.guild || a.guild === b.guild) return null; return metaInit(this).wars.find((w) => w.on && (!w.ends || w.ends > Date.now()) && ((w.a === a.guild && w.b === b.guild) || (w.a === b.guild && w.b === a.guild))) || null; };
W.warKill = function (killer, dead) { const w = this.atWar(killer, dead); if (!w) return false; if (w.a === killer.guild) w.ka++; else w.kb++; touch(this); const M = metaInit(this); for (const id of [w.a, w.b]) if (M.guilds[id]) this.guildNote(M.guilds[id], `Guerra: ${killer.name} derrubou ${dead.name}. Placar ${w.ka} × ${w.kb}.`); return true; };

// ---------------------------------------------------------------- chefes de evento (aparecem de tempos em tempos)
// chefe de evento só em regiões de caça de verdade (não nos mapas de iniciante) e com ids que existem
const EVENT_MAPS = ['pantano_morvena', 'vale_ventos', 'deserto_kahrsun', 'picos_gelo'];
W.eventTick = function () {
  const M = metaInit(this), now = Date.now(); const every = (RV.CONFIG.eventEveryHours ?? 6) * 3600e3; if (!every) return;
  if (!M.event.next) { M.event.next = now + every; touch(this); }
  if (!M.event.warned && now >= M.event.next - 10 * 60e3 && !M.event.active) { M.event.warned = 1; this.broadcast({ t: 'msg', ch: 'world', text: 'Um Arauto das Eras vai surgir em 10 minutos. Juntem-se!', sys: 1 }); if (this.onNotify) this.onNotify('event', {}); }
  if (now >= M.event.next && !M.event.active) this.startEvent();
  if (M.event.active) { const e = this.ents.get(M.event.active); if (!e || e.dead) { M.event.active = 0; M.event.warned = 0; M.event.next = now + every; touch(this); } }
};
W.startEvent = function (mapId) {
  const M = metaInit(this); const ids = EVENT_MAPS.filter((k) => RV.MAP_INDEX[k] != null); const mi = RV.MAP_INDEX[mapId || ids[Math.floor(Math.random() * ids.length)]];
  const L = 30 + Math.round(Math.random() * 40); const key = 'arauto_eras'; RV.MONSTERS[key] = RV.MONSTERS[key] || { name: 'Arauto das Eras', boss: 1, event: 1, hp: 9000, xp: 9000, atk: 70, arm: 18, speed: 190, look: 9, spr: { t: 'dragon', c: '#3a2a6a', w: '#1a0a3a', b: '#ffd040', big: 1 }, spells: [{ k: 'wave', ch: 0.15, d: [60, 110], el: 'energy', cast: 'O tempo se curva!' }, { k: 'blast', ch: 0.15, d: [50, 90], el: 'death', r: 2 }], loot: [['$', 1, 3000], ['pocao_vida_forte', 1, 5], ['t1_espada', 0.05, 1], ['t1_varinha', 0.05, 1], ['t1_cetro', 0.05, 1], ['t1_arco', 0.05, 1]], desc: 'Chefe de evento · aparece a cada poucas horas num lugar diferente · prepara ondas e explosões.' };
  const m = this.maps[mi]; const sp = m.spots && m.spots.length ? m.spots[Math.floor(Math.random() * m.spots.length)] : [m.w >> 1, m.h >> 1]; const [x, y] = this.findFree(mi, sp[0], sp[1]);
  const e = this.spawnMonster(mi, { m: key, x, y, summon: 1 }); e.summoned = 1; e.eventBoss = 1; M.event.active = e.id; M.event.map = mi; touch(this);
  this.broadcast({ t: 'msg', ch: 'world', text: `O Arauto das Eras surgiu em ${RV.MAPS[mi].name}! Quem ajudar a derrubá-lo ganha recompensa.`, sys: 1 }); return e;
};
W.eventReward = function (t) { if (!t.eventBoss) return; for (const [id, v] of t.dmgBy) { const p = this.ents.get(id); if (!p || p.kind !== 'player' || v.d < 50) continue; (p.stats = p.stats || {}).events = (p.stats.events | 0) + 1; p.gold += 1500; p.dirty.inv = 1; this.gainExp(p, 4000 + p.level * 60); this.msg(p, 'log', 'Recompensa do evento: 1500 moedas e experiência.'); } };

// ---------------------------------------------------------------- conquistas
W.checkAch = function (p) {
  p.ach = p.ach || {}; let got = 0;
  for (const a of RV.ACHIEVEMENTS) if (!p.ach[a.id] && a.ok(p)) { p.ach[a.id] = Date.now(); got++; this.msg(p, 'log', `Conquista: ${a.nome}! Novo título disponível: "${a.titulo}".`); this.fx(p.map, p.x, p.y, 'holy'); }
  if (got) { p.dirty.stats = 1; if (!p.title) p.title = RV.ACHIEVEMENTS.find((a) => p.ach[a.id]).titulo; }
};
// placar da arena
W.arenaResult = function (winner, loser) { if (winner && winner.kind === 'player') { (winner.stats = winner.stats || {}).arenaWins = (winner.stats.arenaWins | 0) + 1; } if (loser) (loser.stats = loser.stats || {}).arenaLosses = (loser.stats.arenaLosses | 0) + 1; };
// métricas anônimas (sem nomes): onde se morre, onde se para de jogar, quanto dura uma sessão
W.metric = function (kind, p, extra) {
  const M = metaInit(this); const m = (M.metrics = M.metrics || { since: Date.now(), deaths: {}, kills: {}, logoutMap: {}, logoutLv: {}, sessions: 0, sessionMin: 0, newChars: {} });
  const map = p && RV.MAPS[p.map] ? RV.MAPS[p.map].id : '?'; const day = new Date().toISOString().slice(0, 10);
  if (kind === 'death') m.deaths[map] = (m.deaths[map] || 0) + 1;
  else if (kind === 'kill') m.kills[map] = (m.kills[map] || 0) + 1;
  else if (kind === 'login') { if (p && p.level <= 1 && !p.exp) m.newChars[day] = (m.newChars[day] || 0) + 1; }
  else if (kind === 'logout') { m.sessions++; m.sessionMin += Math.round((extra || 0) / 60000); m.logoutMap[map] = (m.logoutMap[map] || 0) + 1; const b = Math.floor((p.level || 1) / 10) * 10; m.logoutLv[b] = (m.logoutLv[b] || 0) + 1; }
  touch(this);
};
W.sysTick = function (now) { this.eventTick(); if (this.seasonTick && now >= (this.nextSeason || 0)) { this.nextSeason = now + 3000; this.seasonTick(Date.now()); if (this.socialTick) this.socialTick(); } if (now >= (this.nextAch || 0)) { this.nextAch = now + 3000; for (const p of this.players.values()) if (p.send) this.checkAch(p); } };
})();
