// Arte do LPC Revised (OGA-BY 3.0): todo recorte usado existe e tem crédito
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs'), path = require('path');

const raiz = path.join(__dirname, '..');
const escolhas = JSON.parse(fs.readFileSync(path.join(raiz, 'assets', 'dcss', 'escolhas.json'), 'utf8'));
const usados = Object.values(escolhas.objetos).flat().filter((f) => f.startsWith('lpc/'));

test('os recortes LPC usados nos objetos existem em assets/lpc', () => {
  assert.ok(usados.length >= 10, 'há recortes LPC em uso');
  for (const f of usados) assert.ok(fs.existsSync(path.join(raiz, 'assets', f + '.png')), f);
});

test('os créditos do LPC citam a licença e cada tipo de objeto usado', () => {
  const creditos = fs.readFileSync(path.join(raiz, 'assets', 'lpc', 'CREDITOS.txt'), 'utf8');
  assert.match(creditos, /OGA-BY 3\.0/);
  const nomes = { bush: 'Arbustos', tuft: 'tufos', mushroom: 'Cogumelos', barrel: 'Barril', chest: 'baú', crate: 'Caixote', anvil: 'Bigorna' };
  for (const f of usados) { const tipo = f.slice(4).replace(/\d+$/, ''); assert.ok(nomes[tipo] && creditos.includes(nomes[tipo]), 'crédito de ' + tipo); }
  assert.match(fs.readFileSync(path.join(raiz, 'README.md'), 'utf8'), /LPC Revised \(OGA-BY 3\.0\)/);
});
