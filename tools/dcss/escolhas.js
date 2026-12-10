// Escolhe, para cada item, monstro, NPC, montaria e peça de herói do Runavar, um desenho do
// pacote de ilustrações do Dungeon Crawl Stone Soup (rltiles, domínio público / CC0).
// Saída: assets/dcss/escolhas.json (editável à mão). Depois rode tools/dcss/atlas.py para montar o atlas.
//   node tools/dcss/escolhas.js
const path = require('path'), fs = require('fs');
const { RV } = require(path.join(__dirname, '..', '..', 'tests', 'helpers.js'));

const hash = (s) => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0; return h; };
const pick = (arr, k) => arr[hash(k) % arr.length];
const W = 'item/weapon/', RG = 'item/weapon/ranged/', AR = 'item/armour/', SH = 'item/armour/shields/', HG = 'item/armour/headgear/';

// ------------------------------------------------------------------ ITENS (ícones)
const TIER = (k) => { const m = /^t(\d)_/.exec(k); return m ? +m[1] : 0; };
const ITEM_FIX = {
  faca: W + 'dagger', espada_curta: W + 'short_sword2', espada_longa: W + 'long_sword2', espada_cinza: W + 'falchion1', lamina_eclipse: W + 'demon_blade3',
  machado_mao: W + 'hand_axe1', machado_guerra: W + 'war_axe1', machado_runico: W + 'broad_axe3', picareta: 'item/misc/misc_tremorstones',
  maca: W + 'mace1', maca_estrela: W + 'morningstar2', martelo_jarl: W + 'hammer2',
  arco: RG + 'shortbow1', arco_longo: RG + 'longbow1', arco_composto: RG + 'orcbow1', arco_lunar: RG + 'longbow3', besta: RG + 'arbalest1',
  lanca: W + 'spear1', vara_pesca: W + 'quarterstaff',
  varinha_brasa: 'item/wand/gem_copper', varinha_fagulha: 'item/wand/gem_brass', varinha_raio: 'item/wand/gem_silver', varinha_rubra: 'item/wand/gem_gold',
  cetro_gelo: 'item/staff/staff01', cetro_orvalho: 'item/staff/staff02', cetro_raiz: 'item/staff/staff03', cetro_glacial: 'item/staff/staff05',
  escudo_madeira: SH + 'buckler1', escudo_ferro: SH + 'kite_shield1', escudo_torre: SH + 'tower_shield1', escudo_glacial: SH + 'kite_shield3',
  elmo_couro: HG + 'elven_leather_helm', elmo_ferro: HG + 'helmet1', elmo_guerreiro: HG + 'helmet2', capuz_cacador: HG + 'hat_archer',
  chapeu_mago: HG + 'wizard_hat', chapeu_arcano: HG + 'hat2', tiara_aurora: 'item/amulet/golden', coroa_cinza: HG + 'helmet_art1',
  armadura_couro: AR + 'leather_armour1', gibao_rastreador: AR + 'leather_armour2', cota_malha: AR + 'chain_mail1', armadura_placas: AR + 'plate1', armadura_draconica: AR + 'fire_dragon_armour',
  manto_cinza: AR + 'robe1', manto_arcano: AR + 'robe_ego1', tunica_ritual: AR + 'robe2', manto_pacto: AR + 'robe_art1',
  botas_couro: AR + 'boots1', botas_vento: AR + 'boots_ego1', botas_rastreador: AR + 'boots2',
  anel_vigor: 'item/ring/ruby', anel_mana: 'item/ring/moonstone', anel_forca: 'item/ring/iron', anel_vento: 'item/ring/jade',
  amuleto_brasa: 'item/amulet/garnet', amuleto_lua: 'item/amulet/silver', amuleto_guarda: 'item/amulet/steel', amuleto_vigilia: 'item/amulet/sapphire',
  mochila: 'item/misc/misc_sack',
  pocao_vida: 'item/potion/ruby', pocao_vida_forte: 'item/potion/purple_red', pocao_vida_suprema: 'item/potion/pink',
  pocao_mana: 'item/potion/brilliant_blue', pocao_mana_forte: 'item/potion/sky_blue', pocao_mana_suprema: 'item/potion/cyan',
  pergaminho_caca: 'item/scroll/scroll-brown', pergaminho_mestre: 'item/scroll/scroll-purple',
  pao: 'item/food/bread_ration',
  carne: 'item/food/chunk', pele_lobo: AR + 'animal_skin1', seda_aranha: 'item/armour/scarf1', presa: 'item/food/bone2', osso: 'item/food/bone_humanoid1',
  rubi: 'item/gem/tomb_found_whole', esmeralda: 'item/gem/lair_found_whole', ametista: 'item/gem/zot_found_whole', cristal_gelo: 'item/gem/elf_found_whole',
  perola: 'item/misc/misc_stone', escama: AR + 'swamp_dragon_armour', fragmento_abissal: 'item/gem/depths_found_broken',
  essencia: 'item/misc/orb_of_zot1', presente_inverno: 'item/misc/misc_box_of_beasts', sino_prata: 'item/misc/misc_tambourine',
};
const TIER_LISTS = {
  espada: ['long_sword3', 'scimitar1', 'falchion2', 'rapier2', 'greatsword1', 'double_sword', 'triple_sword3', 'blessed_blade'].map((f) => W + f),
  arco: ['shortbow2', 'shortbow3', 'longbow2', 'orcbow2', 'orcbow3', 'longbow3', 'triple_crossbow', 'triple_crossbow2'].map((f) => RG + f),
  varinha: ['gem_wood', 'gem_bone', 'gem_iron', 'gem_bronze', 'gem_ivory', 'gem_glass', 'gem_lead', 'gem_gold'].map((f) => 'item/wand/' + f),
  cetro: ['staff04', 'staff06', 'staff07', 'staff08', 'staff09', 'staff-artefact1', 'staff-artefact3', 'staff-artefact6'].map((f) => 'item/staff/' + f),
  escudo: ['buckler2', 'buckler3', 'kite_shield2', 'kite_shield1_ench', 'tower_shield2', 'tower_shield3', 'tower_shield1_ench', 'kite_shield_dd'].map((f) => SH + f),
  elmo: ['helmet3', 'helmet4', 'helmet5', 'helmet1_ench', 'helmet3_ench', 'helmet_ego1', 'helmet_ego3', 'helmet_art2'].map((f) => HG + f),
  capuz: ['hat1', 'hat3', 'hat_explorer', 'hat_explorer2', 'hat_archer2', 'hat_wiglaf', 'wizard_hat', 'helmet_art3'].map((f) => HG + f),
  couraca: ['ring_mail1', 'scale_mail1', 'chain_mail2', 'scale_mail2', 'plate2', 'plate3', 'crystal_plate', 'golden_dragon_armour'].map((f) => AR + f),
  manto: ['robe_ego2', 'robe_art2', 'ice_dragon_armour', 'storm_dragon_armour', 'shadow_dragon_armour', 'pearl_dragon_armour', 'quicksilver_dragon_armour', 'golden_dragon_armour_art'].map((f) => AR + f),
  botas: ['boots3', 'boots_ego2', 'boots_ego3', 'boots3', 'boots_art1', 'boots_ego2', 'boots_art2', 'boots_ego1'].map((f) => AR + f),
};
const BY_KIND = { fragment: 'item/gem/', orb: 'item/misc/orb_of_zot2' };
function itemFile(k, it) {
  if (ITEM_FIX[k]) return ITEM_FIX[k];
  const t = TIER(k); if (t) { const fam = k.split('_')[1]; if (TIER_LISTS[fam]) return TIER_LISTS[fam][t - 1]; }
  const s = (it.spr || {}).k;
  if (s === 'fragment') return 'item/gem/' + { frag_ferro: 'vaults', frag_lodo: 'slime', frag_sal: 'shoals', frag_gelo: 'elf', frag_selva: 'swamp', frag_chama: 'zot', frag_lua: 'crypt' }[k] + '_found_broken';
  if (/^minerio/.test(k)) return null; if (/^barra_/.test(k)) return null; if (/^montaria_/.test(k)) return 'item/misc/misc_horn';
  if (BY_KIND[s] && !BY_KIND[s].endsWith('/')) return BY_KIND[s];
  return null; // fica com o desenho próprio do jogo
}

