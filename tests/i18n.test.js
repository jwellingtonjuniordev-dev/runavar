// Versão em inglês: tradução de textos do servidor, nomes gerados e partes que mudam
const test = require('node:test');
const assert = require('node:assert/strict');
globalThis.RV = {};
for (const f of ['shared/data.js', 'shared/eventos-dados.js', 'shared/bestiario.js', 'shared/historia.js', 'client/lang-en.js', 'client/i18n.js']) require('../' + f);
const RV = globalThis.RV; RV.LANG = 'en'; const tr = RV.tr;

test('textos fixos, modelos com partes que mudam e nomes dentro deles', () => {
  assert.equal(tr('Mochila cheia.'), 'Backpack full.');
  assert.equal(tr('Você pegou 37 moedas de ouro.'), 'You picked up 37 gold coins.');
  assert.equal(tr('Você entrou em: Vila de Brasa. A última vila onde a Chama do templo ainda arde. Todo Marcado desperta aqui.'), 'You entered: Ember Village. The last village where the temple\'s Flame still burns. Every Marked awakens here.');
  assert.equal(tr('Faltam moedas: 800.'), 'Missing coins: 800.');
  assert.equal(tr('Você comprou Espada Curta incomum +3 por 900 moedas.'), 'You bought Uncommon Short Sword +3 for 900 coins.');
  assert.equal(tr('Abismo das Eras, Andar 77: Fornalhas'), 'Abyss of Ages, Floor 77: Furnaces');
  for (const t of RV.ABISMO.temas) assert.notEqual(tr(t.nome), t.nome, 'tema ' + t.nome);
});

test('criaturas geradas têm nome e descrição em inglês', () => {
  const k = RV.BESTIARIO[5], m = RV.MONSTERS[k]; assert.ok(m.name_en && m.desc_en);
  assert.equal(tr(m.name), m.name_en); assert.equal(tr(`Saque de ${m.name}: 3 moedas.`), `Loot of ${m.name_en}: 3 coins.`);
  RV.abismoAte(60); const novo = RV.MONSTERS[RV.MAPS[RV.MAP_INDEX.abismo_55].mons[0][0]]; assert.equal(tr(novo.name), novo.name_en, 'andares novos também');
});

test('em português nada muda', () => {
  RV.LANG = 'pt'; try { assert.equal(tr('Mochila cheia.'), 'Mochila cheia.'); } finally { RV.LANG = 'en'; }
});
