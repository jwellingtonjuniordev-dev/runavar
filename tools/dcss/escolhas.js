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
  machado_mao: W + 'hand_axe1', machado_guerra: W + 'war_axe1', machado_runico: W + 'broad_axe3',
  maca: W + 'mace1', maca_estrela: W + 'morningstar2', martelo_jarl: W + 'hammer2',
  arco: RG + 'shortbow1', arco_longo: RG + 'longbow1', arco_composto: RG + 'orcbow1', arco_lunar: RG + 'longbow3~h200s60', besta: RG + 'arbalest1',
  lanca: W + 'spear1', lanca_ferro: W + 'spear2', lanca_mares: W + 'trident2~h150s80', lanca_obsidiana: W + 'spear3~h250s130v80', lanca_cinza: W + 'demon_trident2', vara_pesca: W + 'quarterstaff',
  varinha_brasa: 'item/wand/gem_copper', varinha_fagulha: 'item/wand/gem_brass', varinha_raio: 'item/wand/gem_silver', varinha_rubra: 'item/wand/gem_gold',
  cetro_gelo: 'item/staff/staff-artefact7', cetro_orvalho: 'item/staff/staff02', cetro_raiz: 'item/staff/staff03', cetro_glacial: 'item/staff/staff-artefact2',
  escudo_madeira: SH + 'buckler1', escudo_ferro: SH + 'kite_shield1', escudo_torre: SH + 'tower_shield1', escudo_glacial: SH + 'tower_shield_louise',
  elmo_couro: HG + 'elven_leather_helm', elmo_ferro: HG + 'helmet1', elmo_guerreiro: HG + 'helmet2', capuz_cacador: HG + 'hat_archer',
  chapeu_mago: HG + 'wizard_hat', chapeu_arcano: HG + 'hat2', tiara_aurora: 'item/amulet/golden', coroa_cinza: HG + 'helmet_art1',
  armadura_couro: AR + 'leather_armour1', gibao_rastreador: AR + 'leather_armour2', cota_malha: AR + 'chain_mail1', armadura_placas: AR + 'plate1', armadura_draconica: AR + 'fire_dragon_armour',
  manto_cinza: AR + 'robe1', manto_arcano: AR + 'robe_ego1', tunica_ritual: AR + 'robe2', manto_pacto: AR + 'robe_art1',
  botas_couro: AR + 'boots1', botas_vento: AR + 'boots_ego1', botas_rastreador: AR + 'boots2',
  anel_vigor: 'item/ring/ruby', anel_mana: 'item/ring/moonstone', anel_forca: 'item/ring/iron', anel_vento: 'item/ring/jade',
  amuleto_brasa: 'item/amulet/garnet', amuleto_lua: 'item/amulet/silver', amuleto_guarda: 'item/amulet/steel', amuleto_vigilia: 'item/amulet/amethyst',
  mochila: 'item/misc/misc_sack',
  mochila_viajante: 'item/misc/misc_sack~h170', mochila_cacador: 'item/misc/misc_sack~h70', mochila_explorador: 'item/misc/misc_sack~h-30s150',
  movel_boneco: 'mon/statues/training_dummy', movel_vaso: 'mon/fungi_plants/plant_06',
  facao: W + 'scimitar1',
  bolsa_couro: 'item/misc/misc_sack', bolsa_seda: 'item/misc/misc_sack', bolsa_runica: 'item/misc/misc_sack',
  runa_branca: 'item/misc/runes/generic', runa_fagulha: 'item/misc/runes/rune_gehenna', runa_alento: 'item/misc/runes/rune_elven', runa_campo_brasa: 'item/misc/runes/rune_dis', runa_campo_musgo: 'item/misc/runes/rune_swamp', runa_campo_raio: 'item/misc/runes/rune_abyss',
  runa_clarao: 'item/misc/runes/rune_cerebov', runa_raiz: 'item/misc/runes/rune_snake', runa_ocaso: 'item/misc/runes/rune_tartarus', runa_geada: 'item/misc/runes/rune_cocytus',
  pocao_vida: 'item/potion/ruby', pocao_vida_forte: 'item/potion/purple_red', pocao_vida_suprema: 'item/potion/pink',
  pocao_mana: 'item/potion/brilliant_blue', pocao_mana_forte: 'item/potion/sky_blue', pocao_mana_suprema: 'item/potion/cyan',
  pergaminho_caca: 'item/parchment/base_parchment_low_level', pergaminho_mestre: 'item/parchment/base_parchment_high_level~h230s500',
  pao: 'item/food/bread_ration',
  carne: 'item/food/chunk', pele_lobo: AR + 'animal_skin1', seda_aranha: 'item/armour/scarf1', presa: 'item/food/bone2', osso: 'item/food/bone_humanoid1',
  rubi: 'item/gem/tomb_found_whole', esmeralda: 'item/gem/lair_found_whole', ametista: 'item/gem/zot_found_whole', cristal_gelo: 'item/gem/elf_found_whole',
  perola: 'item/misc/misc_stone', escama: AR + 'swamp_dragon_armour', fragmento_abissal: 'item/gem/depths_found_broken',
  essencia: 'item/misc/orb_of_zot1',
  // relíquias da 1.72
  machado_vigia: W + 'war_axe3',
  montante_aurora: W + 'greatsword3',
  martelo_sismo: W + 'artefact/urand_dark_maul',
  lamina_juramento: W + 'artefact/unrand_zealot_sword',
  arco_falcao: RG + 'orcbow3~h40',
  besta_sussurro: RG + 'triple_crossbow',
  arco_tempestade: W + 'artefact/urand_storm_bow',
  arco_estrela: RG + 'longbow2~h200s120',
  varinha_cometa: 'item/wand/gem_gold~h-20s150',
  varinha_tormenta: 'item/wand/gem_silver~h60s250',
  varinha_magma: W + 'artefact/urand_staff_of_battle',
  varinha_eclipse_menor: W + 'artefact/spwpn_sceptre_of_torment',
  cetro_nascente: 'item/staff/staff05',
  cetro_floresta: 'item/staff/staff01',
  cetro_geada: 'item/staff/staff-artefact4',
  cetro_veu: 'item/staff/staff-artefact5',
  escudo_muralha: SH + 'tower_shield2~h200s120',
  escudo_leao: SH + 'kite_shield3',
  egide_brasa: SH + 'tower_shield3~h10s150',
  egide_titan: AR + 'artefact/urand_boreal_bulwark',
  orbe_brasa: SH + 'orb_randart1',
  orbe_raio: SH + 'orb_randart2',
  orbe_vazio: SH + 'orb_randart3',
  orbe_sol_negro: SH + 'orb_randart4',
  relicario_folha: 'item/misc/misc_phial~h-105',
  relicario_agua: 'item/misc/misc_phial',
  relicario_lua: 'item/misc/misc_crystal',
  relicario_alma: 'item/misc/misc_lantern',
  elmo_bastiao: HG + 'helmet_art1~h40',
  capuz_espreita: HG + 'elven_leather_helm',
  chapeu_erudito_rubro: HG + 'wizard_hat~h120',
  veu_oraculo: AR + 'scarf3',
  couraca_bastiao: AR + 'plate1~h200s200',
  gibao_espreita: AR + 'leather_armour3~h110s90',
  manto_mestre_rubro: AR + 'robe_art2~h80s130',
  tunica_oraculo: AR + 'robe_ego2~h-30',
  botas_bastiao: AR + 'boots_art1~h-70',
  botas_espreita: AR + 'boots2~h110',
  sapatos_mestre_rubro: AR + 'boots_ego1~h0s180',
  sandalias_oraculo: AR + 'boots3~h190s160',
  anel_muralha: 'item/ring/randarts/anvil',
  anel_falcao: 'item/ring/randarts/eye',
  anel_faisca: 'item/ring/randarts/fire',
  anel_orvalho: 'item/ring/randarts/ice',
  amuleto_titan: 'item/amulet/randarts/sun',
  amuleto_caca: 'item/amulet/randarts/scarab',
  amuleto_cinzas: 'item/amulet/randarts/cluster',
  amuleto_veu: 'item/amulet/randarts/drop',
  // conjuntos da 1.79
  maca_alvorecer: W + 'eveningstar3~h110', arco_gaviao: RG + 'shortbow3', varinha_aurora: 'item/staff/staff-artefact3~h180s170', cetro_mares: 'item/staff/staff-artefact6',
  escudo_alvorecer: AR + 'artefact/urand_gong', orbe_aurora: SH + 'orb_randart3~h170s150', relicario_mares: 'item/misc/misc_lamp',
  elmo_alvorecer: HG + 'helmet_art3', capuz_gaviao: HG + 'hat_archer', chapeu_aurora: HG + 'wizard_hat~h150s140', veu_mares: AR + 'scarf2_2~h200s130',
  couraca_alvorecer: AR + 'crystal_plate2', gibao_gaviao: AR + 'troll_leather_armour_art', manto_aurora: AR + 'robe_ego1~h15s150', tunica_mares: AR + 'robe_art1~h110s120',
  botas_alvorecer: AR + 'boots_ego1~h35s150', botas_gaviao: AR + 'boots_ego2', sapatos_aurora: AR + 'boots_ego3', sandalias_mares: AR + 'boots1~h170s150',
  // conjunto divino e convite (1.80)
  divino_guardiao_weapon: W + 'artefact/spwpn_singing_sword', divino_batedor_weapon: W + 'artefact/urand_zephyr', divino_arcanista_weapon: W + 'artefact/spwpn_wucad_mu', divino_ritualista_weapon: W + 'artefact/urand_eos',
  divino_guardiao_head: HG + 'helmet_ego1', divino_batedor_head: HG + 'helmet_ego3', divino_arcanista_head: AR + 'artefact/urand_crown_of_vainglory', divino_ritualista_head: AR + 'artefact/urand_eternal_torment',
  divino_guardiao_body: AR + 'golden_dragon_armour', divino_batedor_body: AR + 'artefact/urand_dragon_king', divino_arcanista_body: AR + 'artefact/urand_misfortune', divino_ritualista_body: AR + 'artefact/urand_clouds',
  divino_guardiao_feet: AR + 'artefact/urand_seven_league_boots', divino_batedor_feet: AR + 'boots_ego2~h20s170', divino_arcanista_feet: AR + 'artefact/urand_slippers~h45', divino_ritualista_feet: AR + 'artefact/urand_slippers~h200',
  convite_fenrir: 'item/scroll/scroll-yellow', pelo_luar: AR + 'animal_skin1~h200s120', garra_gelida: 'item/gem/elf_found_whole', lagrima_palida: 'item/gem/crypt_found_whole', elo_corrente: 'item/ring/randarts/anvil~h30',
  presente_inverno: 'item/misc/misc_box_of_beasts', sino_prata: 'item/misc/misc_tambourine',
};
const TIER_LISTS = { // um desenho por tier (t1 a t8); '~h..' = variante de cor do mesmo desenho (ver atlas.py)
  espada: ['long_sword3', 'long_sword1', 'falchion2', 'rapier2', 'greatsword1', 'double_sword', 'triple_sword3', 'blessed_blade'].map((f) => W + f),
  arco: ['shortbow2', 'shortbow3', 'longbow2', 'orcbow2', 'orcbow3', 'longbow3', 'arbalest3', 'arbalest2'].map((f) => RG + f),
  varinha: ['gem_wood', 'gem_bone', 'gem_iron', 'gem_bronze', 'gem_ivory', 'gem_glass', 'gem_lead', 'gem_plastic'].map((f) => 'item/wand/' + f),
  cetro: ['staff04', 'staff06', 'staff07', 'staff08', 'staff09', 'staff-artefact1', 'staff-artefact3', 'staff-artefact6'].map((f) => 'item/staff/' + f),
  escudo: ['buckler2', 'buckler3', 'kite_shield2', 'kite_shield1_ench', 'tower_shield2', 'tower_shield3', 'tower_shield1_ench', 'kite_shield_dd'].map((f) => SH + f),
  elmo: ['helmet3', 'helmet4', 'helmet5', 'helmet1_ench', 'helmet3_ench', 'helmet_ego1', 'helmet_ego3', 'helmet_art2'].map((f) => HG + f),
  capuz: ['hat1', 'hat_archer2', 'hat_explorer', 'hat_explorer2', 'hat_wiglaf', 'hat3', 'wizard_hat~h120s120', 'hat3~h170'].map((f) => HG + f),
  couraca: ['ring_mail1', 'scale_mail1', 'chain_mail2', 'scale_mail2', 'plate2', 'plate3', 'crystal_plate', 'crystal_plate3'].map((f) => AR + f),
  manto: ['robe_ego2', 'robe_art2', 'ice_dragon_armour', 'storm_dragon_armour', 'shadow_dragon_armour', 'pearl_dragon_armour', 'quicksilver_dragon_armour_art', 'golden_dragon_armour_art'].map((f) => AR + f),
  botas: ['boots3', 'boots_ego2', 'boots_ego3', 'boots2~h200', 'boots_art1', 'boots_ego2~h200s150', 'boots_art2', 'boots_ego3~h40'].map((f) => AR + f),
};
const BY_KIND = { fragment: 'item/gem/', orb: 'item/misc/orb_of_zot2' };
function itemFile(k, it) {
  if (ITEM_FIX[k]) return ITEM_FIX[k];
  const t = TIER(k); if (t) { const fam = k.split('_')[1]; if (TIER_LISTS[fam]) return TIER_LISTS[fam][t - 1]; }
  const s = (it.spr || {}).k;
  if (s === 'fragment') return 'item/gem/' + { frag_ferro: 'vaults', frag_lodo: 'slime', frag_sal: 'shoals', frag_gelo: 'elf', frag_selva: 'swamp', frag_chama: 'zot', frag_lua: 'crypt' }[k] + '_found_broken';
  if (/^minerio/.test(k)) return null; if (/^barra_/.test(k)) return null; if (/^montaria_/.test(k)) return MOUNT_FIX[k] || 'item/misc/misc_horn'; // ícone da montaria = o desenho da própria montaria
  if (BY_KIND[s] && !BY_KIND[s].endsWith('/')) return BY_KIND[s];
  return null; // fica com o desenho próprio do jogo
}

