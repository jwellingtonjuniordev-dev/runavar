// Servidor usando o Upstash (simulado localmente) para guardar os personagens
const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('http');

// Upstash falso: implementa o endpoint /pipeline com GET, SET, HSET, HGETALL e PING
function fakeUpstash(token) {
  const kv = new Map(), hashes = new Map(); let commands = 0;
  const srv = http.createServer((req, res) => {
    if (req.headers.authorization !== 'Bearer ' + token) { res.writeHead(401); return res.end('{"error":"unauthorized"}'); }
    let body = ''; req.on('data', (c) => (body += c)); req.on('end', () => {
      const out = JSON.parse(body).map(([cmd, ...a]) => { commands++;
        switch (cmd) { case 'PING': return { result: 'PONG' }; case 'GET': return { result: kv.has(a[0]) ? kv.get(a[0]) : null }; case 'SET': kv.set(a[0], a[1]); return { result: 'OK' };
          case 'HSET': { const h = hashes.get(a[0]) || new Map(); h.set(a[1], a[2]); hashes.set(a[0], h); return { result: 1 }; } case 'HGETALL': return { result: [...(hashes.get(a[0]) || new Map())].flat() };
          default: return { error: 'ERR unknown command ' + cmd }; } });
      res.writeHead(200, { 'content-type': 'application/json' }); res.end(JSON.stringify(out)); });
  });
  return new Promise((r) => srv.listen(0, '127.0.0.1', () => r({ srv, kv, url: `http://127.0.0.1:${srv.address().port}`, count: () => commands })));
}

test('personagens ficam no Upstash e sobrevivem a reinícios sem disco', async () => {
  const up = await fakeUpstash('segredo-token');
  process.env.UPSTASH_REDIS_REST_URL = up.url; process.env.UPSTASH_REDIS_REST_TOKEN = 'segredo-token';
  delete require.cache[require.resolve('../server/server.js')]; const { start } = require('../server/server.js');
  const boot = async () => { const s = start({ port: 0, host: '127.0.0.1', dataDir: '/nao/deve/ser/usado', quiet: true, config: { testCommands: false, registerPerHour: 50 } }); const { port } = await s.ready; return { s, base: `http://127.0.0.1:${port}`, ws: `ws://127.0.0.1:${port}/ws` }; };
  try {
    let { s, base, ws } = await boot();
    assert.equal(s.store.kind, 'upstash');
    let r = await fetch(base + '/api/register', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ name: 'Nuvem', email: 'nuvem@example.org', pass: 'segredo1', voc: 'batedor' }) });
    assert.equal(r.status, 201); assert.ok(up.kv.has('rv:p:nuvem'));
    r = await fetch(base + '/api/register', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ name: 'NUVEM', pass: 'segredo1' }) }); assert.equal(r.status, 400);
    const c = new WebSocket(ws); const msgs = []; c.onmessage = (e) => msgs.push(JSON.parse(e.data)); await new Promise((ok) => (c.onopen = ok));
    c.send(JSON.stringify({ t: 'login', name: 'Nuvem', pass: 'segredo1' })); for (let i = 0; i < 50 && !msgs.some((m) => m.t === 'welcome'); i++) await new Promise((ok) => setTimeout(ok, 40));
    const p = s.world.findOnline('Nuvem'); s.world.gainExp(p, 9000); p.gold = 1234; const lvl = p.level; c.close(); await new Promise((ok) => setTimeout(ok, 300));
    await s.close();
    ({ s, base, ws } = await boot());
    const saved = await s.store.load('nuvem'); assert.equal(saved.level, lvl); assert.equal(saved.gold, 1234);
    const rank = await (await fetch(base + '/api/ranking')).json(); assert.equal(rank.top[0].name, 'Nuvem');
    assert.ok(up.count() < 40, `comandos gastos: ${up.count()}`);
    await s.close();
  } finally { delete process.env.UPSTASH_REDIS_REST_URL; delete process.env.UPSTASH_REDIS_REST_TOKEN; up.srv.close(); }
});
