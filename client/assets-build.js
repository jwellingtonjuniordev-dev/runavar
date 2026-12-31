// Gera o script RV.ART com a arte em pixel (PNG embutidos em base64) a partir de assets/indice.json.
// Usado pelo build.js (dist/index.html) e pelo servidor (core.js do site).
// Os cenários (cenarios/*.png) não vão embutidos: o servidor os entrega em /arte/cenarios/<arquivo>.
const fs = require('fs'), path = require('path');

function artScript(root) {
  const dir = path.join(root, 'assets'); const idxFile = path.join(dir, 'indice.json');
  if (!fs.existsSync(idxFile)) return 'globalThis.RV = globalThis.RV || {}; RV.ART = null;\n';
  const idx = JSON.parse(fs.readFileSync(idxFile, 'utf8'));
  if (idx.ativo === false) return 'globalThis.RV = globalThis.RV || {}; RV.ART = null; /* arte do pacote desligada em assets/indice.json ("ativo": false) */\n';
  const files = {};
  const add = (rel) => { if (!rel || files[rel]) return; const f = path.join(dir, rel); if (fs.existsSync(f)) files[rel] = 'data:image/png;base64,' + fs.readFileSync(f).toString('base64'); };
  for (const g of ['personagens', 'npcs', 'criaturas']) for (const k in idx[g]) add(idx[g][k].arquivo);
  for (const g of ['itens', 'efeitos', 'tilesets']) for (const k in idx[g]) add(idx[g][k]);
  const meta = { linhas: idx.linhas, personagens: idx.personagens, npcs: idx.npcs, criaturas: idx.criaturas, itens: idx.itens, efeitos: idx.efeitos, tilesets: idx.tilesets, cenarios: idx.cenarios };
  const js = `/* arte em pixel do Runavar (assets/) */\nglobalThis.RV = globalThis.RV || {}; RV.ART = ${JSON.stringify(Object.assign(meta, { files }))};\n`;
  if (/<\/script/i.test(js)) throw new Error('arte contém </script>');
  return js;
}
// ilustrações do Dungeon Crawl Stone Soup (CC0) usadas no modo "Gráficos Detalhados": um atlas só (assets/dcss/)
function dcssScript(root) {
  const dir = path.join(root, 'assets', 'dcss'); const fa = path.join(dir, 'atlas.json'), fe = path.join(dir, 'escolhas.json'), fp = path.join(dir, 'atlas.png');
  if (!fs.existsSync(fa) || !fs.existsSync(fe) || !fs.existsSync(fp)) return 'globalThis.RV = globalThis.RV || {}; RV.DCSS = null;\n';
  const a = JSON.parse(fs.readFileSync(fa, 'utf8')), e = JSON.parse(fs.readFileSync(fe, 'utf8'));
  const heroes = {};
  const referenceDir = path.join(root, 'assets', 'herois-referencia');
  if (fs.existsSync(referenceDir)) for (const name of fs.readdirSync(referenceDir).sort()) {
    if (name.endsWith('.png')) heroes[name.slice(0, -4)] = 'data:image/png;base64,' + fs.readFileSync(path.join(referenceDir, name)).toString('base64');
  }
  // 2.8: consertos derivados da referência (tools/arte/ajustes_herois.py); a referência continua como está
  const ajustes = path.join(root, 'assets', 'arte', 'herois-ajustados'); if (fs.existsSync(ajustes)) for (const name of fs.readdirSync(ajustes).sort()) if (name.endsWith('.png') && heroes[name.slice(0, -4)]) heroes[name.slice(0, -4)] = 'data:image/png;base64,' + fs.readFileSync(path.join(ajustes, name)).toString('base64');
  // arte própria (assets/arte): folha de elmos e objetos maiores que uma célula do atlas (barco, tenda: 64x64)
  const arte = path.join(root, 'assets');
  const dataUrl = (rel) => 'data:image/png;base64,' + fs.readFileSync(path.join(arte, rel)).toString('base64');
  const pngWidth = (rel) => fs.readFileSync(path.join(arte, rel)).readUInt32BE(16);
  const grandes = {};
  for (const frames of Object.values(e.objetos || {})) for (const f of frames) {
    if (f.startsWith('arte/') && !grandes[f] && fs.existsSync(path.join(arte, f + '.png')) && pngWidth(f + '.png') > 32) grandes[f] = dataUrl(f + '.png');
  }
  const elmos = fs.existsSync(path.join(arte, 'arte', 'elmos.png')) ? dataUrl('arte/elmos.png') : null;
  const D = { cols: a.cols, files: a.files, heroes, elmos, grandes, criaturasQuadros: e.criaturasQuadros || {}, itens: e.itens, criaturas: e.criaturas, npcs: e.npcs, montarias: e.montarias, boneco: e.boneco, objetos: e.objetos, chao: e.chao, paredes: e.paredes, efeitos: e.efeitos, img: 'data:image/png;base64,' + fs.readFileSync(fp).toString('base64') };
  return `/* ilustrações: Dungeon Crawl Stone Soup tiles, domínio público (CC0) */\nglobalThis.RV = globalThis.RV || {}; RV.DCSS = ${JSON.stringify(D)};\n`;
}
module.exports = { artScript, dcssScript };
