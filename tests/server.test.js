// Testes de integração do servidor: HTTP, cadastro, WebSocket, segurança e persistência
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs'), os = require('os'), path = require('path'), net = require('net'), crypto = require('crypto');
const { start } = require('../server/server.js');

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'runavar-test-'));
let srv, base, wsUrl;
const cfg = { testCommands: false, registerPerHour: 50, connectionsPerMinute: 500, adminToken: 'token-de-teste-123', backups: false, backupDir: path.join(tmp, 'bk') };
test.before(async () => { srv = start({ port: 0, host: '127.0.0.1', dataDir: tmp, quiet: true, config: cfg }); const { port } = await srv.ready; base = `http://127.0.0.1:${port}`; wsUrl = `ws://127.0.0.1:${port}/ws`; });
test.after(async () => { await srv.close(); fs.rmSync(tmp, { recursive: true, force: true }); });

const post = (p, body) => fetch(base + p, { method: 'POST', headers: { 'content-type': 'application/json' }, body: typeof body === 'string' ? body : JSON.stringify(body) });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
function client() {
  return new Promise((resolve, reject) => { const ws = new WebSocket(wsUrl); const c = { ws, msgs: [], wait(pred, ms = 3000) { return new Promise((res, rej) => { const t0 = Date.now(); const iv = setInterval(() => { const m = c.msgs.find(pred); if (m) { clearInterval(iv); res(m); } else if (Date.now() - t0 > ms) { clearInterval(iv); rej(new Error('tempo esgotado')); } }, 20); }); }, send(o) { ws.send(JSON.stringify(o)); } };
    ws.onmessage = (e) => c.msgs.push(JSON.parse(e.data)); ws.onopen = () => resolve(c); ws.onerror = reject; ws.onclose = () => (c.closed = true); });
}

test('páginas: site, jogo, core.js, status, health e 404', async () => {
  const site = await (await fetch(base + '/')).text(); assert.match(site, /Crie seu Marcado/);
  const game = await (await fetch(base + '/jogar')).text(); assert.match(game, /RV_ONLINE=true/);
  const core = await fetch(base + '/core.js'); assert.equal(core.status, 200); assert.match(await core.text(), /RV.SP/);
  const v = /\/core\.js\?v=([0-9a-f]+)/.exec(site); assert.ok(v, 'site usa core.js versionado'); const cv = await fetch(base + '/core.js?v=' + v[1]); assert.match(cv.headers.get('cache-control'), /immutable/); assert.equal(core.headers.get('cache-control'), 'no-cache');
  const st = await (await fetch(base + '/status')).json(); assert.equal(st.ok, true); assert.ok(st.maps >= 25);
  assert.equal((await fetch(base + '/health')).status, 200); assert.equal((await fetch(base + '/nada')).status, 404);
  assert.equal((await fetch(base + '/')).headers.get('x-content-type-options'), 'nosniff');
});

test('cadastro: válido, duplicado, nome ruim, senha curta, robô e corpo gigante', async () => {
  let r = await post('/api/register', { name: 'Aurelia', pass: 'segredo1', voc: 'ritualista', outfit: { head: '#ff0000', body: '#00ff00', legs: '#0000ff', feet: '#000000' } }); assert.equal(r.status, 201);
  r = await post('/api/register', { name: 'aurelia', pass: 'segredo1' }); assert.equal(r.status, 400, 'duplicado (maiúsculas não importam)');
  r = await post('/api/register', { name: 'A1', pass: 'segredo1' }); assert.equal(r.status, 400);
  r = await post('/api/register', { name: '<script>', pass: 'segredo1' }); assert.equal(r.status, 400);
  r = await post('/api/register', { name: 'Bruno', pass: '123' }); assert.equal(r.status, 400);
  r = await post('/api/register', { name: 'Robo', pass: 'segredo1', website: 'http://spam' }); assert.equal(r.status, 400);
  r = await post('/api/register', 'não é json'); assert.equal(r.status, 400);
  r = await post('/api/register', { name: 'Gigante', pass: 'x'.repeat(10000) }).catch(() => ({ status: 0 })); assert.notEqual(r.status, 201);
  r = await post('/api/register', { name: 'Vocacao Falsa', pass: 'segredo1', voc: 'constructor', outfit: { head: 'javascript:alert(1)' } }); assert.equal(r.status, 201);
  const saved = JSON.parse(fs.readFileSync(path.join(tmp, encodeURIComponent('vocacao falsa') + '.json'), 'utf8')); assert.equal(saved.voc, 'guardiao'); assert.equal(saved.outfit.head, '#5a5a5a'); assert.ok(!saved.pass.includes('segredo'));
  const chk = await (await fetch(base + '/api/check-name?name=Aurelia')).json(); assert.equal(chk.free, false);
});

test('ranking lista os cadastrados sem expor senha', async () => {
  const r = await (await fetch(base + '/api/ranking')).json(); assert.ok(r.top.some((c) => c.name === 'Aurelia')); assert.ok(!JSON.stringify(r).includes('salt'));
});

test('WebSocket: senha errada, login, movimento e login duplicado', async () => {
  const a = await client(); a.send({ t: 'login', name: 'Aurelia', pass: 'errada' }); await a.wait((m) => m.t === 'loginErr' && /Senha/.test(m.msg));
  a.send({ t: 'login', name: 'Aurelia', pass: 'segredo1' }); const w = await a.wait((m) => m.t === 'welcome'); assert.equal(w.name, 'Aurelia');
  await a.wait((m) => m.t === 's'); a.send({ t: 'say', ch: 'local', text: 'oi pessoal' }); await a.wait((m) => m.t === 'msg' && m.text === 'oi pessoal');
  const b = await client(); b.send({ t: 'login', name: 'Aurelia', pass: 'segredo1' }); await b.wait((m) => m.t === 'welcome');
  await a.wait((m) => m.t === 'outro'); await sleep(100); assert.ok(a.closed, 'a janela antiga cede o lugar'); const p = srv.world.findOnline('Aurelia'); assert.ok(p.send, 'o fechamento da antiga não derruba a nova');
  b.send({ t: 'logout' }); await b.wait((m) => m.t === 'bye'); b.ws.close(); await sleep(100);
});

