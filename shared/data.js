// RUNAVAR — A Marca da Cinza
// Dados do jogo: vocações, itens, monstros, magias, NPCs e mundo (26 mapas).
// Este arquivo é compartilhado entre servidor (Node) e cliente (navegador).
(function () {
const RV = (globalThis.RV = globalThis.RV || {});

RV.GAME_NAME = 'Runavar';
RV.GAME_SUBTITLE = 'A Marca da Cinza';
RV.VERSION = '2.10.0';

// ---------------------------------------------------------------- VOCAÇÕES
RV.VOCATIONS = {
  guardiao:  { name: 'Guardião',  desc: 'Muralha viva. Espadas, machados e escudos; muita vida, pouca mana.',
               hpLv: 15, mpLv: 5,  meleeMul: 1.1, distMul: 2.0, magicMul: 3.0, regenHp: 8, regenMp: 1, head: 'helm', areaMana: 0.5, melee: 1 },
  batedor:   { name: 'Batedor',   desc: 'Caçador das fronteiras. Arcos, lanças e magias sagradas.',
               hpLv: 10, mpLv: 15, meleeMul: 1.2, distMul: 1.1, magicMul: 1.4, regenHp: 2, regenMp: 2, head: 'hood' },
  arcanista: { name: 'Arcanista', desc: 'Domador da chama e do raio. Varinhas e magias de destruição.',
               hpLv: 5,  mpLv: 30, meleeMul: 2.0, distMul: 2.0, magicMul: 1.1, regenHp: 1, regenMp: 4, head: 'wizard' },
  ritualista:{ name: 'Ritualista',desc: 'Guardiã do gelo e da cura. Cetros, magias de gelo e cura em grupo.',
               hpLv: 5,  mpLv: 30, meleeMul: 2.0, distMul: 2.0, magicMul: 1.1, regenHp: 1, regenMp: 4, head: 'circlet' },
};

// fórmula de experiência no estilo clássico
// mana de uma magia para a vocação: heróis corpo a corpo gastam menos nas magias de área
// mochila: 40 espaços (mude em config.json com "bpSlots")
RV.depotCap = () => (RV.CONFIG && RV.CONFIG.depotSlots) || 400; // baú: 150 espaços até a 1.74
RV.bpCap = () => (RV.CONFIG && RV.CONFIG.bpSlots) || 40; // shared/classico.js soma os espaços da mochila equipada (1.85)
RV.spellMana = (voc, sp) => { const v = RV.VOCATIONS[voc]; return Math.ceil(sp.mana * (v && v.areaMana && ['aoe', 'wave', 'ball'].includes(sp.kind) ? v.areaMana : 1)); };
RV.expForLevel = (L) => Math.floor((50 / 3) * (L * L * L - 6 * L * L + 17 * L - 12));

// ---------------------------------------------------------------- CHÃOS / OBJETOS
// p = prioridade de borda (chão de maior prioridade "invade" o vizinho), s = velocidade do chão
// casas que o servidor envia para cada lado e para cima/baixo do herói (mapa sem faixas pretas no PC e no celular em pé)
RV.VISTA = [11, 10];
RV.GROUNDS = [
  null,
  { k: 'grass',   s: 110, p: 5,  c: ['#3f7a2a', '#336823', '#4d8c33', '#5a9a3c'] },        // 1
  { k: 'dirt',    s: 105, p: 3,  c: ['#7a5a35', '#6a4d2c', '#876642', '#5c4226'] },        // 2
  { k: 'road',    s: 90, p: 8,  c: ['#8f8a7c', '#7b766a', '#a29d8e', '#5f5b51'], pat: 'cobble' }, // 3
  { k: 'sand',    s: 120, p: 4,  c: ['#d6c08a', '#c7ae74', '#e3cf9c', '#b39a63'] },        // 4
  { k: 'water',   s: 0,   p: 1,  c: ['#2a5d9e', '#234f88', '#3a72b5', '#1b3f70'], block: 1, anim: 1, pat: 'water' }, // 5
  { k: 'wood',    s: 95, p: 9,  c: ['#8a5a2b', '#744a22', '#9c6a36', '#5a3818'], pat: 'planks' }, // 6
  { k: 'stone',   s: 95, p: 9,  c: ['#7d7d78', '#6a6a66', '#8e8e88', '#55554f'], pat: 'tiles' },  // 7
  { k: 'marble',  s: 95, p: 10, c: ['#d8d4cc', '#c4c0b6', '#ebe7df', '#a9a49a'], pat: 'tiles' },  // 8
  { k: 'snow',    s: 130, p: 6,  c: ['#eef3f7', '#dde6ee', '#ffffff', '#c3cfdb'] },        // 9
  { k: 'ice',     s: 100, p: 7,  c: ['#a8d4ec', '#93c3df', '#c3e4f5', '#7fb0cf'], pat: 'ice' },    // 10
  { k: 'swamp',   s: 150, p: 2,  c: ['#4a5a2a', '#3c4a22', '#566834', '#2e3a1a'], pat: 'swamp' },  // 11
  { k: 'cave',    s: 105, p: 4,  c: ['#5e5348', '#51473d', '#6b6054', '#433a31'] },        // 12
  { k: 'lava',    s: 0,   p: 1,  c: ['#d24a12', '#a83208', '#f07a1e', '#ffcc44'], block: 1, anim: 1, pat: 'lava' }, // 13
  { k: 'ash',     s: 110, p: 3,  c: ['#4a4644', '#3e3a38', '#57524f', '#2f2c2a'] },        // 14
  { k: 'crystal', s: 100, p: 8,  c: ['#5b4b8a', '#4b3d75', '#6d5ca0', '#8f7fd0'], pat: 'tiles' },  // 15
  { k: 'jungle',  s: 120, p: 5,  c: ['#2c6a2a', '#235a22', '#367a33', '#1a4a1a'] },        // 16
  { k: 'mud',     s: 140, p: 2,  c: ['#5a4630', '#4b3a27', '#665139', '#3c2e1f'] },        // 17
  { k: 'darkstone',s:95, p: 9,  c: ['#3a3640', '#302c36', '#45414c', '#24212a'], pat: 'tiles' }, // 18
  { k: 'moon',    s: 110, p: 5,  c: ['#2d4a5a', '#243e4c', '#365868', '#4d7a8a'] },        // 19
  { k: 'deepwater',s:0,   p: 0,  c: ['#1c4680', '#173b6c', '#24539a', '#102c55'], block: 1, anim: 1, pat: 'water' }, // 20
  { k: 'sandstone',s:95, p: 9,  c: ['#c9a46a', '#b8925a', '#d8b47c', '#9c7a46'], pat: 'tiles' }, // 21
  { k: 'void',    s: 105, p: 9,  c: ['#1e1428', '#170f20', '#281b35', '#4a2a6a'], pat: 'tiles' }, // 22
  // 2.0: andares de cima. ceu = sem piso (mostra a região de baixo); telha = piso invisível sobre o telhado já desenhado
  { k: 'ceu', s: 0, p: 0, c: ['#20242c', '#1c2028', '#262b34', '#181b22'], block: 1 }, { k: 'telha', s: 110, p: 0, c: ['#8f5a34', '#7a4a2a', '#a87044', '#5c3620'] }, { k: 'prancha', s: 100, p: 0, c: ['#9a6a38', '#825628', '#b08048', '#5a3a1c'], pat: 'planks' },
];
RV.G = {}; RV.GROUNDS.forEach((g, i) => { if (g) RV.G[g.k] = i; });

// b = bloqueia passagem, bp = bloqueia projéteis, w = parede (desenho em bloco), big = sprite 64px
RV.OBJECTS = [
  null,
  { k: 'tree', b: 1, nat: 1, big: 1 }, { k: 'pine', b: 1, nat: 1, big: 1 }, { k: 'palm', b: 1, nat: 1, big: 1 }, { k: 'deadtree', b: 1, nat: 1, big: 1 },
  { k: 'bush', b: 1, nat: 1 }, { k: 'rock', b: 0 }, { k: 'boulder', b: 1, bp: 1, nat: 1 }, { k: 'cactus', b: 1, nat: 1 },
  { k: 'crystal', b: 1, nat: 1, light: 3, lc: '#a08cff' }, { k: 'mushroom', b: 0 }, { k: 'flowers', b: 0 }, { k: 'tuft', b: 0 },
  { k: 'stalagmite', b: 1, nat: 1 }, { k: 'bones', b: 0 }, { k: 'torch', b: 1, light: 4, lc: '#ffb050' }, { k: 'fountain', b: 1 },
  { k: 'barrel', b: 1 }, { k: 'crate', b: 1 }, { k: 'table', b: 1 }, { k: 'chest', b: 1, use: 'chest' },
  { k: 'statue', b: 1, bp: 1 }, { k: 'column', b: 1, bp: 1 }, { k: 'tomb', b: 1 }, { k: 'coral', b: 0 },
  { k: 'reed', b: 0 }, { k: 'icicle', b: 1, nat: 1 }, { k: 'altar', b: 1, use: 'altar', light: 3, lc: '#ffe08a' }, { k: 'sign', b: 1, use: 'sign' },
  { k: 'depot', b: 1, use: 'depot' }, { k: 'bookshelf', b: 1, bp: 1 }, { k: 'brazier', b: 1, light: 5, lc: '#ff8a30' }, { k: 'web', b: 0, slow: 1 },
  // paredes
  { k: 'w_stone', b: 1, bp: 1, w: 1, c: ['#8a8680', '#6c6862', '#a8a49c'] },
  { k: 'w_wood', b: 1, bp: 1, w: 1, c: ['#8a5f34', '#6a4524', '#a87a48'] },
  { k: 'w_cave', b: 1, bp: 1, w: 1, c: ['#6a5d50', '#4e443a', '#80725f'] },
  { k: 'w_ice', b: 1, bp: 1, w: 1, c: ['#b5dcf0', '#86b8d6', '#e2f3fb'] },
  { k: 'w_brick', b: 1, bp: 1, w: 1, c: ['#9a5a44', '#7a4232', '#b87058'] },
  { k: 'w_sand', b: 1, bp: 1, w: 1, c: ['#c9a46a', '#a3804c', '#e0c08a'] },
  { k: 'w_obsidian', b: 1, bp: 1, w: 1, c: ['#3a3040', '#241c2a', '#5a4a66'] },
  { k: 'w_hedge', b: 1, bp: 1, w: 1, c: ['#2f6a26', '#204d1a', '#40862f'] },
  { k: 'w_ruin', b: 1, bp: 1, w: 1, c: ['#6e6a66', '#4e4a46', '#8a8680'] },
  { k: 'w_crystal', b: 1, bp: 1, w: 1, c: ['#6a58b0', '#463a80', '#a090ff'] },
  { k: 'w_jungle', b: 1, bp: 1, w: 1, c: ['#5e7a4a', '#3e5a2e', '#7a9a5e'] },
  // portas e saídas
  { k: 'door', b: 0 }, { k: 'stairs_down', b: 0, exit: 1 }, { k: 'stairs_up', b: 0, exit: 1 }, { k: 'ladder', b: 0, exit: 1 },
  { k: 'portal', b: 0, exit: 1, light: 4, lc: '#c070ff' }, { k: 'boat', b: 0, exit: 1 }, { k: 'pathway', b: 0, exit: 1 }, { k: 'hole', b: 0, exit: 1 },
  { k: 'sealed_portal', b: 0, exit: 1, light: 5, lc: '#ff3040' },
  { k: 'lamp', b: 1, light: 5, lc: '#ffd890' }, { k: 'bed', b: 1 }, { k: 'anvil', b: 1 }, { k: 'skullpile', b: 1 },
  { k: 'banner', b: 1 }, { k: 'tent', b: 1, big: 1 }, { k: 'moonflower', b: 0, light: 2, lc: '#9ad8ff' }, { k: 'lavarock', b: 1, nat: 1, light: 2, lc: '#ff6020' },
  // móveis (1.87)
  { k: 'chair', b: 0 }, { k: 'rug', b: 0 }, { k: 'plant', b: 1 }, { k: 'dummy', b: 1, use: 'boneco' },
  // lugares secretos (1.88). porta: 1 = o herói pode passar se cumprir a condição (quem confere é o servidor)
  { k: 'mato', b: 1, bp: 1, use: 'seg' }, { k: 'monte', b: 1, use: 'seg' }, { k: 'cova', b: 0 }, { k: 'ponto_corda', b: 0, use: 'seg' }, { k: 'grade', b: 1 }, { k: 'porta_chave', b: 1, bp: 1, porta: 1 }, { k: 'porta_nivel', b: 1, bp: 1, porta: 1, light: 2, lc: '#ffd060' },
  { k: 'alav_azul', b: 1, use: 'seg' }, { k: 'alav_vermelha', b: 1, use: 'seg' }, { k: 'alav_verde', b: 1, use: 'seg' }, { k: 'arca', b: 1, use: 'seg', light: 2, lc: '#ffe080' },
  { k: 'ameia', b: 1, c: ['#7a8290', '#59606c', '#a0a8b4'] }, // 2.0: mureta do alto das torres
  { k: 'corrimao', b: 1 }, // 2.6: guarda das pontes, sobre a água
  // 2.8: móveis e peças de cidade e masmorra, desenhados em client/pecas.js
  { k: 'poco', b: 1 }, { k: 'barraca', b: 1 }, { k: 'banco', b: 1 }, { k: 'cerca', b: 1 }, { k: 'balcao', b: 1 }, { k: 'armeiro', b: 1 }, { k: 'prateleira', b: 1 }, { k: 'tacho', b: 1, light: 2, lc: '#7fe08a' }, { k: 'fosso', b: 1 }, { k: 'barras', b: 1 },
];
RV.O = {}; RV.OBJECTS.forEach((o, i) => { if (o) RV.O[o.k] = i; });

// ---------------------------------------------------------------- ITENS
// slot: head neck back body rhand lhand legs feet ring ammo
const I = (o) => o;
RV.ITEMS = {
  // armas corpo a corpo
  faca:            I({ name: 'Faca de Brasa', slot: 'rhand', wk: 'melee', atk: 7, spr: { k: 'sword', c: '#c0c0c0', c2: '#6a4a2a', s: 0.7 }, buy: 20, sell: 5 }),
  espada_curta:    I({ name: 'Espada Curta', slot: 'rhand', wk: 'melee', atk: 12, spr: { k: 'sword', c: '#c8c8d0', c2: '#7a5a30' }, buy: 120, sell: 30 }),
  machado_mao:     I({ name: 'Machadinha', slot: 'rhand', wk: 'melee', atk: 14, spr: { k: 'axe', c: '#a8a8a8', c2: '#6a4a2a' }, buy: 160, sell: 40 }),
  maca:            I({ name: 'Maça de Ferro', slot: 'rhand', wk: 'melee', atk: 16, spr: { k: 'club', c: '#8a8a90', c2: '#5a4030' }, buy: 260, sell: 60 }),
  espada_cinza:    I({ name: 'Espada de Cinza', slot: 'rhand', wk: 'melee', atk: 24, lvl: 20, spr: { k: 'sword', c: '#8a8a8a', c2: '#ff7a30' }, buy: 2400, sell: 600 }),
  machado_runico:  I({ name: 'Machado Rúnico', slot: 'rhand', wk: 'melee', atk: 30, lvl: 35, spr: { k: 'axe', c: '#7ad0ff', c2: '#40302a' }, sell: 2200 }),
  martelo_jarl:    I({ name: 'Martelo do Jarl', slot: 'rhand', wk: 'melee', atk: 38, lvl: 45, spr: { k: 'club', c: '#c0e8ff', c2: '#4a6a8a', s: 1.1 }, sell: 6000 }),
  lamina_eclipse:  I({ name: 'Lâmina do Eclipse', slot: 'rhand', wk: 'melee', atk: 48, lvl: 60, spr: { k: 'sword', c: '#6a3aa0', c2: '#ffcc40', s: 1.15 }, sell: 15000 }),
  // distância
  arco:            I({ name: 'Arco Curto', slot: 'rhand', wk: 'dist', atk: 4, range: 6, ammo: 'flecha', spr: { k: 'bow', c: '#8a5a2a', c2: '#e0d8c0' }, buy: 150, sell: 30 }),
  besta:           I({ name: 'Besta Pesada', slot: 'rhand', wk: 'dist', atk: 8, range: 6, ammo: 'flecha', lvl: 20, spr: { k: 'xbow', c: '#6a4a2a', c2: '#9a9a9a' }, buy: 1800, sell: 450 }),
  arco_lunar:      I({ name: 'Arco Lunar', slot: 'rhand', wk: 'dist', atk: 14, range: 7, ammo: 'flecha', lvl: 40, spr: { k: 'bow', c: '#a0d8ff', c2: '#ffffff' }, sell: 5000 }),
  lanca:           I({ name: 'Lança de Caça', slot: 'rhand', wk: 'dist', atk: 18, range: 4, spr: { k: 'spear', c: '#a0a0a0', c2: '#7a5a30' }, buy: 90, sell: 20 }),
  // 2.5: lanças por nível. Não gastam munição e alcançam 4 casas; ficam entre 65% e 80% do ataque de um arco do mesmo nível.
  lanca_ferro:     I({ name: 'Lança de Ferro', slot: 'rhand', wk: 'dist', atk: 24, range: 4, lvl: 20, spr: { k: 'spear', c: '#c8ccd4', c2: '#5a4a3a' }, buy: 1600, sell: 250 }),
  lanca_mares:     I({ name: 'Lança das Marés', slot: 'rhand', wk: 'dist', atk: 31, range: 4, lvl: 40, spr: { k: 'spear', c: '#60c0c0', c2: '#2a5a6a' }, buy: 12000, sell: 2400 }),
  lanca_obsidiana: I({ name: 'Lança de Obsidiana', slot: 'rhand', wk: 'dist', atk: 36, range: 4, lvl: 70, spr: { k: 'spear', c: '#5a4a7a', c2: '#2a2030' }, sell: 5000 }),
  lanca_cinza:     I({ name: 'Lança da Cinza', slot: 'rhand', wk: 'dist', atk: 47, range: 4, lvl: 110, spr: { k: 'spear', c: '#ff8a40', c2: '#4a3a3a' }, sell: 11000 }),
  flecha:          I({ name: 'Flecha', slot: 'ammo', stack: 1, atk: 18, spr: { k: 'arrow', c: '#8a6a3a', c2: '#c0c0c0' }, buy: 2, sell: 0 }),
  flecha_flamejante: I({ name: 'Flecha Flamejante', slot: 'ammo', stack: 1, atk: 28, el: 'fire', spr: { k: 'arrow', c: '#8a6a3a', c2: '#ff7a20' }, buy: 8, lvl: 20 }),
  // varinhas
  varinha_brasa:   I({ name: 'Varinha de Brasa', slot: 'rhand', wk: 'wand', voc: ['arcanista'], dmg: [8, 18], mana: 2, range: 5, el: 'fire', spr: { k: 'wand', c: '#6a3a1a', c2: '#ff6020' }, buy: 400, sell: 100 }),
  varinha_raio:    I({ name: 'Varinha do Trovão', slot: 'rhand', wk: 'wand', voc: ['arcanista'], dmg: [25, 45], mana: 5, range: 5, el: 'energy', lvl: 19, spr: { k: 'wand', c: '#3a3a5a', c2: '#a0a0ff' }, buy: 5000, sell: 1000 }),
  cetro_gelo:      I({ name: 'Cetro de Gelo', slot: 'rhand', wk: 'wand', voc: ['ritualista'], dmg: [8, 18], mana: 2, range: 5, el: 'ice', spr: { k: 'rod', c: '#4a6a8a', c2: '#a0e0ff' }, buy: 400, sell: 100 }),
  cetro_raiz:      I({ name: 'Cetro da Raiz', slot: 'rhand', wk: 'wand', voc: ['ritualista'], dmg: [25, 45], mana: 5, range: 5, el: 'earth', lvl: 19, spr: { k: 'rod', c: '#4a3a1a', c2: '#60d040' }, buy: 5000, sell: 1000 }),
  // escudos e armaduras
  escudo_madeira:  I({ name: 'Escudo de Madeira', slot: 'lhand', def: 12, spr: { k: 'shield', c: '#8a5a2a', c2: '#5a3a1a' }, buy: 50, sell: 10 }),
  escudo_ferro:    I({ name: 'Escudo de Ferro', slot: 'lhand', def: 20, spr: { k: 'shield', c: '#9a9aa0', c2: '#5a5a60' }, buy: 400, sell: 90 }),
  escudo_glacial:  I({ name: 'Escudo Glacial', slot: 'lhand', def: 30, lvl: 30, spr: { k: 'shield', c: '#a0d8f0', c2: '#4a8ab0' }, sell: 3000 }),
  elmo_couro:      I({ name: 'Capuz de Couro', slot: 'head', arm: 1, spr: { k: 'helmet', c: '#8a5a2a', c2: '#5a3a1a' }, buy: 15, sell: 3 }),
  elmo_ferro:      I({ name: 'Elmo de Ferro', slot: 'head', arm: 4, spr: { k: 'helmet', c: '#a0a0a8', c2: '#60606a' }, buy: 380, sell: 90 }),
  chapeu_mago:     I({ name: 'Chapéu do Erudito', slot: 'head', arm: 2, mlv: 1, spr: { k: 'hat', c: '#3a3a8a', c2: '#e0c040' }, buy: 900, sell: 200 }),
  armadura_couro:  I({ name: 'Gibão de Couro', slot: 'body', arm: 3, spr: { k: 'armor', c: '#8a5a2a', c2: '#5a3a1a' }, buy: 30, sell: 6 }),
  cota_malha:      I({ name: 'Cota de Malha', slot: 'body', arm: 7, spr: { k: 'armor', c: '#9a9aa0', c2: '#5a5a60' }, buy: 650, sell: 150 }),
  manto_cinza:     I({ name: 'Manto Cinzento', slot: 'body', arm: 5, mlv: 1, spr: { k: 'robe', c: '#5a5a62', c2: '#ff8a30' }, buy: 1200, sell: 300 }),
  armadura_placas: I({ name: 'Armadura de Placas', slot: 'body', arm: 11, lvl: 25, spr: { k: 'armor', c: '#c0c0c8', c2: '#7a7a84' }, buy: 6000, sell: 1500 }),
  armadura_draconica: I({ name: 'Couraça Dracônica', slot: 'body', arm: 14, lvl: 50, spr: { k: 'armor', c: '#3a8a3a', c2: '#c8a030' }, sell: 9000 }),
  calca_couro:     I({ name: 'Calça de Couro', slot: 'legs', arm: 1, spr: { k: 'legs', c: '#8a5a2a', c2: '#5a3a1a' }, buy: 15, sell: 3 }),
  calca_malha:     I({ name: 'Calça de Malha', slot: 'legs', arm: 4, spr: { k: 'legs', c: '#9a9aa0', c2: '#5a5a60' }, buy: 380, sell: 80 }),
  botas_couro:     I({ name: 'Botas de Couro', slot: 'feet', arm: 1, spr: { k: 'boots', c: '#6a4a2a', c2: '#3a2a1a' }, buy: 10, sell: 2 }),
  botas_vento:     I({ name: 'Botas do Vento', slot: 'feet', arm: 1, speed: 30, lvl: 15, spr: { k: 'boots', c: '#d0e8f0', c2: '#60a0c0' }, sell: 2500 }),
  anel_vigor:      I({ name: 'Anel de Vigor', slot: 'ring', hpRegen: 4, spr: { k: 'ring', c: '#d0a030', c2: '#e03030' }, buy: 1500, sell: 300 }),
  anel_mana:       I({ name: 'Anel da Mente', slot: 'ring', mpRegen: 4, spr: { k: 'ring', c: '#d0a030', c2: '#3060e0' }, buy: 1500, sell: 300 }),
  amuleto_brasa:   I({ name: 'Amuleto da Brasa', slot: 'neck', arm: 1, resist: { fire: 0.2 }, spr: { k: 'amulet', c: '#c09030', c2: '#ff6020' }, buy: 2000, sell: 400 }),
  amuleto_lua:     I({ name: 'Amuleto Lunar', slot: 'neck', arm: 2, mlv: 2, spr: { k: 'amulet', c: '#c0c0d0', c2: '#a0d8ff' }, sell: 4000 }),
  // novidades da 1.14: equipamentos para cada vocação
  espada_longa:    I({ name: 'Espada Longa', slot: 'rhand', wk: 'melee', atk: 18, lvl: 8, spr: { k: 'sword', c: '#d0d0d8', c2: '#5a3a20', s: 1.05 }, buy: 700, sell: 170 }),
  machado_guerra:  I({ name: 'Machado de Guerra', slot: 'rhand', wk: 'melee', atk: 21, lvl: 14, spr: { k: 'axe', c: '#b8b8c0', c2: '#4a3020', s: 1.1 }, buy: 1300, sell: 320 }),
  maca_estrela:    I({ name: 'Maça Estrelada', slot: 'rhand', wk: 'melee', atk: 28, lvl: 28, spr: { k: 'club', c: '#9aa0b0', c2: '#e0c040', s: 1.1 }, buy: 5200, sell: 1300 }),
  escudo_torre:    I({ name: 'Escudo Torre', slot: 'lhand', def: 26, lvl: 20, spr: { k: 'shield', c: '#7a7a84', c2: '#c0a030' }, buy: 3200, sell: 800 }),
  elmo_guerreiro:  I({ name: 'Elmo do Guerreiro', slot: 'head', arm: 6, lvl: 20, spr: { k: 'helmet', c: '#c0c0c8', c2: '#c03030' }, buy: 2600, sell: 650 }),
  arco_longo:      I({ name: 'Arco Longo', slot: 'rhand', wk: 'dist', atk: 6, range: 7, ammo: 'flecha', lvl: 10, spr: { k: 'bow', c: '#6a4a24', c2: '#f0e8d0', s: 1.1 }, buy: 800, sell: 200 }),
  arco_composto:   I({ name: 'Arco Composto', slot: 'rhand', wk: 'dist', atk: 11, range: 7, ammo: 'flecha', lvl: 30, spr: { k: 'bow', c: '#3a2a1a', c2: '#e0c040', s: 1.1 }, buy: 6500, sell: 1600 }),
  flecha_perfurante: I({ name: 'Flecha Perfurante', slot: 'ammo', stack: 1, atk: 24, lvl: 12, spr: { k: 'arrow', c: '#5a4a3a', c2: '#e0e0f0' }, buy: 5 }),
  capuz_cacador:   I({ name: 'Capuz do Caçador', slot: 'head', arm: 3, lvl: 10, spr: { k: 'helmet', c: '#3a6a2a', c2: '#2a4a1a' }, buy: 900, sell: 220 }),
  gibao_rastreador:I({ name: 'Gibão do Rastreador', slot: 'body', arm: 6, lvl: 15, speed: 10, spr: { k: 'armor', c: '#4a6a2a', c2: '#8a6a3a' }, buy: 2400, sell: 600 }),
  botas_rastreador:I({ name: 'Botas do Rastreador', slot: 'feet', arm: 2, speed: 15, lvl: 12, spr: { k: 'boots', c: '#4a5a2a', c2: '#2a3a1a' }, buy: 1600, sell: 400 }),
  varinha_fagulha: I({ name: 'Varinha das Fagulhas', slot: 'rhand', wk: 'wand', voc: ['arcanista'], dmg: [15, 30], mana: 3, range: 5, el: 'fire', lvl: 10, spr: { k: 'wand', c: '#8a3a1a', c2: '#ffb040' }, buy: 1600, sell: 400 }),
  varinha_rubra:   I({ name: 'Varinha Rubra', slot: 'rhand', wk: 'wand', voc: ['arcanista'], dmg: [38, 62], mana: 8, range: 5, el: 'energy', lvl: 30, spr: { k: 'wand', c: '#5a1a2a', c2: '#ff4060' }, buy: 11000, sell: 2600 }),
  chapeu_arcano:   I({ name: 'Chapéu Arcano', slot: 'head', arm: 2, mlv: 2, lvl: 20, spr: { k: 'hat', c: '#7a1a1a', c2: '#ffb040' }, buy: 3500, sell: 800 }),
  manto_arcano:    I({ name: 'Manto Arcano', slot: 'body', arm: 6, mlv: 2, lvl: 25, spr: { k: 'robe', c: '#6a1a2a', c2: '#ffcc40' }, buy: 6000, sell: 1400 }),
  cetro_orvalho:   I({ name: 'Cetro do Orvalho', slot: 'rhand', wk: 'wand', voc: ['ritualista'], dmg: [15, 30], mana: 3, range: 5, el: 'ice', lvl: 10, spr: { k: 'rod', c: '#3a5a7a', c2: '#c0f0ff' }, buy: 1600, sell: 400 }),
  cetro_glacial:   I({ name: 'Cetro Glacial', slot: 'rhand', wk: 'wand', voc: ['ritualista'], dmg: [38, 62], mana: 8, range: 5, el: 'ice', lvl: 30, spr: { k: 'rod', c: '#a0d8f0', c2: '#ffffff' }, buy: 11000, sell: 2600 }),
  tiara_aurora:    I({ name: 'Tiara da Aurora', slot: 'head', arm: 2, mlv: 2, hpRegen: 2, lvl: 20, spr: { k: 'crown', c: '#e0e0f0', c2: '#80e0a0' }, buy: 3500, sell: 800 }),
  tunica_ritual:   I({ name: 'Túnica Ritual', slot: 'body', arm: 6, mlv: 2, mpRegen: 2, lvl: 25, spr: { k: 'robe', c: '#2a5a7a', c2: '#a0f0ff' }, buy: 6000, sell: 1400 }),
  anel_forca:      I({ name: 'Anel da Força', slot: 'ring', voc: ['guardiao'], hpRegen: 3, arm: 1, lvl: 10, spr: { k: 'ring', c: '#a0a0a8', c2: '#c03030' }, buy: 2200, sell: 450 }),
  anel_vento:      I({ name: 'Anel do Vento', slot: 'ring', speed: 15, lvl: 15, spr: { k: 'ring', c: '#c0c0d0', c2: '#80e0ff' }, buy: 3000, sell: 600 }),
  amuleto_guarda:  I({ name: 'Amuleto da Guarda', slot: 'neck', arm: 3, lvl: 15, spr: { k: 'amulet', c: '#8a8a90', c2: '#3060c0' }, buy: 2800, sell: 600 }),
  corda:           I({ name: 'Corda', ferramenta: 1, spr: { k: 'gem', c: '#c8a060' }, buy: 50, sell: 5 }),
  pa:              I({ name: 'Pá', ferramenta: 1, spr: { k: 'pickaxe', c: '#9a9aa2' }, buy: 80, sell: 8 }),
  facao:           I({ name: 'Facão de Mato', ferramenta: 1, spr: { k: 'sword', c: '#b0b0b8' }, buy: 120, sell: 12 }),
  mochila:         I({ name: 'Mochila', slot: 'back', spr: { k: 'backpack', c: '#8a6a3a', c2: '#5a4020' }, buy: 20 }),
  // consumíveis
  pocao_vida:      I({ name: 'Poção de Vida', stack: 1, use: 'heal', val: [70, 110], spr: { k: 'potion', c: '#d02020' }, buy: 45, sell: 0 }),
  pocao_vida_forte:I({ name: 'Poção de Vida Forte', stack: 1, use: 'heal', val: [200, 300], lvl: 30, spr: { k: 'potion', c: '#ff3a3a', s: 1.15 }, buy: 120 }),
  pocao_mana:      I({ name: 'Poção de Mana', stack: 1, use: 'mana', val: [70, 130], spr: { k: 'potion', c: '#2040d0' }, buy: 50, sell: 0 }),
  pocao_mana_forte:I({ name: 'Poção de Mana Forte', stack: 1, use: 'mana', val: [150, 250], lvl: 30, spr: { k: 'potion', c: '#4a6aff', s: 1.15 }, buy: 110 }),
  pergaminho_caca: I({ name: 'Pergaminho da Caça', stack: 1, use: 'xpboost', val: 30, spr: { k: 'scroll', c: '#e8d8a8', c2: '#c03020' }, buy: 400, sell: 0 }),
  pergaminho_mestre: I({ name: 'Pergaminho do Mestre Caçador', stack: 1, use: 'xpboost', val: 120, spr: { k: 'scroll', c: '#f0e0b0', c2: '#e0b030' }, sell: 500 }),
  pao:             I({ name: 'Pão de Centeio', stack: 1, use: 'food', val: 120, spr: { k: 'food', c: '#c08a40' }, buy: 3 }),
  carne:           I({ name: 'Carne', stack: 1, use: 'food', val: 180, spr: { k: 'meat', c: '#a03a2a' }, sell: 2 }),
  // espólios para vender
  pele_lobo:       I({ name: 'Pele de Lobo', stack: 1, spr: { k: 'hide', c: '#7a7a7a' }, sell: 8 }),
  presa:           I({ name: 'Presa', stack: 1, spr: { k: 'tooth', c: '#e8e0c8' }, sell: 12 }),
  seda_aranha:     I({ name: 'Seda de Aranha', stack: 1, spr: { k: 'hide', c: '#e8e8e8' }, sell: 15 }),
  minerio:         I({ name: 'Minério de Ferro', stack: 1, spr: { k: 'gem', c: '#7a6a5a' }, sell: 25 }),
  escama:          I({ name: 'Escama', stack: 1, spr: { k: 'gem', c: '#3a8a6a' }, sell: 40 }),
  osso:            I({ name: 'Osso Antigo', stack: 1, spr: { k: 'bone', c: '#e0d8c0' }, sell: 10 }),
  cristal_gelo:    I({ name: 'Cristal de Gelo', stack: 1, spr: { k: 'gem', c: '#a0e0ff' }, sell: 80 }),
  rubi:            I({ name: 'Rubi', stack: 1, spr: { k: 'gem', c: '#e02040' }, sell: 250 }),
  esmeralda:       I({ name: 'Esmeralda', stack: 1, spr: { k: 'gem', c: '#20c060' }, sell: 250 }),
  ametista:        I({ name: 'Ametista', stack: 1, spr: { k: 'gem', c: '#9040e0' }, sell: 250 }),
  essencia:        I({ name: 'Essência da Marca', stack: 1, spr: { k: 'orb', c: '#ff8a30' }, sell: 500 }),
  // fragmentos da Coroa (itens de missão)
  frag_ferro:      I({ name: 'Fragmento do Ferro', quest: 1, spr: { k: 'fragment', c: '#a0a0a8' } }),
  frag_lodo:       I({ name: 'Fragmento do Lodo', quest: 1, spr: { k: 'fragment', c: '#6a9a2a' } }),
  frag_sal:        I({ name: 'Fragmento do Sal', quest: 1, spr: { k: 'fragment', c: '#f0e8d0' } }),
  frag_gelo:       I({ name: 'Fragmento do Gelo', quest: 1, spr: { k: 'fragment', c: '#a0e0ff' } }),
  frag_selva:      I({ name: 'Fragmento da Selva', quest: 1, spr: { k: 'fragment', c: '#30c050' } }),
  frag_chama:      I({ name: 'Fragmento da Chama', quest: 1, spr: { k: 'fragment', c: '#ff6020' } }),
  frag_lua:        I({ name: 'Fragmento da Lua', quest: 1, spr: { k: 'fragment', c: '#c0d8ff' } }),
  coroa_cinza:     I({ name: 'Coroa de Cinza Restaurada', slot: 'head', arm: 6, mlv: 3, spr: { k: 'crown', c: '#8a8a8a', c2: '#ff8a30' } }),
};
// a quem cada equipamento serve (armas por vocação, armaduras pesadas para guerreiros e caçadores, mantos para magos)
{ const G = ['guardiao'], B = ['batedor'], GB = ['guardiao', 'batedor'], M2 = ['arcanista', 'ritualista'];
  for (const [k, it] of Object.entries(RV.ITEMS)) { if (it.voc || !it.slot) continue;
    if (it.wk === 'melee') it.voc = G; else if (it.wk === 'dist' || it.slot === 'ammo') it.voc = B; else if (it.slot === 'lhand') it.voc = G;
    else if (['elmo_ferro', 'cota_malha', 'calca_malha', 'armadura_placas', 'armadura_draconica', 'elmo_guerreiro'].includes(k)) it.voc = G.concat(B);
    else if (['capuz_cacador', 'gibao_rastreador', 'botas_rastreador'].includes(k)) it.voc = B;
    else if (['chapeu_mago', 'manto_cinza', 'amuleto_lua'].includes(k)) it.voc = M2; else if (['chapeu_arcano', 'manto_arcano'].includes(k)) it.voc = ['arcanista']; else if (['tiara_aurora', 'tunica_ritual'].includes(k)) it.voc = ['ritualista']; } }
// A mochila agrupa o mesmo item com a mesma raridade e aprimoramento.
// 1.76: havia dois itens chamados Minério de Ferro (o das criaturas e o minerado); agora os dois são o mesmo
RV.ALIAS = { minerio_ferro: 'minerio' };
const realKey = (k) => (Object.prototype.hasOwnProperty.call(RV.ALIAS, k) ? RV.ALIAS[k] : k);
RV.backpackStack = (items, k, r) => items.find((item) => item.k === realKey(k) && (item.r | 0) === (r | 0));
RV.mergeBackpackItem = (items, item) => {
  const stack = RV.backpackStack(items, item.k, item.r);
  if (stack) stack.n += item.n;
  else items.push({ ...item, k: realKey(item.k) });
};
RV.compactBackpack = (items) => {
  const compact = [];
  for (const item of items || []) RV.mergeBackpackItem(compact, item);
  return compact;
};
RV.canUse = (voc, k) => { const it = RV.ITEMS[k]; return !it || !it.voc || it.voc.includes(voc); };
RV.PROMOTIONS = {
  guardiao: { title: 'Sentinela da Brasa', items: [['minerio', 12], ['pele_lobo', 6]], attr: 'vig' },
  batedor: { title: 'Explorador da Cinza', items: [['seda_aranha', 12], ['pele_lobo', 6]], attr: 'des' },
  arcanista: { title: 'Arquimago da Brasa', items: [['minerio', 10], ['seda_aranha', 8]], attr: 'foco' },
  ritualista: { title: 'Guardião do Véu', items: [['seda_aranha', 10], ['perola', 2]], attr: 'esp' },
};

RV.FRAGMENTS = ['frag_ferro', 'frag_lodo', 'frag_sal', 'frag_gelo', 'frag_selva', 'frag_chama', 'frag_lua'];

// ---------------------------------------------------------------- MAGIAS (palavras em "cinzálico")
// kind: heal | strike | wave | aoe | ball | haste | light | healarea
RV.COMBAT_STATUS = { rooted: 1, slow: 2, poison: 4 };
RV.SPELLS = {
  'sana':        { name: 'Cura Leve', kind: 'heal', lvl: 1, mana: 20, cd: 1000, f: [1.4, 8, 1.8, 15] },
  'lux':         { name: 'Luz da Brasa', kind: 'light', lvl: 1, mana: 20, cd: 2000, voc: null },
  'sana vel':    { name: 'Cura Intensa', kind: 'heal', lvl: 11, mana: 70, cd: 1000, f: [3.2, 20, 5.4, 40], voc: ['ritualista'] },
  'sana grex':   { name: 'Cura do Grupo', kind: 'healparty', lvl: 12, mana: 120, cd: 3000, r: 8, f: [2.6, 16, 4.2, 30], voc: ['ritualista'] },
  'sana kor':    { name: 'Cura Ritual', kind: 'heal', lvl: 20, mana: 160, cd: 1000, f: [7, 60, 10, 90], voc: ['ritualista'] },
  'sana orbis':  { name: 'Cura em Círculo', kind: 'healarea', lvl: 28, mana: 200, cd: 2000, r: 3, f: [4, 40, 6, 60], voc: ['ritualista'] },
  'vento ash':   { name: 'Passo do Vento', kind: 'haste', lvl: 14, mana: 60, cd: 2000, voc: null },
  'ignis':       { name: 'Fagulha', kind: 'strike', el: 'fire', lvl: 8, mana: 20, cd: 2000, range: 4, f: [1.0, 6, 1.6, 12], voc: ['arcanista', 'ritualista'] },
  'fulgor':      { name: 'Raio Rubro', kind: 'strike', el: 'energy', lvl: 12, mana: 25, cd: 2000, range: 4, f: [1.2, 8, 2.0, 16], voc: ['arcanista'] },
  'gelu':        { name: 'Lança de Gelo', kind: 'strike', el: 'ice', lvl: 12, mana: 25, cd: 2000, range: 4, f: [1.2, 8, 2.0, 16], voc: ['ritualista'] },
  'ignis vor':   { name: 'Onda de Fogo', kind: 'wave', el: 'fire', lvl: 10, mana: 80, cd: 4000, f: [1.6, 10, 2.6, 22], voc: ['arcanista'] },
  'gelu vor':    { name: 'Tempestade Gélida', kind: 'aoe', el: 'ice', lvl: 12, mana: 110, cd: 4000, r: 2, f: [1.5, 10, 2.4, 20], voc: ['ritualista'] },
  'cinis vor':   { name: 'Explosão de Cinza', kind: 'aoe', el: 'fire', lvl: 35, mana: 600, cd: 8000, r: 4, f: [4, 30, 7, 50], voc: ['arcanista'] },
  'kor ash':     { name: 'Golpe Brutal', kind: 'strike', el: 'phys', lvl: 10, mana: 30, cd: 2000, range: 1, melee: 1, f: [0.6, 15, 1.2, 25], voc: ['guardiao'] },
  'kor vor':     { name: 'Redemoinho de Aço', kind: 'aoe', el: 'phys', lvl: 8, mana: 60, cd: 3000, r: 1, melee: 1, f: [0.7, 15, 1.4, 30], voc: ['guardiao'] },
  'sagitta':     { name: 'Flecha Etérea', kind: 'strike', el: 'holy', lvl: 10, mana: 30, cd: 2000, range: 6, dist: 1, f: [0.8, 10, 1.6, 20], voc: ['batedor'] },
  'kor orbis':   { name: 'Furacão de Lâminas', kind: 'aoe', el: 'phys', lvl: 25, mana: 150, cd: 5000, r: 2, melee: 1, f: [1.0, 25, 2.0, 45], voc: ['guardiao'] },
  'terra kor':   { name: 'Abalo Sísmico', kind: 'wave', el: 'earth', lvl: 18, mana: 90, cd: 4000, melee: 1, f: [0.9, 18, 1.6, 34], voc: ['guardiao'] },
  'sagitta ignis': { name: 'Flecha Explosiva', kind: 'ball', el: 'fire', lvl: 15, mana: 70, cd: 3000, range: 6, r: 1, dist: 1, f: [0.9, 14, 1.6, 28], voc: ['batedor'] },
  'sagitta orbis': { name: 'Saraivada', kind: 'ball', el: 'phys', lvl: 25, mana: 160, cd: 5000, range: 6, r: 3, dist: 1, f: [1.0, 20, 1.9, 40], voc: ['batedor'] },
  'ignis orbis': { name: 'Bola de Fogo', kind: 'ball', el: 'fire', lvl: 16, mana: 90, cd: 3000, range: 5, r: 2, f: [1.4, 10, 2.3, 22], voc: ['arcanista'] },
  'fulgor vor':  { name: 'Tempestade Rubra', kind: 'aoe', el: 'energy', lvl: 26, mana: 220, cd: 5000, r: 3, f: [2.0, 18, 3.4, 34], voc: ['arcanista'] },
  'terra orbis': { name: 'Espinhos da Terra', kind: 'ball', el: 'earth', lvl: 16, mana: 90, cd: 3000, range: 5, r: 2, f: [1.3, 10, 2.2, 20], voc: ['ritualista'] },
  'gelu orbis':  { name: 'Nevasca', kind: 'aoe', el: 'ice', lvl: 30, mana: 300, cd: 6000, r: 4, f: [2.6, 22, 4.4, 40], voc: ['ritualista'] },
  // controle de grupo e lentidão (arcanistas e batedores)
  'fulgor tardus':   { name: 'Correntes Arcanas', kind: 'ball', el: 'energy', lvl: 9, mana: 50, cd: 8000, range: 5, r: 2, slow: 6000, f: [0.6, 4, 1.0, 8], voc: ['arcanista'] },
  'fulgor nexus':    { name: 'Prisão de Raios', kind: 'ball', el: 'energy', lvl: 14, mana: 100, cd: 14000, range: 5, r: 2, stun: 2500, f: [0.8, 6, 1.3, 12], voc: ['arcanista'] },
  'sagitta tardus':  { name: 'Flecha Gélida', kind: 'ball', el: 'ice', lvl: 9, mana: 40, cd: 8000, range: 6, r: 1, dist: 1, slow: 6000, f: [0.6, 8, 1.1, 15], voc: ['batedor'] },
  'sagitta laqueus': { name: 'Flecha de Rede', kind: 'ball', el: 'phys', lvl: 14, mana: 80, cd: 14000, range: 6, r: 2, dist: 1, stun: 2500, f: [0.5, 6, 0.9, 12], voc: ['batedor'] },
  // 1.75: cinco magias por vocação, do nível 50 ao 180. Tipos novos:
  // buff (efeito por um tempo: guard = menos dano, ward = a mana paga parte do dano, might = mais dano, regen = vida por segundo),
  // taunt (criaturas passam a atacar quem lançou) e dash (salto; back = para longe do inimigo)
  'kor grita':     { name: 'Brado de Desafio', kind: 'taunt', lvl: 50, mana: 80, cd: 12000, r: 5, buff: 'guard', v: 0.15, dur: 6000, voc: ['guardiao'] },
  'kor muro':      { name: 'Muralha de Ferro', kind: 'buff', lvl: 75, mana: 160, cd: 30000, buff: 'guard', v: 0.35, dur: 8000, voc: ['guardiao'] },
  'terra kor vor': { name: 'Impacto do Titã', kind: 'strike', el: 'phys', lvl: 100, mana: 110, cd: 4000, range: 1, melee: 1, f: [1.0, 30, 2.0, 50], voc: ['guardiao'] },
  'cinis kor':     { name: 'Lâmina em Brasa', kind: 'wave', el: 'fire', lvl: 140, mana: 260, cd: 6000, melee: 1, f: [1.1, 30, 2.1, 55], voc: ['guardiao'] },
  'kor cinis orbis': { name: 'Fúria do Bastião', kind: 'aoe', el: 'phys', lvl: 180, mana: 420, cd: 9000, r: 3, melee: 1, f: [1.4, 40, 2.6, 70], voc: ['guardiao'] },
  'sagitta gemina': { name: 'Flecha Dupla', kind: 'strike', el: 'phys', lvl: 50, mana: 80, cd: 4000, range: 6, dist: 1, f: [1.1, 20, 2.0, 36], voc: ['batedor'] },
  'vento oculus':  { name: 'Olho do Falcão', kind: 'buff', lvl: 75, mana: 160, cd: 30000, buff: 'might', v: 0.2, dur: 10000, voc: ['batedor'] },
  'vento salta':   { name: 'Salto Sombrio', kind: 'dash', lvl: 100, mana: 120, cd: 12000, range: 4, back: 1, voc: ['batedor'] },
  'sagitta fulgor': { name: 'Flecha do Trovão', kind: 'ball', el: 'energy', lvl: 140, mana: 280, cd: 6000, range: 6, r: 2, dist: 1, f: [1.2, 28, 2.2, 52], voc: ['batedor'] },
  'sagitta astra': { name: 'Queda das Estrelas', kind: 'ball', el: 'holy', lvl: 180, mana: 440, cd: 9000, range: 6, r: 3, dist: 1, f: [1.5, 36, 2.7, 66], voc: ['batedor'] },
  'fulgor kor':    { name: 'Lança do Trovão', kind: 'strike', el: 'energy', lvl: 50, mana: 90, cd: 4000, range: 5, f: [1.8, 14, 3.0, 28], voc: ['arcanista'] },
  'cinis scutum':  { name: 'Escudo de Cinza', kind: 'buff', lvl: 75, mana: 200, cd: 30000, buff: 'ward', v: 0.5, dur: 10000, voc: ['arcanista'] },
  'fulgor salta':  { name: 'Passo do Vazio', kind: 'dash', lvl: 100, mana: 180, cd: 12000, range: 4, voc: ['arcanista'] },
  'ignis cadens':  { name: 'Chuva de Brasas', kind: 'ball', el: 'fire', lvl: 140, mana: 420, cd: 6000, range: 6, r: 3, f: [3.2, 30, 5.2, 54], voc: ['arcanista'] },
  'cinis solis':   { name: 'Sol de Cinza', kind: 'aoe', el: 'fire', lvl: 180, mana: 900, cd: 10000, r: 4, f: [4.8, 50, 8.0, 85], voc: ['arcanista'] },
  'gelu kor':      { name: 'Estaca de Gelo', kind: 'strike', el: 'ice', lvl: 50, mana: 90, cd: 4000, range: 5, f: [1.8, 14, 3.0, 28], voc: ['ritualista'] },
  'sana fluens':   { name: 'Maré Viva', kind: 'buff', lvl: 75, mana: 260, cd: 20000, buff: 'regen', v: 0.03, dur: 10000, party: 1, r: 8, voc: ['ritualista'] },
  'terra vor':     { name: 'Raízes Vivas', kind: 'ball', el: 'earth', lvl: 100, mana: 300, cd: 6000, range: 5, r: 3, slow: 4000, f: [2.4, 24, 4.0, 42], voc: ['ritualista'] },
  'sana scutum':   { name: 'Bênção do Véu', kind: 'buff', lvl: 140, mana: 420, cd: 40000, buff: 'guard', v: 0.2, dur: 10000, party: 1, r: 8, voc: ['ritualista'] },
  'gelu aeternum': { name: 'Inverno Eterno', kind: 'aoe', el: 'ice', lvl: 180, mana: 850, cd: 10000, r: 4, f: [4.4, 46, 7.4, 80], voc: ['ritualista'] },
  'sagitta vor': { name: 'Chuva de Flechas', kind: 'ball', el: 'phys', lvl: 10, mana: 90, cd: 4000, range: 6, r: 2, dist: 1, f: [0.8, 15, 1.5, 30], voc: ['batedor'] },
};

// 2.1: animação que cada magia mostra nas casas atingidas (sem isto vale a do elemento)
for (const [fx, l] of Object.entries({ corte: ['kor ash', 'kor vor', 'kor orbis', 'kor cinis orbis'], abalo: ['terra kor', 'terra kor vor'], brasa: ['ignis orbis', 'sagitta ignis', 'cinis kor', 'ignis cadens', 'cinis solis'], cinza: ['cinis vor'], nevasca: ['gelu orbis', 'gelu aeternum'], trovao: ['fulgor kor', 'fulgor vor', 'fulgor nexus', 'sagitta fulgor'], flechas: ['sagitta vor', 'sagitta orbis'], rede: ['sagitta laqueus'], estrela: ['sagitta astra'], hit: ['sagitta gemina'] })) for (const w of l) RV.SPELLS[w].fx = fx;

// explicação curta de cada magia, usada no Grimório
RV.spellInfo = (sp) => {
  const s = (ms) => ms / 1000 + ' s', pct = (v) => Math.round(v * 100) + '%', quem = sp.party ? 'grupo por perto: ' : '';
  if (sp.kind === 'taunt') return `chama as criaturas em volta para você e reduz o dano recebido em ${pct(sp.v)} por ${s(sp.dur)}`;
  if (sp.kind === 'dash') return `${sp.back ? 'salta para longe do inimigo' : 'avança'} até ${sp.range} casas`;
  if (sp.kind !== 'buff') return '';
  return quem + { guard: `${pct(sp.v)} menos dano recebido por ${s(sp.dur)}`, ward: `${pct(sp.v)} do dano sai da mana por ${s(sp.dur)}`, might: `${pct(sp.v)} mais dano por ${s(sp.dur)}`, regen: `recupera ${pct(sp.v)} da vida por segundo durante ${s(sp.dur)}` }[sp.buff];
};
RV.BUFFS = { guard: 'Menos dano recebido', ward: 'Mana protege a vida', might: 'Mais dano', regen: 'Recuperando vida' };

// ---------------------------------------------------------------- MONSTROS
// spr.t = molde de pixel art (gerado no cliente). atk = dano máx. corpo a corpo.
const M = (o) => Object.assign({ speed: 180, arm: 2, look: 7, loot: [] }, o);
RV.MONSTERS = {
  rato:       M({ name: 'Rato da Brasa', hp: 20, xp: 5, atk: 8, speed: 150, spr: { t: 'rat', c: '#7a6a5a', b: '#a8988a' }, loot: [['carne', 0.3, 1], ['$', 0.8, 5]] }),
  coelho:     M({ name: 'Lebre', hp: 15, xp: 2, atk: 0, passive: 1, speed: 220, spr: { t: 'rat', c: '#c8b090', b: '#f0e8dc', ears: 1 }, loot: [['carne', 0.5, 1]] }),
  cobra:      M({ name: 'Cobra-do-Mato', hp: 25, xp: 10, atk: 10, poison: 2, spr: { t: 'snake', c: '#5a8a2a', b: '#c8c060' }, loot: [] }),
  lobo:       M({ name: 'Lobo Cinzento', hp: 30, xp: 18, atk: 14, speed: 210, spr: { t: 'quad', c: '#6a6a6a', b: '#9a9a9a', e: 'pointy' }, loot: [['carne', 0.4, 2], ['pele_lobo', 0.2, 1]] }),
  javali:     M({ name: 'Javali', hp: 45, xp: 22, atk: 16, arm: 4, spr: { t: 'quad', c: '#5a3a24', b: '#7a5234', e: 'tusk' }, loot: [['carne', 0.6, 2], ['presa', 0.15, 1]] }),
  bandido:    M({ name: 'Bandido', hp: 65, xp: 35, atk: 20, spr: { t: 'hum', skin: '#d8a878', hk: 'hood', head: '#3a3a3a', body: '#5a4a3a', legs: '#3a3020', feet: '#2a2018', wpn: 'sword' }, loot: [['$', 0.9, 30], ['faca', 0.1, 1], ['elmo_couro', 0.08, 1], ['pocao_vida', 0.05, 1]] }),
  aranha:     M({ name: 'Aranha Tecelã', hp: 40, xp: 22, atk: 15, poison: 3, spr: { t: 'spider', c: '#3a2a20', b: '#c0802a' }, loot: [['seda_aranha', 0.2, 1]] }),
  urso:       M({ name: 'Urso Pardo', hp: 90, xp: 40, atk: 24, arm: 5, speed: 160, spr: { t: 'quad', c: '#5a3a1c', b: '#7a5430', e: 'round', big: 1 }, loot: [['carne', 0.7, 3], ['presa', 0.2, 1]] }),
  goblin:     M({ name: 'Goblin Saqueador', hp: 55, xp: 28, atk: 18, spr: { t: 'hum', skin: '#6a9a3a', hk: 'ears', head: '#6a9a3a', body: '#7a5a30', legs: '#5a4020', feet: '#3a2a18', wpn: 'club', small: 1 }, loot: [['$', 0.8, 15], ['machado_mao', 0.04, 1], ['pao', 0.3, 2]] }),
  goblin_arqueiro: M({ name: 'Goblin Arqueiro', hp: 45, xp: 32, atk: 8, keep: 3, ranged: { r: 5, d: [6, 18], el: 'phys', p: 'arrow', ch: 0.6 }, spr: { t: 'hum', skin: '#6a9a3a', hk: 'ears', head: '#6a9a3a', body: '#4a6a30', legs: '#5a4020', feet: '#3a2a18', wpn: 'bow', small: 1 }, loot: [['$', 0.8, 18], ['flecha', 0.5, 8], ['arco', 0.03, 1]] }),
  ent_jovem:  M({ name: 'Ent Jovem', hp: 140, xp: 70, atk: 28, arm: 8, speed: 120, spr: { t: 'ent', c: '#5a4024', l: '#3a7a2a' }, loot: [['$', 0.6, 30], ['esmeralda', 0.02, 1]] }),
  gnoll_mineiro: M({ name: 'Gnoll Mineiro', hp: 80, xp: 45, atk: 22, arm: 6, spr: { t: 'hum', skin: '#a07850', hk: 'helm', head: '#7a7a7a', body: '#6a5030', legs: '#4a3a24', feet: '#2a2018', wpn: 'axe' }, loot: [['$', 0.9, 25], ['minerio', 0.3, 2], ['elmo_ferro', 0.03, 1], ['machado_mao', 0.06, 1]] }),
  gnoll_guerreiro: M({ name: 'Gnoll Guerreiro', hp: 130, xp: 75, atk: 34, arm: 10, spr: { t: 'hum', skin: '#a07850', hk: 'horns', head: '#e0d8c0', body: '#8a8a90', legs: '#5a5a60', feet: '#3a3a40', wpn: 'axe' }, loot: [['$', 0.9, 45], ['cota_malha', 0.03, 1], ['escudo_ferro', 0.04, 1]] }),
  morcego:    M({ name: 'Morcego das Minas', hp: 30, xp: 15, atk: 10, speed: 240, spr: { t: 'wing', c: '#3a3038', w: '#5a4a58' }, loot: [] }),
  golem_pedra:M({ name: 'Golem de Pedra', hp: 270, xp: 150, atk: 45, arm: 18, speed: 120, spr: { t: 'golem', c: '#7a746a', d: '#4a4640' }, loot: [['$', 1, 60], ['minerio', 0.6, 4], ['rubi', 0.03, 1]] }),
  sapo:       M({ name: 'Sapo do Lodo', hp: 50, xp: 25, atk: 15, spr: { t: 'blob', c: '#5a8a2a', eyes: '#ffe040', frog: 1 }, loot: [] }),
  lodo:       M({ name: 'Lodo Vivo', hp: 90, xp: 40, atk: 18, poison: 4, speed: 130, spr: { t: 'blob', c: '#6a9a2a', eyes: '#1a2a0a' }, loot: [['$', 0.5, 20]] }),
  crocodilo:  M({ name: 'Crocodilo', hp: 140, xp: 60, atk: 32, arm: 10, spr: { t: 'quad', c: '#3a5a2a', b: '#8a9a5a', e: 'croc', long: 1 }, loot: [['escama', 0.2, 1], ['carne', 0.5, 2]] }),
  bruxa_pantano: M({ name: 'Bruxa do Lodo', hp: 120, xp: 90, atk: 15, keep: 3, ranged: { r: 5, d: [15, 35], el: 'earth', p: 'poison', ch: 0.5 }, spr: { t: 'hum', skin: '#9ab070', hk: 'witch', head: '#2a2a2a', body: '#3a4a2a', legs: '#2a3a1a', feet: '#1a1a1a', wpn: 'staff' }, loot: [['$', 1, 50], ['pocao_mana', 0.1, 1], ['cetro_gelo', 0.02, 1]] }),
  lodo_toxico:M({ name: 'Lodo Tóxico', hp: 200, xp: 110, atk: 28, poison: 8, speed: 130, spr: { t: 'blob', c: '#8ac020', eyes: '#3a0a3a' }, loot: [['$', 0.8, 40], ['esmeralda', 0.03, 1]] }),
  caranguejo: M({ name: 'Caranguejo', hp: 50, xp: 25, atk: 14, arm: 10, spr: { t: 'crab', c: '#c04a2a' }, loot: [['carne', 0.3, 1]] }),
  caranguejo_gigante: M({ name: 'Caranguejo Rochoso', hp: 220, xp: 120, atk: 38, arm: 20, speed: 140, spr: { t: 'crab', c: '#7a6a8a', big: 1 }, loot: [['$', 0.8, 50], ['ametista', 0.04, 1], ['perola', 0.08, 1]] }), // 1.76: pérola também cai aqui; antes só vinha da pesca avançada
  pirata:     M({ name: 'Pirata Corsário', hp: 110, xp: 60, atk: 30, spr: { t: 'hum', skin: '#d8a878', hk: 'bandana', head: '#c02020', body: '#e0d8c8', legs: '#2a3a6a', feet: '#2a2018', wpn: 'sword' }, loot: [['$', 1, 60], ['espada_curta', 0.05, 1], ['pocao_vida', 0.1, 1]] }),
  pirata_atirador: M({ name: 'Pirata Atirador', hp: 90, xp: 65, atk: 10, keep: 3, ranged: { r: 5, d: [10, 30], el: 'phys', p: 'bolt', ch: 0.6 }, spr: { t: 'hum', skin: '#c89868', hk: 'hat', head: '#2a2a2a', body: '#7a2a2a', legs: '#2a2a2a', feet: '#2a2018', wpn: 'bow' }, loot: [['$', 1, 60], ['flecha', 0.5, 10], ['besta', 0.01, 1]] }),
  tritao:     M({ name: 'Tritão', hp: 160, xp: 95, atk: 34, arm: 8, spr: { t: 'hum', skin: '#4a8a8a', hk: 'fin', head: '#2a6a7a', body: '#3a7a7a', legs: '#2a5a6a', feet: '#2a5a6a', wpn: 'spear' }, loot: [['lanca_mares', 0.004, 1], ['$', 1, 50], ['escama', 0.3, 1], ['lanca', 0.1, 1]] }),
  serpente_marinha: M({ name: 'Serpente Marinha', hp: 260, xp: 160, atk: 40, arm: 10, ranged: { r: 4, d: [20, 50], el: 'ice', p: 'ice', ch: 0.3 }, spr: { t: 'snake', c: '#2a6a9a', b: '#8ad0e0', big: 1 }, loot: [['$', 1, 80], ['escama', 0.5, 2], ['cristal_gelo', 0.05, 1]] }),
  escorpiao:  M({ name: 'Escorpião das Dunas', hp: 60, xp: 40, atk: 22, arm: 8, poison: 5, spr: { t: 'scorp', c: '#c8902a' }, loot: [] }),
  hiena:      M({ name: 'Hiena', hp: 70, xp: 35, atk: 22, speed: 220, spr: { t: 'quad', c: '#b09060', b: '#7a6040', e: 'round' }, loot: [['carne', 0.4, 1], ['presa', 0.1, 1]] }),
  nomade:     M({ name: 'Nômade Renegado', hp: 120, xp: 70, atk: 30, spr: { t: 'hum', skin: '#a8784a', hk: 'turban', head: '#e8e0d0', body: '#c8b080', legs: '#8a7050', feet: '#5a4020', wpn: 'sword' }, loot: [['$', 1, 70], ['espada_curta', 0.06, 1], ['rubi', 0.01, 1]] }),
  verme_areia:M({ name: 'Verme das Areias', hp: 300, xp: 170, atk: 45, arm: 12, speed: 130, spr: { t: 'snake', c: '#a08050', b: '#d8c090', big: 1 }, loot: [['$', 1, 80], ['presa', 0.4, 2]] }),
  mumia:      M({ name: 'Múmia', hp: 240, xp: 150, atk: 40, arm: 10, speed: 140, poison: 6, spr: { t: 'hum', skin: '#d8ccb0', hk: 'wrap', head: '#d8ccb0', body: '#c8bc9c', legs: '#b8ac8c', feet: '#a89c7c' }, loot: [['$', 1, 80], ['osso', 0.3, 1], ['rubi', 0.03, 1]] }),
  escaravelho:M({ name: 'Escaravelho Sagrado', hp: 110, xp: 60, atk: 26, arm: 16, spr: { t: 'spider', c: '#2a4a6a', b: '#60a0c0', beetle: 1 }, loot: [['$', 0.6, 30], ['ametista', 0.02, 1]] }),
  guardiao_tumba: M({ name: 'Sentinela de Sal', hp: 400, xp: 260, atk: 55, arm: 22, speed: 110, spr: { t: 'golem', c: '#e0d8c0', d: '#a89878' }, loot: [['$', 1, 120], ['armadura_placas', 0.01, 1]] }),
  lobo_gelido:M({ name: 'Lobo Gélido', hp: 120, xp: 70, atk: 30, speed: 220, spr: { t: 'quad', c: '#d0d8e0', b: '#ffffff', e: 'pointy' }, loot: [['pele_lobo', 0.3, 1], ['carne', 0.4, 2]] }),
  brutamontes: M({ name: 'Brutamontes da Neve', hp: 400, xp: 220, atk: 60, arm: 12, speed: 140, spr: { t: 'golem', c: '#e8eef4', d: '#9aa8b8', furry: 1 }, loot: [['$', 1, 100], ['carne', 0.8, 4], ['cristal_gelo', 0.1, 1]] }),
  guerreiro_gelo: M({ name: 'Guerreiro Glacial', hp: 320, xp: 210, atk: 52, arm: 18, spr: { t: 'hum', skin: '#a0c8e0', hk: 'helm', head: '#c0e0f0', body: '#80b0d0', legs: '#5a8ab0', feet: '#3a6a8a', wpn: 'axe' }, loot: [['$', 1, 110], ['cristal_gelo', 0.2, 1], ['escudo_glacial', 0.01, 1]] }),
  elemental_gelo: M({ name: 'Elemental de Gelo', hp: 380, xp: 240, atk: 40, arm: 14, ranged: { r: 4, d: [30, 70], el: 'ice', p: 'ice', ch: 0.4 }, spr: { t: 'golem', c: '#a8e0ff', d: '#4a9ad0', ice: 1 }, loot: [['$', 1, 100], ['cristal_gelo', 0.6, 2]] }),
  harpia:     M({ name: 'Harpia', hp: 150, xp: 90, atk: 32, speed: 250, spr: { t: 'wing', c: '#c8a070', w: '#8a6a4a', beak: 1 }, loot: [['$', 0.8, 40]] }),
  grifo:      M({ name: 'Grifo', hp: 380, xp: 230, atk: 55, arm: 12, speed: 260, spr: { t: 'wing', c: '#d0b070', w: '#f0e8d8', beak: 1, big: 1 }, loot: [['$', 1, 100], ['botas_vento', 0.01, 1]] }),
  cavaleiro_errante: M({ name: 'Cavaleiro Errante', hp: 300, xp: 200, atk: 50, arm: 20, spr: { t: 'hum', skin: '#d8a878', hk: 'helm', head: '#a0a0a8', body: '#c0c0c8', legs: '#7a7a84', feet: '#4a4a50', wpn: 'sword' }, loot: [['$', 1, 120], ['cota_malha', 0.05, 1], ['escudo_ferro', 0.05, 1]] }),
  // 1.15: criaturas da Cripta da Chama Velha (comportamentos visíveis: recuar, fugir e preparar ataques)
  acolito_cinza: M({ name: 'Acólito Cinzento', hp: 60, xp: 38, atk: 10, keep: 3, flee: 0.25, ranged: { r: 5, d: [6, 16], el: 'fire', p: 'fire', ch: 0.5 },
    spells: [{ k: 'blast', ch: 0.14, d: [14, 28], el: 'fire', r: 1, cast: 'Cinza, desça!' }], spr: { t: 'hum', skin: '#c8b8b0', hk: 'hood', head: '#4a4652', body: '#6c6676', legs: '#3c3844', feet: '#24202a', wpn: 'staff' },
    loot: [['$', 0.9, 14], ['pocao_mana', 0.06, 1], ['pao', 0.2, 1], ['osso', 0.2, 1]] }),
  sentinela_ossea: M({ name: 'Sentinela Óssea', hp: 140, xp: 70, atk: 22, arm: 8, speed: 150, spells: [{ k: 'wave', ch: 0.12, d: [16, 30], el: 'phys', cast: 'Varre!' }],
    spr: { t: 'skel', c: '#d0c8b4', wpn: 'axe' }, loot: [['$', 0.9, 30], ['osso', 0.5, 1], ['escudo_madeira', 0.05, 1]] }),
  boss_oco: M({ name: 'Guardião Oco', boss: 1, hp: 1500, xp: 700, atk: 28, arm: 10, speed: 160, look: 6, spr: { t: 'golem', c: '#5c5466', d: '#2c2634', big: 1 },
    spells: [{ k: 'wave', ch: 0.16, d: [24, 44], el: 'fire', cast: 'A Chama Fria varre!' }, { k: 'blast', ch: 0.14, d: [20, 40], el: 'ice', r: 1, cast: 'Gela!' }, { k: 'summon', m: 'acolito_cinza', ch: 0.05 }],
    loot: [['$', 1, 220], ['pocao_vida', 0.6, 3], ['espada_longa', 0.12, 1], ['arco_longo', 0.12, 1], ['varinha_fagulha', 0.12, 1], ['cetro_orvalho', 0.12, 1]] }),
  esqueleto:  M({ name: 'Esqueleto', hp: 80, xp: 40, atk: 24, arm: 6, spr: { t: 'skel', c: '#e0dccc', wpn: 'sword' }, loot: [['$', 0.8, 25], ['osso', 0.4, 1], ['espada_curta', 0.03, 1]] }),
  zumbi:      M({ name: 'Carniçal', hp: 160, xp: 90, atk: 34, poison: 4, speed: 130, spr: { t: 'hum', skin: '#7a8a6a', hk: 'none', head: '#4a5a3a', body: '#4a4a3a', legs: '#3a3a2a', feet: '#2a2a1a' }, loot: [['$', 0.9, 40], ['osso', 0.3, 1]] }),
  espectro:   M({ name: 'Espectro', hp: 220, xp: 160, atk: 38, ranged: { r: 4, d: [20, 45], el: 'death', p: 'death', ch: 0.3 }, ghost: 1, spr: { t: 'ghost', c: '#c8d8e8', glow: '#80a0c0' }, loot: [['$', 1, 70], ['essencia', 0.01, 1]] }),
  necromante: M({ name: 'Necromante', hp: 250, xp: 200, atk: 20, keep: 3, ranged: { r: 5, d: [30, 60], el: 'death', p: 'death', ch: 0.5 }, spr: { t: 'hum', skin: '#c0b8b0', hk: 'hood', head: '#1a1a1a', body: '#2a1a2a', legs: '#1a1018', feet: '#1a1a1a', wpn: 'staff' }, loot: [['$', 1, 100], ['pocao_mana', 0.2, 1], ['chapeu_mago', 0.02, 1]] }),
  simio:      M({ name: 'Símio Uivador', hp: 90, xp: 45, atk: 25, speed: 230, spr: { t: 'hum', skin: '#5a3a20', hk: 'none', head: '#5a3a20', body: '#6a4a2a', legs: '#5a3a20', feet: '#3a2a14', small: 1 }, loot: [['$', 0.5, 20]] }),
  jaguar:     M({ name: 'Jaguar', hp: 150, xp: 80, atk: 36, speed: 250, spr: { t: 'quad', c: '#d0a030', b: '#f0d890', e: 'round', spots: 1 }, loot: [['presa', 0.3, 1], ['carne', 0.4, 2]] }),
  cobra_venenosa: M({ name: 'Jararaca Rubra', hp: 80, xp: 50, atk: 20, poison: 10, spr: { t: 'snake', c: '#b02a2a', b: '#1a1a1a' }, loot: [] }),
  guerreiro_ixtal: M({ name: 'Guerreiro Ixtal', hp: 200, xp: 130, atk: 42, arm: 10, spr: { t: 'hum', skin: '#b07848', hk: 'feather', head: '#20a050', body: '#c09030', legs: '#6a4020', feet: '#4a2a14', wpn: 'spear' }, loot: [['$', 1, 90], ['lanca', 0.1, 1], ['esmeralda', 0.03, 1]] }),
  serpentiforme: M({ name: 'Sacerdote Serpentiforme', hp: 300, xp: 220, atk: 30, keep: 3, ranged: { r: 5, d: [40, 70], el: 'earth', p: 'poison', ch: 0.5 }, spr: { t: 'hum', skin: '#3a8a4a', hk: 'cobra', head: '#3a8a4a', body: '#d0b040', legs: '#2a6a3a', feet: '#2a6a3a', wpn: 'staff' }, loot: [['$', 1, 130], ['esmeralda', 0.08, 1], ['cetro_raiz', 0.01, 1]] }),
  cao_infernal: M({ name: 'Cão de Cinza', hp: 260, xp: 180, atk: 48, speed: 240, spr: { t: 'quad', c: '#3a2a2a', b: '#ff5020', e: 'pointy', fire: 1 }, loot: [['$', 1, 80], ['presa', 0.4, 1], ['rubi', 0.03, 1]] }),
  cinzento:   M({ name: 'Errante Cinzento', hp: 280, xp: 190, atk: 45, ranged: { r: 4, d: [30, 60], el: 'fire', p: 'fire', ch: 0.3 }, ghost: 1, spr: { t: 'ghost', c: '#6a6460', glow: '#ff7a30' }, loot: [['$', 1, 90], ['essencia', 0.02, 1]] }),
  elemental_fogo: M({ name: 'Elemental de Fogo', hp: 420, xp: 300, atk: 55, arm: 10, ranged: { r: 4, d: [40, 80], el: 'fire', p: 'fire', ch: 0.4 }, spr: { t: 'golem', c: '#ff7a20', d: '#a02a08', fire: 1 }, loot: [['$', 1, 120], ['rubi', 0.08, 1], ['flecha_flamejante', 0.2, 10]] }),
  salamandra: M({ name: 'Salamandra', hp: 240, xp: 160, atk: 44, arm: 12, spr: { t: 'snake', c: '#e04a1a', b: '#ffd040', legs: 1 }, loot: [['escama', 0.3, 1], ['rubi', 0.02, 1]] }),
  dragao_jovem: M({ name: 'Dragão Jovem', hp: 700, xp: 500, atk: 70, arm: 20, speed: 150, spells: [{ k: 'wave', ch: 0.15, d: [60, 120], el: 'fire' }], spr: { t: 'dragon', c: '#4a8a3a', w: '#2a5a2a', b: '#c8c070' }, loot: [['lanca_obsidiana', 0.004, 1], ['$', 1, 200], ['escama', 0.8, 3], ['armadura_draconica', 0.005, 1]] }),
  golem_cristal: M({ name: 'Golem de Cristal', hp: 500, xp: 340, atk: 60, arm: 26, speed: 120, spr: { t: 'golem', c: '#8a70d0', d: '#4a3a8a', ice: 1 }, loot: [['$', 1, 150], ['ametista', 0.2, 1]] }),
  aranha_cristal: M({ name: 'Aranha de Cristal', hp: 300, xp: 210, atk: 50, arm: 16, poison: 8, spr: { t: 'spider', c: '#5a4aa0', b: '#c0b0ff' }, loot: [['$', 1, 90], ['ametista', 0.08, 1], ['seda_aranha', 0.5, 2]] }),
  fada_sombria: M({ name: 'Fada Sombria', hp: 180, xp: 140, atk: 20, keep: 3, ranged: { r: 5, d: [25, 55], el: 'energy', p: 'energy', ch: 0.5 }, speed: 260, spr: { t: 'wing', c: '#a0c0ff', w: '#e0e8ff', fairy: 1 }, loot: [['$', 1, 60], ['pocao_mana', 0.15, 1]] }),
  lobo_lunar: M({ name: 'Lobo Lunar', hp: 260, xp: 170, atk: 46, speed: 240, spr: { t: 'quad', c: '#3a4a6a', b: '#a0c0e0', e: 'pointy' }, loot: [['pele_lobo', 0.5, 1], ['presa', 0.3, 1]] }),
  ent_anciao: M({ name: 'Ent Ancião', hp: 700, xp: 420, atk: 70, arm: 24, speed: 100, spr: { t: 'ent', c: '#3a4a5a', l: '#4a7aa0', big: 1 }, loot: [['$', 1, 200], ['esmeralda', 0.1, 1], ['amuleto_lua', 0.005, 1]] }),
  cavaleiro_caido: M({ name: 'Cavaleiro Caído', hp: 650, xp: 450, atk: 75, arm: 28, spr: { t: 'hum', skin: '#6a6060', hk: 'helm', head: '#3a3040', body: '#2a2430', legs: '#1a1620', feet: '#1a1620', wpn: 'sword', cape: '#6a1a1a' }, loot: [['$', 1, 250], ['armadura_placas', 0.03, 1], ['espada_cinza', 0.02, 1]] }),
  dragao:     M({ name: 'Dragão Ancestral', hp: 1400, xp: 1000, atk: 100, arm: 28, speed: 160, spells: [{ k: 'wave', ch: 0.2, d: [120, 220], el: 'fire' }], spr: { t: 'dragon', c: '#8a2a2a', w: '#5a1a1a', b: '#e0a040', big: 1 }, loot: [['$', 1, 400], ['escama', 1, 4], ['armadura_draconica', 0.01, 1], ['rubi', 0.2, 1]] }),
  arauto:     M({ name: 'Arauto do Eclipse', hp: 900, xp: 700, atk: 80, arm: 20, ranged: { r: 5, d: [80, 140], el: 'death', p: 'death', ch: 0.4 }, ghost: 1, spr: { t: 'ghost', c: '#3a1a4a', glow: '#c040ff' }, loot: [['$', 1, 300], ['essencia', 0.1, 1]] }),
  // CHEFES — cada um guarda um Fragmento da Coroa de Cinza
  boss_grakk:   M({ name: 'Grakk, Rei dos Túneis', boss: 1, hp: 3200, xp: 1500, atk: 70, arm: 20, spr: { t: 'hum', skin: '#a07850', hk: 'crown', head: '#e0b030', body: '#6a6a70', legs: '#4a4a50', feet: '#2a2a2a', wpn: 'axe', big: 1 }, spells: [{ k: 'aoe', ch: 0.15, d: [40, 90], el: 'phys', r: 1 }], loot: [['frag_ferro', 1, 1], ['$', 1, 500], ['machado_runico', 0.2, 1]] }),
  boss_morvena: M({ name: 'Morvena, Mãe do Lodo', boss: 1, hp: 6600, xp: 2200, atk: 40, keep: 2, ranged: { r: 5, d: [50, 110], el: 'earth', p: 'poison', ch: 0.5 }, spells: [{ k: 'summon', ch: 0.08, m: 'lodo' }, { k: 'heal', ch: 0.1, d: [100, 200] }], spr: { t: 'hum', skin: '#7a9a50', hk: 'witch', head: '#1a2a1a', body: '#2a3a1a', legs: '#1a2a10', feet: '#101a08', wpn: 'staff', big: 1 }, loot: [['frag_lodo', 1, 1], ['$', 1, 700], ['cetro_raiz', 0.25, 1]] }),
  boss_akhet:   M({ name: 'Akhet, o Rei Salgado', boss: 1, hp: 10500, xp: 3500, atk: 90, arm: 25, spells: [{ k: 'summon', ch: 0.06, m: 'mumia' }, { k: 'aoe', ch: 0.12, d: [60, 130], el: 'death', r: 2 }], spr: { t: 'hum', skin: '#e0d4b8', hk: 'pharaoh', head: '#e0b030', body: '#d8ccb0', legs: '#c8bc9c', feet: '#b8ac8c', big: 1 }, loot: [['frag_sal', 1, 1], ['$', 1, 1000], ['amuleto_brasa', 0.3, 1]] }),
  boss_hjalmor: M({ name: 'Hjalmor, o Jarl de Gelo', boss: 1, hp: 16000, xp: 5000, atk: 120, arm: 30, spells: [{ k: 'wave', ch: 0.15, d: [100, 180], el: 'ice' }, { k: 'summon', ch: 0.05, m: 'lobo_gelido' }], spr: { t: 'hum', skin: '#b0d0e8', hk: 'horns', head: '#e0e8f0', body: '#5a8ab0', legs: '#3a5a7a', feet: '#2a3a5a', wpn: 'club', big: 1, cape: '#e0f0ff' }, loot: [['frag_gelo', 1, 1], ['$', 1, 1500], ['martelo_jarl', 0.2, 1], ['escudo_glacial', 0.3, 1]] }),
  boss_ixquema: M({ name: 'Ixquema, a Serpente Esmeralda', boss: 1, hp: 22000, xp: 6500, atk: 110, arm: 25, ranged: { r: 4, d: [80, 160], el: 'earth', p: 'poison', ch: 0.4 }, spells: [{ k: 'aoe', ch: 0.12, d: [80, 150], el: 'earth', r: 2 }], spr: { t: 'snake', c: '#20a050', b: '#e0c040', big: 1 }, loot: [['frag_selva', 1, 1], ['$', 1, 2000], ['arco_lunar', 0.15, 1]] }),
  boss_vorrak:  M({ name: 'Vorrak, Coração de Magma', boss: 1, hp: 32000, xp: 9000, atk: 150, arm: 35, spells: [{ k: 'aoe', ch: 0.15, d: [120, 220], el: 'fire', r: 3 }, { k: 'summon', ch: 0.05, m: 'elemental_fogo' }], spr: { t: 'golem', c: '#ff6a1a', d: '#6a1a08', fire: 1, big: 1 }, loot: [['lanca_cinza', 0.04, 1], ['frag_chama', 1, 1], ['$', 1, 3000], ['espada_cinza', 0.5, 1]] }),
  boss_selenyth:M({ name: 'Selenyth, a Rainha Pálida', boss: 1, hp: 18000, xp: 7000, atk: 90, keep: 2, ranged: { r: 5, d: [100, 180], el: 'ice', p: 'ice', ch: 0.5 }, spells: [{ k: 'heal', ch: 0.1, d: [200, 400] }, { k: 'summon', ch: 0.06, m: 'fada_sombria' }], ghost: 1, spr: { t: 'ghost', c: '#e0ecff', glow: '#80c0ff', big: 1, crown: 1 }, loot: [['frag_lua', 1, 1], ['$', 1, 2500], ['amuleto_lua', 0.4, 1], ['arco_lunar', 0.2, 1]] }),
  boss_velthar: M({ name: "Lorde Vel'Thar", boss: 1, hp: 14000, xp: 4000, atk: 60, keep: 3, ranged: { r: 5, d: [80, 150], el: 'death', p: 'death', ch: 0.5 }, spells: [{ k: 'summon', ch: 0.1, m: 'esqueleto' }], spr: { t: 'skel', c: '#d8d0c0', crown: 1, robe: '#3a1a4a', big: 1 }, loot: [['$', 1, 1500], ['chapeu_mago', 0.4, 1], ['manto_cinza', 0.4, 1]] }),
  boss_vigia:   M({ name: 'O Vigia Cristalino', boss: 1, hp: 21000, xp: 5500, atk: 120, arm: 40, spells: [{ k: 'aoe', ch: 0.15, d: [100, 180], el: 'energy', r: 2 }], spr: { t: 'golem', c: '#b0a0ff', d: '#5040a0', ice: 1, big: 1 }, loot: [['$', 1, 2500], ['ametista', 1, 5], ['anel_mana', 0.4, 1]] }),
  boss_nhalzur: M({ name: "Nhal'Zur, o Devorador do Eclipse", boss: 1, final: 1, hp: 150000, xp: 40000, atk: 260, arm: 55, speed: 170, ranged: { r: 5, d: [150, 300], el: 'death', p: 'death', ch: 0.35 }, spells: [{ k: 'wave', ch: 0.15, d: [200, 400], el: 'fire' }, { k: 'aoe', ch: 0.1, d: [150, 300], el: 'death', r: 3 }, { k: 'summon', ch: 0.05, m: 'arauto' }], spr: { t: 'dragon', c: '#2a1a3a', w: '#4a1a6a', b: '#ff8a30', big: 1, eclipse: 1 }, loot: [['$', 1, 20000], ['lamina_eclipse', 0.5, 1], ['essencia', 1, 5]] }),
};
// pergaminhos de caça: chefes deixam o do Mestre; monstros comuns, raramente, o da Caça
for (const k in RV.MONSTERS) { const md = RV.MONSTERS[k]; if (md.boss) md.loot.push(['pergaminho_mestre', 0.35, 1]); else if (md.xp >= 30) md.loot.push(['pergaminho_caca', 0.008, 1]); }

// ---------------------------------------------------------------- NPCs
const SHOP_BASIC = ['pocao_vida', 'pocao_mana', 'pao', 'flecha', 'mochila'];
RV.NPCS = {
  teodric: { name: 'Ancião Teodric', look: { skin: '#e0b890', hk: 'hair', head: '#e8e8e8', body: '#6a3a8a', legs: '#4a2a6a', feet: '#3a2a2a', beard: 1 },
    greet: 'Que a Chama te guarde, {name}. Sou Teodric, guardião do templo. Pergunte sobre a {coroa}, a {marca} ou peça uma {missão}.',
    keys: {
      coroa: 'A Coroa de Cinza uniu Runavar por mil anos. Quando Nhal\'Zur, o Devorador do Eclipse, despertou, o Rei Aldric a quebrou em sete {fragmentos} para selá-lo. O selo está falhando.',
      fragmentos: 'Sete fragmentos: Ferro, Lodo, Sal, Gelo, Selva, Chama e Lua. Cada um foi tomado por uma criatura que se alimenta do seu poder. Traga-os a mim.',
      marca: 'Você nasceu com a Marca da Cinza. Marcados não morrem de verdade: a Chama do templo os refaz. Mas a Marca também tem fome... de outros Marcados.',
      'nhal\'zur': 'O Devorador vive além do Portal Selado, nas Ruínas de Aldrath. Só quem foi coroado com a Coroa restaurada pode atravessar.',
      'bênção': 'Por 2000 moedas e um pouco da sua fé, posso abençoar sua Marca. Na próxima morte, você não perderá itens e perderá metade da experiência. Diga {abençoar}.',
      aldric: 'Aldric foi o último rei. Morreu quebrando a Coroa. Dizem que seu espírito ainda vaga pelas ruínas da capital.',
    },
    quest: 'main', bless: 2000 },
  mirela: { name: 'Mirela, a Mercadora', look: { skin: '#e8c0a0', hk: 'hair', head: '#a03a1a', body: '#2a7a4a', legs: '#5a3a1a', feet: '#3a2a1a' },
    greet: 'Olá, {name}! Diga {trocar} para ver meus produtos.', shop: { buy: ['pocao_vida', 'pocao_mana', 'pocao_vida_forte', 'pocao_mana_forte', 'pocao_vida_suprema', 'pocao_mana_suprema', 'pao', 'pergaminho_caca', 'corda', 'pa', 'facao', 'mochila', 'anel_vigor', 'anel_mana', 'anel_vento', 'amuleto_guarda', 'amuleto_brasa'], sell: ['pele_lobo', 'presa', 'seda_aranha', 'carne', 'osso', 'escama', 'minerio', 'cristal_gelo', 'rubi', 'esmeralda', 'ametista', 'essencia'] } },
  borin: { name: 'Borin, o Ferreiro', look: { skin: '#d8a070', hk: 'hair', head: '#5a3010', body: '#4a4a4a', legs: '#3a2a1a', feet: '#2a1a10', beard: 1 },
    greet: 'Hmpf. Armas e armaduras. Diga {trocar}.', shop: { buy: ['faca', 'espada_curta', 'machado_mao', 'maca', 'espada_longa', 'machado_guerra', 'maca_estrela', 'espada_cinza', 'escudo_madeira', 'escudo_ferro', 'escudo_torre', 'elmo_couro', 'elmo_ferro', 'elmo_guerreiro', 'armadura_couro', 'cota_malha', 'armadura_placas', 'calca_couro', 'calca_malha', 'botas_couro', 'anel_forca', 'arco', 'arco_longo', 'besta', 'lanca', 'flecha', 'flecha_perfurante', 'flecha_runica', 'capuz_cacador'], sell: ['espada_longa', 'machado_guerra', 'maca_estrela', 'escudo_torre', 'elmo_guerreiro', 'anel_forca', 'arco_longo', 'arco_composto', 'capuz_cacador', 'gibao_rastreador', 'botas_rastreador', 'amuleto_guarda', 'anel_vento', 'faca', 'espada_curta', 'machado_mao', 'maca', 'escudo_madeira', 'escudo_ferro', 'elmo_couro', 'elmo_ferro', 'armadura_couro', 'cota_malha', 'calca_couro', 'calca_malha', 'botas_couro', 'arco', 'lanca', 'espada_cinza', 'machado_runico', 'armadura_placas', 'escudo_glacial', 'besta', 'martelo_jarl', 'armadura_draconica', 'arco_lunar', 'lamina_eclipse'] } },
  yara: { name: 'Yara das Runas', look: { skin: '#c89060', hk: 'wizard', head: '#3a2a6a', body: '#4a3a8a', legs: '#2a1a4a', feet: '#1a1a2a' },
    greet: 'O véu vibra com sua chegada, {name}. Varinhas e cetros: diga {trocar}. Quer saber de {magias}? Posso também {redistribuir} seus pontos de atributo.', shop: { buy: ['varinha_brasa', 'varinha_fagulha', 'varinha_raio', 'varinha_rubra', 'cetro_gelo', 'cetro_orvalho', 'cetro_raiz', 'cetro_glacial', 'chapeu_mago', 'chapeu_arcano', 'tiara_aurora', 'manto_cinza', 'manto_arcano', 'tunica_ritual', 'anel_mana', 'pocao_mana', 'pocao_mana_forte', 'amuleto_brasa'], sell: ['varinha_fagulha', 'varinha_rubra', 'cetro_orvalho', 'cetro_glacial', 'chapeu_arcano', 'tiara_aurora', 'manto_arcano', 'tunica_ritual', 'varinha_brasa', 'cetro_gelo', 'varinha_raio', 'cetro_raiz', 'chapeu_mago', 'manto_cinza', 'amuleto_lua', 'amuleto_brasa'] },
    keys: { magias: 'Palavras de poder em cinzálico. Todos conhecem {lux} (luz) e vento ash (pressa). Todas as vocações usam sana (Cura Leve). Ritualistas também usam sana vel, sana grex (grupo), sana kor e sana orbis. Guardiões: kor ash, kor vor, terra kor, kor orbis. Batedores: sagitta, sagitta vor, sagitta tardus (lentidão), sagitta laqueus (rede). Arcanistas: ignis, fulgor, ignis vor, fulgor tardus (lentidão), fulgor nexus (atordoa), cinis vor. Ritualistas: gelu, gelu vor, gelu orbis. Abra o grimório (botão Magias) para ver níveis.' } },
  capitao: { name: 'Capitã Ondina', look: { skin: '#c89868', hk: 'hat', head: '#1a2a4a', body: '#2a3a6a', legs: '#e0d8c8', feet: '#2a1a10' },
    greet: 'Ahoy, {name}! Meu barco está no cais. Pise na prancha para viajar. Pergunte sobre {destinos}.',
    keys: { destinos: 'Do Porto Salgado saio para os Recifes de Coral Partido, para as areias de Kahr\'Sun e para a Selva de Ixtal. Cuidado com piratas na Costa dos Naufrágios.' } },
  'caçadora': { name: 'Kaia, a Caçadora', look: { skin: '#b07848', hk: 'hood', head: '#2a5a2a', body: '#3a6a2a', legs: '#5a4020', feet: '#3a2a14' },
    greet: 'Shh... {name}. Procuro bons caçadores. Quer uma {tarefa}? Também vendo o Pergaminho da Caça: diga {trocar}.', task: 1, shop: { buy: ['arco', 'arco_longo', 'besta', 'arco_composto', 'lanca', 'lanca_ferro', 'lanca_mares', 'flecha', 'flecha_perfurante', 'flecha_flamejante', 'capuz_cacador', 'gibao_rastreador', 'botas_rastreador', 'anel_vento', 'pergaminho_caca'], sell: ['pele_lobo', 'presa', 'carne', 'arco_longo', 'arco_composto', 'capuz_cacador', 'gibao_rastreador', 'botas_rastreador'] } },
  sentinela: { name: 'Sentinela Varga', look: { skin: '#d8a878', hk: 'helm', head: '#a0a0a8', body: '#7a1a1a', legs: '#5a5a60', feet: '#3a3a40' },
    greet: 'Alto, {name}. Esta é a Cidadela. Quer entrar na {arena}? Lá, Marcados lutam sem perder nada. Ou pergunte sobre as {caveiras}.',
    keys: { arena: 'Pise no portal da arena ao leste da praça. Mortes na arena não tiram itens nem experiência, e não mancham sua Marca.',
      caveiras: 'Atacar um Marcado sem motivo mancha sua Marca de branco por alguns minutos. Matar três inocentes num dia mancha de vermelho: aí qualquer um pode te caçar, e ao morrer você perde tudo que carrega.' } },
  oraculo: { name: 'Espírito de Aldric', look: { skin: '#b0c8e0', hk: 'crown', head: '#e0c040', body: '#6080a0', legs: '#405070', feet: '#304060' }, ghost: 1,
    greet: 'Marcado... {name}... Você ouve a Coroa chamar? Fale sobre o {selo}.',
    keys: { selo: 'Eu quebrei a Coroa para prender o Devorador. Leve os sete fragmentos ao templo e deixe que Teodric os funda. Só quem usar a Coroa restaurada atravessa o {portal}.',
      portal: 'O Portal Selado fica no centro destas ruínas. Ele repele quem não foi coroado pela Chama.' } },
  ermitao: { name: 'Ermitão Hollis', look: { skin: '#d8b090', hk: 'hood', head: '#6a5a4a', body: '#7a6a5a', legs: '#5a4a3a', feet: '#3a2a1a', beard: 1 },
    greet: 'Visitas... raramente. Tenho {tarefa} para quem quiser e poções para {trocar}.', task: 1, shop: { buy: SHOP_BASIC, sell: ['pele_lobo', 'presa', 'carne', 'seda_aranha', 'osso', 'escama'] } },
};

// tarefas de caça (ofertadas por NPCs com task:1, por faixa de nível)
RV.TASKS = [
  { m: 'rato', n: 15, lvl: 1, xp: 300, gold: 60 },
  { m: 'coelho', n: 15, lvl: 1, xp: 250, gold: 50 },
  { m: 'cobra', n: 20, lvl: 3, xp: 600, gold: 90 },
  { m: 'lobo', n: 20, lvl: 4, xp: 1000, gold: 150, item: 'pergaminho_caca' },
  { m: 'aranha', n: 25, lvl: 6, xp: 1600, gold: 200 },
  { m: 'goblin', n: 25, lvl: 8, xp: 2400, gold: 350, item: 'pergaminho_caca' },
  { m: 'sapo', n: 30, lvl: 10, xp: 3000, gold: 400 },
  { m: 'gnoll_mineiro', n: 30, lvl: 15, xp: 6000, gold: 700, item: 'elmo_ferro' },
  { m: 'crocodilo', n: 30, lvl: 18, xp: 8000, gold: 900, item: 'pergaminho_caca' },
  { m: 'pirata', n: 30, lvl: 20, xp: 10000, gold: 1100 },
  { m: 'mumia', n: 40, lvl: 30, xp: 20000, gold: 1800, item: 'anel_vigor' },
  { m: 'guerreiro_gelo', n: 40, lvl: 40, xp: 36000, gold: 3000, item: 'pergaminho_mestre' },
  { m: 'cao_infernal', n: 50, lvl: 50, xp: 60000, gold: 4500, item: 'botas_vento' },
  { m: 'cavaleiro_caido', n: 50, lvl: 72, xp: 120000, gold: 9000, item: 'pergaminho_mestre' },
];

// ---------------------------------------------------------------- MUNDO
// kind: town | outdoor | cave | dungeon | arena | throne
// pvp: 'safe' (sem PvP) | 'normal' (com caveiras) | 'open' (sem penalidade de caveira) | 'arena' (sem perdas)
// ---------------------------------------------------------------- RARIDADE DOS EQUIPAMENTOS
// m: multiplica ataque, defesa, armadura e dano; hp/mp: bônus de vida e mana; sell: multiplica o preço de venda
RV.RARITY = [
  { name: 'Comum', c: '#d8d8d8', m: 1, hp: 0, mp: 0, sell: 1 },
  { name: 'Incomum', c: '#5fd35f', m: 1.15, hp: 15, mp: 8, sell: 2 },
  { name: 'Raro', c: '#4aa8ff', m: 1.3, hp: 35, mp: 18, sell: 4 },
  { name: 'Épico', c: '#c070ff', m: 1.5, hp: 60, mp: 30, sell: 8 },
  { name: 'Lendário', c: '#ffa020', m: 1.8, hp: 100, mp: 50, sell: 16 },
  { name: 'Mítico', c: '#ff667e', m: 2, hp: 125, mp: 65, sell: 16 },
];
// Cada conjunto tem quatro peças de armadura e uma arma exclusiva da vocação.
RV.QUEST_SETS = {};
const questSetStyles = {
  guardiao: {
    themes: ['da Vigília Glacial', 'da Guarda de Aldrath'], colors: ['#688da8', '#724d46'],
    pieces: ['Elmo', 'Couraça', 'Grevas', 'Botas'], armor: [5, 11, 5, 3], bonus: [[80, 0], [120, 0]],
    weapons: [{ wk: 'melee', atk: 29, kind: 'axe', name: 'Machado' }, { wk: 'melee', atk: 45, kind: 'sword', name: 'Espada' }],
  },
  batedor: {
    themes: ['da Trilha Glacial', 'do Véu de Aldrath'], colors: ['#437961', '#566849'],
    pieces: ['Capuz', 'Gibão', 'Calças', 'Botas'], armor: [4, 8, 4, 2], bonus: [[55, 25], [85, 40]],
    weapons: [{ wk: 'dist', atk: 10, range: 7, ammo: 'flecha', kind: 'bow', name: 'Arco' }, { wk: 'dist', atk: 18, range: 7, ammo: 'flecha', kind: 'xbow', name: 'Besta' }],
  },
  arcanista: {
    themes: ['do Prisma Glacial', 'do Firmamento de Aldrath'], colors: ['#505fbb', '#684297'],
    pieces: ['Chapéu', 'Manto', 'Calças', 'Botas'], armor: [3, 6, 3, 2], bonus: [[0, 100], [0, 150]],
    weapons: [{ wk: 'wand', dmg: [28, 44], mana: 8, range: 5, el: 'energy', kind: 'wand', name: 'Varinha' }, { wk: 'wand', dmg: [43, 68], mana: 12, range: 6, el: 'fire', kind: 'wand', name: 'Varinha' }],
  },
  ritualista: {
    themes: ['da Aurora Glacial', 'do Santuário de Aldrath'], colors: ['#418f9b', '#a17040'],
    pieces: ['Tiara', 'Túnica', 'Calças', 'Botas'], armor: [3, 7, 3, 2], bonus: [[35, 65], [55, 100]],
    weapons: [{ wk: 'wand', dmg: [27, 43], mana: 8, range: 5, el: 'ice', kind: 'rod', name: 'Cetro' }, { wk: 'wand', dmg: [42, 66], mana: 12, range: 6, el: 'earth', kind: 'rod', name: 'Cetro' }],
  },
};
for (const [voc, style] of Object.entries(questSetStyles)) for (const [tier, lvl] of [38, 72].entries()) {
  const name = 'Conjunto ' + style.themes[tier];
  const set = `quest_${voc}_${lvl}`;
  const c = style.colors[tier], c2 = tier ? '#ffc06a' : '#b5e7ff';
  const base = { lvl, voc: [voc], set };
  const slots = ['head', 'body', 'legs', 'feet'];
  const cloth = voc === 'arcanista' || voc === 'ritualista';
  const kinds = [cloth ? 'hat' : 'helmet', cloth ? 'robe' : 'armor', 'legs', 'boots'];
  const pieces = slots.map((slot, i) => {
    const key = `${set}_${slot}`;
    RV.ITEMS[key] = { ...base, slot, name: style.pieces[i] + ' ' + style.themes[tier],
      arm: style.armor[i] + tier * (i === 1 ? 5 : 2), spr: { k: kinds[i], c, c2 } };
    return key;
  });
  const { name: weaponName, kind, ...stats } = style.weapons[tier];
  const weapon = set + '_weapon';
  RV.ITEMS[weapon] = { ...base, ...stats, slot: 'rhand', name: weaponName + ' ' + style.themes[tier], spr: { k: kind, c, c2 } };
  const [hp, mp] = style.bonus[tier];
  RV.QUEST_SETS[set] = { name, voc, lvl, pieces, weapon, hp, mp };
}

// ---------------------------------------------------------------- 1.80: conjunto divino
// Só o Fenrir entrega. Não se vende, não se troca, não cai na morte (`preso`). A raridade depende da força do Fenrir vencido.
RV.DIVINOS = {};
const divinos = {
  guardiao: { nome: 'do Juramento Divino', hp: 180, mp: 20, pecas: [['head', 'Elmo', { arm: 11 }, 'helmet'], ['body', 'Couraça', { arm: 23, hpRegen: 3 }, 'armor'], ['legs', 'Grevas', { arm: 10, hpRegen: 2 }, 'legs'], ['feet', 'Botas', { arm: 7, speed: 14 }, 'boots'], ['weapon', 'Espada', { wk: 'melee', atk: 76, hpRegen: 4 }, 'sword']] },
  batedor: { nome: 'do Vento Divino', hp: 130, mp: 60, pecas: [['head', 'Capuz', { arm: 10, speed: 8 }, 'helmet'], ['body', 'Gibão', { arm: 22, speed: 12 }, 'armor'], ['legs', 'Calças', { arm: 9, speed: 8 }, 'legs'], ['feet', 'Botas', { arm: 6, speed: 26 }, 'boots'], ['weapon', 'Arco', { wk: 'dist', atk: 24, range: 7, ammo: 'flecha', speed: 8 }, 'bow']] },
  arcanista: { nome: 'da Aurora Divina', hp: 60, mp: 160, pecas: [['head', 'Coroa', { arm: 6, mlv: 4 }, 'hat'], ['body', 'Manto', { arm: 12, mlv: 3, mpRegen: 3 }, 'robe'], ['legs', 'Calças', { arm: 8, mpRegen: 4 }, 'legs'], ['feet', 'Sapatos', { arm: 5, speed: 14, mpRegen: 3 }, 'boots'], ['weapon', 'Cajado', { wk: 'wand', dmg: [150, 220], mana: 18, range: 6, el: 'energy', mlv: 1 }, 'wand']] },
  ritualista: { nome: 'da Maré Divina', hp: 60, mp: 130, pecas: [['head', 'Tiara', { arm: 5, mlv: 3, mpRegen: 2 }, 'hat'], ['body', 'Túnica', { arm: 11, mlv: 3, hpRegen: 1 }, 'robe'], ['legs', 'Calças', { arm: 6, mpRegen: 4 }, 'legs'], ['feet', 'Sandálias', { arm: 4, speed: 14, hpRegen: 1 }, 'boots'], ['weapon', 'Cetro', { wk: 'wand', dmg: [148, 218], mana: 18, range: 6, el: 'holy' }, 'rod']] },
};
for (const [voc, d] of Object.entries(divinos)) {
  const set = 'divino_' + voc, chave = (s) => `${set}_${s}`;
  for (const [s, nome, at, kind] of d.pecas) RV.ITEMS[chave(s)] = Object.assign({ name: `${nome} ${d.nome}`, slot: s === 'weapon' ? 'rhand' : s, lvl: 80, voc: [voc], set, divino: 1, preso: 1, sell: 0 }, at, { spr: { k: kind, c: '#f0c848', c2: '#fff6d8' } });
  RV.DIVINOS[voc] = d.pecas.map(([s]) => chave(s));
  RV.QUEST_SETS[set] = { name: 'Conjunto ' + d.nome, voc, lvl: 80, divino: 1, pieces: RV.DIVINOS[voc].slice(0, 4), weapon: chave('weapon'), hp: d.hp, mp: d.mp };
}
// materiais do convite: só na missão de Borin
Object.assign(RV.ITEMS, {
  pelo_luar: { name: 'Pelo de Luar', stack: 1, mat: 1, preso: 1, sell: 0, spr: { k: 'hide', c: '#a0c0f0' } },
  garra_gelida: { name: 'Garra Gélida', stack: 1, mat: 1, preso: 1, sell: 0, spr: { k: 'gem', c: '#c0e8ff', c2: '#ffffff' } },
  lagrima_palida: { name: 'Lágrima Pálida', stack: 1, mat: 1, preso: 1, sell: 0, spr: { k: 'gem', c: '#e0d0ff', c2: '#ffffff' } },
  elo_corrente: { name: 'Elo da Corrente Partida', stack: 1, mat: 1, preso: 1, sell: 0, spr: { k: 'gem', c: '#e0b850', c2: '#fff0b0' } },
  convite_fenrir: { name: 'Convite da Lua Devorada', stack: 1, preso: 1, sell: 0, spr: { k: 'scroll', c: '#f0e0b0', c2: '#4060c0' } },
});

RV.equippedQuestSets = (voc, level, equipment = {}) => {
  const counts = new Map();
  for (const [slot, inst] of Object.entries(equipment)) {
    const item = RV.ITEMS[inst?.k];
    const set = RV.QUEST_SETS[item?.set];
    if (set?.voc === voc && item.slot === slot && level >= set.lvl) {
      counts.set(item.set, (counts.get(item.set) || 0) + 1);
    }
  }
  return counts;
};

// o campo r guarda a raridade (unidade) e o aprimoramento da bigorna (dezenas): r = 23 → Raro +2
RV.rarIdx = (r) => Math.max(0, Math.min(RV.RARITY.length - 1, (r | 0) % 10));
RV.upOf = (inst) => Math.floor((((inst && inst.r) | 0) % 1000) / 10);
RV.UP_MAX = 20;
RV.rarityOf = (inst) => RV.RARITY[RV.rarIdx(inst && inst.r)];
RV.canRarity = (k) => { const it = RV.ITEMS[k]; return !!(it && it.slot && !it.stack && !['ammo', 'back'].includes(it.slot) && k !== 'coroa_cinza'); };
RV.itemStat = (inst, f) => { const it = inst && RV.ITEMS[inst.k]; const v = it && it[f]; if (!v) return v; const m = RV.rarityOf(inst).m * (1 + 0.06 * RV.upOf(inst)); return Array.isArray(v) ? v.map((x) => Math.round(x * m)) : Math.round(v * m); };
// 1.72: a arma pesa nas magias de ataque. Sem arma 0,7; arma muito abaixo do nível do herói perde até um quarto;
// raridade e aprimoramento somam até +25%. Até o nível 20 ninguém é penalizado por arma simples.
RV.weaponPower = (p) => {
  const inst = p.eq && p.eq.rhand, it = inst && RV.ITEMS[inst.k]; if (!it) return p.level <= 20 ? 0.9 : 0.7;
  const q = p.level <= 20 ? 1 : Math.min(1, ((it.lvl || 5) + 12) / p.level), extra = RV.rarityOf(inst).m * (1 + 0.06 * RV.upOf(inst)) - 1;
  return 0.75 + 0.25 * q + Math.min(0.25, extra * 0.3);
};
// sorte: 1 = monstro comum; chefes usam 4
RV.rollRarity = (luck = 1) => { const x = Math.random() / (luck * RV.ADM.sorte); return x < 0.006 ? 4 : x < 0.025 ? 3 : x < 0.09 ? 2 : x < 0.28 ? 1 : 0; };
RV.itemName = (inst) => { const it = RV.ITEMS[inst.k]; const r = RV.rarIdx(inst.r), u = RV.upOf(inst); if (!it) return inst.k; if (RV.LANG === 'en' && RV.tr) return (r ? RV.tr(RV.RARITY[r].name) + ' ' : '') + RV.tr(it.name) + (u ? ` +${u}` : '') + (RV.encNome ? RV.encNome(inst) : ''); return (r ? `${it.name} ${RV.RARITY[r].name.toLowerCase()}` : it.name) + (u ? ` +${u}` : '') + (RV.encNome ? RV.encNome(inst) : ''); };
// anéis e focos sem ataque, defesa nem armadura não ganhavam nada na bigorna: agora cada + dá vida e mana (1.76)
RV.upBonus = (inst) => { const it = inst && RV.ITEMS[inst.k], u = RV.upOf(inst); return it && u && !it.atk && !it.dmg && !it.def && !it.arm ? 8 * u : 0; };
// 1.90: encantamento, guardado no mesmo número da raridade: r = raridade + 10 x aprimoramento + 1000 x (10 x tipo + grau)
RV.ENC = {
  sangue: { n: 1, nome: 'Sangue', slot: 'rhand', v: [2, 3.5, 5], k: 'rubi', d: 'Cada golpe devolve {}% do dano em vida.' }, manancial: { n: 2, nome: 'Manancial', slot: 'rhand', v: [1.5, 2.5, 4], k: 'cristal_gelo', d: 'Cada golpe devolve {}% do dano em mana.' }, critico: { n: 3, nome: 'Fúria', slot: 'rhand', v: [20, 35, 50], k: 'presa', q: 4, d: '10% de chance de o golpe causar {}% mais dano.' },
  brasa: { n: 4, nome: 'Salamandra', slot: 'body', v: [5, 8, 12], res: 'fire', k: 'escama', q: 2, d: 'Protege {}% contra fogo.' }, geada: { n: 5, nome: 'Inverno', slot: 'body', v: [5, 8, 12], res: 'ice', k: 'cristal_gelo', d: 'Protege {}% contra gelo.' }, trovao: { n: 6, nome: 'Tempestade', slot: 'body', v: [5, 8, 12], res: 'energy', k: 'ametista', d: 'Protege {}% contra energia.' }, raiz: { n: 7, nome: 'Raiz', slot: 'body', v: [5, 8, 12], res: 'earth', k: 'esmeralda', d: 'Protege {}% contra terra.' }, ocaso: { n: 8, nome: 'Ocaso', slot: 'body', v: [5, 8, 12], res: 'death', k: 'osso', q: 4, d: 'Protege {}% contra morte.' },
  passo: { n: 9, nome: 'Passo Leve', slot: 'feet', v: [8, 14, 22], k: 'pele_lobo', q: 3, d: 'Mobilidade +{}.' }, mente: { n: 10, nome: 'Mente Clara', slot: 'head', v: [1, 2, 3], k: 'seda_aranha', q: 3, d: 'Nível mágico +{}.' }, muralha: { n: 11, nome: 'Muralha', slot: 'lhand', v: [2, 3.5, 5], k: 'minerio', q: 2, d: 'Golpes físicos causam {}% menos dano.' },
};
RV.ENC_GRAU = [{ lvl: 30, mat: 5, ess: 0, gold: 20000 }, { lvl: 70, mat: 12, ess: 2, gold: 90000 }, { lvl: 120, mat: 25, ess: 8, gold: 350000 }];
const ENC_POR_N = Object.fromEntries(Object.entries(RV.ENC).map(([id, e]) => [e.n, id]));
RV.encDe = (inst) => { const c = Math.floor(((inst && inst.r) | 0) / 1000); if (c <= 0) return null; const id = ENC_POR_N[Math.floor(c / 10)], g = c % 10, it = RV.ITEMS[inst.k]; return id && g >= 1 && g <= 3 && it && it.slot === RV.ENC[id].slot ? { id, g, e: RV.ENC[id], v: RV.ENC[id].v[g - 1] } : null; };
RV.encNome = (inst) => { const e = RV.encDe(inst); return e ? ` · ${RV.LANG === 'en' && RV.tr ? RV.tr(e.e.nome) : e.e.nome} ${['I', 'II', 'III'][e.g - 1]}` : ''; };
RV.encCusto = (id, g) => { const e = RV.ENC[id], c = RV.ENC_GRAU[g - 1]; return { k: e.k, n: c.mat * (e.q || 1), ess: c.ess, gold: c.gold, lvl: c.lvl }; };
// custo e chance de aprimorar de +u para +u+1
RV.boatFare = (lv) => (lv >= 20 ? lv * 3 : 0); // 1.64: ralo de ouro leve, grátis para novatos
RV.upCost = (inst) => { const u = RV.upOf(inst), it = RV.ITEMS[inst.k] || {}; return { frag: 1 + u, gold: Math.round((u + 1) * (u + 1) * Math.max(20, it.lvl || 20) * 60), /* 1.64: cresce ao quadrado, para drenar ouro no fim de jogo */ chance: u < 5 ? 1 : Math.max(0.3, 1 - (u - 4) * 0.08) }; };

// bônus de experiência dos monstros para níveis baixos (sobe mais rápido no começo)
RV.LOW_LEVEL_XP = [[10, 4], [20, 3], [30, 2.5], [40, 2], [50, 1.5], [70, 1.25]]; // [até o nível (exclusivo), multiplicador]
RV.lowLevelXp = (lv) => { for (const [max, m] of RV.LOW_LEVEL_XP) if (lv < max) return m; return 1; };

// nível mínimo para entrar (e caçar) em cada região; cidades e arena ficam abertas
RV.MAP_LEVEL = { campos_aurora: 1, cripta_brasa: 3, cripta_brasa_2: 4, bosque_sussurrante: 3, minas_ferro: 8, pantano_morvena: 10, costa_naufragios: 14, vale_ventos: 18, recifes_coral: 20, deserto_kahrsun: 22, covil_morvena: 25, tumbas_sal: 28,
  picos_gelo: 30, catacumbas: 35, fortaleza_glacial: 38, selva_ixtal: 40, templo_esmeralda: 48, ermos_cinza: 50, caldeirao: 58, abismo_cristal: 62, floresta_lunar: 66, ruinas_aldrath: 72, trono_eclipse: 80 };
// andar (Z) de cada mapa: 0 na superfície; cavernas e masmorras ficam abaixo (-1, -2...)
RV.mapZ = (mi) => { const d = RV.MAPS[mi]; if (!d) return 0; if (d.z != null) return d.z; return d.kind === 'cave' || d.kind === 'dungeon' ? -1 : 0; };
// dia e noite na superfície: um ciclo de 40 minutos (25 de dia, 5 de entardecer, 7 de noite, 3 de amanhecer)
RV.DAY_MS = 40 * 60e3;
RV.dayLight = (now) => { const t = (((now % RV.DAY_MS) + RV.DAY_MS) % RV.DAY_MS) / RV.DAY_MS; if (t < 0.625) return 255; if (t < 0.75) return Math.round(255 - (t - 0.625) / 0.125 * 185); if (t < 0.925) return 70; return Math.round(70 + (t - 0.925) / 0.075 * 185); };
RV.isNight = (now) => RV.dayLight(now) < 140;
RV.mapLevel = (mi) => { const d = RV.MAPS[mi]; return (d && RV.MAP_LEVEL[d.id]) || 0; };

// bônus de experiência de cada mapa: regiões mais distantes rendem mais
// (até a 1.63 contava a posição do mapa na lista, o que dava +75% a todo o Abismo, até ao andar 1)
// o Abismo rende RV.CONFIG.abyssXp (3/4) disso: vale pelo saque e pelos fragmentos, não como atalho de nível
// 1.80: o que o administrador muda em /admin. O servidor guarda em meta.adm e manda aos jogadores.
// xp: multiplicador por mapa · raro: chance de equipamento e de itens de até 5% · sorte: raridade · itens: chance por item · pecas: peças divinas por vitória
RV.ADM_PADRAO = () => ({ xp: {}, raro: 1, sorte: 1, itens: {}, pecas: 1 });
RV.ADM = RV.ADM_PADRAO();
RV.admDrop = (k, ch) => { const it = RV.ITEMS[k]; if (!it) return ch; return Math.min(1, ch * (it.slot || ch <= 0.05 ? RV.ADM.raro : 1) * ((Object.hasOwn(RV.ADM.itens, k) && RV.ADM.itens[k]) || 1)); };
RV.mapXpBonus = (mi) => { const d = RV.MAPS[mi]; const b = (1 + Math.min(0.75, RV.mapLevel(mi) * 0.01)) * ((d && Object.hasOwn(RV.ADM.xp, d.id) && RV.ADM.xp[d.id]) || 1); return d && d.abyss ? b * ((RV.CONFIG && RV.CONFIG.abyssXp) ?? 1) : b; };

// pontos automáticos por vocação: proporção entre os atributos
RV.AUTO_BUILD = {
  guardiao: ['vig', 'vig', 'forca'],
  batedor: ['des', 'des', 'vig'],
  arcanista: ['foco', 'foco', 'esp'],
  ritualista: ['esp', 'foco', 'vig'],
};

// ---------------------------------------------------------------- MISSÕES EXTRAS
// type kill: matar n do monstro m; type bring: entregar n do item k. reward: xp, gold, item [k, raridade]
RV.SIDEQUESTS = [
  { id: 'celeiro', npc: 'mirela', name: 'Ratos no Celeiro', lvl: 1, type: 'kill', m: 'rato', n: 20, xp: 600, gold: 120, item: ['botas_couro', 1], desc: 'Os ratos estão roendo os sacos de centeio. Cace 20 nos Campos de Aurora.' },
  { id: 'peles', npc: 'borin', name: 'Peles para o Inverno', lvl: 4, type: 'bring', k: 'pele_lobo', n: 8, xp: 1800, gold: 300, item: ['armadura_couro', 2], desc: 'Traga 8 Peles de Lobo do Bosque Sussurrante para forrar as armaduras.' },
  { id: 'seda', npc: 'yara', name: 'Seda Fina', lvl: 6, type: 'bring', k: 'seda_aranha', n: 10, xp: 3000, gold: 400, item: ['amuleto_brasa', 1], desc: 'Preciso de 10 Sedas de Aranha para tecer amuletos.' },
  { id: 'forja', npc: 'borin', name: 'Minério para a Forja', lvl: 10, type: 'bring', k: 'minerio', n: 15, xp: 7000, gold: 800, item: ['escudo_ferro', 2], desc: 'As Minas de Ferro guardam o melhor minério. Traga 15.' },
  { id: 'escamas', npc: 'caçadora', name: 'Escamas do Pântano', lvl: 14, type: 'bring', k: 'escama', n: 12, xp: 12000, gold: 1200, item: ['calca_malha', 2], desc: 'Os crocodilos do Pântano de Morvena têm escamas resistentes. Traga 12.' },
  { id: 'piratas', npc: 'capitao', name: 'Piratas no Porto', lvl: 18, type: 'kill', m: 'pirata', n: 30, xp: 22000, gold: 1800, item: ['besta', 2], desc: 'Piratas atacam nossos barcos na Costa dos Naufrágios. Derrube 30.' },
  { id: 'mumias', npc: 'oraculo', name: 'O Sono dos Reis', lvl: 28, type: 'kill', m: 'mumia', n: 25, xp: 55000, gold: 3500, item: ['manto_cinza', 3], desc: 'As múmias das Tumbas de Sal despertaram. Devolva 25 delas ao sono.' },
  { id: 'cristais', npc: 'sentinela', name: 'Cristais do Norte', lvl: 35, type: 'bring', k: 'cristal_gelo', n: 10, xp: 85000, gold: 4500, item: ['escudo_glacial', 3], desc: 'A Fortaleza Glacial precisa de 10 Cristais de Gelo para reforçar os muros.' },
  { id: 'espectros', npc: 'ermitao', name: 'Mortos Inquietos', lvl: 40, type: 'kill', m: 'espectro', n: 30, xp: 130000, gold: 6500, item: ['amuleto_lua', 3], desc: 'Espectros vagam pelas Catacumbas. Liberte 30 almas.' },
  { id: 'essencias', npc: 'yara', name: 'Essência da Marca', lvl: 50, type: 'bring', k: 'essencia', n: 5, xp: 200000, gold: 9000, item: ['anel_mana', 3], desc: 'Cinco Essências da Marca bastam para um anel que nunca se apaga.' },
  { id: 'dragoes', npc: 'teodric', name: 'Coração de Dragão', lvl: 72, type: 'kill', m: 'dragao', n: 10, xp: 450000, gold: 25000, item: ['armadura_draconica', 4], desc: 'Derrote 10 Dragões Ancestrais nas Ruínas de Aldrath e volte ao Ancião Teodric para receber a recompensa.' },
];

RV.SPAWN_MULT = 1.7; // quantidade de monstros em cada mapa (1 = original)
const MAP = (o) => Object.assign({ w: 64, h: 64, pvp: 'normal', light: 255, mons: [], npcs: [] }, o);
RV.MAPS = [
  MAP({ id: 'vila_brasa', name: 'Vila de Brasa', kind: 'town', w: 56, h: 52, temple: 1, pvp: 'safe',
        base: 'grass', alt: ['dirt'], wall: 'w_wood', floor: 'wood', deco: ['tree', 'flowers', 'tuft', 'bush'],
        npcs: [['teodric', 'temple'], ['mirela', 'shop'], ['borin', 'shop'], ['yara', 'shop'], ['lucena', 'plaza']],
        desc: 'A última vila onde a Chama do templo ainda arde. Todo Marcado desperta aqui.' }),
  MAP({ id: 'campos_aurora', name: 'Campos de Aurora', kind: 'outdoor', pvp: 'safe', base: 'grass', alt: ['dirt', 'flowers'], water: 0.12, deco: ['tree', 'flowers', 'tuft', 'bush', 'rock'], density: 0.08,
        mons: [['rato', 14], ['coelho', 8], ['cobra', 6], ['lobo', 4]], desc: 'Planícies douradas. Zona protegida: aqui a Marca ainda dorme e ninguém pode ferir outro Marcado.' }),
  MAP({ id: 'bosque_sussurrante', name: 'Bosque Sussurrante', kind: 'outdoor', base: 'grass', alt: ['dirt'], water: 0.08, deco: ['tree', 'tree', 'bush', 'mushroom', 'tuft'], density: 0.22,
        mons: [['lobo', 8], ['aranha', 8], ['urso', 4], ['goblin', 8], ['goblin_arqueiro', 5], ['ent_jovem', 3]], npcs: [['ermitao', 'hut']], desc: 'Árvores antigas que murmuram o nome dos mortos.' }),
  MAP({ id: 'minas_ferro', name: 'Minas de Ferro Velho', kind: 'cave', base: 'cave', wall: 'w_cave', light: 40, deco: ['rock', 'stalagmite', 'bones', 'torch', 'crate'], density: 0.05,
        mons: [['morcego', 8], ['gnoll_mineiro', 12], ['gnoll_guerreiro', 6], ['golem_pedra', 3], ['boss_grakk', 1]], desc: 'Túneis cavados pelos gnolls atrás do brilho do Fragmento do Ferro.' }),
  MAP({ id: 'pantano_morvena', name: 'Pântano de Morvena', kind: 'outdoor', base: 'swamp', alt: ['mud', 'grass'], water: 0.22, deco: ['deadtree', 'reed', 'mushroom', 'tuft', 'bones'], density: 0.14, light: 170,
        mons: [['sapo', 10], ['lodo', 8], ['crocodilo', 5], ['bruxa_pantano', 5], ['cobra', 6]], desc: 'Névoa verde e água parada. As bruxas servem à Mãe do Lodo.' }),
  MAP({ id: 'porto_salgado', name: 'Porto Salgado', kind: 'town', pvp: 'safe', w: 56, h: 52, temple: 1, coast: 'e', base: 'sand', alt: ['grass'], wall: 'w_brick', floor: 'wood', deco: ['palm', 'barrel', 'crate', 'tuft'],
        npcs: [['capitao', 'dock'], ['mirela', 'shop'], ['borin', 'shop'], ['teodric', 'temple']], desc: 'Cidade portuária de contrabandistas e marinheiros.' }),
  MAP({ id: 'costa_naufragios', name: 'Costa dos Naufrágios', kind: 'outdoor', coast: 's', base: 'sand', alt: ['grass'], water: 0.06, deco: ['palm', 'rock', 'barrel', 'crate', 'bones'], density: 0.08,
        mons: [['caranguejo', 12], ['pirata', 8], ['pirata_atirador', 6]], desc: 'Cascos de navios apodrecem na areia. Piratas guardam o que sobrou.' }),
  MAP({ id: 'recifes_coral', name: 'Recifes de Coral Partido', kind: 'outdoor', coast: 'all', base: 'sand', alt: ['sand'], water: 0.35, deco: ['coral', 'rock', 'coral', 'palm'], density: 0.1,
        mons: [['caranguejo_gigante', 6], ['tritao', 10], ['serpente_marinha', 4]], desc: 'Ilhas de coral onde os tritões cantam para afogar marinheiros.' }),
  MAP({ id: 'deserto_kahrsun', name: "Deserto de Kahr'Sun", kind: 'outdoor', base: 'sand', alt: ['dirt', 'sandstone'], water: 0.0, deco: ['cactus', 'rock', 'bones', 'deadtree', 'palm'], density: 0.05, ruins: 1, ruinWall: 'w_sand',
        mons: [['escorpiao', 12], ['hiena', 8], ['nomade', 8], ['verme_areia', 3]], desc: 'Dunas infinitas sob um sol que nunca perdoa.' }),
  MAP({ id: 'oasis_ammar', name: 'Oásis de Ammar', kind: 'town', pvp: 'safe', w: 52, h: 48, temple: 1, base: 'sand', alt: ['grass'], wall: 'w_sand', floor: 'sandstone', deco: ['palm', 'cactus', 'tent'], pond: 1,
        npcs: [['teodric', 'temple'], ['mirela', 'shop'], ['yara', 'shop'], ['caçadora', 'shop']], desc: 'Cidade de tendas ao redor da única água limpa do deserto.' }),
  MAP({ id: 'tumbas_sal', name: 'Tumbas de Sal', kind: 'dungeon', base: 'sandstone', wall: 'w_sand', light: 60, deco: ['column', 'tomb', 'bones', 'torch', 'statue'], density: 0.04,
        mons: [['mumia', 12], ['escaravelho', 10], ['guardiao_tumba', 4], ['boss_akhet', 1]], desc: 'Câmaras seladas onde o Rei Salgado guarda o Fragmento do Sal.' }),
  MAP({ id: 'picos_gelo', name: 'Picos de Gelo Eterno', kind: 'outdoor', base: 'snow', alt: ['ice'], water: 0.06, deco: ['pine', 'pine', 'rock', 'icicle', 'boulder'], density: 0.14,
        mons: [['lobo_gelido', 12], ['brutamontes', 5], ['harpia', 5]], desc: 'Montanhas onde o vento corta como lâmina.' }),
  MAP({ id: 'fortaleza_glacial', name: 'Fortaleza Glacial', kind: 'dungeon', base: 'ice', wall: 'w_ice', light: 110, deco: ['icicle', 'column', 'statue', 'brazier'], density: 0.04,
        mons: [['guerreiro_gelo', 12], ['elemental_gelo', 6], ['lobo_gelido', 6], ['boss_hjalmor', 1]], desc: 'O salão do Jarl, congelado no instante da quebra da Coroa.' }),
  MAP({ id: 'vale_ventos', name: 'Vale dos Ventos', kind: 'outdoor', base: 'grass', alt: ['dirt', 'stone'], water: 0.1, deco: ['rock', 'boulder', 'tree', 'tuft', 'flowers'], density: 0.1,
        mons: [['harpia', 8], ['grifo', 3], ['cavaleiro_errante', 6], ['javali', 8], ['bandido', 6]], desc: 'Planaltos varridos por ventos que carregam vozes antigas.' }),
  MAP({ id: 'cidadela_pedra', name: 'Cidadela de Pedra Negra', kind: 'town', pvp: 'safe', w: 60, h: 56, temple: 1, base: 'darkstone', alt: ['stone'], wall: 'w_obsidian', floor: 'stone', deco: ['banner', 'lamp', 'statue'],
        npcs: [['sentinela', 'plaza'], ['teodric', 'temple'], ['borin', 'shop'], ['yara', 'shop'], ['mirela', 'shop'], ['caçadora', 'shop']], desc: 'Fortaleza dos Marcados veteranos e porta para a arena.' }),
  MAP({ id: 'arena_marcados', name: 'Arena dos Marcados', kind: 'arena', w: 36, h: 32, pvp: 'arena', base: 'sand', wall: 'w_stone', desc: 'Lutas de honra. Quem morre aqui renasce na entrada, sem perdas.' }),
  MAP({ id: 'catacumbas', name: "Catacumbas de Vel'Thar", kind: 'dungeon', base: 'darkstone', wall: 'w_ruin', light: 30, deco: ['tomb', 'bones', 'skullpile', 'torch', 'web'], density: 0.05,
        mons: [['esqueleto', 14], ['zumbi', 10], ['espectro', 6], ['necromante', 5], ['boss_velthar', 1]], desc: 'Os mortos da guerra da Coroa ainda marcham aqui embaixo.' }),
  MAP({ id: 'selva_ixtal', name: 'Selva de Ixtal', kind: 'outdoor', base: 'jungle', alt: ['mud', 'grass'], water: 0.12, deco: ['tree', 'palm', 'bush', 'flowers', 'mushroom'], density: 0.25, light: 200,
        mons: [['simio', 10], ['jaguar', 6], ['cobra_venenosa', 8], ['guerreiro_ixtal', 8]], desc: 'Uma selva tão densa que o sol chega verde ao chão.' }),
  MAP({ id: 'templo_esmeralda', name: 'Templo Esmeralda', kind: 'dungeon', base: 'stone', wall: 'w_jungle', light: 90, deco: ['statue', 'column', 'web', 'brazier', 'flowers'], density: 0.05,
        mons: [['serpentiforme', 8], ['cobra_venenosa', 10], ['guerreiro_ixtal', 8], ['boss_ixquema', 1]], desc: 'Ruínas onde se adora a serpente que engoliu o Fragmento da Selva.' }),
  MAP({ id: 'ermos_cinza', name: 'Ermos de Cinza', kind: 'outdoor', base: 'ash', alt: ['dirt'], lava: 0.08, deco: ['deadtree', 'bones', 'lavarock', 'skullpile', 'rock'], density: 0.08, light: 140,
        mons: [['cao_infernal', 8], ['cinzento', 8], ['zumbi', 6]], desc: 'Onde o Eclipse tocou o chão primeiro. Nada cresce, nada esquece.' }),
  MAP({ id: 'caldeirao', name: 'Caldeirão Vulcânico', kind: 'cave', base: 'ash', wall: 'w_obsidian', lava: 0.15, light: 120, deco: ['lavarock', 'bones', 'stalagmite'], density: 0.04,
        mons: [['salamandra', 10], ['elemental_fogo', 8], ['dragao_jovem', 4], ['boss_vorrak', 1]], desc: 'O coração ardente do mundo, onde Vorrak bebe o Fragmento da Chama.' }),
  MAP({ id: 'abismo_cristal', name: 'Abismo de Cristal', kind: 'cave', base: 'crystal', wall: 'w_crystal', light: 70, deco: ['crystal', 'crystal', 'stalagmite', 'web'], density: 0.05,
        mons: [['golem_cristal', 8], ['aranha_cristal', 10], ['boss_vigia', 1]], desc: 'Cavernas que cantam quando alguém respira.' }),
  MAP({ id: 'floresta_lunar', name: 'Floresta Lunar', kind: 'outdoor', base: 'moon', alt: ['grass'], water: 0.1, deco: ['tree', 'moonflower', 'mushroom', 'moonflower', 'bush'], density: 0.18, light: 90,
        mons: [['fada_sombria', 10], ['lobo_lunar', 10], ['ent_anciao', 4], ['boss_selenyth', 1]], desc: 'Aqui é sempre noite. A Rainha Pálida dança com o Fragmento da Lua.' }),
  MAP({ id: 'ruinas_aldrath', name: 'Ruínas de Aldrath', kind: 'outdoor', pvp: 'open', base: 'ash', alt: ['stone', 'road'], water: 0, deco: ['column', 'statue', 'bones', 'deadtree', 'skullpile'], density: 0.08, ruins: 1, light: 150,
        mons: [['cavaleiro_caido', 10], ['espectro', 8], ['dragao', 3], ['arauto', 3]], npcs: [['oraculo', 'center']], desc: 'A antiga capital. TERRA SEM LEI: matar aqui não mancha a Marca.' }),
  MAP({ id: 'trono_eclipse', name: 'Trono do Eclipse', kind: 'throne', w: 40, h: 48, base: 'void', wall: 'w_obsidian', light: 60,
        mons: [['arauto', 6], ['boss_nhalzur', 1]], desc: 'O lugar onde o céu foi comido.' }),
  MAP({ id: 'covil_morvena', name: 'Covil de Morvena', kind: 'cave', base: 'mud', wall: 'w_cave', light: 50, deco: ['mushroom', 'bones', 'reed', 'web'], density: 0.06, water: 0.1,
        mons: [['lodo_toxico', 10], ['bruxa_pantano', 6], ['sapo', 8], ['boss_morvena', 1]], desc: 'Debaixo do pântano, a Mãe do Lodo gesta seus filhos.' }),
  // 1.15: masmorra inicial de dois pisos, ligada à Vila de Brasa por escadas (z = andar: 0 superfície, -1 e -2 abaixo)
  MAP({ id: 'cripta_brasa', name: 'Cripta da Chama Velha', kind: 'dungeon', z: -1, w: 48, h: 48, base: 'darkstone', wall: 'w_ruin', light: 45, deco: ['tomb', 'bones', 'torch', 'column', 'web'], density: 0.05,
        mons: [['rato', 6], ['morcego', 4], ['esqueleto', 4], ['acolito_cinza', 9]], desc: 'Sob a vila, os primeiros Marcados guardavam a Chama. Agora os Acólitos Cinzentos rezam ao frio.' }),
  MAP({ id: 'cripta_brasa_2', name: 'Cripta da Chama Velha, Piso 2', kind: 'dungeon', z: -2, w: 48, h: 48, base: 'darkstone', wall: 'w_ruin', light: 32, deco: ['tomb', 'skullpile', 'brazier', 'bones', 'statue'], density: 0.05,
        mons: [['esqueleto', 6], ['acolito_cinza', 7], ['sentinela_ossea', 4], ['boss_oco', 1]], desc: 'O fundo da cripta. O Guardião Oco segura a Chama Fria entre as costelas.' }),
];
// 1.87: mapas novos entram aqui; bestiario.js os coloca depois dos mapas de evento
RV.MAPAS_EXTRA = [
  MAP({ id: 'bairro_lareiras', name: 'Bairro das Lareiras', kind: 'town', bairro: 1, w: 66, h: 60, pvp: 'safe', base: 'grass', alt: ['dirt'], wall: 'w_wood', floor: 'wood', deco: ['tree', 'flowers', 'tuft', 'bush'],
        npcs: [['corretor', 'plaza']], desc: 'Ruas calmas ao sul da Vila de Brasa. Aqui os Marcados têm casa própria.' }),
];
RV.LINKS_EXTRA = [['vila_brasa', 's', 'bairro_lareiras', 'n']];
RV.MAP_INDEX = {}; RV.MAPS.forEach((m, i) => (RV.MAP_INDEX[m.id] = i));

// ligações entre mapas: [mapaA, saídaA, mapaB, saídaB]. n/s/e/w = borda; down/up/boat/portal = interior.
RV.LINKS = [
  ['vila_brasa', 'w', 'campos_aurora', 'e'],
  ['vila_brasa', 'n', 'bosque_sussurrante', 's'],
  ['vila_brasa', 'down', 'minas_ferro', 'up'],
  ['vila_brasa', 'e', 'porto_salgado', 'w'],
  ['campos_aurora', 's', 'pantano_morvena', 'n'],
  ['pantano_morvena', 'down', 'covil_morvena', 'up'],
  ['porto_salgado', 's', 'costa_naufragios', 'n'],
  ['porto_salgado', 'boat', 'recifes_coral', 'boat'],
  ['porto_salgado', 'boat2', 'deserto_kahrsun', 'boat'],
  ['porto_salgado', 'boat3', 'selva_ixtal', 'boat'],
  ['deserto_kahrsun', 'e', 'oasis_ammar', 'w'],
  ['oasis_ammar', 'down', 'tumbas_sal', 'up'],
  ['bosque_sussurrante', 'n', 'vale_ventos', 's'],
  ['bosque_sussurrante', 'portal', 'floresta_lunar', 'portal'],
  ['vale_ventos', 'n', 'picos_gelo', 's'],
  ['picos_gelo', 'down', 'fortaleza_glacial', 'up'],
  ['vale_ventos', 'e', 'cidadela_pedra', 'w'],
  ['cidadela_pedra', 'portal', 'arena_marcados', 'portal'],
  ['cidadela_pedra', 'down', 'catacumbas', 'up'],
  ['cidadela_pedra', 'n', 'ermos_cinza', 's'],
  ['selva_ixtal', 'down', 'templo_esmeralda', 'up'],
  ['ermos_cinza', 'down', 'caldeirao', 'up'],
  ['caldeirao', 'down', 'abismo_cristal', 'up'],
  ['ermos_cinza', 'n', 'ruinas_aldrath', 's'],
  ['ruinas_aldrath', 'sealed', 'trono_eclipse', 'portal'],
  ['oasis_ammar', 'portal', 'cidadela_pedra', 'portal2'],
  ['vila_brasa', 'down2', 'cripta_brasa', 'up'],
  ['cripta_brasa', 'down', 'cripta_brasa_2', 'up'],
];

// ---------------------------------------------------------------- NARRATIVA (exibida no jogo)
// aparência de um jogador: p:<vocação>:<cabeça>,<tronco>,<pernas>,<pés>[,f]
RV.outfitDyes = (o) => Number.isInteger(o.dyes) ? o.dyes & 15 : o.custom ? 15 : 0;
RV.APPEARANCE = { skin: ['Clara', 'Média', 'Escura'], hair: ['Automático', 'Preto', 'Castanho', 'Ruivo', 'Loiro', 'Branco'], beard: ['Sem barba', 'Rala', 'Curta', 'Cheia'] };
RV.appearanceOf = (outfit) => {
  const appearance = {};
  for (const [part, choices] of Object.entries(RV.APPEARANCE)) {
    const value = outfit[part];
    appearance[part] = Number.isInteger(value) && value >= 0 && value < choices.length ? value : 0;
  }
  return appearance;
};
// 1.86: traje escolhido pelo jogador (peito, pernas, pés); 0 = cor original da vocação
RV.TRAJE_CORES = ['', '#e8e4dc', '#a8a8a8', '#5c5c66', '#2c2a34', '#7a4a2a', '#a87840', '#d8b878', '#e0b030', '#d07020', '#c03020', '#7a1a20', '#d06a90', '#a04aa8', '#5a3490', '#3a4ab0', '#3a7ad0', '#50b0d8', '#2a8a8a', '#2a7a4a', '#5a9a30', '#8a9a40', '#4a5a30', '#8a6a7a', '#c8a0c0'];
RV.coresDoTraje = (c) => [0, 1, 2].map((i) => (Array.isArray(c) && Number.isInteger(c[i]) && c[i] > 0 && c[i] < RV.TRAJE_CORES.length ? c[i] : 0));
RV.lookOf = (voc, o) => {
  const parts = [o.head, o.body, o.legs, o.feet, o.sex === 'f' ? 'f' : 'm'];
  const { skin, hair, beard } = RV.appearanceOf(o);
  const dyes = RV.outfitDyes(o);
  if (skin || hair || beard || dyes) parts.push(skin, hair, beard);
  if (dyes) parts.push('custom', dyes);
  else if (!(skin || hair || beard) && o.sex !== 'f') parts.pop();
  const cores = RV.coresDoTraje(o.cores);
  return 'p:' + voc + ':' + parts.join(',') + (cores.some(Boolean) ? ':' + cores.join('.') : '');
};
RV.equipmentLook = (eq) => ['head', 'body', 'legs', 'feet', 'rhand', 'lhand']
  .map((slot) => eq?.[slot]?.k || '').join('.');

// ---------------------------------------------------------------- GUIA DO NOVO JOGADOR (jogo e site)
RV.GUIDE = [
  { t: 'Bem-vindo a Runavar', d: 'Você é um Marcado: alguém que sobreviveu ao Eclipse e pode ser trazido de volta pelos templos. Seu objetivo é ficar mais forte, completar as missões do Ancião Teodric e sobreviver aos outros jogadores.' },
  { t: 'Andar', d: 'Use W A S D, as setas do teclado ou clique no chão para andar (Enter abre o chat). A seta dourada na tela aponta para a próxima missão; o botão "Viajar até lá" leva você sozinho até o destino, mesmo em outro mapa.' },
  { t: 'Lutar e pegar o saque', d: 'Fora das cidades, seu personagem ataca sozinho o monstro mais próximo e o saque vai direto para a mochila. Para escolher outro alvo, clique no monstro. Para parar de atacar por alguns segundos, aperte Esc. Cada monstro dá o dobro da experiência de antes, e o Pergaminho da Caça (vendido por Mirela e Kaia) dá mais 50% por 30 minutos.' },
  { t: 'Cuidar da vida', d: 'Fique de olho na barra vermelha (vida) e na azul (mana). Beba poções clicando nelas na mochila ou use F1–F12. Todas as vocações podem usar "sana". A Ritualista também cura o grupo com "sana grex". Comer pão faz a vida voltar mais rápido. Na cidade (chão verde) ninguém pode atacar você.' },
  { t: 'Subir de nível', d: 'Cada nível dá 2 pontos de atributo. Abra "Habilidades" e clique em + para escolher: Vigor (vida), Espírito (mana), Força, Destreza ou Foco (dano).' },
  { t: 'Conversar com NPCs', d: 'Clique em um NPC (nome em azul-claro): você anda até ele e uma janela de conversa abre com botões, como Missão, Tarefa, Comprar e vender e Tchau. Comece pelo Ancião Teodric, no templo.' },
  { t: 'Jogar em grupo', d: 'Chegue perto de outro jogador e toque em "Convidar para grupo" ou "Negociar" na barra que aparece. No grupo a experiência é dividida (com bônus para vocações diferentes), o ouro é repartido e ninguém fere os amigos. Use a aba Grupo do chat e o botão Grupo para ver a vida de todos.' },
  { t: 'Outros jogadores (PvP)', d: 'A partir do nível 8 é possível lutar contra outros jogadores. Com o modo Seguro ligado você não ataca inocentes por engano. Quem mata inocentes ganha Marca Branca e depois Marca Rubra, e perde tudo ao morrer.' },
];

// 1.79: dúvidas frequentes, mostradas no site e no jogo (Menu → Ajuda e opinião)
RV.FAQ = [
  { p: 'Preciso pagar para jogar?', r: 'Não. O Runavar é grátis e roda no navegador do computador e do celular.' },
  { p: 'Como instalo no celular?', r: 'No iPhone, abra runavar.com/jogar no Safari, toque em Compartilhar e em Adicionar à Tela de Início. No Android, abra no Chrome, toque no menu e em Instalar app.' },
  { p: 'O jogo atualizou e continua igual no meu celular. E agora?', r: 'Feche o jogo por completo e abra de novo. Se não mudar, espere alguns minutos e repita.' },
  { p: 'Qual vocação devo escolher?', r: 'Guardião aguenta mais dano e luta de perto. Batedor ataca de longe e corre mais. Arcanista causa muito dano com magia. Ritualista cura a si e ao grupo. Você pode ter até 5 personagens na mesma conta e testar todas.' },
  { p: 'O que eu perco quando morro?', r: 'Você nunca perde nível. Perde uma parte da experiência do nível atual (10%, ou até 5% com as cinco bênçãos dos templos) e, do nível 8 em diante, 1 ou 2 itens da mochila. As cinco juntas evitam a perda de itens. Quem está com a Marca Rubra perde tudo.' },
  { p: 'Outros jogadores podem me atacar?', r: 'Só do nível 8 em diante e fora das cidades e das regiões seguras. Deixe o modo Seguro ligado para não atacar um inocente por engano.' },
  { p: 'Como funciona a caça automática?', r: 'Numa região de caça, toque em Auto (ou em Caça auto no computador). O herói procura criaturas, usa magias, cura-se e bebe poções sozinho. Ela se desliga quando você sai da região.' },
  { p: 'Quando posso mudar de classe?', r: 'No nível 30. Toque em Menu, Guias e Mudança de classe para ver os materiais, onde eles caem e o que falta.' },
  { p: 'Onde consigo pedras para aprimorar meus itens?', r: 'O Fragmento Abissal cai em regiões de nível 50 ou mais, principalmente dos chefes. Em Menu, Guias há uma lista de regiões por pedra e minério.' },
  { p: 'Como faço as missões em grupo?', r: 'Convide pelo menos mais um herói, toque em Menu e em Eventos. O líder abre a missão e os outros entram. São 3 entradas por dia, e cair lá dentro não custa nada.' },
  { p: 'Como consigo o conjunto divino?', r: 'Só o Fenrir entrega. Do nível 80 em diante, aceite A Corrente Partida com Borin, na Vila de Brasa, e forje o Convite da Lua Devorada na bigorna. Depois toque em Menu e em Eventos. Em grupo, basta que todos tenham nível 80; sozinho, é preciso ter nível 200. Cada herói que vencer recebe uma peça da sua vocação que ainda não tem.' },
  { p: 'Onde pego missões para jogar sozinho?', r: 'Fale com os personagens das cidades e escolha Extras. O botão Missões mostra as que você aceitou e a seta dourada leva até lá.' },
  { p: 'A que horas abrem os eventos?', r: 'A Fenda das Cinzas abre a cada hora e o Mercador das Brumas chega a cada 2 horas. O botão Eventos mostra quanto falta.' },
  { p: 'Minha mochila encheu. Onde guardo os itens?', r: 'No baú, que fica nas cidades e tem 400 espaços.' },
  { p: 'O que é o fôlego?', r: 'É o descanso do herói. Ele cai enquanto você caça e volta fora do jogo ou parado numa cidade. Descansado, você ganha 20% mais experiência. Depois de cerca de 28 horas de caça sem descanso, a experiência cai pela metade.' },
  { p: 'Como uso as runas?', r: 'Compre com Yara das Runas, escolha uma criatura e toque na runa. Arcanistas e Ritualistas também gravam as próprias runas em Magias, usando Runas em Branco e mana.' },
  { p: 'O que são as Presas do dia?', r: 'Quatro criaturas por dia, uma para cada faixa de nível, dão 50% mais experiência e saque. O nome delas aparece dourado, com uma estrela. Veja quais são em Eventos.' },
  { p: 'Para que serve o bestiário?', r: 'Derrotar a mesma criatura muitas vezes completa o estudo dela e dá pontos. Com os pontos você aprende Marcas de Caçador, que ajudam contra uma criatura já estudada.' },
  { p: 'Como compro uma casa?', r: 'A partir do nível 20, vá ao Bairro das Lareiras, ao sul da Vila de Brasa. Toque na porta de uma casa com placa verde. O aluguel é semanal e sai sozinho quando você está no jogo. Baltazar, na praça, mostra a lista e vende móveis.' },
  { p: 'Esqueci minha senha. O que faço?', r: 'Na tela de entrada, use o link de recuperar a senha. Ele depende de um e-mail confirmado, então cadastre o seu em Opções antes de precisar.' },
  { p: 'O jogo não abre. O que aconteceu?', r: 'O servidor pode estar em manutenção. Espere alguns minutos e tente de novo. Seu personagem fica salvo.' },
  { p: 'Como faço uma reclamação ou dou uma ideia?', r: 'Dentro do jogo, toque em Menu e em Ajuda e opinião. Escolha o tipo, escreva e envie. Para denunciar um jogador, toque nele e escolha Denunciar.' },
];

// 1.81: ninguém se passa pela administração. Vale para nome de herói, de guilda e para "[Aviso]" escrito no chat.
RV.semDisfarce = (t) => String(t || '').replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2060-\u206f\ufeff]/g, ' ');
RV.nomeReservado = (nome) => {
  const t = RV.semDisfarce(nome).normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase(), junto = t.replace(/[^a-z]/g, '');
  if (/admin|moderador|suporte|gamemaster|runavar/.test(junto)) return true;
  const palavras = ['adm', 'gm', 'aviso', 'avisos', 'anuncio', 'evento', 'sistema', 'servidor', 'oficial', 'equipe', 'staff', 'system', 'server', 'notice', 'event', 'atualizacao', 'manutencao', 'balanceamento'];
  return t.split(/[^a-z]+/).some((w) => palavras.includes(w)) || palavras.includes(junto);
};
RV.limpaFala = (t) => RV.semDisfarce(t).normalize('NFC').replace(/[[【［〔(（{<]\s*([^\]】］〕)）}>]{1,40}?)\s*[\]】］〕)）}>]/g, (tudo, x) => (RV.nomeReservado(x) ? x : tudo)).trim();
RV.ANUNCIOS = { aviso: 'Aviso', evento: 'Evento', novidade: 'Atualização', manutencao: 'Manutenção' };

RV.INTRO = [
  'Há mil anos, sete deuses esquecidos forjaram a Coroa de Cinza para manter Runavar inteira.',
  "Quando o Devorador do Eclipse, Nhal'Zur, abriu os olhos, o Rei Aldric quebrou a Coroa em sete fragmentos e selou a fera com a própria vida.",
  'Os fragmentos caíram pelo mundo. Monstros os engoliram. Reinos viraram ruína.',
  'Agora o selo racha. E nascem os Marcados: pessoas com a Marca da Cinza na pele, que a Chama dos templos refaz a cada morte.',
  'Você é um deles. A Marca te dá força... e fome. Outros Marcados também querem os fragmentos.',
  'Recupere os sete fragmentos. Ou tome-os de quem chegar antes.',
];
})();
