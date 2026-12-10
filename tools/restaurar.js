// Restaura um backup do painel (/admin) ou da cópia externa: runavar-AAAA-MM-DD-HH-MM.json.gz
//   node tools/restaurar.js <arquivo.json.gz>            mostra o que tem no backup (não muda nada)
//   node tools/restaurar.js <arquivo.json.gz> --aplicar  grava personagens, contas e dados do mundo no armazenamento atual
// Desligue o servidor antes de aplicar (sudo systemctl stop runavar) e ligue depois.
// No VPS: sudo -u runavar RUNAVAR_DATA=/opt/runavar/data node /opt/runavar/app/tools/restaurar.js arquivo.json.gz --aplicar
const fs = require('fs'), path = require('path'), zlib = require('zlib');
const { createStore } = require('../server/store.js');
(async () => {
  const [file, flag] = process.argv.slice(2);
  if (!file || !fs.existsSync(file)) { console.log('Uso: node tools/restaurar.js <arquivo.json.gz> [--aplicar]'); process.exit(1); }
  const b = JSON.parse(zlib.gunzipSync(fs.readFileSync(file)).toString('utf8'));
  const meta = b.meta && !Array.isArray(b.meta) ? b.meta : {};
  console.log(`Backup de ${new Date(b.at).toLocaleString()} (versão ${b.version}, motivo: ${b.reason})`);
  console.log(`  ${b.players.length} personagens, ${b.accounts.length} contas, dados do mundo: ${Object.keys(meta).filter((k) => !/^\d+$/.test(k)).join(', ') || 'nenhum'}`);
  if (flag !== '--aplicar') { console.log('Nada foi alterado. Para gravar, repita com --aplicar (com o servidor desligado).'); return; }
  const store = createStore({ dataDir: process.env.RUNAVAR_DATA || path.join(__dirname, '..', 'data', 'players'), log: console.log });
  console.log('Gravando em:', store.kind, store.where || '');
  for (const s of b.players) await store.writeNow(s);
  for (const a of b.accounts) await store.writeAccount(a);
  for (const [k, v] of Object.entries(meta)) if (!/^\d+$/.test(k)) await store.writeMeta(k, v);
  if (store.rebuildRank) await store.rebuildRank();
  await store.close(); console.log('Restaurado. Ligue o servidor de novo.');
})().catch((e) => { console.error('Erro:', e.message); process.exit(1); });