test('2.4: telefone sai da tela, volta com o passe e sem senha; passe falso ou usado após "Sair" não entra', async () => {
  const a = await client(); a.send({ t: 'login', name: 'Aurelia', pass: 'segredo1' }); const { k } = await a.wait((m) => m.t === 'passe'); const p = srv.world.findOnline('Aurelia');
  a.send({ t: 'fundo' }); await sleep(100); assert.ok(p.bg); assert.equal(p.send, null); a.msgs.length = 0; a.send({ t: 'move', d: 1, s: 1 }); a.send({ t: 'frente' }); await a.wait((m) => m.t === 'welcome' && m.volta); assert.equal(p.bg, null);
  a.send({ t: 'fundo' }); a.ws.close(); await sleep(150); assert.ok(p.bg, 'segue no mundo');
  const f = await client(); f.send({ t: 'volta', k: 'falso' }); await f.wait((m) => m.t === 'voltaErr'); f.ws.close();
  const b = await client(); b.send({ t: 'volta', k }); const w = await b.wait((m) => m.t === 'welcome'); assert.equal(w.name, 'Aurelia'); assert.equal((await b.wait((m) => m.t === 'passe')).k, undefined, 'segue o mesmo passe');
  // terminou enquanto a conexão congelada continuava aberta: o servidor avisa e o passe entra de novo
  b.send({ t: 'fundo' }); await sleep(80); srv.world.saiDoFundo(p, 'tempo'); b.msgs.length = 0; b.send({ t: 'frente' }); await b.wait((m) => m.t === 'fora'); b.send({ t: 'volta', k }); await b.wait((m) => m.t === 'welcome');
  b.msgs.length = 0; b.send({ t: 'logout' }); await b.wait((m) => m.t === 'bye'); b.ws.close(); const c = await client(); c.send({ t: 'volta', k }); await c.wait((m) => m.t === 'voltaErr'); c.ws.close(); await sleep(100);
});

test('WebSocket: criação pelo jogo e mensagens malformadas não derrubam a conexão', async () => {
  const c = await client(); c.send({ t: 'login', name: 'Caio', pass: 'segredo2', create: { voc: 'batedor', outfit: {} } }); await c.wait((m) => m.t === 'welcome');
  for (const bad of ['{', '[]', 'null', '42', JSON.stringify({ t: 'move', d: 'x' }), JSON.stringify({ t: '__proto__' }), JSON.stringify({ t: 'login', name: 'Outro', pass: 'x' })]) c.ws.send(bad);
  for (let i = 0; i < 300; i++) c.send({ t: 'turn', d: i % 4 }); // acima do limite por segundo
  await sleep(300); c.msgs.length = 0; c.send({ t: 'say', ch: 'local', text: 'ainda vivo' }); await sleep(1100); c.send({ t: 'say', ch: 'local', text: 'ainda vivo' }); await c.wait((m) => m.text === 'ainda vivo'); assert.ok(!c.closed);
  c.ws.close(); await sleep(150);
});

function rawSocket() { return new Promise((resolve) => { const s = net.connect(srv.server.address().port, '127.0.0.1', () => { const key = crypto.randomBytes(16).toString('base64'); s.write(`GET /ws HTTP/1.1\r\nHost: x\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Key: ${key}\r\nSec-WebSocket-Version: 13\r\n\r\n`); s.once('data', () => resolve(s)); }); }); }
test('frames inválidos (sem máscara ou gigantes) fecham a conexão', async () => {
  const s1 = await rawSocket(); const closed1 = new Promise((r) => s1.on('close', r)); s1.write(Buffer.from([0x81, 0x05, 0x68, 0x65, 0x6c, 0x6c, 0x6f])); await closed1;
  const s2 = await rawSocket(); const closed2 = new Promise((r) => s2.on('close', r)); const h = Buffer.alloc(14); h[0] = 0x81; h[1] = 0x80 | 127; h.writeBigUInt64BE(10n ** 12n, 2); s2.write(h); await closed2;
  assert.equal((await fetch(base + '/health')).status, 200, 'servidor continua de pé');
});

test('persistência: progresso sobrevive a reinício do servidor', async () => {
  const c = await client(); c.send({ t: 'login', name: 'Caio', pass: 'segredo2' }); await c.wait((m) => m.t === 'welcome');
  const p = srv.world.findOnline('Caio'); srv.world.gainExp(p, 5000); p.gold = 4242; const lvl = p.level; await sleep(150); c.ws.close(); await sleep(250);
  await srv.close(); srv = start({ port: 0, host: '127.0.0.1', dataDir: tmp, quiet: true, config: cfg }); const { port } = await srv.ready; base = `http://127.0.0.1:${port}`; wsUrl = `ws://127.0.0.1:${port}/ws`;
  const d = await client(); d.send({ t: 'login', name: 'Caio', pass: 'segredo2' }); await d.wait((m) => m.t === 'welcome'); const q = srv.world.findOnline('Caio'); assert.equal(q.level, lvl); assert.equal(q.gold, 4242); d.ws.close(); await sleep(100);
});

test('limite de cadastros por IP', async () => {
  await srv.close(); srv = start({ port: 0, host: '127.0.0.1', dataDir: tmp, quiet: true, config: Object.assign({}, cfg, { registerPerHour: 2 }) }); const { port } = await srv.ready; base = `http://127.0.0.1:${port}`; wsUrl = `ws://127.0.0.1:${port}/ws`;
  const codes = []; for (const n of ['Limite Um', 'Limite Dois', 'Limite Tres']) codes.push((await post('/api/register', { name: n, pass: 'segredo1' })).status);
  assert.deepEqual(codes, [201, 201, 429]);
});

