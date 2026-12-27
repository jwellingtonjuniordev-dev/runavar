// Arte Detalhada (1.65): funções puras do desenho de heróis, monstros e paredes, carregadas com um navegador de mentira.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs'), path = require('path'), vm = require('vm');
const { RV } = require('./helpers');

const plain = (o) => JSON.parse(JSON.stringify(o));
const escolhas = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'assets', 'dcss', 'escolhas.json'), 'utf8'));
function loadArt(paredes) {
  const canvas = () => ({ width: 0, height: 0, getContext: () => ({}) });
  const SP = { HD: true, mkCanvas: canvas, hash2: (x, y) => ((x * 73856093) ^ (y * 19349663)) >>> 0 };
  const art = { RV, SP };
  const dcss = { ...escolhas, files: ['a', 'b', 'c'], cols: 1, img: '', heroes: {}, paredes };
  const sandbox = { globalThis: null, Image: function () {}, document: { dispatchEvent() {} }, console, Promise, Math, Event: function () {} };
  sandbox.globalThis = sandbox;
  sandbox.RV = Object.create(RV, { SP: { value: SP }, DCSS: { value: dcss } });
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', 'client', 'arte-dcss.js'), 'utf8'), sandbox);
  return art.SP;
}

test('SP.wallArtIndex aceita texto ou lista, é estável e usa todas as variações', () => {
  const SP = loadArt({ w_um: 'a', w_lista: ['a', 'b', 'c'] });
  assert.equal(SP.wallArtIndex('w_um', 5, 9), 0);
  assert.equal(SP.wallArtIndex('w_ausente', 5, 9), 0);
  const seen = new Set();
  for (let x = 0; x < 20; x++) for (let y = 0; y < 20; y++) {
    const i = SP.wallArtIndex('w_lista', x, y);
    assert.ok(i >= 0 && i < 3);
    assert.equal(i, SP.wallArtIndex('w_lista', x, y));
    seen.add(i);
  }
  assert.equal(seen.size, 3);
});

test('heroGear devolve arma, escudo e o estilo do elmo, cada um só no seu lugar', () => {
  const { heroGear } = loadArt({})._test;
  assert.deepEqual(plain(heroGear('elmo_ferro....t8_espada.escudo_ferro')), { weapon: 't8_espada', shield: 'escudo_ferro', helmet: 'ferro' });
  assert.deepEqual(plain(heroGear('t8_capuz.....')), { weapon: '', shield: '', helmet: 'mago' });
  assert.deepEqual(plain(heroGear('tiara_aurora.....')), { weapon: '', shield: '', helmet: '' }); // sem camada de elmo
  assert.deepEqual(plain(heroGear('....escudo_ferro.t8_espada')), { weapon: '', shield: '', helmet: '' }); // slots trocados não valem
  assert.deepEqual(plain(heroGear(undefined)), { weapon: '', shield: '', helmet: '' });
});

test('todo escudo e elmo do jogo tem desenho de boneco no pacote', () => {
  for (const [k, it] of Object.entries(RV.ITEMS)) {
    if (it.slot === 'lhand' && !k.startsWith('quest_') && !k.startsWith('aljava_')) assert.ok(escolhas.boneco.item[k], `${k}: sem desenho de escudo`);
  }
});

test('variação por criatura é estável e limitada; matiz zero não muda a cor', () => {
  const { variationOf, rotateHue } = loadArt({})._test;
  const a = variationOf('m:ab3_1'), b = variationOf('m:ab3_1');
  assert.deepEqual(plain(a), plain(b));
  assert.ok(Math.abs(a.hue) <= 24 && a.light > 0.92 && a.light < 1.08);
  const px = new Uint8ClampedArray([120, 80, 40, 255, 10, 10, 10, 0]);
  rotateHue(px, 0, 1);
  assert.ok(Math.abs(px[0] - 120) <= 2 && Math.abs(px[1] - 80) <= 2 && Math.abs(px[2] - 40) <= 2);
  assert.equal(px[7], 0);
});

test('tintura de elemento muda o tom, mantém o brilho e ignora transparentes e contornos escuros', () => {
  const { tintElement, luma, elementColors } = loadArt({})._test;
  const px = new Uint8ClampedArray([140, 140, 140, 255, 10, 10, 10, 255, 200, 200, 200, 0]);
  tintElement(px, elementColors.ice);
  assert.ok(px[2] > px[0] + 30, 'gelo deve ficar azulado');
  assert.ok(Math.abs(luma(px[0], px[1], px[2]) - 140) < 25, 'brilho preservado');
  assert.deepEqual(Array.from(px.slice(4, 8)), [10, 10, 10, 255]);
  assert.equal(px[8], 200);
});

test('escala da arma encolhe lâminas que sairiam do quadro 120x108', () => {
  const { fittingScale } = loadArt({})._test;
  const blade = { points: Array.from({ length: 30 }, (_, i) => [i, 0]) }; // 30 px para a direita
  assert.ok(fittingScale(blade, 100, 50, false, 0) < 2.35);
  assert.equal(fittingScale(blade, 10, 50, false, 0), 2.35);
  assert.ok(fittingScale(blade, 100, 50, false, 0) >= 1.6);
});
