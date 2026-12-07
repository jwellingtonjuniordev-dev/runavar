// Backup e migração dos personagens entre o disco e o Upstash.
//   node tools/backup.js exportar [pasta]   copia todos os personagens do armazenamento atual para uma pasta (padrão: backup-AAAA-MM-DD)
//   node tools/backup.js importar <pasta>   envia todos os .json de uma pasta para o armazenamento atual
// O "armazenamento atual" é o Upstash se UPSTASH_REDIS_REST_URL e UPSTASH_REDIS_REST_TOKEN estiverem definidos; senão, a pasta RUNAVAR_DATA (ou data/players).
const fs = require('fs'), path = require('path');
const { createStore, fileStore } = require('../server/store.js');
(async () => {
  const [cmd, dir] = process.argv.slice(2);
  const store = createStore({ dataDir: process.env.RUNAVAR_DATA || path.join(__dirname, '..', 'data', 'players'), log: console.log });
  console.log('Armazenamento atual:', store.kind, store.where);
  if (cmd === 'exportar') {
    const out = dir || 'backup-' + new Date().toISOString().slice(0, 10); const dest = fileStore(out); let n = 0;
    for (const c of await store.list()) { const s = await store.load(c.name); if (s) { await dest.write(s); n++; } }
    console.log(`${n} personagens copiados para ${path.resolve(out)}`);
  } else if (cmd === 'importar' && dir) {
    const src = fileStore(dir); let n = 0;
    for (const c of await src.list()) { const s = await src.load(c.name); if (s) { await store.writeNow(s); n++; } }
    console.log(`${n} personagens enviados de ${path.resolve(dir)} para ${store.kind}`);
  } else { console.log('Uso: node tools/backup.js exportar [pasta] | importar <pasta>'); process.exit(1); }
  await store.close(); process.exit(0);
})().catch((e) => { console.error('Falhou:', e.message); process.exit(1); });
