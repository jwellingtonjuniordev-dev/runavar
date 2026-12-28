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

test('1.78: em pé o mapa ocupa a tela toda, com qualquer área visível salva e no app instalado do iPhone', () => {
  const js = ler('client.js'), css = ler('style.css'), f = js.slice(js.indexOf('function fullPortrait'), js.indexOf('function applyScreen'));
  assert.doesNotMatch(f, /screenOpts\(\)\.view/, 'a opção salva não desliga a tela cheia'); assert.match(f, /innerHeight \+ gap/);
  assert.match(css, /telaCheia #game\{position:fixed;[^}]*100dvh \+ var\(--gap/); assert.match(css, /--sb:max\(env\(safe-area-inset-bottom,0px\),var\(--gap/);
});