// ------------------------------------------------------------------ MONSTROS
const A = 'mon/animals/', H = 'mon/humanoids/', U = 'mon/undead/', N = 'mon/nonliving/', D = 'mon/dragons/', DH = 'mon/demihumanoids/', AM = 'mon/amorphous/', F = 'mon/fungi_plants/', AQ = 'mon/aquatic/', UN = 'mon/unique/';
const MON_FIX = {
  rato: A + 'rat', coelho: A + 'quokka', cobra: A + 'adder', lobo: A + 'wolf', javali: A + 'hog', bandido: H + 'humans/human2', aranha: A + 'wolf_spider', urso: A + 'black_bear',
  goblin: H + 'goblin', goblin_arqueiro: H + 'hobgoblin', ent_jovem: F + 'treant', gnoll_mineiro: H + 'gnoll', gnoll_guerreiro: H + 'gnoll_sergeant', morcego: A + 'bat', golem_pedra: N + 'earth_elemental',
  sapo: A + 'bullfrog', lodo: AM + 'jelly', crocodilo: A + 'crocodile', bruxa_pantano: DH + 'fenstrider_witch', lodo_toxico: AM + 'acid_blob', caranguejo: A + 'ghost_crab', caranguejo_gigante: A + 'fire_crab',
  pirata: H + 'humans/human3', pirata_atirador: H + 'elves/deep_elf_archer', tritao: DH + 'merfolk/merfolk_impaler', serpente_marinha: A + 'sea_snake', escorpiao: A + 'scorpion', hiena: A + 'jackal', nomade: H + 'humans/human',
  verme_areia: A + 'ribbon_worm', mumia: U + 'mummy', escaravelho: A + 'giant_cockroach', guardiao_tumba: U + 'guardian_mummy', lobo_gelido: A + 'warg', brutamontes: H + 'deep_troll', guerreiro_gelo: H + 'giants/frost_giant',
  elemental_gelo: N + 'water_elemental', harpia: DH + 'harpy', grifo: A + 'hippogriff', cavaleiro_errante: H + 'humans/hell_knight', acolito_cinza: H + 'humans/burial_acolyte', sentinela_ossea: U + 'ancient_champion',
  esqueleto: U + 'skeletal_warrior', zumbi: U + 'zombies/zombie_human', espectro: U + 'phantom', necromante: H + 'humans/necromancer', simio: A + 'howler', jaguar: A + 'hound',
  cobra_venenosa: A + 'water_moccasin', guerreiro_ixtal: H + 'spriggans/spriggan_defender', serpentiforme: DH + 'naga/naga_warrior', cao_infernal: A + 'hell_hound', cinzento: U + 'ghoul', elemental_fogo: N + 'fire_elemental',
  salamandra: DH + 'salamander', dragao_jovem: D + 'swamp_drake', golem_cristal: N + 'crystal_guardian', aranha_cristal: A + 'orb_spider', fada_sombria: 'mon/holy/cherub', lobo_lunar: A + 'inugami', ent_anciao: F + 'alderking0',
  cavaleiro_caido: H + 'humans/death_knight', dragao: D + 'fire_dragon', arauto: 'mon/holy/angel',
  boss_oco: N + 'war_gargoyle', boss_grakk: H + 'orcs/orc_warlord', boss_morvena: AM + 'colossal_amoeba', boss_akhet: U + 'royal_mummy', boss_hjalmor: H + 'giants/frost_giant', boss_ixquema: A + 'anaconda',
  boss_vorrak: N + 'molten_gargoyle', boss_selenyth: U + 'silent_spectre', boss_velthar: U + 'ancient_lich', boss_vigia: N + 'crystal_guardian', boss_nhalzur: D + 'shadow_dragon',
  senhor_fenda_1: N + 'blazeheart_golem', senhor_fenda_2: 'mon/animals/bennu', senhor_fenda_3: U + 'ancient_champion', senhor_fenda_4: D + 'shadow_dragon~h10s160', guardiao_pacto_1: N + 'war_gargoyle', guardiao_pacto_2: 'mon/holy/daeva', guardiao_pacto_3: A + 'broodmother',
  fenrir: A + 'raiju', cria_fenrir: A + 'inugami',
  guardiao_pacto_4: N + 'fire_elemental', guardiao_pacto_5: N + 'ushabti', guardiao_pacto_6a: 'mon/demons/ice_devil', guardiao_pacto_6b: 'mon/demons/red_devil', guardiao_pacto_7: N + 'electric_golem', guardiao_pacto_8: U + 'undying_armoury',
  boneco_neve_0: A + 'ice_beast', boneco_neve_1: A + 'ice_beast', boneco_neve_2: A + 'ice_beast', ladrao_presentes_0: H + 'kobold', ladrao_presentes_1: H + 'hobgoblin', ladrao_presentes_2: H + 'goblin_rider',
};
// geradas (Abismo e zonas novas): pelo nome-base em inglês (name_en); cada criatura sorteia um desenho da lista
// pela chave. Listas maiores = mais variedade. Os desenhos de cada lista precisam combinar com o nome.
const of = (dir, nomes) => nomes.split(' ').map((n) => dir + n);
const BASE_POOL = {
  // roedores
  'Giant Rat': of(A, 'rat green_rat orange_rat'), Mole: of(A, 'quokka crystal_echidna'), Gnawer: of(A, 'green_rat orange_rat quokka'), 'Rat King': of(A, 'quokka_lord_of_skulls sewage_sovereign'),
  // serpentes
  Serpent: of(A, 'ball_python anaconda sea_snake'), Viper: of(A, 'adder mana_viper shock_serpent'), Cobra: of(A, 'black_mamba water_moccasin') .concat(AQ + 'lava_snake'), Basilisk: of(A, 'basilisk catoblepas'),
  // feras
  Wolf: of(A, 'wolf warg inugami oblivion_hound'), Boar: of(A, 'hog hell_hog holy_swine yak'), Feline: of(A, 'manticore hell_hound raiju'), Hyena: of(A, 'jackal hound howler'), Lizard: of(A, 'komodo_dragon iguana frilled_lizard alligator crocodile'),
  // humanos
  Raider: of(H, 'humans/human2 humans/human kobold_brigand'), Mercenary: of(H, 'humans/vault_guard humans/vault_sentinel humans/vault_warden'), Renegade: of(H, 'humans/human3 humans/hell_knight humans/slave_freed'),
  Gladiator: of(H, 'humans/imperial_myrmidon elves/deep_elf_blademaster spriggans/spriggan_defender'), Pirate: of(H, 'humans/human3 humans/human') .concat(DH + 'merfolk/merfolk_impaler'),
  // conjuradores
  Cultist: of(H, 'humans/occultist humans/burial_acolyte humans/necromancer'), Sorcerer: of(H, 'humans/arcanist elves/deep_elf_sorcerer orcs/orc_sorcerer humans/ironbound_convoker'),
  Prophet: of(H, 'humans/ragged_hierophant elves/deep_elf_high_priest orcs/orc_high_priest'), Oracle: of(H, 'humans/servant_of_whispers') .concat(DH + 'entropy_weaver', DH + 'tengu_conjurer', DH + 'naga/naga_ritualist'),
  Warlock: of(H, 'elves/deep_elf_demonologist kobold_demonologist') .concat(U + 'vampire_mage', U + 'halazid_warlock'),
  // tribais
  Brute: of(H, 'ogre two_headed_ogre troll deep_troll swamp_ogre giants/ettin'), Shaman: of(H, 'gnoll_shaman orcs/orc_priest spriggans/spriggan_druid deep_troll_shaman orcs/orc_wizard'),
  'Tribal Hunter': of(H, 'spriggans/spriggan elves/deep_elf_archer goblin_rider') .concat(DH + 'naga/naga_sharpshooter'), 'Clan Chief': of(H, 'orcs/orc_warlord orcs/orc_knight gnoll_sergeant ironbound_thunderhulk') .concat(DH + 'minotaur'),
  Berserker: of(H, 'spriggans/spriggan_berserker orcs/orc_warrior iron_troll oni gnoll'),
  // mortos-vivos e espectros
  Skeleton: of(U, 'skeletal_warrior wight revenant revenant_soulmonger'), Bonehulk: of(U, 'bone_dragon bloated_husk zombies/zombie_ogre zombies/zombie_juggernaut'),
  'Bone Knight': of(U, 'ancient_champion vampire_knight') .concat(H + 'humans/death_knight'), Lich: of(U, 'lich ancient_lich dread_lich'), Ghoul: of(U, 'ghoul necrophage mummy zombies/zombie_human'),
  Specter: of(U, 'phantom wraith silent_spectre'), Apparition: of(U, 'phantasmal_warrior glowmurk_ghast drowned_soul'), Wailer: of(U, 'shadow_wraith lost_soul flayed_ghost bound_souls/bound_strange'),
  Shade: of(U, 'shadow_wraith wraith') .concat(N + 'shadow_puppet'), Ghost: of(U, 'phantom ghost missing_ghost poltergeist martyred_shade'),
  // aracnídeos e escorpiões
  Spider: of(A, 'wolf_spider redback jumping_spider culicivora'), Tarantula: of(A, 'tarantella broodmother redback'), Beetle: of(A, 'boulder_beetle giant_cockroach radroach clockroach'),
  Scarab: of(U, 'death_scarab pharaoh_ant') .concat(A + 'giant_cockroach'), Weaver: of(A, 'orb_spider broodmother') .concat(DH + 'jorogumo'),
  Scorpion: of(A, 'scorpion emperor_scorpion'), Stinger: of(A, 'scorpion hornet spark_wasp'), Barb: of(A, 'assassin_centipede steelbarb_worm killer_bee'), Venomclaw: of(A, 'emperor_scorpion') .concat(U + 'pharaoh_ant'),
  // alados
  Bat: of(A, 'bat vampire_bat fire_bat obsidian_bat vampire_bat_blue vampire_bat_green vampire_bat_orange vampire_bat_purple vampire_bat_red'), Harpy: of(A, 'shard_shrike caustic_shrike') .concat(DH + 'harpy'),
  Moth: of(A, 'ghost_moth sun_moth moth_of_wrath butterfly butterfly2 butterfly5 butterfly7'), Raven: of(A, 'raven bennu'), Fairy: ['mon/holy/cherub', DH + 'meliai', H + 'dryad', H + 'water_nymph'],
  // constructos
  Golem: of(N, 'iron_golem flesh_golem electric_golem toenail_golem'), Colossus: of(H, 'giants/stone_giant giants/iron_giant giants/titan giants/juggernaut giants/cyclops'),
  Elemental: of(N, 'earth_elemental iron_elemental quicksilver_elemental'), Sentinel: of(N, 'peacekeeper crystal_guardian rusted_inspector platinum_paragon ushabti'), Gargoyle: of(N, 'war_gargoyle molten_gargoyle gargoyle'),
  // lodos e anfíbios
  Slime: of(AM, 'jelly morphogenic_ooze slime_creature slime_creature3 slime_creature5'), Jelly: of(AM, 'jelly azure_jelly star_jelly0 rockslime'), Ooze: of(AM, 'acid_blob void_ooze endoplasm erythrospite shapeshifter'),
  Toad: of(A, 'cane_toad goliath_frog bullfrog blink_frog'), Amoeba: of(AM, 'colossal_amoeba creeping_plasmodium nascent_plasmodium'),
  // couraçados
  Crab: of(A, 'ghost_crab fire_crab'), Shellcrab: of(A, 'snapping_turtle alligator_snapping_turtle mountainshell'), Lobster: of(A, 'fire_crab bombardier_beetle goliath_beetle'), 'Stone Armadillo': of(A, 'crystal_echidna alligator_snapping_turtle mountainshell boulder_beetle'),
  // plantas
  Ent: of(F, 'treant alderking0 alderking1'), Rootling: of(F, 'vine_stalker thorn_hunter plant_demonic scrub_nettle oklob_plant'), Thornbush: of(F, 'briar_patch bush3 bush2 bush4 plant_05'),
  'Living Oak': of(F, 'treant alderking1 alderking0'), Fungus: of(F, 'wandering_mushroom fungal_shambler deathcap burstshroom ballistomycete sleepcap'),
  // dracônicos (só desenhos de dragão, drake e wyvern)
  Drake: of(D, 'swamp_drake rime_drake wind_drake death_drake'), Wyvern: of(D, 'wyvern wind_drake quicksilver_dragon'), Dragon: of(D, 'fire_dragon iron_dragon golden_dragon swamp_dragon steam_dragon'), 'Winged Serpent': of(D, 'quicksilver_dragon wyvern lindwurm'),
};
// versão pelo elemento, onde existe um desenho temático (tem prioridade sobre BASE_POOL)
const EL_POOL = {
  Elemental: { fire: N + 'fire_elemental', ice: N + 'water_elemental', energy: N + 'air_elemental', earth: N + 'earth_elemental', death: N + 'shadow_puppet', holy: N + 'will_o_the_wisp' },
  Dragon: { fire: D + 'fire_dragon', ice: D + 'ice_dragon', energy: D + 'storm_dragon', earth: D + 'acid_dragon', death: D + 'shadow_dragon', holy: D + 'golden_dragon' },
  Drake: { fire: D + 'steam_dragon', ice: D + 'rime_drake', energy: D + 'wind_drake', earth: D + 'swamp_drake', death: D + 'death_drake', holy: 'mon/holy/pearl_dragon' },
  Bat: { fire: A + 'fire_bat', death: A + 'vampire_bat' }, Golem: { energy: N + 'electric_golem', fire: N + 'molten_gargoyle', death: N + 'flesh_golem' },
  Sorcerer: { fire: H + 'elves/deep_elf_pyromancer', ice: H + 'humans/ironbound_frostheart', death: H + 'elves/deep_elf_death_mage', holy: H + 'elves/deep_elf_high_priest', energy: H + 'elves/deep_elf_zephyrmancer' },
};
// bases mais longas primeiro ('Rat King' antes de 'Rat'); casa por palavra inteira, para 'Ravenous' não virar 'Raven'
const BASE_ORDER = Object.keys(BASE_POOL).sort((a, b) => b.length - a.length).map((b) => [b, new RegExp('(^|[^A-Za-z])' + b + '($|[^A-Za-z])')]);
function monFile(k, m) {
  if (MON_FIX[k]) return MON_FIX[k];
  const hit = BASE_ORDER.find(([, re]) => re.test(m.name_en || '')); if (!hit) return null;
  const base = hit[0], ep = EL_POOL[base]; if (ep && ep[m.el]) return ep[m.el];
  return pick(BASE_POOL[base], k);
}
const NPC_FIX = { teodric: H + 'humans/arcanist', mirela: H + 'humans/human2', borin: H + 'dwarf', yara: DH + 'naga/naga_ritualist', capitao: H + 'humans/vault_warden', 'caçadora': H + 'elves/deep_elf_master_archer', sentinela: H + 'humans/vault_guard', oraculo: H + 'humans/occultist', ermitao: H + 'humans/ragged_hierophant', lucena: H + 'elves/elf', mercador: H + 'humans/ironbound_convoker', padeira: H + 'humans/human3', pescador: H + 'humans/slave_freed', guarda: H + 'humans/imperial_myrmidon', andarilha: H + 'humans/servant_of_whispers' };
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
set(['t1_espada', 't2_espada', 't3_espada', 't4_espada', 't5_espada', 't6_espada', 't7_espada', 't8_espada'], 'hand1', ['long_sword_slant2', 'broadsword', 'falchion2', 'rapier2', 'great_sword', 'double_sword', 'triple_sword3', 'blessed_blade']);
set(['machado_mao', 'machado_guerra', 'machado_runico', 'picareta'], 'hand1', ['hand_axe', 'war_axe', 'broad_axe3', 'pick_axe']);
set(['maca', 'maca_estrela', 'martelo_jarl'], 'hand1', ['mace', 'morningstar2', 'hammer2']);
set(['arco', 'arco_longo', 'arco_composto', 'arco_lunar', 'besta'], 'hand1', ['shortbow', 'bow', 'orcbow1', 'legolas', 'arbalest']);
set(['t1_arco', 't2_arco', 't3_arco', 't4_arco', 't5_arco', 't6_arco', 't7_arco', 't8_arco'], 'hand1', ['shortbow', 'bow', 'orcbow1', 'orcbow3', 'great_bow', 'storm_bow', 'arbalest_two', 'arbalest_three']);
set(['lanca', 'lanca_ferro', 'lanca_mares', 'lanca_obsidiana', 'lanca_cinza', 'vara_pesca'], 'hand1', ['spear', 'spear2', 'trident', 'spear3', 'trident_demon', 'stick']);
set(['varinha_brasa', 'varinha_fagulha', 'varinha_raio', 'varinha_rubra', 't1_varinha', 't2_varinha', 't3_varinha', 't4_varinha', 't5_varinha', 't6_varinha', 't7_varinha', 't8_varinha'], 'hand1', ['sceptre', 'staff_plain', 'staff_ring_blue', 'staff_ruby', 'quarterstaff2', 'quarterstaff3', 'staff_fancy', 'staff_sceptre', 'staff-artefact2', 'staff-artefact4', 'staff-artefact5', 'staff-artefact7']);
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
set(['t1_grevas', 't2_grevas', 't3_grevas', 't4_grevas', 't5_grevas', 't6_grevas', 't7_grevas', 't8_grevas'], 'legs', ['leg_armour00', 'leg_armour02', 'leg_armour03', 'leg_armour04', 'leg_armour05', 'pants_red', 'pants_black', 'pants_l_white']);
set(['botas_couro', 'botas_vento', 'botas_rastreador'], 'boots', ['middle_brown', 'mesh_white', 'middle_green']);
set(['t1_botas', 't2_botas', 't3_botas', 't4_botas', 't5_botas', 't6_botas', 't7_botas', 't8_botas'], 'boots', ['middle_brown2', 'middle_gray', 'short_red', 'mesh_black', 'long_white', 'middle_gold', 'blue_gold', 'seven_league_boots']);

