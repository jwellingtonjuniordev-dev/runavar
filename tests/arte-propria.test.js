// Arte própria do Runavar (assets/arte): tudo o que o jogo usa existe, no tamanho certo, e tem crédito
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs'), path = require('path');
const { RV } = require('./helpers');

const raiz = path.join(__dirname, '..');
const escolhas = JSON.parse(fs.readFileSync(path.join(raiz, 'assets', 'dcss', 'escolhas.json'), 'utf8'));
const atlas = JSON.parse(fs.readFileSync(path.join(raiz, 'assets', 'dcss', 'atlas.json'), 'utf8'));
const png = (rel) => { const b = fs.readFileSync(path.join(raiz, 'assets', rel.split('#')[0] + '.png')); return [b.readUInt32BE(16), b.readUInt32BE(20)]; };
const usados = [];
(function colhe(v) { if (typeof v === 'string') { if (v.startsWith('arte/')) usados.push(v); } else if (v && typeof v === 'object') Object.values(v).forEach(colhe); })(escolhas);

test('todo desenho da arte própria usado existe em assets/arte', () => {
  assert.ok(usados.length > 120, 'arte própria em uso: ' + usados.length);
  for (const f of usados) assert.ok(fs.existsSync(path.join(raiz, 'assets', f.split('#')[0] + '.png')), f);
});

test('ícones, armas e cenário têm 32x32 (tenda 64x64); criaturas são tiras de 3 quadros', () => {
  for (const f of new Set(usados.map((u) => u.split('#')[0]))) {
    const [w, h] = png(f);
    if (f.startsWith('arte/criaturas/')) assert.deepEqual([w, h], [96, 32], f);
    else if (f === 'arte/cenario/tent') assert.deepEqual([w, h], [64, 64], f);
    else assert.deepEqual([w, h], [32, 32], f);
  }
  for (const frames of Object.values(escolhas.criaturasQuadros)) for (const q of frames) assert.ok(atlas.files.includes(q), q + ' no atlas');
});

test('nenhum item ou criatura do jogo fica sem desenho', () => {
  assert.deepEqual(escolhas.semDesenho, []);
  for (const k of ['t5_espada', 't8_cetro', 'minerio_mithril', 'quest_ritualista_72_body']) assert.match(escolhas.itens[k], /^arte\//, k);
  for (const k of ['t5_espada', 't6_arco', 't7_varinha', 't8_cetro']) assert.equal(escolhas.boneco.item[k], 'arte/armas/' + k + '_mao');
  for (const k of ['urso', 'jaguar', 'fada_sombria', 'escaravelho']) assert.equal(escolhas.criaturas[k], 'arte/criaturas/' + k + '#0');
});

test('folha de elmos: 4 estilos x 8 heróis, cada camada 120x432', () => {
  assert.deepEqual(png('arte/elmos'), [4 * 120, 8 * 432]);
  for (const heroi of ['guardiao', 'batedor', 'arcanista', 'ritualista']) for (const sexo of ['m', 'f']) for (const estilo of ['couro', 'ferro', 'guerra', 'mago']) {
    assert.deepEqual(png(`arte/elmos/${heroi}_${sexo}_${estilo}`), [120, 432]);
  }
});

test('itens dos estilos de elmo existem e são de cabeça', () => {
  const src = fs.readFileSync(path.join(raiz, 'client', 'arte-dcss.js'), 'utf8');
  const bloco = src.slice(src.indexOf('const HELMET_OF'), src.indexOf('function heroGear'));
  const itens = [...bloco.matchAll(/'([a-z0-9_ ]+)'/g)].flatMap((m) => m[1].split(' ')).filter((k) => k.includes('_'));
  assert.equal(itens.length, 37, '9 de couro, 4 de ferro, 11 de guerra e 13 de mago');
  for (const k of itens) assert.equal(RV.ITEMS[k]?.slot, 'head', k);
});

test('créditos da arte própria no pacote e no README', () => {
  assert.match(fs.readFileSync(path.join(raiz, 'assets', 'arte', 'CREDITOS.txt'), 'utf8'), /ChatGPT/);
  assert.match(fs.readFileSync(path.join(raiz, 'README.md'), 'utf8'), /assets\/arte/);
});
