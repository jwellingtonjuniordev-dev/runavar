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
module.exports = { artScript };