test('downloads: arquivo local é entregue direto; plataforma inválida dá 404', async () => {
  const dir = path.join(tmp, '..', 'downloads'); fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'Runavar-linux-x86_64.AppImage'), 'APPIMAGE');
  try {
    const r = await fetch(base + '/download/linux'); assert.equal(r.status, 200); assert.match(r.headers.get('content-disposition'), /attachment/); assert.equal(await r.text(), 'APPIMAGE');
    assert.equal((await fetch(base + '/download/__proto__')).status, 404);
    const d = await (await fetch(base + '/api/downloads')).json(); assert.equal(d.files.linux.from, 'local');
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test('cadastro: personagem feminino é salvo; valor inválido vira masculino', async () => {
  globalThis.RV.CONFIG.registerPerHour = 1000;
  let r = await post('/api/register', { name: 'Guerreira', pass: 'segredo1', voc: 'guardiao', outfit: { head: '#aa0000', body: '#00aa00', legs: '#0000aa', feet: '#111111', sex: 'f' } }); assert.equal(r.status, 201);
  r = await post('/api/register', { name: 'Neutro', pass: 'segredo1', voc: 'batedor', outfit: { head: '#aa0000', body: '#00aa00', legs: '#0000aa', feet: '#111111', sex: '<x>' } }); assert.equal(r.status, 201);
  assert.equal((await srv.store.load('Guerreira')).outfit.sex, 'f'); assert.equal((await srv.store.load('Neutro')).outfit.sex, 'm');
  assert.equal(RV_look('guardiao', { head: '#1', body: '#2', legs: '#3', feet: '#4', sex: 'f' }), 'p:guardiao:#1,#2,#3,#4,f');
});
const RV_look = (v, o) => globalThis.RV.lookOf(v, o);

test('contas: vários personagens por conta, escolha na lista, volta após sair e migração de personagem antigo', async () => {
  // cria a conta pelo jogo, depois dois personagens nela
  const a = await client(); a.send({ t: 'login', acc: 'Familia Brasa', pass: 'segredo9', newAcc: 1 });
  let ch = await a.wait((m) => m.t === 'chars'); assert.equal(ch.list.length, 0); assert.equal(ch.max, 5); assert.ok(ch.token);
  a.send({ t: 'newchar', name: 'Irma Mais Velha', voc: 'ritualista', outfit: { sex: 'f' } }); await a.wait((m) => m.t === 'welcome' && m.name === 'Irma Mais Velha');
  const acct = await a.wait((m) => m.t === 'acct'); a.send({ t: 'logout' }); await a.wait((m) => m.t === 'bye');
  // site: segundo personagem na mesma conta (senha certa) e tentativa com senha errada
  let r = await post('/api/register', { acc: 'Familia Brasa', name: 'Irmao Caçula', pass: 'segredo9', voc: 'batedor' }); assert.equal(r.status, 201); assert.equal((await r.json()).acc, 'Familia Brasa');
  r = await post('/api/register', { acc: 'Familia Brasa', name: 'Intruso', pass: 'errada99' }); assert.equal(r.status, 400);
  // volta à lista com a ficha (sem senha) e escolhe o segundo personagem
  const b = await client(); b.send({ t: 'login', acc: 'familia brasa', token: acct.token }); ch = await b.wait((m) => m.t === 'chars');
  assert.deepEqual(ch.list.map((c) => c.name).sort(), ['Irma Mais Velha', 'Irmao Caçula']);
  b.send({ t: 'play', name: 'Aurelia' }); await b.wait((m) => m.t === 'loginErr' && /não é desta conta/.test(m.msg));
  b.send({ t: 'play', name: 'irmao caçula' }); const w = await b.wait((m) => m.t === 'welcome'); assert.equal(w.name, 'Irmao Caçula');
  b.ws.close();
  const c = await client(); c.send({ t: 'login', acc: 'Familia Brasa', token: 'ficha-falsa' }); await c.wait((m) => m.t === 'loginErr' && m.expired);
  c.send({ t: 'login', acc: 'Familia Brasa', pass: 'errada' }); await c.wait((m) => m.t === 'loginErr' && /Senha/.test(m.msg));
  c.send({ t: 'newchar', name: 'Sem Conta', voc: 'batedor' }); await c.wait((m) => m.t === 'loginErr' && /conta primeiro/.test(m.msg)); c.ws.close();
  // personagem antigo (sem conta) vira conta ao entrar com o nome dele
  const salt = 'abc123'; const old = Object.assign(require('../shared/engine.js') && globalThis.RV.newCharacter('Veterano', 'guardiao', {}), { salt, pass: crypto.scryptSync('antiga12', salt, 32).toString('hex') });
  fs.writeFileSync(path.join(tmp, 'veterano.json'), JSON.stringify(old));
  const d = await client(); d.send({ t: 'login', acc: 'Veterano', pass: 'antiga12' }); ch = await d.wait((m) => m.t === 'chars'); assert.deepEqual(ch.list.map((x) => x.name), ['Veterano']);
  const conta = JSON.parse(fs.readFileSync(path.join(tmp, 'contas', 'veterano.json'), 'utf8')); assert.deepEqual(conta.chars, ['Veterano']); assert.ok(!JSON.stringify(conta).includes('antiga12'));
  d.send({ t: 'newchar', name: 'Veterana Nova', voc: 'batedor' }); await d.wait((m) => m.t === 'welcome' && m.name === 'Veterana Nova'); d.ws.close();
  // o jeito antigo (nome + senha do personagem) continua funcionando para personagens de conta
  const e = await client(); e.send({ t: 'login', name: 'Irma Mais Velha', pass: 'segredo9' }); await e.wait((m) => m.t === 'welcome'); e.ws.close();
  // limite de personagens por conta
  const f = await client(); f.send({ t: 'login', acc: 'Familia Brasa', pass: 'segredo9' }); await f.wait((m) => m.t === 'chars');
  for (const n of ['Terceiro Filho', 'Quarta Filha', 'Quinto Filho']) { f.msgs.length = 0; f.send({ t: 'newchar', name: n, voc: 'batedor' }); await f.wait((m) => m.t === 'welcome'); f.send({ t: 'logout' }); await f.wait((m) => m.t === 'bye'); }
  f.msgs.length = 0; f.send({ t: 'newchar', name: 'Sexto Filho', voc: 'batedor' }); await f.wait((m) => m.t === 'loginErr' && /máximo/.test(m.msg)); f.ws.close();
  await sleep(200);
});


test('1.79: a opinião do jogador chega ao painel, é respondida e apagada', async () => {
  const H = { 'x-admin-token': 'token-de-teste-123', 'content-type': 'application/json' }, post = (b) => fetch(base + '/api/admin/opiniao', { method: 'POST', headers: H, body: JSON.stringify(b) });
  assert.equal((await fetch(base + '/api/admin/opinioes')).status, 401, 'só com o token');
  const M = (srv.world.meta = srv.world.meta || {}); M.opinioes = [{ id: 9001, at: Date.now(), by: 'Alguem', lv: 5, voc: 'batedor', map: 'vila_brasa', tipo: 'melhoria', txt: 'Mais lobos no bosque.' }];
  let d = await (await fetch(base + '/api/admin/opinioes', { headers: H })).json(); assert.equal(d.opinioes[0].txt, 'Mais lobos no bosque.'); assert.ok(d.tipos.melhoria);
  assert.equal((await post({ id: 9001, resp: 'Boa ideia!' })).status, 200); assert.equal(M.opinioes[0].resp, 'Boa ideia!'); assert.equal(M.opinioes[0].lida, 1);
  assert.equal((await post({ id: 1 })).status, 404); assert.equal((await post({ id: 9001, apagar: 1 })).status, 200); assert.equal(M.opinioes.length, 0);
});
test('1.17: painel de administração, backup, ranking, nível e banimento', async () => {
  const H = { 'x-admin-token': 'token-de-teste-123', 'content-type': 'application/json' };
  let r = await fetch(base + '/api/admin/estado'); assert.equal(r.status, 401, 'sem token não entra');
  r = await fetch(base + '/admin'); assert.equal(r.status, 200); assert.match(await r.text(), /administração/);
  const a = await client(); a.send({ t: 'login', acc: 'Conta Admin Teste', pass: 'segredo9', newAcc: 1 }); await a.wait((m) => m.t === 'chars');
  a.send({ t: 'newchar', name: 'Alvo Do Painel', voc: 'batedor' }); await a.wait((m) => m.t === 'welcome');
  r = await fetch(base + '/api/admin/estado', { headers: H }); const st = await r.json(); assert.ok(st.online.some((p) => p.name === 'Alvo Do Painel' && p.z === 0));
  r = await fetch(base + '/api/admin/nivel', { method: 'POST', headers: H, body: JSON.stringify({ name: 'Alvo Do Painel', level: 33 }) }); assert.equal(r.status, 200);
  await a.wait((m) => m.t === 's' && m.m && m.m.lv === 33);
  r = await fetch(base + '/api/admin/aviso', { method: 'POST', headers: H, body: JSON.stringify({ text: 'Manutenção às 22h' }) }); await a.wait((m) => m.t === 'msg' && /Manutenção/.test(m.text));
  r = await fetch(base + '/api/admin/backup', { method: 'POST', headers: H, body: '{}' }); const bk = await r.json(); assert.ok(bk.file && bk.players >= 1 && bk.accounts >= 1, JSON.stringify(bk));
  r = await fetch(base + '/api/admin/baixar?f=' + bk.file, { headers: H }); const gz = Buffer.from(await r.arrayBuffer()); const dump = JSON.parse(require('zlib').gunzipSync(gz)); assert.ok(dump.players.some((p) => p.name === 'Alvo Do Painel'));
  r = await fetch(base + '/api/admin/ranking', { method: 'POST', headers: H, body: '{}' }); assert.ok((await r.json()).total >= 1);
  r = await fetch(base + '/api/admin/banir', { method: 'POST', headers: H, body: JSON.stringify({ name: 'Alvo Do Painel' }) }); assert.equal(r.status, 200); await a.wait((m) => m.t === 'bye');
  const b = await client(); b.send({ t: 'login', acc: 'Conta Admin Teste', pass: 'segredo9' }); await b.wait((m) => m.t === 'chars'); b.send({ t: 'play', name: 'Alvo Do Painel' }); await b.wait((m) => m.t === 'loginErr' && /banido/.test(m.msg)); b.ws.close();
  r = await fetch(base + '/api/admin/desbanir', { method: 'POST', headers: H, body: JSON.stringify({ name: 'Alvo Do Painel' }) }); assert.equal((await r.json()).bans.names.length, 0);
});

test('1.20: e-mail da conta e recuperação de senha por link de uso único', async () => {
  const mails = []; const tmp2 = fs.mkdtempSync(path.join(os.tmpdir(), 'runavar-mail-'));
  const s2 = start({ port: 0, host: '127.0.0.1', dataDir: tmp2, quiet: true, config: { ...cfg, publicUrl: 'https://runavar.example.com' }, sendMail: async (to, subject, html, text) => mails.push({ to, subject, text }) });
  const { port } = await s2.ready; const b2 = `http://127.0.0.1:${port}`; const post2 = (p, body) => fetch(b2 + p, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  try {
    const conn = () => new Promise((res, rej) => { const ws = new WebSocket(`ws://127.0.0.1:${port}/ws`); const c = { ws, msgs: [], send: (o) => ws.send(JSON.stringify(o)), wait: (pred, ms = 3000) => new Promise((ok, no) => { const t0 = Date.now(); const iv = setInterval(() => { const m = c.msgs.find(pred); if (m) { clearInterval(iv); ok(m); } else if (Date.now() - t0 > ms) { clearInterval(iv); no(new Error('tempo esgotado')); } }, 10); }) }; ws.onmessage = (e) => c.msgs.push(JSON.parse(e.data)); ws.onopen = () => res(c); ws.onerror = rej; });
    const a = await conn(); a.send({ t: 'login', acc: 'Esquecido', pass: 'antiga123', newAcc: 1, email: 'Jogador@Exemplo.com' }); await a.wait((m) => m.t === 'chars');
    a.send({ t: 'newchar', name: 'Memoria Fraca', voc: 'guardiao' }); await a.wait((m) => m.t === 'welcome');
    a.send({ t: 'email', email: 'nao-e-email' }); assert.equal((await a.wait((m) => m.t === 'email')).ok, false);
    const confirmation = (mail) => Object.fromEntries(new URLSearchParams(new URL(/https:\/\/[^\s]+/.exec(mail.text)[0]).hash.slice(1)));
    const untilMail = async (count) => { for (let i = 0; mails.length < count && i < 100; i++) await sleep(20); assert.equal(mails.length, count); };
    await untilMail(1);
    assert.equal(mails[0].to, 'jogador@exemplo.com');
    assert.equal((await s2.store.loadAccount('Esquecido')).email, undefined);
    const page = await fetch(b2 + '/confirmar-email');
    assert.equal(page.headers.get('cache-control'), 'no-store');
    assert.match(await page.text(), /Confirmar e-mail de recuperação/);
    const previous = confirmation(mails[0]);
    const forgot = await post2('/api/recuperar', { acc: 'Esquecido' });
    assert.equal(forgot.status, 200);
    await sleep(80);
    assert.equal(mails.length, 1, 'e-mail pendente não recebe link de recuperação');
    a.msgs.length = 0;
    a.send({ t: 'email', resend: true });
    const em = await a.wait((m) => m.t === 'email');
    assert.equal(em.verified, false);
    assert.match(em.pending, /^j\*+@exemplo\.com$/);
    await untilMail(2);
    const current = confirmation(mails[1]);
    assert.equal((await post2('/api/confirmar-email', { acc: previous.c, t: previous.t })).status, 400);
    const replies = await Promise.all([1, 2].map(() => post2('/api/confirmar-email', { acc: current.c, t: current.t })));
    assert.deepEqual(replies.map((r) => r.status).sort(), [200, 400]);
    a.msgs.length = 0;
    a.send({ t: 'emailStatus' });
    assert.equal((await a.wait((m) => m.t === 'email')).verified, true);
    a.ws.close();
    const publicPage = await (await fetch(b2 + '/recuperar')).text(); assert.match(publicPage, /Recuperar a senha/);
    let r = await post2('/api/recuperar', { acc: 'Ninguem Aqui' }); assert.equal(r.status, 200);
    assert.deepEqual(await r.json(), await forgot.json(), 'resposta igual para conta inexistente');
    r = await post2('/api/recuperar', { acc: 'Esquecido' }); assert.equal(r.status, 200);
    await untilMail(3);
    assert.equal(mails[2].to, 'jogador@exemplo.com');
    const link = /\/recuperar\?c=([^&\s]+)&t=([\w-]+)/.exec(mails[2].text); assert.ok(link, 'e-mail traz o link');
    r = await post2('/api/redefinir', { acc: 'Esquecido', t: 'x'.repeat(32), pass: 'nova12345' }); assert.equal(r.status, 400, 'token errado');
    r = await post2('/api/redefinir', { acc: decodeURIComponent(link[1]), t: link[2], pass: 'nova12345' }); assert.equal(r.status, 200);
    r = await post2('/api/redefinir', { acc: 'Esquecido', t: link[2], pass: 'outra12345' }); assert.equal(r.status, 400, 'link só vale uma vez');
    const legacy = await post2('/api/register', { name: 'Pessoa Antiga', pass: 'segredo9' });
    assert.equal(legacy.status, 201);
    const savedLegacy = await s2.store.loadAccount('Pessoa Antiga');
    savedLegacy.email = 'antiga@example.org';
    await s2.store.writeAccount(savedLegacy);
    await post2('/api/recuperar', { acc: savedLegacy.acc });
    await sleep(80);
    assert.equal(mails.length, 3, 'endereço legado ainda precisa de confirmação');
    const registered = await post2('/api/register', { name: 'Pessoa Nova', pass: 'segredo9', email: 'nova@example.org' });
    assert.equal(registered.status, 201);
    await untilMail(4);
    assert.equal(mails[3].to, 'nova@example.org');
    const expired = await s2.store.loadAccount('Pessoa Nova');
    expired.emailConfirm.exp = Date.now() - 1;
    await s2.store.writeAccount(expired);
    const expiredLink = confirmation(mails[3]);
    assert.equal((await post2('/api/confirmar-email', { acc: expiredLink.c, t: expiredLink.t })).status, 400);
    assert.equal((await post2('/api/register', { name: 'Email Ruim', pass: 'segredo9', email: 'invalido' })).status, 400);
    const b = await conn(); b.send({ t: 'login', acc: 'Esquecido', pass: 'antiga123' }); assert.match((await b.wait((m) => m.t === 'loginErr')).msg, /incorreta/);
    const c = await conn(); c.send({ t: 'login', acc: 'Esquecido', pass: 'nova12345' }); await c.wait((m) => m.t === 'chars'); b.ws.close(); c.ws.close();
  } finally { await s2.close(); fs.rmSync(tmp2, { recursive: true, force: true }); }
});

test('1.20: lista de mundos e status com o nome do mundo', async () => {
  const w = await (await fetch(base + '/api/mundos')).json(); assert.ok(w.atual); assert.ok(Array.isArray(w.mundos));
  const st = await (await fetch(base + '/status')).json(); assert.equal(st.world, w.atual);
});

test('1.21: notificações Web Push cifradas (RFC 8291) e assinadas (VAPID)', async () => {
  const sent = []; const tmp3 = fs.mkdtempSync(path.join(os.tmpdir(), 'runavar-push-'));
  const s3 = start({ port: 0, host: '127.0.0.1', dataDir: tmp3, quiet: true, config: cfg, pushFetch: async (url, o) => { sent.push({ url, o }); return { status: 201 }; } });
  const { port } = await s3.ready;
  try {
    const ws = new WebSocket(`ws://127.0.0.1:${port}/ws`); const msgs = []; ws.onmessage = (e) => msgs.push(JSON.parse(e.data)); await new Promise((r) => (ws.onopen = r));
    const wait = (pred) => new Promise((ok, no) => { const t0 = Date.now(); const iv = setInterval(() => { const m = msgs.find(pred); if (m) { clearInterval(iv); ok(m); } else if (Date.now() - t0 > 3000) { clearInterval(iv); no(new Error('tempo esgotado')); } }, 10); });
    ws.send(JSON.stringify({ t: 'login', acc: 'Avisado', pass: 'segredo9', newAcc: 1 })); await wait((m) => m.t === 'chars');
    ws.send(JSON.stringify({ t: 'newchar', name: 'Sempre Avisado', voc: 'batedor' })); const acct = await wait((m) => m.t === 'acct' && m.vapid); assert.equal(Buffer.from(acct.vapid, 'base64url').length, 65);
    const ua = crypto.createECDH('prime256v1'); ua.generateKeys(); const auth = crypto.randomBytes(16);
    ws.send(JSON.stringify({ t: 'push', sub: { endpoint: 'https://push.exemplo.com/abc', keys: { p256dh: ua.getPublicKey().toString('base64url'), auth: auth.toString('base64url') } }, lang: 'en' }));
    assert.equal((await wait((m) => m.t === 'push')).ok, true);
    ws.close(); await sleep(150);
    s3.world.onNotify('event', {}); await sleep(200);
    assert.equal(sent.length, 1); const { url, o } = sent[0]; assert.equal(url, 'https://push.exemplo.com/abc'); assert.equal(o.headers['Content-Encoding'], 'aes128gcm');
    // assinatura VAPID confere com a chave pública
    const [, jwt, k] = /^vapid t=([^,]+), k=(.+)$/.exec(o.headers.Authorization); const [h, p, sig] = jwt.split('.'); assert.equal(k, acct.vapid);
    const pub = Buffer.from(k, 'base64url'); const key = crypto.createPublicKey({ key: { kty: 'EC', crv: 'P-256', x: pub.subarray(1, 33).toString('base64url'), y: pub.subarray(33).toString('base64url') }, format: 'jwk' });
    assert.ok(crypto.verify('sha256', Buffer.from(h + '.' + p), { key, dsaEncoding: 'ieee-p1363' }, Buffer.from(sig, 'base64url'))); assert.equal(JSON.parse(Buffer.from(p, 'base64url')).aud, 'https://push.exemplo.com');
    // o navegador consegue decifrar
    const body = o.body; const salt = body.subarray(0, 16), as = body.subarray(21, 86), ct = body.subarray(86);
    const hm = (kk, d) => crypto.createHmac('sha256', kk).update(d).digest(); const secret = ua.computeSecret(as);
    const ikm = hm(hm(auth, secret), Buffer.concat([Buffer.from('WebPush: info\0'), ua.getPublicKey(), as, Buffer.from([1])])); const prk = hm(salt, ikm);
    const cek = hm(prk, Buffer.from('Content-Encoding: aes128gcm\0\x01')).subarray(0, 16), nonce = hm(prk, Buffer.from('Content-Encoding: nonce\0\x01')).subarray(0, 12);
    const d = crypto.createDecipheriv('aes-128-gcm', cek, nonce); d.setAuthTag(ct.subarray(ct.length - 16)); const plain = Buffer.concat([d.update(ct.subarray(0, ct.length - 16)), d.final()]);
    const msg = JSON.parse(plain.subarray(0, plain.length - 1).toString()); assert.equal(msg.title, 'Runavar: event boss!');
    s3.world.onNotify('event', {}); await sleep(100); assert.equal(sent.length, 1, 'no máximo um aviso do mesmo tipo a cada 30 minutos');
    assert.equal((await fetch(`http://127.0.0.1:${port}/sw.js`)).status, 200);
  } finally { await s3.close(); fs.rmSync(tmp3, { recursive: true, force: true }); }
});

test('1.22: backup externo (pasta e nuvem S3 com assinatura V4) e restauração', async () => {
  const { signingKey, signPut } = require('../server/offsite.js');
  // vetor de teste da documentação da AWS (derivação da chave de assinatura)
  assert.equal(signingKey('wJalrXUtnFEMI/K7MDENG+bPxRfiCYEXAMPLEKEY', '20120215', 'us-east-1', 'iam').toString('hex'), 'f4780e2d9f65fa895f9c67b32ce1baf0b0d8a43505a000a1a9e090d414db404d');
  const h = signPut({ url: 'https://s3.exemplo.com/bucket/a.json.gz', body: Buffer.from('x'), key: 'K', secret: 'S', region: 'auto', now: new Date('2026-12-09T10:00:00Z') });
  assert.match(h.authorization, /^AWS4-HMAC-SHA256 Credential=K\/20261209\/auto\/s3\/aws4_request, SignedHeaders=host;x-amz-content-sha256;x-amz-date, Signature=[0-9a-f]{64}$/);
  const tmp4 = fs.mkdtempSync(path.join(os.tmpdir(), 'runavar-bk-')); const copy = path.join(tmp4, 'fora'); const puts = [];
  const s4 = start({ port: 0, host: '127.0.0.1', dataDir: path.join(tmp4, 'dados'), quiet: true, config: Object.assign({}, cfg, { backupDir: path.join(tmp4, 'bk'), backupCopyDir: copy, backupS3: 'https://s3.exemplo.com/bucket', backupS3Key: 'K', backupS3Secret: 'S' }),
    offsiteFetch: async (url, o) => { puts.push({ url, o }); return { status: 200, text: async () => '' }; } });
  const { port } = await s4.ready;
  try {
    const c = await new Promise((ok) => { const ws = new WebSocket(`ws://127.0.0.1:${port}/ws`); ws.onopen = () => ok(ws); });
    c.send(JSON.stringify({ t: 'login', acc: 'Guardado', pass: 'segredo9', newAcc: 1 })); await sleep(300); c.send(JSON.stringify({ t: 'newchar', name: 'Bem Guardado', voc: 'guardiao' })); await sleep(500); c.close(); await sleep(200);
    s4.world.meta = Object.assign(s4.world.meta || {}, { guilds: { 1: { id: 1, name: 'Teste', tag: 'TT', members: {} } } }); s4.world.metaDirty = 1; await s4.saveAll();
    const r = await fetch(`http://127.0.0.1:${port}/api/admin/backup`, { method: 'POST', headers: { 'x-admin-token': cfg.adminToken, 'content-type': 'application/json' }, body: '{}' }); const j = await r.json();
    assert.deepEqual(j.offsite, ['pasta', 'nuvem']); assert.ok(fs.existsSync(path.join(copy, j.file)), 'cópia na pasta');
    assert.equal(puts.length, 1); assert.equal(puts[0].url, 'https://s3.exemplo.com/bucket/' + j.file); assert.equal(puts[0].o.method, 'PUT'); assert.match(puts[0].o.headers.authorization, /^AWS4-HMAC-SHA256/);
    const st = await (await fetch(`http://127.0.0.1:${port}/api/admin/estado`, { headers: { 'x-admin-token': cfg.adminToken } })).json(); assert.equal(st.offsite.s3.ok, true); assert.equal(st.offsite.copy.ok, true);
    // o backup tem os dados do mundo com nome e restaura num armazenamento vazio
    const zlib = require('zlib'); const b = JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(copy, j.file)))); assert.ok(b.meta.mundo && b.meta.mundo.guilds, 'dados do mundo no backup');
    const dest = path.join(tmp4, 'restaurado'); const out = require('child_process').execFileSync(process.execPath, [path.join(__dirname, '..', 'tools', 'restaurar.js'), path.join(copy, j.file), '--aplicar'], { env: Object.assign({}, process.env, { RUNAVAR_DATA: dest, UPSTASH_REDIS_REST_URL: '', UPSTASH_REDIS_REST_TOKEN: '' }) }).toString();
    assert.match(out, /Restaurado/); assert.ok(fs.existsSync(path.join(dest, 'meta', 'mundo.json'))); assert.ok(fs.readdirSync(path.join(dest, 'contas')).length >= 1); assert.ok(fs.readdirSync(dest).some((f) => /bem.*guardado/i.test(decodeURIComponent(f))));
  } finally { await s4.close(); fs.rmSync(tmp4, { recursive: true, force: true }); }
});

