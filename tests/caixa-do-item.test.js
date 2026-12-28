// 1.74: passar o mouse num item não pode mexer na lista; os atributos ficam numa caixa à parte
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs'), path = require('path');
const ler = (f) => fs.readFileSync(path.join(__dirname, '..', 'client', f), 'utf8');

test('a caixa de atributos fica fora das janelas e não captura o mouse', () => {
  assert.match(ler('index.html'), /<div id="floatWins"><\/div>\s*<div id="itemTip"/);
  const css = /#itemTip\{([^}]*)\}/.exec(ler('style.css'))[1]; assert.match(css, /position:fixed/); assert.match(css, /pointer-events:none/);
});
test('a mochila não tem texto que muda de altura com o mouse', () => {
  const js = ler('client.js'); assert.doesNotMatch(js, /bpInfo/, 'nem no celular (1.75)');
  assert.doesNotMatch(js.replace(/function itemTip[\s\S]*?\n\}/, ''), /\.title = itemDesc\(/, 'nenhum item usa mais a dica do navegador');
});
