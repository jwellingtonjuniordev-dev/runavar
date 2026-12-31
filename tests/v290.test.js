// 2.9: peças, paredes, telhados e itens desenhados com o pincel procedural
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('fs'), path = require('path'), vm = require('vm');
const { RV } = require('./helpers.js');
const ler = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
function arte() {
  const tela = (w, h) => { const c = { width: w, height: h, px: null, colagens: 0 }; c.getContext = () => ({ createImageData: (a, b) => ({ data: new Uint8ClampedArray(a * b * 4) }), putImageData: (m) => { c.px = m.data; }, drawImage: (i) => { c.colagens++; c.ultima = i; }, fillRect() {} }); return c; };
  const SP = { mkCanvas: tela, emCidade: true, obj: () => null, objOffset: () => [0, 0], item: () => 'antigo', rochaTopo: () => tela(32, 32) }, caixa = { console, Math }; caixa.globalThis = caixa; caixa.RV = Object.create(RV, { SP: { value: SP } }); const ctx = vm.createContext(caixa);
  for (const f of ['client/pincel.js', 'client/pecas.js']) vm.runInContext(ler(f), ctx); return { SP, tela };
}
const vivos = (px) => { let n = 0; const tons = new Set(); for (let i = 0; i < px.length; i += 4) if (px[i + 3] === 255) { n++; tons.add(px[i] << 16 | px[i + 1] << 8 | px[i + 2]); } return [n, tons.size]; };
test('toda peça tem volume: muitos tons, contorno e desenho estável de um quadro para outro', () => {
  const { SP, tela } = arte(); for (const k of ['poco', 'barraca', 'banco', 'cerca', 'balcao', 'armeiro', 'prateleira', 'tacho', 'fosso', 'barras', 'chair', 'rug', 'mato', 'monte', 'cova', 'ponto_corda', 'grade', 'porta_chave', 'porta_nivel', 'alav_azul', 'alav_vermelha', 'alav_verde', 'arca']) {
    assert.ok(RV.O[k] !== undefined, k); for (const liga of [false, true]) { const c = tela(64, 64); SP.peca[k](c.getContext('2d'), 0, 0, 3, 4, 0, () => liga); const [n, t] = vivos(c.ultima.px); assert.ok(n > 150 && t >= (k === 'fosso' && liga ? 3 : 9), `${k} ${n} ${t}`); const um = c.ultima; SP.peca[k](c.getContext('2d'), 0, 0, 3, 4, 0, () => liga); assert.equal(c.ultima, um, k + ' vem do cache'); } }
});
test('paredes: todas as do jogo são desenhadas, com frente só quando há chão embaixo', () => {
  const { SP, tela } = arte(); for (const od of RV.OBJECTS.filter((o) => o && o.w && !['w_hedge'].includes(o.k))) { const c = tela(64, 64), g = c.getContext('2d'); assert.equal(SP.parede(g, od.k, 0, 0, 5, 5, () => true), true, od.k); const cheia = c.ultima; SP.parede(g, od.k, 0, 0, 5, 5, (a, b) => b !== 1); assert.notEqual(c.ultima, cheia, od.k); }
  assert.equal(SP.parede(null, 'barrel', 0, 0, 0, 0, () => true), false);
});
test('calças, mochilas, bolsas, corda e pá têm desenho do tamanho dos outros itens', () => {
  const { SP } = arte(); let n = 0; for (const [k, it] of Object.entries(RV.ITEMS)) { if (!((it.slot === 'legs' && !/^quest_/.test(k)) || it.slot === 'back' || it.use === 'bolsa' || k === 'corda' || k === 'pa')) continue; const c = SP.item(k); assert.equal(c.width, 32, k); const [q, t] = vivos(c.px); assert.ok(q > (k === 'pa' ? 120 : 300) && t >= 9, `${k} ${q} ${t}`); n++; }
  assert.ok(n >= 25); assert.equal(SP.item('espada_longa'), 'antigo');
});
test('jogo e site carregam o pincel antes das peças; os desenhos antigos saíram', () => {
  for (const f of ['build.js', 'server/server.js']) { const s = ler(f); assert.ok(s.indexOf("'client/pincel.js'") > 0 && s.indexOf("'client/pincel.js'") < s.indexOf("'client/pecas.js'"), f); }
  const c = ler('client/client.js') + ler('client/sprites.js') + ler('client/arte-dcss.js'); for (const q of ['ironMineArt', 'crystalCaveArt', 'SEG_ARTE', 'FERR_ARTE']) assert.ok(!c.includes(q), q); assert.match(c, /escada para o andar de cima/);
});
