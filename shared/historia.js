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
  id: 'chama_fria', npc: 'lucena', name: 'A Chama Fria', lvl: 3, type: 'steps', xp: 3500, gold: 400,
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
})();
