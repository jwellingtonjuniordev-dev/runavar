// RUNAVAR — textos da história (arquivo feito para ser editado por quem escreve)
// --------------------------------------------------------------------------------
// Tudo aqui é texto ou dado simples. Para adaptar a sua história:
//   1. Troque a PREMISSA e os diálogos mantendo as chaves (id, npc, steps...).
//   2. Palavras entre chaves, como {missão}, viram botões no diálogo do NPC.
//   3. {name} é trocado pelo nome do jogador.
//   4. Fatos marcados como ESSENCIAL abaixo devem ser preservados ao reescrever.
// Os mapas, monstros e itens citados ficam em shared/data.js (ids: cripta_brasa, acolito_cinza, boss_oco...).
(function () {
const RV = (globalThis.RV = globalThis.RV || {});

// Premissa provisória (o campo "história do autor" veio vazio). Veja também NARRATIVA.md.
RV.PREMISSA = {
  titulo: 'A Marca da Cinza',
  tom: 'Fantasia sombria com esperança: comunidades pequenas resistindo ao frio de um mundo que esqueceu o fogo.',
  essencial: [
    'Os Marcados renascem na Chama do templo da Vila de Brasa.',
    'A Coroa de Cinza foi quebrada pelo rei Aldric para prender Nhal\'Zur, o Devorador.',
    'Sob a vila existe a Cripta da Chama Velha, onde a primeira Chama foi acesa.',
  ],
  faccoes: [
    { nome: 'Guardiões da Chama', lema: 'Enquanto arder, ninguém fica para trás.', npc: 'teodric' },
    { nome: 'Acólitos Cinzentos', lema: 'A Chama é mentira. Só o frio é eterno.', inimigos: true },
    { nome: 'Vigília de Brasa', lema: 'Quem desce primeiro, volta por último.', npc: 'lucena' },
  ],
};

// NPC da missão inicial em grupo
RV.NPCS.lucena = {
  name: 'Irmã Lucena', look: { skin: '#e0b898', hk: 'hood', head: '#8a2a1a', body: '#a03a20', legs: '#4a2a1a', feet: '#2a1a10' },
  greet: 'Que a Chama te aqueça, {name}. Sou da Vigília de Brasa. Algo está apagando o fogo por baixo da vila. Quer saber da {cripta}? Tenho {extras} para quem descer.',
  keys: {
    cripta: 'A Cripta da Chama Velha fica sob a praça: a escada desce perto do poço. Foi lá que os primeiros Marcados acenderam a Chama. Agora os {acólitos} rezam ao frio.',
    'acólitos': 'Os Acólitos Cinzentos acham que a Chama é uma mentira. Eles fogem quando feridos e preparam bolas de cinza: quando o chão ficar vermelho, saia de cima. Não desça sozinho: chame um {grupo}.',
    grupo: 'Convide alguém chegando perto e apertando Convidar para grupo. Todo o grupo que estiver por perto ganha as mortes da missão.',
  },
};

// Missão completa: começa na vila, desce os dois pisos da masmorra e pode ser feita em grupo
RV.SIDEQUESTS.unshift({
  id: 'chama_fria', npc: 'lucena', name: 'A Chama Fria', lvl: 4, type: 'steps', xp: 3500, gold: 400,
  item: ['espada_longa', 2], itemBy: { guardiao: 'espada_longa', batedor: 'arco_longo', arcanista: 'varinha_fagulha', ritualista: 'cetro_orvalho' },
  desc: 'O fogo do templo está enfraquecendo. Alguém roubou o calor da Chama Velha. Desça à cripta, abra caminho entre os Acólitos Cinzentos e traga de volta a Chama Fria.',
  done: 'A Chama voltou a arder, {name}. A Vigília não esquece quem desce primeiro.',
  steps: [
    { t: 'reach', map: 'cripta_brasa', d: 'Desça à Cripta da Chama Velha (escada perto do centro da Vila de Brasa).' },
    { t: 'kill', m: 'acolito_cinza', n: 6, map: 'cripta_brasa', d: 'Derrote 6 Acólitos Cinzentos no primeiro piso.' },
    { t: 'reach', map: 'cripta_brasa_2', d: 'Desça ao segundo piso pela escada no fundo da cripta.' },
    { t: 'kill', m: 'boss_oco', n: 1, map: 'cripta_brasa_2', d: 'Derrote o Guardião Oco e liberte a Chama Fria.' },
    { t: 'talk', d: 'Volte à Irmã Lucena, na praça da Vila de Brasa.' },
  ],
});

// ---------------------------------------------------------------- 1.19: escolha com consequência (facções)
// Depois de A Chama Fria, a Irmã Lucena pede a relíquia dos Acólitos. O jogador decide a quem ela pertence.
// Vigília: Lucena confia em você e os Acólitos continuam hostis. Acólitos: eles deixam de atacar você,
// mas a Vigília fecha as portas (Lucena não oferece mais missões). A escolha fica salva no personagem.
RV.ITEMS.amuleto_vigilia = { name: 'Amuleto da Vigília', slot: 'neck', arm: 4, hpRegen: 2, lvl: 6, sell: 0, spr: { k: 'amulet', c: '#c0a040', c2: '#ff6020' } };
RV.ITEMS.manto_pacto = { name: 'Manto do Pacto Cinzento', slot: 'body', arm: 5, mlv: 2, lvl: 6, sell: 0, spr: { k: 'robe', c: '#5a5a66', c2: '#a0a0b0' } };
RV.MONSTERS.acolito_cinza.faction = 'acolitos';
RV.NPCS.lucena.greetBy = { vigilia: 'A Vigília se lembra de você, {name}. A Chama arde mais forte quando você desce. Tenho {extras}.', acolitos: 'Você cheira a cinza fria, {name}. Saia da minha praça.' };
RV.NPCS.lucena.refuse = { acolitos: 'Você escolheu os Acólitos. A Vigília não tem nada para você.' };
RV.SIDEQUESTS.push({
  id: 'pacto_cinzento', npc: 'lucena', name: 'O Pacto Cinzento', lvl: 6, type: 'steps', requires: 'chama_fria', xp: 6000, gold: 600, item: ['amuleto_vigilia', 2],
  desc: 'Os Acólitos guardam uma relíquia no fundo da cripta: um braseiro apagado de antes da Chama. Recupere-o. Depois decida a quem ele pertence.',
  steps: [
    { t: 'reach', map: 'cripta_brasa_2', d: 'Desça ao segundo piso da Cripta da Chama Velha.' },
    { t: 'kill', m: 'acolito_cinza', n: 10, map: 'cripta_brasa_2', d: 'Derrote 10 Acólitos Cinzentos que guardam a relíquia.' },
    { t: 'kill', m: 'sentinela_ossea', n: 3, map: 'cripta_brasa_2', d: 'Derrote 3 Sentinelas Ósseas e pegue o Braseiro Apagado.' },
    { t: 'talk', d: 'Volte à Irmã Lucena e decida o destino do Braseiro Apagado.' },
  ],
  choiceAsk: 'O Braseiro Apagado é de antes da Chama. A Vigília quer guardá-lo. Os Acólitos dizem que ele prova que o frio veio primeiro. O que você faz?',
  choice: {
    vigilia: { label: 'Entregar à Vigília', faction: 'vigilia', item: 'amuleto_vigilia', say: 'Sabia que podia confiar em você, {name}. Leve o Amuleto da Vigília.', efeito: 'A Vigília confia em você; os Acólitos continuam hostis.' },
    acolitos: { label: 'Ficar com os Acólitos', faction: 'acolitos', item: 'manto_pacto', say: 'Então é assim. Vá embora, {name}. A Vigília não esquece.', efeito: 'Os Acólitos Cinzentos não atacam mais você, mas a Vigília fechou as portas.' },
  },
});

// ---------------------------------------------------------------- 1.19: missões em grupo nas regiões
// Uma por região, todas em etapas: chegar à masmorra, abrir caminho e derrubar o chefe. Mortes do grupo por perto contam para todos.
RV.SIDEQUESTS.push(
  { id: 'forja_roubada', npc: 'borin', name: 'A Forja Roubada', lvl: 10, type: 'steps', xp: 9000, gold: 900, item: ['machado_guerra', 2], itemBy: { guardiao: 'machado_guerra', batedor: 'arco_longo', arcanista: 'varinha_fagulha', ritualista: 'cetro_orvalho' },
    desc: 'Os gnolls das Minas de Ferro roubaram a bigorna-mãe da minha família. O rei deles, Grakk, dorme em cima dela.',
    done: 'Ela voltou! Agora cada martelada nesta cidade é sua também, {name}.',
    steps: [{ t: 'reach', map: 'minas_ferro', d: 'Desça às Minas de Ferro (escada na Vila de Brasa).' }, { t: 'kill', m: 'gnoll_mineiro', n: 8, map: 'minas_ferro', d: 'Derrote 8 Gnolls Mineiros.' }, { t: 'kill', m: 'boss_grakk', n: 1, map: 'minas_ferro', d: 'Derrote Grakk, o rei dos gnolls.' }, { t: 'talk', d: 'Volte a Borin, o ferreiro.' }] },
  { id: 'bruxa_lodo', npc: 'capitao', name: 'A Mãe do Lodo', lvl: 25, type: 'steps', xp: 30000, gold: 2500, item: ['amuleto_guarda', 3],
    desc: 'Meus marinheiros somem no Pântano de Morvena. Dizem que a Mãe do Lodo os puxa para o covil debaixo da lama.',
    done: 'O pântano está quieto pela primeira vez em anos. O porto te deve, {name}.',
    steps: [{ t: 'reach', map: 'covil_morvena', d: 'Entre no Covil de Morvena (escada no Pântano de Morvena).' }, { t: 'kill', m: 'bruxa_pantano', n: 8, map: 'covil_morvena', d: 'Derrote 8 Bruxas do Pântano.' }, { t: 'kill', m: 'boss_morvena', n: 1, map: 'covil_morvena', d: 'Derrote a Mãe do Lodo.' }, { t: 'talk', d: 'Volte ao Capitão em Porto Salgado.' }] },
  { id: 'sono_farao', npc: 'caçadora', name: 'O Sono do Faraó', lvl: 28, type: 'steps', xp: 38000, gold: 3000, item: ['anel_vento', 3],
    desc: 'As Tumbas de Sal acordaram. Akhet, o faraó sem rosto, quer o oásis de volta. Leve companhia: as múmias andam em bando.',
    done: 'O deserto voltou a dormir. Fique com isto, {name}: ventos bons para quem caça.',
    steps: [{ t: 'reach', map: 'tumbas_sal', d: 'Entre nas Tumbas de Sal (no Deserto de Kahrsun).' }, { t: 'kill', m: 'mumia', n: 10, map: 'tumbas_sal', d: 'Derrote 10 Múmias.' }, { t: 'kill', m: 'boss_akhet', n: 1, map: 'tumbas_sal', d: 'Derrote Akhet, o faraó sem rosto.' }, { t: 'talk', d: 'Volte a Kaia, no Oásis de Ammar.' }] },
  { id: 'inverno_eterno', npc: 'sentinela', name: 'O Inverno Eterno', lvl: 38, type: 'steps', xp: 60000, gold: 5000, item: ['escudo_torre', 3], itemBy: { guardiao: 'escudo_torre', batedor: 'gibao_rastreador', arcanista: 'manto_arcano', ritualista: 'tunica_ritual' },
    desc: 'Hjalmor, o rei de gelo, quer cobrir a Cidadela de neve. Os guerreiros dele já marcham na Fortaleza Glacial.',
    done: 'A Cidadela não vai congelar este ano. Obrigado, {name}.',
    steps: [{ t: 'reach', map: 'fortaleza_glacial', d: 'Entre na Fortaleza Glacial (nos Picos de Gelo).' }, { t: 'kill', m: 'guerreiro_gelo', n: 10, map: 'fortaleza_glacial', d: 'Derrote 10 Guerreiros de Gelo.' }, { t: 'kill', m: 'boss_hjalmor', n: 1, map: 'fortaleza_glacial', d: 'Derrote Hjalmor, o rei de gelo.' }, { t: 'talk', d: 'Volte à Sentinela na Cidadela da Pedra.' }] },
);
// ---------------------------------------------------------------- 1.79: missões solo
// Pensadas para quem joga sozinho; uma para cada faixa em que faltava missão. A última recompensa é do conjunto novo.
RV.SIDEQUESTS.push(
  { id: 'canto_recifes', npc: 'capitao', name: 'O Canto nos Recifes', lvl: 20, type: 'steps', solo: 1, xp: 26000, gold: 2200, item: ['escudo_torre', 2], itemBy: { guardiao: 'escudo_torre', batedor: 'aljava_couro', arcanista: 'orbe_brasa', ritualista: 'relicario_folha' },
    desc: 'Os tritões cantam à noite e meus pilotos jogam os barcos nas pedras. Vá aos Recifes de Coral Partido e faça silêncio.',
    done: 'Ouviu? Só o mar. Fique com isto, {name}.',
    steps: [{ t: 'reach', map: 'recifes_coral', d: 'Vá aos Recifes de Coral Partido.' }, { t: 'kill', m: 'tritao', n: 12, map: 'recifes_coral', d: 'Derrote 12 Tritões.' }, { t: 'kill', m: 'serpente_marinha', n: 3, map: 'recifes_coral', d: 'Derrote 3 Serpentes Marinhas.' }, { t: 'talk', d: 'Volte à Capitã Ondina em Porto Salgado.' }] },
  { id: 'livro_velthar', npc: 'ermitao', name: 'O Livro de Vel\'Thar', lvl: 36, type: 'steps', solo: 1, xp: 90000, gold: 4800, item: ['elmo_bastiao', 3], itemBy: { guardiao: 'elmo_bastiao', batedor: 'capuz_espreita', arcanista: 'chapeu_erudito_rubro', ritualista: 'veu_oraculo' },
    desc: 'Fui aprendiz de Vel\'Thar, antes de ele trocar a carne pelos livros. Os necromantes ainda leem para ele nas Catacumbas. Feche esse livro.',
    done: 'Então acabou. Ele foi um bom professor, {name}, antes de ser um mau morto.',
    steps: [{ t: 'reach', map: 'catacumbas', d: 'Entre nas Catacumbas de Vel\'Thar.' }, { t: 'kill', m: 'esqueleto', n: 15, map: 'catacumbas', d: 'Derrote 15 Esqueletos.' }, { t: 'kill', m: 'necromante', n: 5, map: 'catacumbas', d: 'Derrote 5 Necromantes.' }, { t: 'kill', m: 'boss_velthar', n: 1, map: 'catacumbas', d: 'Derrote Lorde Vel\'Thar.' }, { t: 'talk', d: 'Volte ao Ermitão Hollis, no Bosque Sussurrante.' }] },
  { id: 'escama_esmeralda', npc: 'caçadora', name: 'A Escama Esmeralda', lvl: 48, type: 'steps', solo: 1, xp: 170000, gold: 8000, item: ['grevas_bastiao', 3], itemBy: { guardiao: 'grevas_bastiao', batedor: 'calca_espreita', arcanista: 'calca_mestre_rubro', ritualista: 'calca_oraculo' },
    desc: 'Persigo a mesma presa há onze anos: Ixquema, no Templo Esmeralda. Meu joelho não sobe mais aquela escadaria. O seu sobe.',
    done: 'Onze anos, {name}. E você volta com a escama no bolso. Obrigada.',
    steps: [{ t: 'reach', map: 'templo_esmeralda', d: 'Entre no Templo Esmeralda (na Selva de Ixtal).' }, { t: 'kill', m: 'serpentiforme', n: 12, map: 'templo_esmeralda', d: 'Derrote 12 Sacerdotes Serpentiformes.' }, { t: 'kill', m: 'boss_ixquema', n: 1, map: 'templo_esmeralda', d: 'Derrote Ixquema, a Serpente Esmeralda.' }, { t: 'talk', d: 'Volte a Kaia, no Oásis de Ammar.' }] },
  { id: 'coracao_magma', npc: 'borin', name: 'O Coração de Magma', lvl: 58, type: 'steps', solo: 1, xp: 260000, gold: 12000, item: ['couraca_bastiao', 3], itemBy: { guardiao: 'couraca_bastiao', batedor: 'gibao_espreita', arcanista: 'manto_mestre_rubro', ritualista: 'tunica_oraculo' },
    desc: 'Minha forja não passa do vermelho. Preciso de um fogo que não apague, e só um bate assim: o peito de Vorrak, no Caldeirão Vulcânico.',
    done: 'Está quente até através da luva! Tome, {name}: a primeira peça que ele forjou.',
    steps: [{ t: 'reach', map: 'caldeirao', d: 'Entre no Caldeirão Vulcânico.' }, { t: 'kill', m: 'salamandra', n: 15, map: 'caldeirao', d: 'Derrote 15 Salamandras.' }, { t: 'kill', m: 'elemental_fogo', n: 10, map: 'caldeirao', d: 'Derrote 10 Elementais de Fogo.' }, { t: 'kill', m: 'boss_vorrak', n: 1, map: 'caldeirao', d: 'Derrote Vorrak, Coração de Magma.' }, { t: 'talk', d: 'Volte a Borin, o ferreiro.' }] },
  { id: 'lua_sem_sono', npc: 'oraculo', name: 'A Lua sem Sono', lvl: 66, type: 'steps', solo: 1, xp: 360000, gold: 17000, item: ['escudo_leao', 3], itemBy: { guardiao: 'escudo_leao', batedor: 'aljava_vento', arcanista: 'orbe_raio', ritualista: 'relicario_agua' },
    desc: 'Selenyth foi minha rainha. Hoje ela vaga pela Floresta Lunar e não sabe que morreu. Não a odeie. Só a faça parar.',
    done: 'Ela dorme. Eu ainda não posso. Obrigado, {name}.',
    steps: [{ t: 'reach', map: 'floresta_lunar', d: 'Vá à Floresta Lunar.' }, { t: 'kill', m: 'fada_sombria', n: 15, map: 'floresta_lunar', d: 'Derrote 15 Fadas Sombrias.' }, { t: 'kill', m: 'lobo_lunar', n: 15, map: 'floresta_lunar', d: 'Derrote 15 Lobos Lunares.' }, { t: 'kill', m: 'boss_selenyth', n: 1, map: 'floresta_lunar', d: 'Derrote Selenyth, a Rainha Pálida.' }, { t: 'talk', d: 'Volte ao Espírito de Aldric, nas Ruínas de Aldrath.' }] },
  { id: 'raiz_abismo', npc: 'teodric', name: 'A Raiz do Abismo', lvl: 95, type: 'steps', solo: 1, xp: 700000, gold: 40000, item: ['couraca_alvorecer', 3], itemBy: { guardiao: 'couraca_alvorecer', batedor: 'gibao_gaviao', arcanista: 'manto_aurora', ritualista: 'tunica_mares' },
    desc: 'O Abismo das Eras cresce como raiz, e o oitavo andar já toca o alicerce do templo. Corte o que puder e volte inteiro.',
    done: 'A Chama respirou mais fundo esta noite. Vista isto, {name}: foi feito para quem volta.',
    steps: [{ t: 'reach', map: 'abismo_8', d: 'Desça ao andar 8 do Abismo das Eras.' }, ...['ab8_0', 'ab8_2', 'ab8_7'].map((m) => ({ t: 'kill', m, n: 15, map: 'abismo_8', d: `Derrote 15 × ${RV.MONSTERS[m].name}.` })), { t: 'talk', d: 'Volte ao Ancião Teodric.' }] },
);
// ---------------------------------------------------------------- 1.80: o convite do Fenrir
// Repete uma vez por dia (UTC). `give` entrega material ao terminar a etapa.
RV.SIDEQUESTS.push({ id: 'corrente_partida', npc: 'borin', name: 'A Corrente Partida', lvl: 80, type: 'steps', solo: 1, repete: 1, xp: 400000, gold: 10000, item: ['elo_corrente', 0],
  desc: 'Meu avô forjou o último elo da corrente que prendia Fenrir. Ele se soltou. Com pelo de luar, garra gélida e uma lágrima da Rainha Pálida, faço um convite que ele não recusa. Volte amanhã se quiser outro.',
  done: 'Fica com este elo, {name}. Junta tudo na bigorna e forja o Convite da Lua Devorada. E leva amigos.',
  steps: [{ t: 'kill', m: 'lobo_gelido', n: 25, map: 'picos_gelo', d: 'Derrote 25 Lobos Gélidos nos Picos de Gelo Eterno.', give: ['garra_gelida', 2] }, { t: 'kill', m: 'lobo_lunar', n: 25, map: 'floresta_lunar', d: 'Derrote 25 Lobos Lunares na Floresta Lunar.', give: ['pelo_luar', 3] }, { t: 'kill', m: 'boss_selenyth', n: 1, map: 'floresta_lunar', d: 'Derrote Selenyth, a Rainha Pálida.', give: ['lagrima_palida', 1] }, { t: 'talk', d: 'Volte a Borin, o ferreiro.' }] });
// As três recompensas de cada série completam o conjunto da vocação do jogador.
const setTrials = [
  { lvl: 38, npc: 'sentinela', map: 'fortaleza_glacial', name: 'Forja Glacial', stages: [
    ['guerreiro_gelo', 8, 18000, 1200], ['guerreiro_gelo', 15, 32000, 2200], ['boss_hjalmor', 1, 55000, 3500],
  ] },
  { lvl: 72, npc: 'teodric', map: 'ruinas_aldrath', name: 'Herança de Aldrath', stages: [
    ['cavaleiro_caido', 12, 55000, 3500], ['arauto', 12, 85000, 5500], ['dragao', 10, 125000, 8000],
  ] },
];
for (const trial of setTrials) {
  const sets = Object.values(RV.QUEST_SETS).filter((set) => set.lvl === trial.lvl);
  trial.stages.forEach(([monster, count, xp, gold], stage) => {
    const id = `conjunto_${trial.lvl}_${stage + 1}`;
    const region = RV.MAPS[RV.MAP_INDEX[trial.map]].name;
    const goal = `Derrote ${count} × ${RV.MONSTERS[monster].name} em ${region}.`;
    const rarity = [2, 3, 5][stage];
    const rewardsBy = Object.fromEntries(sets.map((set) => {
      const [head, body, legs, feet] = set.pieces;
      const keys = [[head, legs, feet], [body], [set.weapon]][stage];
      return [set.voc, keys.map((k) => ({ k, r: rarity }))];
    }));
    RV.SIDEQUESTS.push({
      id, npc: trial.npc, name: trial.name + ' · ' + ['Armadura inicial', 'Couraça ou traje', 'Arma da vocação'][stage],
      lvl: trial.lvl, setTier: trial.lvl, type: 'steps', xp, gold, desc: goal, rewardsBy,
      requires: stage ? `conjunto_${trial.lvl}_${stage}` : undefined,
      steps: [
        { t: 'reach', map: trial.map, d: 'Viaje até ' + region + '.' },
        { t: 'kill', map: trial.map, m: monster, n: count, d: goal },
        { t: 'talk', d: 'Volte a ' + RV.NPCS[trial.npc].name + ' para receber a recompensa.' },
      ],
    });
  });
}
})();
