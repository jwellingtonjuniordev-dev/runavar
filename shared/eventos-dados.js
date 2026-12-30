// RUNAVAR — dados dos eventos da 1.72 (carregado depois de data.js e ANTES de bestiario.js)
// ------------------------------------------------------------------------------------------------
// Relíquias por vocação, mapas da Fenda das Cinzas e do Pacto, criaturas próprias e o Mercador das Brumas.
// As regras (o que acontece quando) ficam em shared/eventos.js.
(function () {
const RV = (globalThis.RV = globalThis.RV || {});

// ---------------------------------------------------------------- relíquias: itens novos de cada vocação
// Até o nível 65 vendem nas lojas (campo buy). Do 100 em diante, e as joias, são raras: só com o Mercador das
// Brumas, na Fenda das Cinzas, nas missões do Pacto e, raramente, em chefes.
const cores = { guardiao: ['#8a8f9c', '#d06a30'], batedor: ['#5a7a3a', '#d8c070'], arcanista: ['#5a4aa0', '#ff9040'], ritualista: ['#3a8a9a', '#f0e0a0'] };
const RAROS = (RV.RELIQUIAS = []);
const armaMelee = (atk, extra) => Object.assign({ slot: 'rhand', wk: 'melee', atk }, extra);
const armaDist = (atk, extra) => Object.assign({ slot: 'rhand', wk: 'dist', atk, range: 7, ammo: 'flecha' }, extra);
const armaMagica = (dmg, mana, el, extra) => Object.assign({ slot: 'rhand', wk: 'wand', dmg, mana, range: 5, el }, extra);
// [chave, nível, nome, atributos, molde do desenho]
const LISTA = {
  guardiao: [
    ['machado_vigia', 50, 'Machado do Vigia', armaMelee(44), 'axe'],
    ['montante_aurora', 100, 'Montante da Alvorada', armaMelee(57, { hpRegen: 3 }), 'sword'],
    ['martelo_sismo', 140, 'Martelo do Sismo', armaMelee(65, { arm: 2 }), 'club'],
    ['lamina_juramento', 180, 'Lâmina do Juramento', armaMelee(72, { hpRegen: 5 }), 'sword'],
    ['escudo_muralha', 45, 'Escudo da Muralha', { slot: 'lhand', def: 31 }, 'shield'],
    ['escudo_leao', 65, 'Escudo do Leão Cinzento', { slot: 'lhand', def: 33, hpRegen: 2 }, 'shield'],
    ['egide_brasa', 110, 'Égide da Brasa', { slot: 'lhand', def: 38, resist: { fire: 0.1 } }, 'shield'],
    ['egide_titan', 170, 'Égide do Titã', { slot: 'lhand', def: 44, hpRegen: 4 }, 'shield'],
    ['elmo_bastiao', 45, 'Elmo do Bastião', { slot: 'head', arm: 7 }, 'helmet'],
    ['couraca_bastiao', 55, 'Couraça do Bastião', { slot: 'body', arm: 15 }, 'armor'],
    ['grevas_bastiao', 45, 'Grevas do Bastião', { slot: 'legs', arm: 6 }, 'legs'],
    ['botas_bastiao', 50, 'Botas do Bastião', { slot: 'feet', arm: 3, speed: 6 }, 'boots'],
    ['anel_muralha', 60, 'Anel da Muralha', { slot: 'ring', arm: 3, hpRegen: 5 }, 'ring'],
    ['amuleto_titan', 120, 'Amuleto do Titã', { slot: 'neck', arm: 5, hpRegen: 6 }, 'amulet'],
    ['maca_alvorecer', 90, 'Maça do Alvorecer', armaMelee(55, { hpRegen: 2 }), 'club'],
    ['escudo_alvorecer', 140, 'Escudo do Alvorecer', { slot: 'lhand', def: 41, hpRegen: 3 }, 'shield'],
    ['elmo_alvorecer', 95, 'Elmo do Alvorecer', { slot: 'head', arm: 8 }, 'helmet'],
    ['couraca_alvorecer', 95, 'Couraça do Alvorecer', { slot: 'body', arm: 17, hpRegen: 2 }, 'armor'],
    ['grevas_alvorecer', 95, 'Grevas do Alvorecer', { slot: 'legs', arm: 7, hpRegen: 1 }, 'legs'],
    ['botas_alvorecer', 95, 'Botas do Alvorecer', { slot: 'feet', arm: 5, speed: 9 }, 'boots'],
  ],
  batedor: [
    ['arco_falcao', 50, 'Arco do Falcão', armaDist(15), 'bow'],
    ['besta_sussurro', 100, 'Besta do Sussurro', armaDist(19, { speed: 6 }), 'xbow'],
    ['arco_tempestade', 140, 'Arco da Tempestade', armaDist(22, { speed: 8 }), 'bow'],
    ['arco_estrela', 180, 'Arco da Estrela Cadente', armaDist(25, { mpRegen: 4 }), 'bow'],
    ['aljava_couro', 30, 'Aljava de Couro', { slot: 'lhand', arm: 1, speed: 5 }, 'quiver'],
    ['aljava_vento', 65, 'Aljava do Vento', { slot: 'lhand', arm: 2, speed: 12 }, 'quiver'],
    ['aljava_noite', 110, 'Aljava da Noite', { slot: 'lhand', arm: 3, speed: 16, mpRegen: 3 }, 'quiver'],
    ['aljava_estrela', 170, 'Aljava da Estrela', { slot: 'lhand', arm: 5, speed: 20, mpRegen: 5 }, 'quiver'],
    ['capuz_espreita', 45, 'Capuz da Espreita', { slot: 'head', arm: 5, speed: 5 }, 'helmet'],
    ['gibao_espreita', 55, 'Gibão da Espreita', { slot: 'body', arm: 11, speed: 8 }, 'armor'],
    ['calca_espreita', 45, 'Calças da Espreita', { slot: 'legs', arm: 5 }, 'legs'],
    ['botas_espreita', 50, 'Botas da Espreita', { slot: 'feet', arm: 2, speed: 22 }, 'boots'],
    ['anel_falcao', 60, 'Anel do Falcão', { slot: 'ring', arm: 1, speed: 18 }, 'ring'],
    ['amuleto_caca', 120, 'Amuleto da Grande Caça', { slot: 'neck', arm: 4, speed: 12, mpRegen: 4 }, 'amulet'],
    ['arco_gaviao', 90, 'Arco do Gavião Cinzento', armaDist(18, { speed: 5 }), 'bow'],
    ['aljava_gaviao', 140, 'Aljava do Gavião Cinzento', { slot: 'lhand', arm: 4, speed: 18, mpRegen: 4 }, 'quiver'],
    ['capuz_gaviao', 95, 'Capuz do Gavião Cinzento', { slot: 'head', arm: 8, speed: 6 }, 'helmet'],
    ['gibao_gaviao', 95, 'Gibão do Gavião Cinzento', { slot: 'body', arm: 17, speed: 10 }, 'armor'],
    ['calca_gaviao', 95, 'Calças do Gavião Cinzento', { slot: 'legs', arm: 7, speed: 5 }, 'legs'],
    ['botas_gaviao', 95, 'Botas do Gavião Cinzento', { slot: 'feet', arm: 4, speed: 24 }, 'boots'],
  ],
  arcanista: [
    ['varinha_cometa', 50, 'Varinha do Cometa', armaMagica([50, 82], 9, 'fire'), 'wand'],
    ['varinha_tormenta', 100, 'Varinha da Tormenta', armaMagica([86, 134], 12, 'energy', { mpRegen: 4 }), 'wand'],
    ['varinha_magma', 140, 'Varinha do Magma', armaMagica([116, 174], 15, 'fire', { mlv: 1 }), 'wand'],
    ['varinha_eclipse_menor', 180, 'Varinha do Crepúsculo', armaMagica([146, 218], 18, 'energy', { mlv: 2 }), 'wand'],
    ['orbe_brasa', 30, 'Orbe de Brasa', { slot: 'lhand', mlv: 1, mpRegen: 2 }, 'orb'],
    ['orbe_raio', 65, 'Orbe do Raio', { slot: 'lhand', mlv: 2, mpRegen: 3 }, 'orb'],
    ['orbe_vazio', 110, 'Orbe do Vazio', { slot: 'lhand', mlv: 3, mpRegen: 5 }, 'orb'],
    ['orbe_sol_negro', 170, 'Orbe do Sol Negro', { slot: 'lhand', mlv: 4, mpRegen: 7 }, 'orb'],
    ['chapeu_erudito_rubro', 45, 'Chapéu do Mestre Rubro', { slot: 'head', arm: 3, mlv: 2 }, 'hat'],
    ['manto_mestre_rubro', 55, 'Manto do Mestre Rubro', { slot: 'body', arm: 8, mlv: 3 }, 'robe'],
    ['calca_mestre_rubro', 45, 'Calças do Mestre Rubro', { slot: 'legs', arm: 4, mpRegen: 2 }, 'legs'],
    ['sapatos_mestre_rubro', 50, 'Sapatos do Mestre Rubro', { slot: 'feet', arm: 2, speed: 8, mpRegen: 1 }, 'boots'],
    ['anel_faisca', 60, 'Anel da Faísca', { slot: 'ring', mlv: 1, mpRegen: 6 }, 'ring'],
    ['amuleto_cinzas', 120, 'Amuleto das Cinzas Vivas', { slot: 'neck', arm: 3, mlv: 3, resist: { fire: 0.1 } }, 'amulet'],
    ['varinha_aurora', 90, 'Varinha da Aurora Rubra', armaMagica([78, 122], 11, 'fire', { mpRegen: 3 }), 'wand'],
    ['orbe_aurora', 140, 'Orbe da Aurora Rubra', { slot: 'lhand', mlv: 3, mpRegen: 6 }, 'orb'],
    ['chapeu_aurora', 95, 'Chapéu da Aurora Rubra', { slot: 'head', arm: 5, mlv: 3 }, 'hat'],
    ['manto_aurora', 95, 'Manto da Aurora Rubra', { slot: 'body', arm: 11, mlv: 3, mpRegen: 2 }, 'robe'],
    ['calca_aurora', 95, 'Calças da Aurora Rubra', { slot: 'legs', arm: 6, mpRegen: 3 }, 'legs'],
    ['sapatos_aurora', 95, 'Sapatos da Aurora Rubra', { slot: 'feet', arm: 4, speed: 10, mpRegen: 2 }, 'boots'],
  ],
  ritualista: [
    ['cetro_nascente', 50, 'Cetro da Nascente', armaMagica([49, 81], 9, 'ice'), 'rod'],
    ['cetro_floresta', 100, 'Cetro da Floresta Velha', armaMagica([85, 133], 12, 'earth', { hpRegen: 4 }), 'rod'],
    ['cetro_geada', 140, 'Cetro da Geada Eterna', armaMagica([115, 173], 15, 'ice', { mlv: 1 }), 'rod'],
    ['cetro_veu', 180, 'Cetro do Véu', armaMagica([145, 217], 18, 'ice', { mlv: 2 }), 'rod'],
    ['relicario_folha', 30, 'Relicário da Folha', { slot: 'lhand', mlv: 1, hpRegen: 2 }, 'orb'],
    ['relicario_agua', 65, 'Relicário das Águas', { slot: 'lhand', mlv: 2, hpRegen: 3 }, 'orb'],
    ['relicario_lua', 110, 'Relicário da Lua', { slot: 'lhand', mlv: 3, hpRegen: 5 }, 'orb'],
    ['relicario_alma', 170, 'Relicário das Almas', { slot: 'lhand', mlv: 4, hpRegen: 6, mpRegen: 3 }, 'orb'],
    ['veu_oraculo', 45, 'Véu do Oráculo', { slot: 'head', arm: 3, mlv: 2 }, 'hat'],
    ['tunica_oraculo', 55, 'Túnica do Oráculo', { slot: 'body', arm: 9, mlv: 3 }, 'robe'],
    ['calca_oraculo', 45, 'Calças do Oráculo', { slot: 'legs', arm: 4, hpRegen: 1, mpRegen: 1 }, 'legs'],
    ['sandalias_oraculo', 50, 'Sandálias do Oráculo', { slot: 'feet', arm: 2, speed: 8, hpRegen: 1 }, 'boots'],
    ['anel_orvalho', 60, 'Anel do Orvalho', { slot: 'ring', mlv: 1, hpRegen: 3, mpRegen: 4 }, 'ring'],
    ['amuleto_veu', 120, 'Amuleto do Véu', { slot: 'neck', arm: 3, mlv: 3, resist: { death: 0.1 } }, 'amulet'],
    ['cetro_mares', 90, 'Cetro das Marés', armaMagica([74, 116], 11, 'ice', { mpRegen: 2 }), 'rod'],
    ['relicario_mares', 140, 'Relicário das Marés', { slot: 'lhand', mlv: 3, hpRegen: 5, mpRegen: 2 }, 'orb'],
    ['veu_mares', 95, 'Véu das Marés', { slot: 'head', arm: 4, mlv: 3 }, 'hat'],
    ['tunica_mares', 95, 'Túnica das Marés', { slot: 'body', arm: 9, mlv: 3, hpRegen: 1 }, 'robe'],
    ['calca_mares', 95, 'Calças das Marés', { slot: 'legs', arm: 5, hpRegen: 1, mpRegen: 2 }, 'legs'],
    ['sandalias_mares', 95, 'Sandálias das Marés', { slot: 'feet', arm: 3, speed: 10, hpRegen: 1 }, 'boots'],
  ],
};
const precoLoja = (lvl) => Math.round(lvl * lvl * 9 / 100) * 100;
for (const [voc, itens] of Object.entries(LISTA)) for (const [k, lvl, name, attrs, molde] of itens) {
  const raro = lvl >= 100 || ['ring', 'neck'].includes(attrs.slot), [c, c2] = cores[voc];
  RV.ITEMS[k] = Object.assign({ name, lvl, voc: [voc], relic: 1, sell: Math.round(lvl * lvl * (raro ? 1.2 : 1.5)) }, attrs, { spr: { k: molde === 'quiver' ? 'backpack' : molde, c, c2 } });
  if (raro) RAROS.push(k); else RV.ITEMS[k].buy = precoLoja(lvl);
}
// lojas: cada vocação encontra o equipamento novo com quem já vendia o dela
const naLoja = (voc) => LISTA[voc].map(([k]) => k).filter((k) => RV.ITEMS[k].buy);
RV.NPCS.borin.shop.buy.push(...naLoja('guardiao'));
RV.NPCS['caçadora'].shop.buy.push(...naLoja('batedor'));
RV.NPCS.yara.shop.buy.push(...naLoja('arcanista'), ...naLoja('ritualista'));
// relíquia rara adequada a um herói (até 15 níveis acima do dele)
RV.reliquiasPara = (voc, level) => { const ok = RAROS.filter((k) => RV.ITEMS[k].voc.includes(voc) && RV.ITEMS[k].lvl <= level + 15); ok.sort((a, b) => RV.ITEMS[b].lvl - RV.ITEMS[a].lvl); return ok.slice(0, 5); };

// ---------------------------------------------------------------- Mercador das Brumas
RV.NPCS.mercador = { name: 'Zafir, Mercador das Brumas', look: { skin: '#8a6a50', hk: 'turban', head: '#5a2a7a', body: '#2a2440', legs: '#4a3a6a', feet: '#c09030', beard: 1 }, viajante: 1,
  greet: 'As brumas me trouxeram, {name}, e logo me levam. Relíquias únicas, uma de cada: diga {trocar}.',
  keys: { brumas: 'Apareço a cada duas horas, às vezes numa cidade, às vezes longe delas. Fico meia hora e sigo viagem.' }, shop: { buy: [], sell: [] } };

// ---------------------------------------------------------------- criaturas próprias
const vidaDe = (L) => 5 * Math.pow(L, 1.15);
const chefe = (k, name, L, vezes, spr, el, falas, extra) => { RV.MONSTERS[k] = Object.assign({ name, boss: 1, event: 1, lvl: L, hp: Math.round(vidaDe(L) * vezes), xp: Math.round(vidaDe(L) * 12), atk: Math.round((0.45 * L + 10) * 1.6), arm: Math.round(4 + L * 0.13), speed: 185, look: 14, spr: Object.assign({ big: 1 }, spr), el,
  spells: [{ k: 'wave', ch: 0.13, d: [Math.round(L * 0.7), Math.round(L * 1.2)], el, cast: falas[0] }, { k: 'aoe', ch: 0.12, r: 2, d: [Math.round(L * 0.6), Math.round(L * 1.1)], el, cast: falas[1] }],
  loot: [['$', 1, L * 30], [L >= 80 ? 'pocao_vida_suprema' : 'pocao_vida_forte', 1, 4]], desc: `Chefe de evento · nível ${L} · prepara golpes em área: saia das casas marcadas.` }, extra); };
chefe('senhor_fenda_1', 'Brasomante, Senhor da Fenda', 38, 22, { t: 'golem', c: '#c04a1a', d: '#3a1a10', fire: 1 }, 'fire', ['A fenda respira!', 'Queimem!']);
chefe('senhor_fenda_2', 'Vesparis, a Fenda que Voa', 88, 32, { t: 'wing', c: '#7a3a9a', w: '#d0a0ff' }, 'energy', ['Ventania rubra!', 'Raios, desçam!']);
chefe('senhor_fenda_3', 'Ossário, o Sem Descanso', 146, 50, { t: 'skel', c: '#d8d0b8', wpn: 'axe', crown: 1, robe: '#3a1a1a' }, 'death', ['Todos voltam ao pó!', 'Túmulos, abram!']);
chefe('senhor_fenda_4', 'Cinzorath, Boca do Abismo', 208, 60, { t: 'dragon', c: '#4a2a2a', w: '#1a1010', b: '#ff7030' }, 'fire', ['O fim tem dentes!', 'Cinza sobre cinza!']);
chefe('guardiao_pacto_1', 'Irmã de Pedra', 38, 45, { t: 'golem', c: '#8a94a0', d: '#3a4450' }, 'earth', ['Um só não basta!', 'O chão cede!']);
chefe('guardiao_pacto_2', 'Juiz Bifronte', 90, 60, { t: 'hum', skin: '#c0b8d0', hk: 'horns', head: '#5a4a7a', body: '#3a2a5a', legs: '#2a1a3a', feet: '#1a1020', wpn: 'sword', cape: '#8a2a3a' }, 'holy', ['Culpados!', 'A sentença cai!']);
chefe('guardiao_pacto_3', 'Tecelã dos Dois Fios', 160, 75, { t: 'spider', c: '#2a1a3a', b: '#e060a0' }, 'death', ['Fio por fio!', 'A teia se fecha!']);
// 1.79: chefes das cinco missões novas em grupo
chefe('guardiao_pacto_4', 'Mãe das Brasas', 19, 30, { t: 'golem', c: '#e07a30', d: '#5a2010', fire: 1 }, 'fire', ['Apaguem-se!', 'O fogo é meu!']);
chefe('guardiao_pacto_5', 'Velador do Altar', 56, 48, { t: 'hum', skin: '#d8d0c0', hk: 'horns', head: '#c09030', body: '#6a5a3a', legs: '#3a3020', feet: '#2a2018', wpn: 'axe' }, 'holy', ['O altar não é de vocês!', 'De joelhos!']);
chefe('guardiao_pacto_6a', 'Irmão Alvo', 72, 28, { t: 'hum', skin: '#f0f0f0', hk: 'hair', head: '#ffffff', body: '#c0c8d8', legs: '#8a90a0', feet: '#5a6070', wpn: 'sword' }, 'ice', ['Meu irmão vive!', 'Frio e fim!']);
chefe('guardiao_pacto_6b', 'Irmão Rubro', 72, 28, { t: 'hum', skin: '#a03030', hk: 'horns', head: '#3a0a0a', body: '#7a1a1a', legs: '#4a1010', feet: '#2a0808', wpn: 'sword' }, 'fire', ['Levante, irmão!', 'Sangue e brasa!']);
chefe('guardiao_pacto_7', 'Olho das Runas', 118, 66, { t: 'golem', c: '#5aa0c0', d: '#203a50' }, 'energy', ['Runas, girem!', 'Vocês leram errado!']);
chefe('guardiao_pacto_8', 'General do Cerco', 200, 82, { t: 'skel', c: '#c0b090', wpn: 'axe', crown: 1, robe: '#2a2a3a' }, 'death', ['Às muralhas!', 'Ninguém sai daqui!']);

// 1.80: o Fenrir. A ficha é a de nível 200; em grupo a força desce para a média do grupo (mínimo 80), ver shared/eventos.js
chefe('fenrir', 'Fenrir, o Devorador de Luas', 200, 100, { t: 'quad', c: '#3a5a9a', b: '#a0e0ff', e: 'pointy' }, 'ice', ['A lua é minha!', 'Nenhuma corrente me segura!'], { desc: 'Lobo primordial solto da corrente dos deuses · só aparece para quem leva o Convite da Lua Devorada · único que entrega o conjunto divino.' });
RV.MONSTERS.cria_fenrir = { name: 'Cria de Fenrir', event: 1, lvl: 200, hp: 5200, xp: 1200, atk: 95, arm: 22, speed: 230, look: 14, el: 'ice', spr: { t: 'quad', c: '#5a7ab0', b: '#d0f0ff', e: 'pointy' }, loot: [['$', 1, 900]], desc: 'Filhote chamado pelo uivo de Fenrir.' };
RV.FENRIR = { min: 80, solo: 200, mapas: ['covil_fenrir_a', 'covil_fenrir_b', 'covil_fenrir_c'], nome: 'O Covil de Fenrir' };

// ---------------------------------------------------------------- mapas dos eventos
// Entram logo depois do andar 40 do Abismo. RV.EVENTO_MAPAS é lido por bestiario.js, que os coloca na lista.
const mapa = (id, name, kind, L, tema, desc) => { RV.MAP_LEVEL[id] = L; return Object.assign({ id, name, kind, evento: 1, pvp: 'safe', w: 40, h: 34, z: -1, light: 150, density: 0, mons: [], npcs: [], desc }, tema); };
const TEMA = {
  brasa: { base: 'ash', wall: 'w_obsidian', deco: ['lavarock', 'bones', 'brazier'] }, cristal: { base: 'crystal', wall: 'w_crystal', deco: ['crystal', 'stalagmite', 'brazier'] },
  cripta: { base: 'darkstone', wall: 'w_ruin', deco: ['tomb', 'skullpile', 'brazier'] }, vazio: { base: 'void', wall: 'w_obsidian', deco: ['skullpile', 'crystal', 'brazier'] },
  pedra: { base: 'stone', wall: 'w_stone', deco: ['column', 'statue', 'brazier'] }, areia: { base: 'sandstone', wall: 'w_sand', deco: ['column', 'statue', 'brazier'] },
};
// Fenda das Cinzas: cinco andares por faixa de nível; `degraus` é a força de cada andar em relação ao nível de quem entrou
const DEGRAUS = [0.8, 0.86, 0.92, 0.97, 1];
RV.vidaDeChefe = (L) => Math.round(vidaDe(L) * (12 + L * 0.2));
RV.FENDAS = [
  { id: 'fenda_1', nome: 'Fenda das Cinzas I', min: 15, max: 49, degraus: DEGRAUS, chefe: 'senhor_fenda_1', tema: TEMA.brasa },
  { id: 'fenda_2', nome: 'Fenda das Cinzas II', min: 50, max: 99, degraus: DEGRAUS, chefe: 'senhor_fenda_2', tema: TEMA.cristal },
  { id: 'fenda_3', nome: 'Fenda das Cinzas III', min: 100, max: 149, degraus: DEGRAUS, chefe: 'senhor_fenda_3', tema: TEMA.cripta },
  { id: 'fenda_4', nome: 'Fenda das Cinzas IV', min: 150, max: 1e9, degraus: DEGRAUS, chefe: 'senhor_fenda_4', tema: TEMA.vazio },
];
// Pacto: missões só para grupos; dois mapas iguais por missão, para dois grupos ao mesmo tempo
RV.PACTOS = [
  { id: 'pacto_1', nome: 'O Pacto de Pedra', min: 30, nivel: 34, chefe: 'guardiao_pacto_1', tema: TEMA.pedra },
  { id: 'pacto_2', nome: 'O Pacto do Juiz', min: 80, nivel: 84, chefe: 'guardiao_pacto_2', tema: TEMA.areia },
  { id: 'pacto_3', nome: 'O Pacto dos Dois Fios', min: 150, nivel: 152, chefe: 'guardiao_pacto_3', tema: TEMA.cripta },
  // 1.79: cada missão nova tem uma prova diferente entre as ondas e o chefe (as três primeiras usam os dois selos)
  { id: 'pacto_4', nome: 'As Quatro Chamas', min: 15, nivel: 17, chefe: 'guardiao_pacto_4', tema: TEMA.brasa, prova: 'chamas', desc: 'Acendam as quatro chamas dos cantos. Cada uma se apaga em 10 segundos.' },
  { id: 'pacto_5', nome: 'A Vigília do Altar', min: 50, nivel: 52, chefe: 'guardiao_pacto_5', tema: TEMA.pedra, prova: 'altar', desc: 'Dois heróis precisam ficar no altar do centro por 30 segundos enquanto as criaturas atacam.' },
  { id: 'pacto_6', nome: 'Os Irmãos Alvo e Rubro', min: 65, nivel: 68, chefe: 'guardiao_pacto_6a', chefe2: 'guardiao_pacto_6b', tema: TEMA.cristal, prova: 'irmaos', desc: 'Dois chefes ao mesmo tempo. Se um cair e o outro resistir por 20 segundos, o primeiro volta.' },
  { id: 'pacto_7', nome: 'As Runas Trocadas', min: 110, nivel: 114, chefe: 'guardiao_pacto_7', tema: TEMA.areia, prova: 'runas', desc: 'Dois heróis pisam nas duas runas acesas. Elas mudam de lugar três vezes.' },
  { id: 'pacto_8', nome: 'O Cerco das Cinzas', min: 190, nivel: 194, chefe: 'guardiao_pacto_8', tema: TEMA.vazio, prova: 'cerco', desc: 'Resistam 75 segundos a ondas sem pausa, com pelo menos dois heróis dentro.' },
];
for (const p of RV.PACTOS) p.desc ||= 'Dois heróis precisam pisar nos dois selos ao mesmo tempo.';
RV.EVENTO_MAPAS = [
  ...RV.FENDAS.map((f) => mapa(f.id, f.nome, 'fenda', f.min, f.tema, 'Limpe um andar de criaturas para o próximo se abrir. São cinco, e o relógio não para.')),
  ...RV.PACTOS.flatMap((p) => ['a', 'b'].map((s) => Object.assign(mapa(p.id + s, p.nome, 'pacto', p.min, p.tema, 'Só um grupo atravessa. ' + p.desc), { prova: p.prova }))),
  ...RV.FENRIR.mapas.map((id) => Object.assign(mapa(id, RV.FENRIR.nome, 'pacto', RV.FENRIR.min, TEMA.cristal, 'A última corrente dos deuses se partiu aqui. Só entra quem leva o convite.'), { prova: 'fenrir', light: 110 })),
];

// ---------------------------------------------------------------- 1.88: LUGARES SECRETOS
// Cada um fica embaixo de um monte de terra escondido na região. Chega-se com Pá (alguns também pedem Facão) e sai-se com Corda.
// enigmas, na ordem das salas: chave (o guardião a carrega), alavancas (a placa diz a ordem), nivel (só passa quem tem o nível)
const seg = (id, name, regiao, L, enigmas, guarda, mons, tema, desc, mato) => ({ id, name, kind: 'cave', segredo: { regiao, L, enigmas, guarda, mato: mato ? 1 : 0 }, w: 6 + (enigmas.length + 2) * 14, h: 19, z: -1, pvp: 'normal', light: 120, density: 0, mons, npcs: [], deco: [], desc, ...tema });
const T1 = { base: 'cave', wall: 'w_cave' }, T2 = { base: 'sandstone', wall: 'w_sand' }, T3 = { base: 'ice', wall: 'w_ice' }, T4 = { base: 'mud', wall: 'w_jungle' }, T5 = { base: 'ash', wall: 'w_obsidian' }, T6 = { base: 'moon', wall: 'w_crystal' };
RV.SEGREDOS = [
  seg('segredo_raizes', 'Cripta das Raízes', 'bosque_sussurrante', 8, ['chave'], 'ent_jovem', [['aranha', 8], ['goblin', 6]], T1, 'Raízes grossas seguram o teto. Alguém enterrou algo aqui e plantou árvores por cima.', 1),
  seg('segredo_mares', 'Gruta do Contrabandista', 'costa_naufragios', 16, ['alavancas'], 'pirata', [['pirata', 9], ['pirata_atirador', 6]], T1, 'Cheiro de sal e rum. As alavancas ainda têm graxa.'),
  seg('segredo_areia', 'Câmara da Areia Muda', 'deserto_kahrsun', 26, ['alavancas', 'chave'], 'guardiao_tumba', [['escorpiao', 8], ['mumia', 9]], T2, 'Nenhum som volta destas paredes.'),
  seg('segredo_neve', 'Cofre do Jarl', 'picos_gelo', 36, ['nivel', 'alavancas'], 'elemental_gelo', [['lobo_gelido', 8], ['guerreiro_gelo', 8]], T3, 'O Jarl guardava aqui o que não confiava nem aos irmãos.'),
  seg('segredo_selva', 'Poço da Serpente', 'selva_ixtal', 46, ['chave', 'alavancas'], 'serpentiforme', [['cobra_venenosa', 9], ['guerreiro_ixtal', 9]], T4, 'O ar é quente e úmido. Algo rasteja longe da luz.', 1),
  seg('segredo_cinza', 'Forja Esquecida', 'ermos_cinza', 58, ['nivel', 'chave'], 'elemental_fogo', [['cinzento', 10], ['cao_infernal', 8]], T5, 'As bigornas estão frias, mas a cinza ainda é nova.'),
  seg('segredo_lua', 'Santuário da Lua Nova', 'floresta_lunar', 70, ['alavancas', 'nivel', 'chave'], 'ent_anciao', [['fada_sombria', 10], ['lobo_lunar', 10]], T6, 'Só na lua nova a porta deste lugar era vista.', 1),
];
for (const d of RV.SEGREDOS) RV.MAP_LEVEL[d.id] = d.segredo.L;
RV.MAPAS_EXTRA = (RV.MAPAS_EXTRA || []).concat(RV.SEGREDOS);
// 2.0: andares de cima. `sobre` = região de baixo (mesmas coordenadas); z = altura; torre = um dos andares da torre de vigia
const alto = (id, name, sobre, z, desc, torre) => { const b = RV.MAPS.find((m) => m.id === sobre); return { id, name, sobre, z, kind: 'andar', andar: 1, torre: torre ? 1 : 0, w: b.w, h: b.h, pvp: torre ? b.pvp : 'safe', light: b.light, base: 'ceu', mons: [], npcs: [], desc }; };
RV.TORRES = [['campos_aurora', 'Torre do Trigal', 6, 'goblin'], ['vale_ventos', 'Torre dos Ventos', 30, 'harpia'], ['deserto_kahrsun', 'Torre da Miragem', 34, 'nomade'], ['ermos_cinza', 'Torre Partida', 60, 'cavaleiro_errante']];
RV.ANDARES = [['vila_brasa', 'Telhados da Vila de Brasa'], ['porto_salgado', 'Telhados de Porto Salgado'], ['oasis_ammar', 'Terraços de Ammar'], ['cidadela_pedra', 'Telhados da Cidadela']].map(([s, n]) => alto('alto_' + s, n, s, 1, 'Daqui de cima a rua parece menor.'))
  .concat(RV.TORRES.flatMap(([s, n]) => [alto('torre_' + s, n, s, 1, 'Degraus gastos e vento pelas frestas.', 1), alto('mirante_' + s, 'Mirante da ' + n, s, 2, 'Dá para ver a região inteira.', 1)]));
RV.MAPAS_EXTRA = RV.MAPAS_EXTRA.concat(RV.ANDARES);
})();