// ------------------------------------------------------------------ MONSTROS
const A = 'mon/animals/', H = 'mon/humanoids/', U = 'mon/undead/', N = 'mon/nonliving/', D = 'mon/dragons/', DH = 'mon/demihumanoids/', AM = 'mon/amorphous/', F = 'mon/fungi_plants/', AQ = 'mon/aquatic/', UN = 'mon/unique/';
const MON_FIX = {
  rato: A + 'rat', coelho: A + 'quokka', cobra: A + 'adder', lobo: A + 'wolf', javali: A + 'hog', bandido: H + 'humans/human2', aranha: A + 'wolf_spider', urso: A + 'black_bear',
  goblin: H + 'goblin', goblin_arqueiro: H + 'hobgoblin', ent_jovem: F + 'treant', gnoll_mineiro: H + 'gnoll', gnoll_guerreiro: H + 'gnoll_sergeant', morcego: A + 'bat', golem_pedra: N + 'earth_elemental',
  sapo: A + 'bullfrog', lodo: AM + 'jelly', crocodilo: A + 'crocodile', bruxa_pantano: DH + 'fenstrider_witch', lodo_toxico: AM + 'acid_blob', caranguejo: A + 'ghost_crab', caranguejo_gigante: A + 'fire_crab',
  pirata: H + 'humans/human3', pirata_atirador: H + 'kobold_brigand', tritao: DH + 'merfolk/merfolk_impaler', serpente_marinha: A + 'sea_snake', escorpiao: A + 'scorpion', hiena: A + 'jackal', nomade: H + 'humans/human',
  verme_areia: A + 'ribbon_worm', mumia: U + 'mummy', escaravelho: A + 'goliath_beetle', guardiao_tumba: U + 'guardian_mummy', lobo_gelido: A + 'warg', brutamontes: H + 'ogre', guerreiro_gelo: H + 'giants/frost_giant',
  elemental_gelo: N + 'water_elemental', harpia: DH + 'harpy', grifo: A + 'hippogriff', cavaleiro_errante: H + 'humans/hell_knight', acolito_cinza: H + 'humans/burial_acolyte', sentinela_ossea: U + 'ancient_champion',
  esqueleto: U + 'skeletal_warrior', zumbi: U + 'zombies/zombie_human', espectro: U + 'phantom', necromante: H + 'humans/necromancer', simio: A + 'howler', jaguar: A + 'hell_hound',
  cobra_venenosa: A + 'black_mamba', guerreiro_ixtal: H + 'spriggans/spriggan_defender', serpentiforme: DH + 'naga/naga_warrior', cao_infernal: A + 'hell_hound', cinzento: U + 'ghoul', elemental_fogo: N + 'fire_elemental',
  salamandra: DH + 'salamander', dragao_jovem: D + 'swamp_drake', golem_cristal: N + 'crystal_guardian', aranha_cristal: A + 'orb_spider', fada_sombria: 'mon/holy/cherub', lobo_lunar: A + 'inugami', ent_anciao: F + 'alderking0',
  cavaleiro_caido: H + 'humans/death_knight', dragao: D + 'fire_dragon', arauto: 'mon/holy/angel',
  boss_oco: N + 'war_gargoyle', boss_grakk: H + 'orcs/orc_warlord', boss_morvena: AM + 'colossal_amoeba', boss_akhet: U + 'royal_mummy', boss_hjalmor: H + 'giants/frost_giant', boss_ixquema: A + 'anaconda',
  boss_vorrak: N + 'molten_gargoyle', boss_selenyth: U + 'silent_spectre', boss_velthar: U + 'ancient_lich', boss_vigia: N + 'crystal_guardian', boss_nhalzur: D + 'shadow_dragon',
  boneco_neve_0: A + 'ice_beast', boneco_neve_1: A + 'ice_beast', boneco_neve_2: A + 'ice_beast', ladrao_presentes_0: H + 'kobold', ladrao_presentes_1: H + 'hobgoblin', ladrao_presentes_2: H + 'goblin_rider',
};
// geradas (Abismo e zonas novas): pelo nome-base; quando há, uma versão do elemento
const BASE_POOL = {
  'Giant Rat': [A + 'rat', A + 'green_rat', A + 'orange_rat'], Mole: [A + 'quokka'], Gnawer: [A + 'green_rat'], 'Rat King': [A + 'quokka_lord_of_skulls'],
  Serpent: [A + 'ball_python', A + 'anaconda'], Viper: [A + 'adder', A + 'mana_viper'], Cobra: [A + 'black_mamba', A + 'water_moccasin'], Basilisk: [A + 'basilisk'],
  Wolf: [A + 'wolf', A + 'warg'], Boar: [A + 'hog', A + 'hell_hog'], Feline: [A + 'hell_hound'], Hyena: [A + 'jackal', A + 'hound'], Lizard: [A + 'komodo_dragon', A + 'iguana', A + 'frilled_lizard'],
  Raider: [H + 'humans/human2', H + 'kobold_brigand'], Mercenary: [H + 'humans/vault_guard'], Renegade: [H + 'humans/human3'], Gladiator: [H + 'humans/imperial_myrmidon'], Pirate: [H + 'humans/human3'],
  Cultist: [H + 'humans/occultist'], Sorcerer: [H + 'humans/arcanist', H + 'elves/deep_elf_sorcerer'], Prophet: [H + 'humans/ragged_hierophant'], Oracle: [H + 'humans/servant_of_whispers'], Warlock: [H + 'elves/deep_elf_demonologist'],
  Brute: [H + 'ogre', H + 'two_headed_ogre', H + 'troll'], Shaman: [H + 'gnoll_shaman', H + 'orcs/orc_priest'], 'Tribal Hunter': [H + 'spriggans/spriggan', H + 'elves/deep_elf_archer'], 'Clan Chief': [H + 'orcs/orc_warlord', H + 'orcs/orc_knight'], Berserker: [H + 'spriggans/spriggan_berserker', H + 'orcs/orc_warrior'],
  Skeleton: [U + 'skeletal_warrior', U + 'wight', U + 'revenant'], Bonehulk: [U + 'bone_dragon'], 'Bone Knight': [H + 'humans/death_knight'], Lich: [U + 'lich', U + 'ancient_lich'], Ghoul: [U + 'ghoul'],
  Specter: [U + 'phantom', U + 'wraith'], Apparition: [U + 'phantasmal_warrior'], Wailer: [U + 'shadow_wraith'], Shade: [U + 'shadow_wraith', U + 'wraith'], Ghost: [U + 'phantom'],
  Spider: [A + 'wolf_spider', A + 'redback', A + 'jumping_spider'], Tarantula: [A + 'tarantella'], Beetle: [A + 'boulder_beetle', A + 'bombardier_beetle'], Scarab: [A + 'goliath_beetle'], Weaver: [A + 'orb_spider', A + 'broodmother'],
  Scorpion: [A + 'scorpion', A + 'emperor_scorpion'], Stinger: [A + 'scorpion'], Barb: [A + 'assassin_centipede'], Venomclaw: [A + 'emperor_scorpion'],
  Bat: [A + 'bat', A + 'vampire_bat', A + 'fire_bat'], Harpy: [DH + 'harpy'], Moth: [A + 'ghost_moth', A + 'sun_moth', A + 'moth_of_wrath'], Raven: [A + 'raven'], Fairy: ['mon/holy/cherub'],
  Golem: [N + 'iron_golem', N + 'flesh_golem', N + 'electric_golem'], Colossus: [H + 'giants/stone_giant', H + 'giants/iron_giant'], Elemental: [N + 'earth_elemental'], Sentinel: [N + 'peacekeeper', N + 'crystal_guardian'], Gargoyle: [N + 'war_gargoyle', N + 'molten_gargoyle'],
  Slime: [AM + 'jelly', AM + 'morphogenic_ooze'], Jelly: [AM + 'jelly', AM + 'azure_jelly'], Ooze: [AM + 'acid_blob', AM + 'void_ooze', AM + 'endoplasm'], Toad: [A + 'cane_toad', A + 'goliath_frog'], Amoeba: [AM + 'colossal_amoeba'],
  Crab: [A + 'ghost_crab', A + 'fire_crab'], Shellcrab: [A + 'snapping_turtle'], Lobster: [A + 'fire_crab'], 'Stone Armadillo': [A + 'crystal_echidna', A + 'alligator_snapping_turtle'],
  Ent: [F + 'treant'], Rootling: [F + 'vine_stalker', F + 'thorn_hunter'], Thornbush: [F + 'briar_patch', F + 'bush3'], 'Living Oak': [F + 'treant', F + 'alderking1'], Fungus: [F + 'wandering_mushroom', F + 'fungal_shambler', F + 'deathcap'],
  Drake: [D + 'swamp_drake', D + 'rime_drake', D + 'wind_drake', D + 'death_drake'], Wyvern: [D + 'wyvern', D + 'lindwurm'], Dragon: [D + 'fire_dragon', D + 'iron_dragon', D + 'golden_dragon'], 'Winged Serpent': [D + 'mongrel_wurm', D + 'lindwurm'],
};
const EL_POOL = {
  Elemental: { fire: N + 'fire_elemental', ice: N + 'water_elemental', energy: N + 'air_elemental', earth: N + 'earth_elemental', death: N + 'shadow_puppet', holy: N + 'will_o_the_wisp' },
  Dragon: { fire: D + 'fire_dragon', ice: D + 'ice_dragon', energy: D + 'storm_dragon', earth: D + 'acid_dragon', death: D + 'shadow_dragon', holy: D + 'golden_dragon' },
  Drake: { fire: D + 'steam_dragon', ice: D + 'rime_drake', energy: D + 'wind_drake', earth: D + 'swamp_drake', death: D + 'death_drake', holy: 'mon/holy/pearl_dragon' },
  Bat: { fire: A + 'fire_bat', death: A + 'vampire_bat' }, Golem: { energy: N + 'electric_golem', fire: N + 'molten_gargoyle', death: N + 'flesh_golem' },
  Sorcerer: { fire: H + 'elves/deep_elf_pyromancer', ice: H + 'ironbound_frostheart', death: H + 'elves/deep_elf_death_mage', holy: H + 'elves/deep_elf_high_priest', energy: H + 'elves/deep_elf_zephyrmancer' },
};
const BASE_ORDER = Object.keys(BASE_POOL).sort((a, b) => b.length - a.length);
function monFile(k, m) {
  if (MON_FIX[k]) return MON_FIX[k];
  const n = m.name_en || ''; const base = BASE_ORDER.find((b) => n.endsWith(b) || n.includes(' ' + b + ' ') || n.startsWith(b + ' ') || n.includes(' ' + b));
  if (!base) return null; const ep = EL_POOL[base]; if (ep && ep[m.el]) return ep[m.el];
  return pick(BASE_POOL[base], k);
}
const NPC_FIX = { teodric: H + 'humans/arcanist', mirela: H + 'humans/human2', borin: H + 'dwarf', yara: DH + 'naga/naga_ritualist', capitao: H + 'humans/vault_warden', 'caçadora': H + 'elves/deep_elf_master_archer', sentinela: H + 'humans/vault_guard', oraculo: H + 'humans/occultist', ermitao: H + 'humans/ragged_hierophant', lucena: H + 'elves/elf' };
const MOUNT_FIX = { montaria_lobo: A + 'wolf', montaria_javali: A + 'hog', montaria_lagarto: A + 'komodo_dragon', montaria_urso: A + 'black_bear', montaria_draco: D + 'wyvern', montaria_abissal: A + 'hell_hound', montaria_rena: A + 'yak' };