test('painel de suporte autentica por e-mail e registra alterações e recuperação', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'runavar-support-'));
  const emails = [];
  const s = start({ port: 0, host: '127.0.0.1', dataDir: dir, quiet: true,
    config: { ...cfg, publicUrl: 'https://runavar.example.com' },
    sendMail: async (to, subject, html, text) => emails.push({ to, text }),
  });
  const { port } = await s.ready;
  const root = `http://127.0.0.1:${port}`;
  const headers = { 'x-admin-token': cfg.adminToken, 'content-type': 'application/json' };
  const makeRequest = (url, body, h = headers) => fetch(root + url, {
    headers: h, ...(body ? { method: 'POST', body: JSON.stringify(body) } : {}),
  });
  const admin = (route, body) => makeRequest('/api/admin/' + route, body);
  const api = (route, body) => admin('suporte/' + route, body);
  try {
    assert.equal((await makeRequest('/api/admin/suporte/codigo', {}, {})).status, 401);
    assert.equal((await admin('estado')).status, 401);
    assert.equal((await api('contas')).status, 401);
    assert.equal((await api('codigo', { email: 'intruso@example.org' })).status, 200);
    assert.equal(emails[0].to, 'jwellingtonjuniordev@gmail.com');
    assert.equal((await api('entrar', { code: '00000000' })).status, 401);
    const code = /\b\d{8}\b/.exec(emails[0].text)[0];
    const login = await api('entrar', { code });
    assert.equal(login.headers.get('cache-control'), 'no-store');
    headers['x-admin-session'] = (await login.json()).session;
    assert.ok(headers['x-admin-session']);
    assert.equal((await api('entrar', { code })).status, 401);
    assert.equal((await admin('estado')).status, 200);

    assert.equal((await makeRequest('/api/register', { name: 'Pessoa Teste', pass: 'senha-antiga' })).status, 201);
    const a = await s.store.loadAccount('Pessoa Teste');
    const emailChange = { account: a.acc, email: ' Pessoa@example.org ', reason: 'Identidade confirmada no chamado' };
    assert.equal((await api('email', { ...emailChange, reason: '' })).status, 400);
    assert.equal((await api('email', { ...emailChange, email: 'inválido' })).status, 400);
    assert.equal((await makeRequest('/api/admin/suporte/email', emailChange, { 'x-admin-token': cfg.adminToken })).status, 401);
    assert.equal((await api('email', emailChange)).status, 200);
    const confirmAddress = (mail) => {
      const params = new URLSearchParams(new URL(/https:\/\/[^\s]+/.exec(mail.text)[0]).hash.slice(1));
      return makeRequest('/api/confirmar-email', { acc: params.get('c'), t: params.get('t') });
    };
    assert.equal((await s.store.loadAccount(a.acc)).emailConfirm.email, 'pessoa@example.org');
    assert.equal((await confirmAddress(emails[1])).status, 200);
    assert.equal((await s.store.loadAccount(a.acc)).email, 'pessoa@example.org');
    const accounts = await (await api('contas?q=pessoa')).json();
    assert.equal(accounts.total, 1);
    assert.deepEqual(accounts.accounts[0].characters, ['Pessoa Teste']);
    assert.equal(accounts.accounts[0].email, 'p*****@example.org');
    assert.ok(!JSON.stringify(accounts).includes(a.pass));

    const read = async () => (await (await api('personagem?name=Pessoa%20Teste')).json());
    const saved = await s.store.load('Pessoa Teste');
    saved.level = 30;
    saved.quests.chests.minas_ferro = 1;
    await s.store.writeNow(saved);
    const first = await read();
    assert.ok(first.chests.some(chest => chest.key === 'minas_ferro' && chest.opened));
    const operation = { name: saved.name, revision: first.revision, reason: 'Chamado de suporte' };
    const grant = { ...operation, operation: 'grant', item: 'pocao_vida', quantity: 3, target: 'depot' };
    assert.equal((await api('item', { ...grant, item: '__proto__' })).status, 400);
    const online = s.world.addPlayer(saved, () => {});
    assert.equal((await api('item', grant)).status, 409);
    s.world.removePlayer(online, true);
    const edit = async (route, data) => api(route, { ...operation, revision: (await read()).revision, ...data });
    assert.equal((await edit('item', { operation: 'grant', item: grant.item, quantity: grant.quantity, target: grant.target })).status, 200);
    assert.equal((await read()).depot[0].quantity, 3);
    const remove = { operation: 'remove', target: 'depot', slot: 0, quantity: 1 };
    const beforeRemove = await read();
    assert.equal((await edit('item', remove)).status, 200);
    assert.equal((await api('item', { ...operation, ...remove, revision: beforeRemove.revision })).status, 409);
    assert.equal((await read()).depot[0].quantity, 2);
    assert.equal((await edit('bau', { chest: 'minas_ferro' })).status, 200);
    assert.equal((await read()).chests.find(chest => chest.key === 'minas_ferro').opened, false);
    assert.equal((await edit('reset-personagem', { confirm: 'errado' })).status, 400);
    const reset = await edit('reset-personagem', { confirm: saved.name });
    assert.equal(reset.status, 200);
    const { backup } = await reset.json();
    assert.equal((await read()).level, 1);
    assert.equal((await read()).depot.length, 0);
    assert.equal((await edit('restaurar-personagem', { confirm: saved.name, backup })).status, 200);
    assert.equal((await read()).level, 30);
    assert.equal((await read()).depot[0].quantity, 2);
    assert.equal((await s.store.load(saved.name)).acc, a.acc);
    const resources = await read();
    assert.equal(resources.recoveryEmail, 'p*****@example.org');
    assert.equal((await edit('recurso', { resource: 'gold', amount: -1 })).status, 400);
    assert.equal((await edit('recurso', { resource: 'gold', amount: Number.MAX_SAFE_INTEGER })).status, 400);
    assert.equal((await edit('recurso', { resource: 'gold', amount: 1250 })).status, 200);
    assert.equal((await api('recurso', { ...operation, resource: 'gold', amount: 1250, revision: resources.revision })).status, 409);
    assert.equal((await read()).gold, resources.gold + 1250);
    assert.equal((await edit('recurso', { resource: 'level', amount: 29 })).status, 400);
    assert.equal((await edit('recurso', { resource: 'level', amount: 33 })).status, 200);
    const progressed = await s.store.load(saved.name);
    assert.equal(progressed.level, 33);
    assert.equal(progressed.exp, globalThis.RV.expForLevel(33));
    assert.equal(progressed.points, saved.points + 3 * globalThis.RV.POINTS_PER_LEVEL);


    const playerWs = new WebSocket(`ws://127.0.0.1:${port}/ws`);
    const playerToken = await new Promise((resolve, reject) => {
      playerWs.onopen = () => playerWs.send(JSON.stringify({ t: 'login', acc: a.acc, pass: 'senha-antiga' }));
      playerWs.onmessage = ({ data }) => {
        const message = JSON.parse(data);
        if (message.t === 'chars') resolve(message.token);
        if (message.t === 'loginErr') reject(new Error(message.msg));
      };
      playerWs.onerror = reject;
    });
    const closed = new Promise((resolve) => { playerWs.onclose = resolve; });
    assert.equal((await api('reset-senha', { account: a.acc, email: 'outro@example.org' })).status, 200);
    assert.equal(emails[2].to, 'pessoa@example.org');
    const oldLink = new URL(/https:\/\/[^\s]+/.exec(emails[2].text)[0]);
    assert.equal((await api('email', { ...emailChange, email: 'novo@example.org' })).status, 200);
    assert.equal((await s.store.loadAccount(a.acc)).email, 'pessoa@example.org', 'mantém endereço confirmado até validar substituto');
    assert.equal((await confirmAddress(emails[3])).status, 200);
    assert.equal((await makeRequest('/api/redefinir', { acc: a.acc, pass: 'senha-nova', t: oldLink.searchParams.get('t') })).status, 400);
    assert.equal((await api('reset-senha', { account: a.acc })).status, 200);
    assert.equal(emails[4].to, 'novo@example.org');
    const link = new URL(/https:\/\/[^\s]+/.exec(emails[4].text)[0]);
    assert.equal(link.hostname, 'runavar.example.com');
    assert.equal((await makeRequest('/api/redefinir', { acc: a.acc, pass: 'senha-nova', t: link.searchParams.get('t') })).status, 200);
    await closed;
    const rejected = new WebSocket(`ws://127.0.0.1:${port}/ws`);
    try {
      const error = await new Promise((resolve, reject) => {
        rejected.onopen = () => rejected.send(JSON.stringify({ t: 'login', acc: a.acc, token: playerToken }));
        rejected.onmessage = ({ data }) => resolve(JSON.parse(data));
        rejected.onerror = reject;
      });
      assert.equal(error.expired, 1);
    } finally { rejected.close(); }
    const audit = await (await api('auditoria')).json();
    assert.equal(audit.entries.length, 11);
    assert.equal(audit.entries[3].previous, 30);
    assert.equal(audit.entries[3].current, 33);
    assert.equal(audit.entries[0].action, 'Recuperação enviada');
    assert.equal((await api('sair', {})).status, 200);
    assert.equal((await api('contas')).status, 401);
  } finally { await s.close(); fs.rmSync(dir, { recursive: true, force: true }); }
});
