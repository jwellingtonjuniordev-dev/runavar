// RUNAVAR — Bestiário ampliado e o Abismo das Eras
// ------------------------------------------------------------------------------------------------
// Gera, sempre igual (semente fixa), centenas de criaturas novas a partir de FAMÍLIAS (silhueta),
// ELEMENTOS (cor, resistências, golpes) e CARACTERÍSTICAS (mecânicas que o motor executa).
// Cada criatura tem nome, nível, desenho, comportamento e uma característica própria descrita no Bestiário.
// Elas moram no ABISMO DAS ERAS: andares que descem sem fim prático (40 andares, do nível 15 ao 500),
// com um chefe a cada 5 andares. Também gera os equipamentos de alto nível que caem lá.
// Para mudar a quantidade: ANDARES, TIPOS_POR_ANDAR. Para criar famílias ou características, edite as tabelas.
(function () {
const RV = (globalThis.RV = globalThis.RV || {});
const ANDARES = 40, TIPOS_POR_ANDAR = 11, FRAG_ANDAR = 20;
let seed = 0x5eed1234; const rnd = () => { seed ^= seed << 13; seed >>>= 0; seed ^= seed >> 17; seed ^= seed << 5; seed >>>= 0; return seed / 4294967296; };
const pick = (a) => a[Math.floor(rnd() * a.length)];
const nivelDoAndar = (k) => 15 + Math.round((k - 1) * 12.5);

// ---------------------------------------------------------------- características (o motor lê os campos)
RV.TRAITS = {
  veneno:     { nome: 'Venenoso', desc: 'envenena com os ataques', set: (m, L) => { m.poison = Math.max(3, Math.round(L * 0.2)); } },
  vampiro:    { nome: 'Vampiro', desc: 'recupera vida com o dano que causa', set: (m) => { m.lifesteal = 0.35; } },
  regenera:   { nome: 'Regenerador', desc: 'regenera a vida o tempo todo', set: (m) => { m.regen = 0.025; } },
  explode:    { nome: 'Explosivo', desc: 'explode ao morrer: saia de perto das casas vermelhas', set: (m, L) => { m.deathBlast = { d: [Math.round(L * 0.6), Math.round(L * 1.1)], r: 1 }; } },
  divide:     { nome: 'Divisível', desc: 'ao morrer se divide em duas cópias menores', set: (m) => { m.split = 2; } },
  enfurece:   { nome: 'Furioso', desc: 'com pouca vida fica mais forte e mais rápido', set: (m) => { m.enrage = 0.35; } },
  blindado:   { nome: 'Blindado', desc: 'armadura muito alta, mas é lento', set: (m) => { m.arm = Math.round(m.arm * 2.6); m.speed -= 40; m.hp = Math.round(m.hp * 1.15); } },
  veloz:      { nome: 'Veloz', desc: 'corre muito, mas tem menos vida', set: (m) => { m.speed += 70; m.hp = Math.round(m.hp * 0.8); } },
  invoca:     { nome: 'Invocador', desc: 'chama ajudantes para a luta', set: (m) => { m.summonSelf = 1; } },
  teleporta:  { nome: 'Saltador', desc: 'some e reaparece ao lado do alvo', set: (m) => { m.blink = 6000; } },
  curandeiro: { nome: 'Curandeiro', desc: 'cura as criaturas por perto: derrube-o primeiro', set: (m) => { m.healer = 0.15; } },
  lentidao:   { nome: 'Pegajoso', desc: 'os golpes deixam o herói lento', set: (m) => { m.slowHit = 2500; } },
  atordoa:    { nome: 'Atordoante', desc: 'às vezes atordoa com o golpe', set: (m) => { m.stunHit = 0.15; } },
  reflete:    { nome: 'Espelhado', desc: 'devolve parte do dano físico recebido', set: (m) => { m.reflect = 0.2; } },
  covarde:    { nome: 'Covarde', desc: 'mantém distância e foge quando ferido', set: (m) => { m.keep = 3; m.flee = 0.3; } },
  arqueiro:   { nome: 'Atirador', desc: 'ataca de longe e mantém distância', set: (m, L, el) => { m.keep = 3; m.ranged = { r: 5, d: [Math.round(L * 0.25), Math.round(L * 0.5)], el, p: { fire: 'fire', ice: 'ice', energy: 'energy', earth: 'poison', death: 'death', holy: 'holy' }[el] || 'arrow', ch: 0.45 }; } },
  mago:       { nome: 'Conjurador', desc: 'prepara explosões mágicas à distância', set: (m, L, el) => { m.keep = 3; m.spells.push({ k: 'blast', ch: 0.16, d: [Math.round(L * 0.5), Math.round(L * 0.9)], el: el === 'phys' ? 'energy' : el, r: 1 }); } },
  investida:  { nome: 'Investida', desc: 'marca uma linha no chão e avança por ela', set: (m, L) => { m.spells.push({ k: 'wave', ch: 0.12, d: [Math.round(L * 0.45), Math.round(L * 0.8)], el: 'phys', cast: 'Avança!' }); } },
  aura:       { nome: 'Aura', desc: 'queima quem fica colado nele', set: (m, L) => { m.aura = Math.max(4, Math.round(L * 0.15)); } },
  rouba_mana: { nome: 'Sugador', desc: 'drena a mana de quem acerta', set: (m, L) => { m.drain = Math.round(L * 0.4); } },
  furtivo:    { nome: 'Furtivo', desc: 'invisível até chegar a 3 casas', set: (m) => { m.stealth = 3; } },
  bando:      { nome: 'Bando', desc: 'aparece em grupos maiores', set: (m) => { m.pack = 1.6; m.hp = Math.round(m.hp * 0.85); } },
};

// ---------------------------------------------------------------- elementos
const EL = {
  fire:   { q: ['Ígneo/Ígnea', 'Rubro/Rubra', 'das Brasas', 'Flamejante', 'Fumegante'], cor: ['#c8401a', '#e07a20', '#8a2a10', '#f0b040'], fraco: 'ice' },
  ice:    { q: ['Gélido/Gélida', 'Glacial', 'Pálido/Pálida', 'da Geada', 'Cristalino/Cristalina'], cor: ['#7ab8e0', '#c8e8f8', '#3a6a9a', '#e8f8ff'], fraco: 'fire' },
  energy: { q: ['Trovejante', 'Elétrico/Elétrica', 'das Tormentas', 'Rúnico/Rúnica', 'Faiscante'], cor: ['#8a5ad0', '#c8a0ff', '#4a2a8a', '#f0e070'], fraco: 'earth' },
  earth:  { q: ['Venenoso/Venenosa', 'do Musgo', 'Pétreo/Pétrea', 'Silvestre', 'Pantanoso/Pantanosa'], cor: ['#4a8a2a', '#8ab040', '#2a4a1a', '#c0a060'], fraco: 'energy' },
  death:  { q: ['Sombrio/Sombria', 'Pútrido/Pútrida', 'Necrótico/Necrótica', 'do Vazio', 'Maldito/Maldita'], cor: ['#4a3a5a', '#7a6a8a', '#1a1222', '#a03050'], fraco: 'holy' },
  holy:   { q: ['Radiante', 'Áureo/Áurea', 'Sagrado/Sagrada', 'Celeste', 'Alvo/Alva'], cor: ['#e0c860', '#fff0b0', '#a08a30', '#ffffff'], fraco: 'death' },
  phys:   { q: ['Feroz', 'Selvagem', 'Errante', 'Voraz', 'Cruel', 'Sanguinário/Sanguinária'], cor: ['#7a6a5a', '#a8988a', '#4a3a2a', '#c8b8a0'], fraco: null },
};
const ELS = Object.keys(EL);

// ---------------------------------------------------------------- famílias (silhuetas)
const hum = (o) => Object.assign({ t: 'hum' }, o);
const FAM = [
  { id: 'roedor', nomes: ['Ratazana', 'Toupeira', 'Roedor', 'Rato-Rei'], tr: ['bando', 'veneno', 'veloz', 'divide'], spr: (c) => ({ t: 'rat', c: c[0], b: c[1], ears: rnd() < 0.5 ? 1 : 0 }) },
  { id: 'serpe', nomes: ['Serpe', 'Víbora', 'Naja', 'Basilisco'], tr: ['veneno', 'lentidao', 'atordoa', 'regenera'], spr: (c) => ({ t: 'snake', c: c[0], b: c[1], legs: rnd() < 0.3 ? 1 : 0 }) },
  { id: 'fera', nomes: ['Lobo', 'Javali', 'Felino', 'Hiena', 'Lagarto'], tr: ['bando', 'enfurece', 'veloz', 'investida', 'vampiro'], spr: (c) => ({ t: 'quad', c: c[0], b: c[1], e: pick(['pointy', 'tusk', 'round', 'croc']), spots: rnd() < 0.3 ? 1 : 0, long: rnd() < 0.3 ? 1 : 0 }) },
  { id: 'saqueador', nomes: ['Saqueador', 'Mercenário', 'Renegado', 'Gladiador', 'Pirata'], tr: ['arqueiro', 'enfurece', 'blindado', 'investida', 'covarde'], spr: (c) => hum({ skin: pick(['#d8a878', '#a87850', '#e8c8a0']), hk: pick(['bandana', 'helm', 'hood', 'none', 'hat']), head: c[2], body: c[0], legs: c[2], feet: '#2a2018', wpn: pick(['sword', 'axe', 'club', 'spear', 'bow']), cape: rnd() < 0.3 ? c[1] : undefined }) },
  { id: 'culto', nomes: ['Cultista', 'Feiticeiro', 'Profeta', 'Oráculo', 'Bruxo'], tr: ['mago', 'invoca', 'curandeiro', 'teleporta', 'rouba_mana'], spr: (c) => hum({ skin: pick(['#d8a878', '#c8b8b0', '#8a7a6a']), hk: pick(['hood', 'witch', 'hat', 'turban', 'wrap']), head: c[2], body: c[0], legs: c[2], feet: '#1a1410', wpn: 'staff' }) },
  { id: 'tribal', nomes: ['Bruto', 'Xamã', 'Caçador Tribal', 'Chefe de Clã', 'Berserker'], tr: ['enfurece', 'arqueiro', 'curandeiro', 'bando', 'investida'], spr: (c) => hum({ skin: pick(['#6a8a4a', '#8a4a3a', '#4a6a8a', '#7a6a4a']), hk: pick(['horns', 'feather', 'ears', 'fin']), head: c[2], body: c[1], legs: c[2], feet: '#2a1a10', wpn: pick(['club', 'axe', 'spear', 'bow']) }) },
  { id: 'osso', nomes: ['Esqueleto', 'Ossudo', 'Cavaleiro Ósseo', 'Lich', 'Carniçal'], tr: ['blindado', 'divide', 'aura', 'reflete', 'mago'], spr: (c) => ({ t: 'skel', c: pick(['#d0c8b4', '#b8b0a0', '#e0d8c8', c[3]]), wpn: pick(['sword', 'axe', 'spear', 'staff']), robe: rnd() < 0.3 ? '#3a1a4a' : 0, crown: rnd() < 0.12 ? 1 : 0 }) },
  { id: 'espectro', nomes: ['Espectro', 'Aparição', 'Lamento', 'Sombra', 'Fantasma'], tr: ['furtivo', 'rouba_mana', 'teleporta', 'atordoa', 'vampiro'], spr: (c) => ({ t: 'ghost', c: c[1], glow: c[0] }) },
  { id: 'aracnideo', nomes: ['Aranha', 'Tarântula', 'Besouro', 'Escaravelho', 'Tecelã'], tr: ['veneno', 'lentidao', 'bando', 'blindado'], spr: (c) => ({ t: 'spider', c: c[2], b: c[0], beetle: rnd() < 0.4 ? 1 : 0 }) },
  { id: 'escorpiao', nomes: ['Escorpião', 'Lacrau', 'Ferrão', 'Garra-Venenosa'], tr: ['veneno', 'atordoa', 'blindado', 'enfurece'], spr: (c) => ({ t: 'scorp', c: c[0] }) },
  { id: 'alado', nomes: ['Morcego', 'Harpia', 'Mariposa', 'Corvo', 'Fada'], tr: ['veloz', 'vampiro', 'arqueiro', 'covarde', 'furtivo'], spr: (c) => ({ t: 'wing', c: c[2], w: c[0], beak: rnd() < 0.4 ? 1 : 0, fairy: rnd() < 0.15 ? 1 : 0 }) },
  { id: 'golem', nomes: ['Golem', 'Colosso', 'Elemental', 'Sentinela', 'Gárgula'], tr: ['blindado', 'reflete', 'aura', 'explode'], spr: (c, el) => ({ t: 'golem', c: c[0], d: c[2], fire: el === 'fire' ? 1 : 0, ice: el === 'ice' ? 1 : 0, furry: rnd() < 0.2 ? 1 : 0 }) },
  { id: 'lodo', nomes: ['Lodo', 'Geleia', 'Gosma', 'Sapo', 'Ameba'], tr: ['divide', 'regenera', 'veneno', 'explode'], spr: (c) => ({ t: 'blob', c: c[0], eyes: c[3], frog: rnd() < 0.3 ? 1 : 0 }) },
  { id: 'crustaceo', nomes: ['Caranguejo', 'Siri-Couraça', 'Lagosta', 'Tatu-Pedra'], tr: ['blindado', 'reflete', 'enfurece'], spr: (c) => ({ t: 'crab', c: c[0] }) },
  { id: 'planta', nomes: ['Ent', 'Raizeiro', 'Espinheiro', 'Carvalho Vivo', 'Fungo'], tr: ['regenera', 'lentidao', 'curandeiro', 'blindado'], spr: (c) => ({ t: 'ent', c: c[2], l: c[0] }) },
  { id: 'draco', nomes: ['Draco', 'Wyvern', 'Dragão', 'Serpe Alada'], tr: ['investida', 'aura', 'enfurece', 'regenera', 'mago'], min: 12, spr: (c) => ({ t: 'dragon', c: c[0], w: c[2], b: c[1] }) },
];

// ---------------------------------------------------------------- temas dos andares
const TEMAS = [
  { nome: 'Galerias de Pedra', kind: 'cave', base: 'cave', wall: 'w_cave', deco: ['rock', 'stalagmite', 'bones', 'torch'], light: 60, el: ['phys', 'earth'] },
  { nome: 'Grutas Fúngicas', kind: 'cave', base: 'mud', wall: 'w_cave', deco: ['mushroom', 'web', 'reed', 'bones'], light: 55, el: ['earth', 'death'] },
  { nome: 'Salões Gélidos', kind: 'dungeon', base: 'ice', wall: 'w_ice', deco: ['icicle', 'column', 'statue', 'brazier'], light: 110, el: ['ice', 'phys'] },
  { nome: 'Fornalhas', kind: 'cave', base: 'ash', wall: 'w_obsidian', deco: ['lavarock', 'bones', 'stalagmite'], light: 120, el: ['fire', 'phys'] },
  { nome: 'Criptas Esquecidas', kind: 'dungeon', base: 'darkstone', wall: 'w_ruin', deco: ['tomb', 'skullpile', 'torch', 'web'], light: 40, el: ['death', 'holy'] },
  { nome: 'Jardins de Cristal', kind: 'cave', base: 'crystal', wall: 'w_crystal', deco: ['crystal', 'stalagmite', 'web'], light: 80, el: ['energy', 'ice'] },
  { nome: 'Ruínas Afundadas', kind: 'dungeon', base: 'sandstone', wall: 'w_sand', deco: ['column', 'statue', 'coral', 'bones'], light: 70, el: ['phys', 'energy'] },
  { nome: 'O Vazio', kind: 'cave', base: 'void', wall: 'w_obsidian', deco: ['crystal', 'skullpile', 'stalagmite'], light: 35, el: ['death', 'energy', 'holy'] },
];
RV.ABISMO = { andares: ANDARES, nivel: nivelDoAndar, temas: TEMAS };

// ---------------------------------------------------------------- equipamentos de alto nível (caem no Abismo)
const TIERS = [['Obsidiana', 80, '#3a3040', '#a070ff'], ['Ônix', 120, '#1a1a22', '#e0e0e0'], ['Runa', 160, '#3a5a8a', '#80e0ff'], ['Astro', 200, '#2a2a5a', '#ffe070'], ['Eclipse', 250, '#4a1a4a', '#ff8040'], ['Aurora', 300, '#5a8aa0', '#ffb0e0'], ['Abismo', 360, '#0a0a14', '#60ffc0'], ['Eternidade', 430, '#e0d8c0', '#ffd040']];
RV.TIER_ITEMS = [];
TIERS.forEach(([nm, lvl, c, c2], i) => {
  const G = ['guardiao'], B = ['batedor'], GB = ['guardiao', 'batedor'], A = ['arcanista'], R = ['ritualista'], AR = ['arcanista', 'ritualista'];
  const add = (k, o) => { RV.ITEMS[k] = Object.assign({ lvl, sell: Math.round(lvl * lvl * 0.6), tier: i + 1 }, o); RV.TIER_ITEMS.push(k); };
  const s = (k, sc) => ({ k, c, c2, s: sc });
  add(`t${i + 1}_espada`, { name: `Lâmina de ${nm}`, slot: 'rhand', wk: 'melee', atk: 52 + 7 * i, voc: G, spr: s('sword', 1.15) });
  add(`t${i + 1}_arco`, { name: `Arco de ${nm}`, slot: 'rhand', wk: 'dist', atk: 14 + 3 * i, range: 7, ammo: 'flecha', voc: B, spr: s('bow', 1.1) });
  add(`t${i + 1}_varinha`, { name: `Varinha de ${nm}`, slot: 'rhand', wk: 'wand', dmg: [70 + 30 * i, 110 + 42 * i], mana: 10 + 3 * i, range: 5, el: 'energy', voc: A, spr: s('wand') });
  add(`t${i + 1}_cetro`, { name: `Cetro de ${nm}`, slot: 'rhand', wk: 'wand', dmg: [70 + 30 * i, 110 + 42 * i], mana: 10 + 3 * i, range: 5, el: 'ice', voc: R, spr: s('rod') });
  add(`t${i + 1}_escudo`, { name: `Escudo de ${nm}`, slot: 'lhand', def: 34 + 4 * i, voc: G, spr: s('shield') });
  add(`t${i + 1}_elmo`, { name: `Elmo de ${nm}`, slot: 'head', arm: 7 + i, voc: GB, spr: s('helmet') });
  add(`t${i + 1}_couraca`, { name: `Couraça de ${nm}`, slot: 'body', arm: 16 + 2 * i, voc: GB, spr: s('armor') });
  add(`t${i + 1}_grevas`, { name: `Grevas de ${nm}`, slot: 'legs', arm: 6 + i, voc: GB, spr: s('legs') });
  add(`t${i + 1}_botas`, { name: `Botas de ${nm}`, slot: 'feet', arm: 3 + i, speed: 8 + i, spr: s('boots') });
  add(`t${i + 1}_capuz`, { name: `Capuz de ${nm}`, slot: 'head', arm: 3 + i, mlv: 2 + (i >> 1) + 1, voc: AR, spr: s('hat') });
  add(`t${i + 1}_manto`, { name: `Manto de ${nm}`, slot: 'body', arm: 9 + i, mlv: 3 + (i >> 1), voc: AR, spr: s('robe') });
});
const tierFor = (L) => { let t = 0; TIERS.forEach(([, lvl], i) => { if (L >= lvl - 10) t = i + 1; }); return t; };
// poções e flechas para o Abismo (vendidas na Vila de Brasa)
RV.ITEMS.pocao_vida_suprema = { name: 'Poção de Vida Suprema', stack: 1, use: 'heal', val: [400, 650], lvl: 80, buy: 420, spr: { k: 'potion', c: '#ff2a4a' } };
RV.ITEMS.pocao_mana_suprema = { name: 'Poção de Mana Suprema', stack: 1, use: 'mana', val: [260, 420], lvl: 80, buy: 380, spr: { k: 'potion', c: '#2a6aff' } };
RV.ITEMS.flecha_runica = { name: 'Flecha Rúnica', slot: 'ammo', stack: 1, atk: 40, lvl: 80, buy: 9, voc: ['batedor'], spr: { k: 'arrow', c: '#3a5a8a', c2: '#80e0ff' } };

RV.ITEMS.fragmento_abissal = { name: 'Fragmento Abissal', stack: 1, sell: 400, desc: 'Cai em regiões de nível 50 ou mais: pouco no começo, mais a partir do andar 20 do Abismo. Na bigorna, aprimora equipamentos (+1 a +20).', spr: { k: 'gem', c: '#60ffc0' } };

// ---------------------------------------------------------------- criaturas do Abismo
// substantivos femininos (para concordar os adjetivos)
const FEM = new Set(['Ratazana', 'Toupeira', 'Serpe', 'Víbora', 'Naja', 'Hiena', 'Aranha', 'Tarântula', 'Tecelã', 'Harpia', 'Mariposa', 'Fada', 'Geleia', 'Gosma', 'Ameba', 'Lagosta', 'Sombra', 'Aparição', 'Gárgula', 'Garra-Venenosa', 'Sentinela', 'Serpe Alada']);
const conc = (q, base) => { const [m, f] = q.split('/'); return FEM.has(base) && f ? f : m; };
const BAD = { furtivo: ['aura'], covarde: ['blindado', 'investida', 'aura'], arqueiro: ['investida', 'aura'], mago: ['investida'] };
const usados = new Set(Object.values(RV.MONSTERS).map((m) => m.name));
// nomes em inglês (versão em inglês do jogo): mesmas escolhas, sem mexer na sequência aleatória
const BASE_EN = { Ratazana: 'Giant Rat', Toupeira: 'Mole', Roedor: 'Gnawer', 'Rato-Rei': 'Rat King', Serpe: 'Serpent', Víbora: 'Viper', Naja: 'Cobra', Basilisco: 'Basilisk', Lobo: 'Wolf', Javali: 'Boar', Felino: 'Feline', Hiena: 'Hyena', Lagarto: 'Lizard',
  Saqueador: 'Raider', Mercenário: 'Mercenary', Renegado: 'Renegade', Gladiador: 'Gladiator', Pirata: 'Pirate', Cultista: 'Cultist', Feiticeiro: 'Sorcerer', Profeta: 'Prophet', Oráculo: 'Oracle', Bruxo: 'Warlock', Bruto: 'Brute', Xamã: 'Shaman', 'Caçador Tribal': 'Tribal Hunter', 'Chefe de Clã': 'Clan Chief', Berserker: 'Berserker',
  Esqueleto: 'Skeleton', Ossudo: 'Bonehulk', 'Cavaleiro Ósseo': 'Bone Knight', Lich: 'Lich', Carniçal: 'Ghoul', Espectro: 'Specter', Aparição: 'Apparition', Lamento: 'Wailer', Sombra: 'Shade', Fantasma: 'Ghost', Aranha: 'Spider', Tarântula: 'Tarantula', Besouro: 'Beetle', Escaravelho: 'Scarab', Tecelã: 'Weaver',
  Escorpião: 'Scorpion', Lacrau: 'Stinger', Ferrão: 'Barb', 'Garra-Venenosa': 'Venomclaw', Morcego: 'Bat', Harpia: 'Harpy', Mariposa: 'Moth', Corvo: 'Raven', Fada: 'Fairy', Golem: 'Golem', Colosso: 'Colossus', Elemental: 'Elemental', Sentinela: 'Sentinel', Gárgula: 'Gargoyle',
  Lodo: 'Slime', Geleia: 'Jelly', Gosma: 'Ooze', Sapo: 'Toad', Ameba: 'Amoeba', Caranguejo: 'Crab', 'Siri-Couraça': 'Shellcrab', Lagosta: 'Lobster', 'Tatu-Pedra': 'Stone Armadillo', Ent: 'Ent', Raizeiro: 'Rootling', Espinheiro: 'Thornbush', 'Carvalho Vivo': 'Living Oak', Fungo: 'Fungus', Draco: 'Drake', Wyvern: 'Wyvern', Dragão: 'Dragon', 'Serpe Alada': 'Winged Serpent' };
const Q_EN = { fire: ['Igneous', 'Crimson', 'Ember', 'Flaming', 'Smoldering'], ice: ['Frigid', 'Glacial', 'Pale', 'Frost', 'Crystalline'], energy: ['Thundering', 'Electric', 'Storm', 'Runic', 'Sparking'], earth: ['Venomous', 'Moss', 'Stone', 'Wild', 'Marsh'], death: ['Gloomy', 'Putrid', 'Necrotic', 'Void', 'Cursed'], holy: ['Radiant', 'Golden', 'Sacred', 'Celestial', 'White'], phys: ['Fierce', 'Savage', 'Wandering', 'Ravenous', 'Cruel', 'Bloodthirsty'] };
const SUF = ['Abissal', 'Colossal', 'das Profundezas', 'Primordial', 'Ancestral', 'Imortal', 'Sem Nome', 'do Fim'], SUF_EN = ['Abyssal', 'Colossal', 'of the Depths', 'Primordial', 'Ancestral', 'Immortal', 'Nameless', 'of the End'];
const TIT = ['Primordial', 'Colossal', 'Abissal', 'Ancestral', 'Imortal', 'Infernal', 'Espectral', 'Imperial'], TIT_EN = ['Primordial', 'Colossal', 'Abyssal', 'Ancestral', 'Immortal', 'Infernal', 'Spectral', 'Imperial'];
let nomeEn = '';
const nomeUnico = (base, el, tier) => { const qs = EL[el].q.map((q) => conc(q, base)), be = BASE_EN[base] || base; for (let i = 0; i < qs.length; i++) { const j = (i + tier) % qs.length; const n = `${base} ${qs[j]}`; if (!usados.has(n)) { usados.add(n); nomeEn = `${Q_EN[el][j]} ${be}`; return n; } }
  for (let r = 0; r < SUF.length; r++) { const j = Math.floor(rnd() * qs.length); const n = `${base} ${qs[j]} ${SUF[r]}`; if (!usados.has(n)) { usados.add(n); nomeEn = `${Q_EN[el][j]} ${be} ${SUF_EN[r]}`; return n; } } const n = `${base} #${usados.size}`; usados.add(n); nomeEn = `${be} #${usados.size}`; return n; };
const potion = (L) => (L >= 80 ? 'pocao_vida_suprema' : L >= 40 ? 'pocao_vida_forte' : 'pocao_vida');
RV.BESTIARIO = []; // chaves geradas, em ordem de nível
function criar(k, i, L, tema, boss) {
  const fams = FAM.filter((f) => !f.min || k >= f.min); const fam = fams[(k * 7 + i * 3 + Math.floor(rnd() * fams.length)) % fams.length];
  // chefe: elemento do tema sem sortear (mantém a sequência aleatória das criaturas comuns); alterna entre os não-físicos por andar
  const elChefe = () => { const nf = tema.el.filter((e) => e !== 'phys'); return nf.length ? nf[(k / 5 | 0) % nf.length] : 'phys'; };
  const el = boss ? elChefe() : i % 3 === 0 ? 'phys' : pick(tema.el); const pal = EL[el].cor.slice(); if (rnd() < 0.5) pal.reverse();
  const base = pick(fam.nomes); let nm; if (boss) { do { const t = Math.floor(rnd() * TIT.length), q = Math.floor(rnd() * EL[el].q.length); nm = `${base} ${TIT[t]} ${conc(EL[el].q[q], base)}`; nomeEn = `${TIT_EN[t]} ${Q_EN[el][q]} ${BASE_EN[base] || base}`; } while (usados.has(nm)); usados.add(nm); } else nm = nomeUnico(base, el, k);
  const hp = Math.round(5 * Math.pow(L, 1.15) * (boss ? 10 : 0.8 + rnd() * 0.4)); const atk = Math.round((0.45 * L + 10) * (boss ? 1.5 : 0.85 + rnd() * 0.3) * (1 + Math.min(0.6, Math.max(0, k - 10) * 0.02))); // 1.64: abaixo do andar 10 batem até 60% mais forte
  const m = { name: nm, hp, xp: Math.round(hp * (boss ? 1.5 : 1)), atk, arm: Math.round(2 + L * 0.12), speed: 170 + Math.round(rnd() * 40), look: 7, spells: [], lvl: L, fam: fam.id, el, traits: [], tier: k,
    spr: fam.spr(pal, el), loot: [['$', 1, Math.round(L * (boss ? 25 : 2.2))], [potion(L), boss ? 1 : 0.12, boss ? 5 : 1], [L >= 80 ? 'pocao_mana_suprema' : 'pocao_mana_forte', boss ? 1 : 0.08, boss ? 4 : 1]] };
  if (boss) { m.boss = 1; m.spr.big = 1; m.look = 8; m.hp = Math.round(hp * Math.min(45, 3 + k * 0.55)); } // 1.73: a vida acompanha o dano dos heróis, que cresce mais rápido que o nível
  else if (rnd() < 0.18 && ['golem', 'fera', 'draco', 'planta', 'osso', 'saqueador', 'tribal'].includes(fam.id)) m.spr.big = 1;
  if (el !== 'phys') { m.res = { [el]: 0.6 }; if (EL[el].fraco) m.res[EL[el].fraco] = -0.35; }
  const nTr = boss ? 3 : rnd() < 0.3 ? 2 : 1; const pool = fam.tr.concat(rnd() < 0.4 ? Object.keys(RV.TRAITS) : []).filter((t) => !boss || !['covarde', 'furtivo', 'veloz', 'bando', 'arqueiro', 'divide'].includes(t)); if (boss && pool.length < 4) pool.push('enfurece', 'aura', 'regenera', 'invoca', 'mago');
  while (m.traits.length < nTr) { const t = pick(pool); if (m.traits.includes(t) || m.traits.some((x) => (BAD[x] || []).includes(t) || (BAD[t] || []).includes(x))) { if (rnd() < 0.05) break; continue; } m.traits.push(t); }
  m.traits.forEach((t) => RV.TRAITS[t].set(m, L, el));
  if (boss && m.regen) m.regen = 0.006; // com tanta vida, 2,5% a cada 2 s seria impossível de vencer sozinho
  if (!boss && el !== 'phys' && !m.ranged && !m.spells.length && rnd() < 0.5) m.spells.push({ k: 'blast', ch: 0.1, d: [Math.round(L * 0.4), Math.round(L * 0.75)], el, r: 1 });
  if (boss) m.spells.push({ k: 'wave', ch: 0.14, d: [Math.round(L * 0.8), Math.round(L * 1.4)], el: el === 'phys' ? 'fire' : el, cast: 'Prostre-se!' }, { k: 'summon', ch: 0.05 });
  if (m.summonSelf) m.spells.push({ k: 'summon', ch: 0.06 });
  const t = tierFor(L); if (t) { const its = RV.TIER_ITEMS.filter((x) => RV.ITEMS[x].tier === t); its.forEach((x) => m.loot.push([x, boss ? 0.12 : 0.004, 1])); if (boss && t < TIERS.length) RV.TIER_ITEMS.filter((x) => RV.ITEMS[x].tier === t + 1).forEach((x) => m.loot.push([x, 0.03, 1])); }
  m.name_en = nomeEn; const tEn = (x) => TRAIT_EN[x] || [x, ''];
  m.desc_en = `${FAM_EN[fam.id]} · level ${L} · ${m.traits.map((x) => `${tEn(x)[0]} (${tEn(x)[1]})`).join('; ')}${m.res ? ` · resists ${EL_EN[el]}${EL[el].fraco ? `, weak against ${EL_EN[EL[el].fraco]}` : ''}` : ''}.`;
  m.desc = `${RV.FAMILIAS[fam.id]} · nível ${L} · ${m.traits.map((x) => `${RV.TRAITS[x].nome} (${RV.TRAITS[x].desc})`).join('; ')}${m.res ? ` · resiste a ${RV.EL_NOME[el]}${EL[el].fraco ? `, fraco contra ${RV.EL_NOME[EL[el].fraco]}` : ''}` : ''}.`;
  const key = `ab${k}_${boss ? 'chefe' : i}`; RV.MONSTERS[key] = Object.assign({ speed: 180, arm: 2, look: 7, loot: [] }, m); RV.BESTIARIO.push(key); return key;
}
RV.FAMILIAS = { roedor: 'Roedor', serpe: 'Serpente', fera: 'Fera', saqueador: 'Humano', culto: 'Conjurador', tribal: 'Tribal', osso: 'Morto-vivo', espectro: 'Espectro', aracnideo: 'Aracnídeo', escorpiao: 'Escorpião', alado: 'Alado', golem: 'Constructo', lodo: 'Lodo', crustaceo: 'Couraçado', planta: 'Planta', draco: 'Dracônico' };
const FAM_EN = { roedor: 'Rodent', serpe: 'Serpent', fera: 'Beast', saqueador: 'Human', culto: 'Caster', tribal: 'Tribal', osso: 'Undead', espectro: 'Specter', aracnideo: 'Arachnid', escorpiao: 'Scorpion', alado: 'Winged', golem: 'Construct', lodo: 'Slime', crustaceo: 'Armored', planta: 'Plant', draco: 'Draconic' };
const EL_EN = { fire: 'fire', ice: 'ice', energy: 'energy', earth: 'earth', death: 'death', holy: 'holy', phys: 'physical' };
const TRAIT_EN = { veneno: ['Venomous', 'poisons with its attacks'], vampiro: ['Vampire', 'recovers health from the damage it deals'], regenera: ['Regenerator', 'regenerates health all the time'], explode: ['Explosive', 'explodes when it dies: move away from the red tiles'], divide: ['Divisible', 'splits into two smaller copies when it dies'],
  enfurece: ['Furious', 'gets stronger and faster when low on health'], blindado: ['Armored', 'very high armor, but slow'], veloz: ['Swift', 'runs fast, but has less health'], invoca: ['Summoner', 'calls helpers to the fight'], teleporta: ['Leaper', 'vanishes and reappears next to its target'], curandeiro: ['Healer', 'heals nearby creatures: take it down first'],
  lentidao: ['Sticky', 'its hits slow the hero down'], atordoa: ['Stunning', 'sometimes stuns with its hit'], reflete: ['Mirrored', 'reflects part of the physical damage taken'], covarde: ['Coward', 'keeps its distance and flees when hurt'], arqueiro: ['Shooter', 'attacks from afar and keeps its distance'], mago: ['Conjurer', 'prepares magic blasts from a distance'],
  investida: ['Charger', 'marks a line on the ground and charges along it'], aura: ['Aura', 'burns whoever stays right next to it'], rouba_mana: ['Leech', 'drains the mana of whoever it hits'], furtivo: ['Stealthy', 'invisible until 3 tiles away'], bando: ['Pack', 'appears in bigger groups'] };
RV.TRAIT_EN = TRAIT_EN;
RV.EL_NOME = { fire: 'fogo', ice: 'gelo', energy: 'energia', earth: 'terra', death: 'morte', holy: 'sagrado', phys: 'físico' };

// 1.77: antes do andar 20 a pedra de aprimorar também cai, com chance pequena, em regiões de nível 50 ou mais
// (0,3% no nível 50 até 1% perto do andar 20; metade das vezes nos chefes)
const FRAG_NIVEL = 50;
RV.fragChance = (L) => 0.003 + 0.007 * Math.min(1, Math.max(0, L - FRAG_NIVEL) / 190);
function fragCedo(mons, L) { if (L < FRAG_NIVEL) return; for (const [key] of mons) { const md = RV.MONSTERS[key]; if (!md.loot.some((l) => l[0] === 'fragmento_abissal')) md.loot.push(['fragmento_abissal', md.boss ? 0.5 : RV.fragChance(L), 1]); } }

function defAndar(k) {
  const tema = TEMAS[Math.floor((k - 1) / 5) % TEMAS.length]; const L = nivelDoAndar(k); const mons = []; const fundo = k > ANDARES;
  for (let i = 0; i < TIPOS_POR_ANDAR; i++) { const key = criar(k, i, L + Math.round((i - 5) * 0.8), tema, false); const md = RV.MONSTERS[key]; mons.push([key, Math.max(1, Math.round((md.pack ? 3 : 2) * (i < 3 ? 1.3 : 1)))]); }
  if (k % 5 === 0) mons.push([criar(k, 0, L + 6, tema, true), 1]);
  // invocações chamam a criatura mais fraca do andar
  for (const [key] of mons) for (const sp of RV.MONSTERS[key].spells) if (sp.k === 'summon' && !sp.m) sp.m = mons[0][0] === key ? mons[1][0] : mons[0][0];
  // 1.64: a partir do andar 20 caem fragmentos abissais (poucos no início, mais quanto mais fundo)
  const frag = k >= FRAG_ANDAR; if (frag) for (const [key] of mons) { const md = RV.MONSTERS[key]; md.loot.push(['fragmento_abissal', md.boss ? 1 : 0.02 + Math.min(0.10, (k - FRAG_ANDAR) * 0.003), md.boss ? 1 + Math.floor((k - FRAG_ANDAR) / 10) : 1]); }
  RV.MAP_LEVEL[`abismo_${k}`] = Math.max(k === 1 ? 15 : 1, L - 10); // 1.64: o portal do andar 1 abre no nível 15
  if (!frag) fragCedo(mons, RV.MAP_LEVEL[`abismo_${k}`]);
  return { id: `abismo_${k}`, name: `Abismo das Eras, Andar ${k}: ${tema.nome}`, kind: tema.kind, abyss: k, z: -(k + 2), w: 48, h: 48, base: tema.base, wall: tema.wall, light: tema.light, deco: tema.deco, density: 0.05, mons, pvp: 'normal',
    desc: `${tema.nome}. Criaturas por volta do nível ${L}. Sozinho, recomendado a partir do nível ${L + 10} (Guardião e Batedor) ou ${L + 25} (Arcanista e Ritualista); em grupo, bem antes.${k % 5 === 0 ? ' Um chefe guarda este andar.' : ''}${frag ? ' Aqui caem Fragmentos Abissais.' : RV.MAP_LEVEL[`abismo_${k}`] >= FRAG_NIVEL ? ' Aqui caem alguns Fragmentos Abissais.' : ''}` };
}
{ // criaturas das regiões comuns: vale o menor nível entre os mapas onde cada uma aparece
  const menor = {}; for (const d of RV.MAPS) for (const [key] of d.mons || []) menor[key] = Math.min(menor[key] ?? 1e9, RV.MAP_LEVEL[d.id] || 1);
  for (const [key, L] of Object.entries(menor)) fragCedo([[key]], L);
}
const mapas = [];
for (let k = 1; k <= ANDARES; k++) mapas.push(defAndar(k));
// junta os mapas e as ligações (no fim das listas, para não mexer nos mapas que já existem)
mapas.forEach((d) => RV.MAPS.push(Object.assign({ pvp: 'normal', mons: [], npcs: [] }, d)));
// 1.72: os mapas dos eventos entram aqui, antes dos andares sem fim (41+), que andaram `by` posições na lista.
// Quem salvou num desses andares antes da 1.72 é levado ao mapa certo por RV.mapaDoSave.
RV.MAP_SHIFT = { from: RV.MAPS.length, by: (RV.EVENTO_MAPAS || []).length + (RV.MAPAS_EXTRA || []).length };
(RV.EVENTO_MAPAS || []).forEach((d) => RV.MAPS.push(d)); (RV.MAPAS_EXTRA || []).forEach((d) => RV.MAPS.push(d));
RV.mapaDoSave = (save) => {
  let mi = save.map;
  if (save.mapId) { const n = /^abismo_(\d+)$/.exec(save.mapId); if (n && RV.abismoAte) RV.abismoAte(+n[1]); mi = RV.MAP_INDEX[save.mapId]; }
  else if (mi >= RV.MAP_SHIFT.from) mi += RV.MAP_SHIFT.by;
  return RV.MAPS[mi] && RV.MAPS[mi].evento ? undefined : mi; // quem saiu no meio de um evento volta para casa
};
RV.MAPS.forEach((m, i) => (RV.MAP_INDEX[m.id] = i));
RV.LINKS.push(['vila_brasa', 'portal', 'abismo_1', 'up']); RV.LINKS.push(...(RV.LINKS_EXTRA || []));
// criaturas antigas também ganham uma descrição no Bestiário, a partir do que já fazem
const FAM_T = { rat: 'roedor', snake: 'serpe', quad: 'fera', hum: 'saqueador', spider: 'aracnideo', ent: 'planta', wing: 'alado', golem: 'golem', blob: 'lodo', crab: 'crustaceo', scorp: 'escorpiao', skel: 'osso', ghost: 'espectro', dragon: 'draco' };
for (const md of Object.values(RV.MONSTERS)) { if (md.desc) continue; const t = [];
  if (md.poison) t.push('Venenoso (envenena com os ataques)'); if (md.ranged) t.push('Atirador (ataca de longe)'); if (md.keep) t.push('mantém distância'); if (md.flee) t.push('foge quando ferido');
  if (md.spells && md.spells.some((x) => x.k === 'summon')) t.push('Invocador (chama ajudantes)'); if (md.spells && md.spells.some((x) => x.k === 'wave' || x.k === 'aoe' || x.k === 'blast')) t.push('prepara golpes em área (saia das casas vermelhas)');
  if (md.passive) t.push('pacífico'); if (md.arm >= 20) t.push('armadura alta');
  md.desc = `${RV.FAMILIAS[FAM_T[md.spr.t]] || 'Criatura'}${md.boss ? ' · chefe' : ''} · vida ${md.hp}${t.length ? ' · ' + t.join('; ') : ''}.`; }
for (let k = 1; k < ANDARES; k++) RV.LINKS.push([`abismo_${k}`, 'down', `abismo_${k + 1}`, 'up']);

// ---------------------------------------------------------------- Abismo sem fim
// Depois do andar 40 os andares são criados sob demanda, sempre em ordem e com a mesma semente por andar,
// então servidor e cliente chegam aos mesmos mapas e criaturas. O andar k só é gerado depois que o andar
// k+1 existe (para ter a escada de descida). Os índices dos mapas novos são BASE + (k - 41).
RV.ABISMO.max = ANDARES; RV.ABISMO.infinito = true;
RV.abismoAte = function (k) {
  k = Math.min(k | 0, 100000);
  while (RV.ABISMO.max < k + 1) {
    const n = RV.ABISMO.max + 1; seed = (0x9e3779b9 ^ Math.imul(n, 0x85ebca6b)) >>> 0 || 1;
    const d = Object.assign({ pvp: 'normal', mons: [], npcs: [] }, defAndar(n)); RV.MAPS.push(d); RV.MAP_INDEX[d.id] = RV.MAPS.length - 1;
    RV.LINKS.push([`abismo_${n - 1}`, 'down', d.id, 'up']); RV.ABISMO.max = n;
    if (RV.ABISMO.base == null) RV.ABISMO.base = RV.MAPS.length - 1;
  }
};
// índice de mapa → garante que o andar exista (cliente recebendo um índice que ainda não conhece)
RV.garanteMapa = function (idx) { if (RV.MAPS[idx] || RV.ABISMO.base == null || idx < RV.ABISMO.base) return !!RV.MAPS[idx]; RV.abismoAte(ANDARES + 1 + (idx - RV.ABISMO.base)); return !!RV.MAPS[idx]; };
RV.abismoAte(ANDARES);
})();
