// 1.68: girar o celular não pode deixar os botões fora da tela nem o herói andando sozinho
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs'), path = require('path');
const ler = (f) => fs.readFileSync(path.join(__dirname, '..', 'client', f), 'utf8');

test('a imagem do jogo não segura a altura antiga da tela ao girar', () => {
  assert.match(ler('style.css'), /#left,#viewWrap\{min-height:0\}/);
});
test('o giro reajusta a tela pelo tamanho real, solta o analógico e reposiciona as janelas', () => {
  const js = ler('client.js'), giro = js.slice(js.indexOf('function onScreenChange'), js.indexOf('const HPCOL'));
  for (const parte of [/releaseStick/, /renderSide\(\)/, /'orientationchange'/, /ResizeObserver/]) assert.match(giro, parte);
  assert.match(js, /S\.releaseStick = release/);
  assert.match(js, /clearOfControls\(panel\)/);
});
