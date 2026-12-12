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
