// Teste de carga: N jogadores conectados andando, falando e atacando ao mesmo tempo.
// Uso: node tools/carga.js [jogadores=100] [segundos=30]
const fs = require('fs'), os = require('os'), path = require('path');
const { start } = require('../server/server.js');
const N = +process.argv[2] || 100, SECS = +process.argv[3] || 30;
(async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'runavar-carga-'));
  const srv = start({ port: 0, host: '127.0.0.1', dataDir: tmp, quiet: true, config: { connectionsPerMinute: 100000, loginsPerMinute: 100000, testCommands: true } });
  const { port } = await srv.ready; const url = `ws://127.0.0.1:${port}/ws`;
  const maps = ['vila_brasa', 'campos_aurora', 'bosque_sussurrante', 'vale_ventos', 'minas_ferro', 'abismo_2', 'abismo_6', 'abismo_12', 'cripta_brasa', 'porto_salgado'];
  let bytes = 0, msgs = 0; const clients = [];
  for (let i = 0; i < N; i++) {
    const ws = new WebSocket(url); const c = { ws, ok: false };
    ws.onmessage = (e) => { bytes += e.data.length; msgs++; const m = JSON.parse(e.data); if (m.t === 'welcome') { c.ok = true; ws.send(JSON.stringify({ t: 'say', ch: 'local', text: '/nivel ' + (10 + (i % 40) * 3) })); ws.send(JSON.stringify({ t: 'say', ch: 'local', text: '/ir ' + maps[i % maps.length] })); ws.send(JSON.stringify({ t: 'secure', v: false })); if (i % 3 === 0) setTimeout(() => ws.send(JSON.stringify({ t: 'autohunt', v: true })), 1500); } };
    ws.onopen = () => ws.send(JSON.stringify({ t: 'login', name: 'Carga ' + String.fromCharCode(65 + (i % 26)) + String.fromCharCode(65 + Math.floor(i / 26) % 26) + String.fromCharCode(65 + Math.floor(i / 676)), pass: 'segredo1', create: { voc: ['guardiao', 'batedor', 'arcanista', 'ritualista'][i % 4] } }));
    clients.push(c); if (i % 20 === 19) await new Promise((r) => setTimeout(r, 50));
  }
  await new Promise((r) => setTimeout(r, 2000));
  const ticks = []; const iv = setInterval(() => ticks.push(srv.world.lastTickMs || 0), 100);
  const act = setInterval(() => { for (const c of clients) { if (!c.ok || c.ws.readyState !== 1) continue; const r = Math.random();
    if (r < 0.5) c.ws.send(JSON.stringify({ t: 'move', d: Math.floor(Math.random() * 8), s: Date.now() })); else if (r < 0.6) c.ws.send(JSON.stringify({ t: 'say', ch: 'local', text: 'sana' })); else if (r < 0.65) c.ws.send(JSON.stringify({ t: 'say', ch: 'world', text: 'olá mundo' }));
    else if (r < 0.75) { const p = [...srv.world.players.values()]; const t = p[Math.floor(Math.random() * p.length)]; c.ws.send(JSON.stringify({ t: 'attack', id: t.id })); } } }, 250);
  const b0 = bytes; const t0 = Date.now(); await new Promise((r) => setTimeout(r, SECS * 1000)); clearInterval(act); clearInterval(iv);
  const dt = (Date.now() - t0) / 1000; ticks.sort((a, b) => a - b);
  const online = clients.filter((c) => c.ok && c.ws.readyState === 1).length;
  console.log(JSON.stringify({ jogadores: N, conectados: online, segundos: SECS, tickMedioMs: +(ticks.reduce((a, b) => a + b, 0) / ticks.length).toFixed(2), tickP99Ms: ticks[Math.floor(ticks.length * 0.99)], tickMaxMs: ticks[ticks.length - 1],
    kbPorSegundoPorJogador: +((bytes - b0) / dt / 1024 / online).toFixed(1), memoriaMB: Math.round(process.memoryUsage().rss / 1048576), mortesPvP: [...srv.world.players.values()].reduce((a, p) => a + p.pvpKills, 0) }, null, 1));
  for (const c of clients) c.ws.close(); await srv.close(); fs.rmSync(tmp, { recursive: true, force: true }); process.exit(0);
})();