// ------------------------------------------------------------------ HERÓIS (peças do boneco)
const P = 'player/';
const DOLL = {
  // pele clara, morena e escura (na ordem das opções da criação de personagem)
  base: { m: ['human_m', 'human2_m', 'human3_m'].map((f) => P + 'base/' + f), f: ['human_f', 'human2_f', 'human3_f'].map((f) => P + 'base/' + f) },
  // roupa de quem não vestiu nada naquela parte, por vocação
  nu: { guardiao: { body: 'leather_short', legs: 'pants_brown', feet: 'short_brown' }, batedor: { body: 'leather_green', legs: 'pants_darkgreen', feet: 'middle_brown' }, arcanista: { body: 'robe_purple', legs: 'pants_black', feet: 'short_purple' }, ritualista: { body: 'robe_blue', legs: 'pants_blue', feet: 'short_blue' } },
  // cabelo e barba: preto, castanho, ruivo, loiro e branco (na ordem das opções da criação)
  hair: { m: ['short_black', 'short_brown', 'short_red', 'short_yellow', 'short_white'], f: ['fem_black', 'hightails_brown', 'fem_red', 'fem_yellow', 'fem_white'] },
  beard: ['short_black', 'short_brown', 'short_red', 'short_blonde', 'short_white'],
  item: {},
};
const DI = DOLL.item; const set = (keys, slot, f) => keys.forEach((k, i) => { DI[k] = slot + '/' + (Array.isArray(f) ? f[i] : f); });
set(['faca', 'espada_curta', 'espada_longa', 'espada_cinza', 'lamina_eclipse'], 'hand1', ['dagger', 'short_sword', 'long_sword_slant', 'falchion', 'blessed_blade']);
set(['t1_espada', 't2_espada', 't3_espada', 't4_espada', 't5_espada', 't6_espada', 't7_espada', 't8_espada'], 'hand1', ['long_sword_slant2', 'scimitar', 'falchion2', 'rapier2', 'great_sword', 'double_sword', 'triple_sword3', 'blessed_blade']);
set(['machado_mao', 'machado_guerra', 'machado_runico', 'picareta'], 'hand1', ['hand_axe', 'war_axe', 'broad_axe3', 'pick_axe']);
set(['maca', 'maca_estrela', 'martelo_jarl'], 'hand1', ['mace', 'morningstar2', 'hammer2']);
set(['arco', 'arco_longo', 'arco_composto', 'arco_lunar', 'besta'], 'hand1', ['shortbow', 'bow', 'orcbow1', 'great_bow', 'arbalest']);
set(['t1_arco', 't2_arco', 't3_arco', 't4_arco', 't5_arco', 't6_arco', 't7_arco', 't8_arco'], 'hand1', ['shortbow', 'bow', 'orcbow1', 'orcbow3', 'great_bow', 'storm_bow', 'triple_crossbow', 'storm_bow']);
set(['lanca', 'vara_pesca'], 'hand1', ['spear', 'stick']);
set(['varinha_brasa', 'varinha_fagulha', 'varinha_raio', 'varinha_rubra', 't1_varinha', 't2_varinha', 't3_varinha', 't4_varinha', 't5_varinha', 't6_varinha', 't7_varinha', 't8_varinha'], 'hand1', ['sceptre', 'staff_plain', 'staff_ring_blue', 'staff_ruby', 'staff_mage', 'staff_mage_two', 'staff_fancy', 'staff_sceptre', 'staff-artefact2', 'staff-artefact4', 'staff-artefact5', 'staff-artefact7']);
set(['cetro_gelo', 'cetro_orvalho', 'cetro_raiz', 'cetro_glacial', 't1_cetro', 't2_cetro', 't3_cetro', 't4_cetro', 't5_cetro', 't6_cetro', 't7_cetro', 't8_cetro'], 'hand1', ['staff', 'staff_organic', 'staff_fork', 'staff_large', 'great_staff', 'staff_skull', 'staff_evil', 'staff-artefact1', 'staff-artefact3', 'staff-artefact6', 'gandalf', 'saruman']);
set(['escudo_madeira', 'escudo_ferro', 'escudo_torre', 'escudo_glacial'], 'hand2', ['buckler_round', 'kite_shield_knight_gray', 'tower_shield_green', 'kite_shield_knight_blue']);
set(['t1_escudo', 't2_escudo', 't3_escudo', 't4_escudo', 't5_escudo', 't6_escudo', 't7_escudo', 't8_escudo'], 'hand2', ['buckler_round2', 'buckler_spiral', 'kite_shield_kite1', 'kite_shield_knight_rw', 'tower_shield_quartered', 'tower_shield_teal', 'kite_shield_storm_queen', 'tower_shield_gold']);
set(['elmo_couro', 'elmo_ferro', 'elmo_guerreiro', 'capuz_cacador', 'chapeu_mago', 'chapeu_arcano', 'tiara_aurora', 'coroa_cinza'], 'head', ['hood_ybrown', 'iron1', 'helm_plume', 'hood_green', 'wizard_blue', 'wizard_purple', 'band_yellow', 'crown_gold1']);
set(['t1_elmo', 't2_elmo', 't3_elmo', 't4_elmo', 't5_elmo', 't6_elmo', 't7_elmo', 't8_elmo'], 'head', ['iron2', 'iron3', 'helm_red', 'fhelm_gray3', 'viking_brown1', 'fhelm_horn2', 'full_black', 'full_gold']);
set(['t1_capuz', 't2_capuz', 't3_capuz', 't4_capuz', 't5_capuz', 't6_capuz', 't7_capuz', 't8_capuz'], 'head', ['hood_gray', 'hood_cyan', 'wizard_darkgreen', 'wizard_bluegreen', 'wizard_red', 'wizard_blackred', 'wizard_white', 'wizard_blackgold']);
set(['armadura_couro', 'gibao_rastreador', 'cota_malha', 'armadura_placas', 'armadura_draconica'], 'body', ['leather_armour', 'leather_stud', 'chainmail', 'plate', 'dragonarm_red']);
set(['t1_couraca', 't2_couraca', 't3_couraca', 't4_couraca', 't5_couraca', 't6_couraca', 't7_couraca', 't8_couraca'], 'body', ['ringmail', 'scalemail', 'chainmail3', 'half_plate', 'plate2', 'plate_black', 'crystal_plate', 'dragonarm_golden']);
set(['manto_cinza', 'manto_arcano', 'tunica_ritual', 'manto_pacto'], 'body', ['robe_gray2', 'robe_purple', 'robe_white_blue', 'robe_black_red']);
set(['t1_manto', 't2_manto', 't3_manto', 't4_manto', 't5_manto', 't6_manto', 't7_manto', 't8_manto'], 'body', ['robe_blue_white', 'robe_green_gold', 'robe_white_green', 'robe_red_gold', 'robe_black_gold', 'robe_of_night', 'robe_clouds', 'robe_rainbow']);
set(['calca_couro', 'calca_malha'], 'legs', ['pants_short_brown', 'leg_armour01']);
set(['t1_grevas', 't2_grevas', 't3_grevas', 't4_grevas', 't5_grevas', 't6_grevas', 't7_grevas', 't8_grevas'], 'legs', ['leg_armour00', 'leg_armour02', 'leg_armour03', 'leg_armour04', 'leg_armour05', 'metal_gray', 'metal_green', 'leg_armour01']);
set(['botas_couro', 'botas_vento', 'botas_rastreador'], 'boots', ['middle_brown', 'mesh_white', 'middle_green']);
set(['t1_botas', 't2_botas', 't3_botas', 't4_botas', 't5_botas', 't6_botas', 't7_botas', 't8_botas'], 'boots', ['middle_brown2', 'middle_gray', 'short_red', 'mesh_black', 'long_white', 'middle_gold', 'blue_gold', 'seven_league_boots']);