// conjunto divino da 1.80
const DV = (s) => ['guardiao', 'batedor', 'arcanista', 'ritualista'].map((v) => `divino_${v}_${s}`);
set(DV('weapon'), 'hand1', ['artefact/singing_sword', 'artefact/zephyr', 'artefact/wucad_mu', 'artefact/eos']);
set(DV('head'), 'head', ['yellow_wing', 'feather_yellow', 'crown_gold3', 'crown_gold2']);
set(DV('body'), 'body', ['dragonarm_golden', 'dragonarm_pearl', 'robe_misfortune', 'robe_clouds']);
set(DV('legs'), 'legs', ['leg_armour04', 'pants_l_white', 'pants_l_white', 'skirt_white']);
set(DV('feet'), 'boots', ['middle_gold', 'middle_gold', 'long_white', 'mesh_white']);
// conjuntos da 1.79
set(['maca_alvorecer', 'arco_gaviao', 'varinha_aurora', 'cetro_mares'], 'hand1', ['eveningstar3~h110', 'shortbow', 'staff-artefact3~h180s170', 'staff-artefact6']);
set(['escudo_alvorecer', 'orbe_aurora', 'relicario_mares'], 'hand2', ['kite_shield_gong', 'orb_of_dispater', 'misc/lantern']);
set(['couraca_alvorecer', 'gibao_gaviao', 'manto_aurora', 'tunica_mares'], 'body', ['crystal_plate2', 'troll_leather', 'robe_red_gold', 'robe_blue_green']);
set(['grevas_alvorecer', 'calca_gaviao', 'calca_aurora', 'calca_mares'], 'legs', ['leg_armour04', 'pants_darkgreen', 'pants_red', 'skirt_blue']);
set(['botas_alvorecer', 'botas_gaviao', 'sapatos_aurora', 'sandalias_mares'], 'boots', ['blue_gold', 'middle_green', 'short_red', 'short_purple']);
set(['elmo_alvorecer', 'capuz_gaviao', 'chapeu_aurora', 'veu_mares'], 'head', ['full_gold', 'hat_archer', 'wizard_blackred', 'hood_cyan']);
// relíquias e equipamento por vocação da 1.72
set(['machado_vigia', 'montante_aurora', 'martelo_sismo', 'lamina_juramento'], 'hand1', ['war_axe', 'great_sword2', 'artefact/dark_maul', 'artefact/zealot_sword']);
set(['arco_falcao', 'besta_sussurro', 'arco_tempestade', 'arco_estrela'], 'hand1', ['orcbow3', 'arbalest', 'storm_bow', 'great_bow']);
set(['varinha_cometa', 'varinha_tormenta', 'varinha_magma', 'varinha_eclipse_menor'], 'hand1', ['staff_ruby', 'artefact/elemental_staff', 'artefact/battle_staff', 'artefact/sceptre_of_torment']);
set(['cetro_nascente', 'cetro_floresta', 'cetro_geada', 'cetro_veu'], 'hand1', ['staff_fancy', 'staff_organic', 'staff_ring_blue', 'artefact/olgreb']);
set(['escudo_muralha', 'escudo_leao', 'egide_brasa', 'egide_titan'], 'hand2', ['tower_shield_spiral', 'kite_shield_kite4', 'tower_shield_long_red', 'tower_shield_gold']);
set(['orbe_brasa', 'orbe_raio', 'orbe_vazio', 'orbe_sol_negro'], 'hand2', ['orb1', 'orb2', 'orb3', 'orb_of_battle']);
set(['relicario_folha', 'relicario_agua', 'relicario_lua', 'relicario_alma'], 'hand2', ['misc/book_green', 'misc/book_blue', 'misc/book_white', 'misc/lantern']);
set(['couraca_bastiao', 'gibao_espreita', 'manto_mestre_rubro', 'tunica_oraculo'], 'body', ['plate_and_cloth', 'leather_metal', 'robe_red3', 'robe_cyan']);
set(['grevas_bastiao', 'calca_espreita', 'calca_mestre_rubro', 'calca_oraculo'], 'legs', ['leg_armour02', 'trouser_green', 'long_red', 'pants_blue']);
set(['botas_bastiao', 'botas_espreita', 'sapatos_mestre_rubro', 'sandalias_oraculo'], 'boots', ['mesh_blue', 'middle_ybrown', 'long_red', 'short_blue']);
set(['elmo_bastiao', 'capuz_espreita', 'chapeu_erudito_rubro', 'veu_oraculo'], 'head', ['fhelm_horn_yellow', 'hood_green2', 'wizard_red', 'hood_white2']);