// ------------------------------------------------------------------ saída
const out = { licenca: 'Desenhos: Dungeon Crawl Stone Soup tiles (rltiles), domínio público (CC0).', itens: {}, criaturas: {}, npcs: NPC_FIX, montarias: MOUNT_FIX, boneco: { base: DOLL.base, nu: DOLL.nu, cabelo: DOLL.hair, barba: DOLL.beard, item: DI }, semDesenho: [] };
for (const [k, it] of Object.entries(RV.ITEMS)) { const f = itemFile(k, it); if (f) out.itens[k] = f; else out.semDesenho.push('item:' + k); }
for (const [k, m] of Object.entries(RV.MONSTERS)) { const f = monFile(k, m); if (f) out.criaturas[k] = f; else out.semDesenho.push('m:' + k); }
// Texturas de cenário e quadros de magia da mesma coleção.
const tiles = (dir, ...names) => names.map((name) => 'dngn/' + dir + '/' + name);
out.objetos = {
  tree: tiles('trees', 'tree1', 'tree2', 'tree3', 'tree4', 'tree5'),
  pine: tiles('trees', 'tree9', 'tree10'), palm: tiles('trees', 'mangrove1', 'mangrove2'),
  deadtree: tiles('trees', 'tree_dead1', 'tree_dead2', 'tree_dead3'),
  rock: ['item/misc/misc_stone'], boulder: ['item/misc/misc_tremorstones'],
  flowers: tiles('decor', 'flower_patch_0', 'flower_patch_1', 'flower_patch_2'),
  statue: tiles('statues', 'statue_sword', 'statue_axe'), column: tiles('statues', 'depths_column'),
  fountain: tiles('decor', 'blue_fountain', 'blue_fountain2'),
  altar: tiles('altars', 'ashenzari'), door: tiles('doors', 'open_door'),
  web: tiles('traps', 'cobweb_none_0', 'cobweb_none_1', 'cobweb_none_2'),
};
out.chao = {
  grass: tiles('floor/grass', 'grass0', 'grass1', 'grass2', 'grass3', 'grass4', 'grass5', 'grass_flowers0'),
  dirt: tiles('floor', 'dirt0', 'dirt1', 'dirt2'),
  sand: tiles('floor', 'sand1', 'sand2', 'sand3', 'sand4'),
  road: tiles('floor', 'pebble_brown0', 'pebble_brown1', 'pebble_brown2', 'pebble_brown3'),
  cave: tiles('floor', 'grey_dirt0', 'grey_dirt1', 'grey_dirt2', 'grey_dirt3'),
  jungle: tiles('floor/grass', 'grass-dark0', 'grass-dark1', 'grass-dark2', 'grass-dark3'),
  water: tiles('water', 'shallow_water', 'shallow_water2'),
  deepwater: tiles('water', 'deep_water', 'deep_water2'),
};
out.paredes = {
  w_stone: 'dngn/wall/stone_gray0', w_brick: 'dngn/wall/brick_brown0',
  w_cave: 'dngn/wall/stone2_brown0', w_ice: 'dngn/wall/ice_wall0',
  w_ruin: 'dngn/wall/brick_brown-vines0', w_obsidian: 'dngn/wall/stone_dark0',
};
out.efeitos = {
  fire: ['flame0', 'flame1', 'flame2'],
  ice: ['cloud_cold0', 'cloud_cold1', 'cloud_cold2'],
  energy: ['electric_arc0', 'electric_arc1', 'electric_arc2', 'electric_arc3', 'electric_arc4'],
  poison: ['cloud_poison0', 'cloud_poison1', 'cloud_poison2'],
  death: ['drain0', 'drain1', 'drain2'],
  teleport: ['disjunct0', 'disjunct1', 'disjunct2', 'disjunct3'],
};
for (const frames of Object.values(out.efeitos)) {
  for (let i = 0; i < frames.length; i++) frames[i] = 'effect/' + frames[i];
}
for (const k of Object.keys(DI)) {
  if (DI[k].startsWith('legs/') && !out.itens[k]) out.itens[k] = 'player/' + DI[k];
}
out.semDesenho = out.semDesenho.filter((k) => !out.itens[k.slice(5)] || !k.startsWith('item:'));
const dst = path.join(__dirname, '..', '..', 'assets', 'dcss'); fs.mkdirSync(dst, { recursive: true });
fs.writeFileSync(path.join(dst, 'escolhas.json'), JSON.stringify(out, null, 1));
console.log('itens', Object.keys(out.itens).length, 'criaturas', Object.keys(out.criaturas).length, 'sem desenho:', out.semDesenho.length, out.semDesenho.slice(0, 40).join(' '));