// ------------------------------------------------------------------ arte própria do Runavar
// assets/arte (ver assets/arte/CREDITOS.txt): tem prioridade sobre o DCSS onde existe.
// Criaturas vêm em tiras de 96x32 (parado, passo, ataque): '#0' é o quadro parado; o cliente acha '#1' e '#2'.
const ARTE = path.join(__dirname, '..', '..', 'assets', 'arte');
const arteDe = (pasta) => (fs.existsSync(path.join(ARTE, pasta)) ? fs.readdirSync(path.join(ARTE, pasta)).filter((f) => f.endsWith('.png')).map((f) => f.slice(0, -4)).sort() : []);
const quadros = (nome) => [0, 1, 2].map((q) => 'arte/criaturas/' + nome + '#' + q);
Object.assign(MON_FIX, { urso: quadros('urso')[0], jaguar: quadros('jaguar')[0], fada_sombria: quadros('fada_sombria')[0], escaravelho: quadros('escaravelho')[0] });
BASE_POOL.Feline = [quadros('felino_abismo')[0]]; // base neutra: o cliente tinge pelo elemento e varia o tom por criatura
BASE_POOL.Fairy = [quadros('fada_abismo')[0]];

// ------------------------------------------------------------------ saída
const out = { licenca: 'Desenhos: Dungeon Crawl Stone Soup tiles (rltiles), domínio público (CC0).', itens: {}, criaturas: {}, npcs: NPC_FIX, montarias: MOUNT_FIX, boneco: { base: DOLL.base, nu: DOLL.nu, cabelo: DOLL.hair, barba: DOLL.beard, item: DI }, semDesenho: [] };
for (const [k, it] of Object.entries(RV.ITEMS)) { const f = itemFile(k, it); if (f) out.itens[k] = f; else out.semDesenho.push('item:' + k); }
for (const [k, m] of Object.entries(RV.MONSTERS)) { const f = monFile(k, m); if (f) out.criaturas[k] = f; else out.semDesenho.push('m:' + k); }
for (const pasta of ['missoes', 'materiais']) for (const k of arteDe(pasta)) out.itens[k] = 'arte/' + pasta + '/' + k;
for (const nome of arteDe('armas')) {
  if (nome.endsWith('_mao')) DI[nome.slice(0, -4)] = 'arte/armas/' + nome; // na mão: ponto de empunhadura em (16, 22)
  else out.itens[nome] = 'arte/armas/' + nome;
}
out.criaturasQuadros = Object.fromEntries(Object.values(out.criaturas).filter((f) => f.startsWith('arte/') && f.endsWith('#0')).map((f) => [f, quadros(f.slice(15, -2))]));
// Texturas de cenário e quadros de magia da mesma coleção.
const tiles = (dir, ...names) => names.map((name) => 'dngn/' + dir + '/' + name);
const serie = (dir, nome, de, ate) => Array.from({ length: ate - de + 1 }, (_, i) => 'dngn/' + dir + '/' + nome + (de + i)); // nome0..nomeN
const ajusta = (lista, ajuste) => lista.map((f) => f + '~' + ajuste); // variante de cor (ver atlas.py)
// recortes do LPC Revised em assets/lpc/<nome><n>.png (tools/lpc/recortes.py)
const cena = (...nomes) => nomes.map((n) => 'arte/cenario/' + n);
const lpc = (nome, n) => Array.from({ length: n }, (_, i) => 'lpc/' + nome + i);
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
  portal: tiles('gateways', 'portal'), sealed_portal: tiles('gateways', 'expired_portal'),
  // escadas e buraco ficam com o desenho do jogo: os do DCSS viram uma caixa escura no chão aberto (testado na 1.65)
  // LPC Revised (OGA-BY 3.0, assets/lpc/CREDITOS.txt): objetos de cidade e plantas que o DCSS não tem
  bush: lpc('bush', 3), tuft: lpc('tuft', 3), mushroom: lpc('mushroom', 5), // junco LPC tem água azul na base: não serve no pântano
  barrel: lpc('barrel', 2), crate: lpc('crate', 2), anvil: lpc('anvil', 1), chest: lpc('chest', 2), // a fogueira LPC não serve de braseiro de templo
  // arte própria do Runavar (assets/arte/cenario); tocha e braseiro animam pelos quadros; barco e tenda são 64x64
  torch: cena('torch0', 'torch1', 'torch2'), brazier: cena('brazier0', 'brazier1', 'brazier2'), lamp: cena('lamp'), sign: cena('sign'), banner: cena('banner'),
  table: cena('table'), bed: cena('bed'), bookshelf: cena('bookshelf'), depot: cena('depot'), stairs_down: cena('stairs_down'), stairs_up: cena('stairs_up'),
  ladder: cena('ladder'), hole: cena('hole'), reed: cena('reed'), coral: cena('coral', 'coral1'), cactus: cena('cactus'), crystal: cena('crystal', 'crystal1'),
  dummy: ['mon/statues/training_dummy'], plant: ['mon/fungi_plants/plant_06', 'mon/fungi_plants/plant_07'],
  moonflower: cena('moonflower'), lavarock: cena('lavarock'), bones: cena('bones'), skullpile: cena('skullpile'),
  tent: cena('tent'), // o barco segue com SP.boatHD (arte-hd.js), que balança na água e encosta no cais
  icicle: serie('traps', 'ice_thorn', 0, 2), stalagmite: tiles('statues', 'depths_crumbled_column'), tomb: tiles('vaults', 'gravestone_blank'),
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
  // temas do Abismo: só a cinza usa desenho DCSS. Gelo, lama, pântano, cripta, cristal e arenito ficam no chão do jogo,
  // que tem bordas arredondadas e cores mais limpas (testado na 1.65: os DCSS desses ficaram saturados ou quadriculados).
  // Os desenhos originais são bem escuros; o ajuste '~...' (ver atlas.py) leva o brilho perto do chão que o jogo já tinha.
  ash: ajusta(tiles('floor', 'grey_dirt4', 'grey_dirt5', 'grey_dirt7'), 's40v400'),
};
// paredes: lista de variações por tipo (o cliente escolhe uma por casa); uma string também vale
const parede = (nome, de, ate) => serie('wall', nome, de, ate);
out.paredes = {
  w_stone: parede('stone_gray', 0, 3), w_brick: parede('brick_brown', 0, 3), w_cave: parede('stone2_brown', 0, 3), w_ice: parede('ice_wall', 0, 3),
  w_ruin: parede('brick_brown-vines', 0, 3), w_obsidian: parede('stone_dark', 0, 3),
  w_sand: parede('sandstone_wall', 0, 4), w_crystal: tiles('wall', 'crystal_wall_depths_1', 'crystal_wall_depths_2'),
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
out.semDesenho = out.semDesenho.filter((k) => !(RV.ITEMS[k.slice(5)] || {}).movel && !['item:corda', 'item:pa'].includes(k) && (!out.itens[k.slice(5)] || !k.startsWith('item:')));
// confere que todo desenho escolhido existe no rltiles (se a pasta estiver à mão): RLTILES=/caminho node tools/dcss/escolhas.js
const rltiles = process.env.RLTILES || '/tmp/rltiles';
if (fs.existsSync(rltiles)) {
  const todos = new Set(); (function colhe(v) { if (typeof v === 'string') todos.add(v); else if (v && typeof v === 'object') Object.values(v).forEach(colhe); })([out.itens, out.criaturas, out.npcs, out.montarias, out.objetos, out.chao, out.paredes, out.efeitos]);
  const faltam = [...todos].filter((f) => /^(item|mon|dngn|effect)\//.test(f) && !fs.existsSync(path.join(rltiles, f.split('~')[0] + '.png')))
    .concat([...todos].filter((f) => /^(lpc|arte)\//.test(f) && !fs.existsSync(path.join(__dirname, '..', '..', 'assets', f.split('#')[0] + '.png'))));
  if (faltam.length) { console.error('desenhos que não existem no rltiles:\n  ' + faltam.join('\n  ')); process.exit(1); }
}
const dst = path.join(__dirname, '..', '..', 'assets', 'dcss'); fs.mkdirSync(dst, { recursive: true });
fs.writeFileSync(path.join(dst, 'escolhas.json'), JSON.stringify(out, null, 1));
console.log('itens', Object.keys(out.itens).length, 'criaturas', Object.keys(out.criaturas).length, 'sem desenho:', out.semDesenho.length, out.semDesenho.slice(0, 40).join(' '));
