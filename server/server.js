// Servidor online de Runavar: Node.js puro, sem dependências.
// Uso: node server/server.js   (porta padrão 7171; PORT=8080 node server/server.js)
// Também pode ser usado como módulo: require('./server').start({ port, dataDir })
const http = require('http'), crypto = require('crypto'), fs = require('fs'), path = require('path'), os = require('os');

const NAME_RE = /^[A-Za-zÀ-ÿ][A-Za-zÀ-ÿ' ]{2,17}$/;
const HEX_RE = /^#[0-9a-f]{6}$/i;

function start(opts = {}) {
  const ROOT = opts.root || path.join(__dirname, '..');
  for (const f of ['shared/data.js', 'shared/mapgen.js', 'shared/engine.js']) require(path.join(ROOT, f));
  const RV = globalThis.RV;

  // ------------------------------------------------------------ configuração
  const cfgFile = opts.configFile || process.env.RUNAVAR_CONFIG || path.join(ROOT, 'server', 'config.json');
  if (fs.existsSync(cfgFile)) Object.assign(RV.CONFIG, JSON.parse(fs.readFileSync(cfgFile, 'utf8')));
  if (opts.config) Object.assign(RV.CONFIG, opts.config);
  if (process.env.TRUST_PROXY === '1') RV.CONFIG.trustProxy = true;
  const PORT = opts.port ?? (+process.env.PORT || RV.CONFIG.port || 7171);
  const HOST = opts.host || process.env.HOST || '0.0.0.0';
  const DATA = opts.dataDir || process.env.RUNAVAR_DATA || path.join(ROOT, 'data', 'players');
  fs.mkdirSync(DATA, { recursive: true });
  const MAX_PLAYERS = RV.CONFIG.maxPlayers || 200;
  const log = opts.quiet ? () => {} : (...a) => console.log(new Date().toISOString().slice(0, 19).replace('T', ' '), ...a);

  // ------------------------------------------------------------ persistência
  const fileOf = (name) => path.join(DATA, encodeURIComponent(name.toLowerCase()) + '.json');
  const loadChar = (name) => { try { return JSON.parse(fs.readFileSync(fileOf(name), 'utf8')); } catch (e) { return null; } };
  const saveChar = (s) => { const f = fileOf(s.name); fs.writeFileSync(f + '.tmp', JSON.stringify(s)); fs.renameSync(f + '.tmp', f); };
  const hashPass = (pass, salt) => crypto.scryptSync(pass, salt, 32).toString('hex');
  const safeEq = (a, b) => a.length === b.length && crypto.timingSafeEqual(Buffer.from(a), Buffer.from(b));
  function createChar(name, pass, voc, outfit) {
    name = String(name || '').trim().replace(/\s+/g, ' '); pass = String(pass || '');
    if (!NAME_RE.test(name)) return { error: 'Nome inválido: use de 3 a 18 letras (espaços e apóstrofo são permitidos).' };
    if (pass.length < 6 || pass.length > 64) return { error: 'A senha precisa ter de 6 a 64 caracteres.' };
    if (loadChar(name)) return { error: 'Esse nome já pertence a outro Marcado.' };
    const o = outfit || {}; const hex = (c) => (HEX_RE.test(c) ? c : '#5a5a5a');
    const save = RV.newCharacter(name, RV.own(RV.VOCATIONS, voc) ? voc : 'guardiao', { head: hex(o.head), body: hex(o.body), legs: hex(o.legs), feet: hex(o.feet) });
    save.salt = crypto.randomBytes(12).toString('hex'); save.pass = hashPass(pass, save.salt); saveChar(save); log('novo personagem', name, save.voc);
    return { save };
  }

  const world = new RV.World({ onSave: saveChar });

  // ------------------------------------------------------------ limites por IP
  const buckets = new Map();
  const limited = (key, max, windowMs) => { const now = Date.now(); const b = buckets.get(key) || { n: 0, t: now }; if (now - b.t > windowMs) { b.n = 0; b.t = now; } b.n++; buckets.set(key, b); return b.n > max; };
  setInterval(() => { const now = Date.now(); for (const [k, b] of buckets) if (now - b.t > 3600e3) buckets.delete(k); }, 600e3).unref();
  const ipOf = (req) => (RV.CONFIG.trustProxy && req.headers['x-forwarded-for'] ? String(req.headers['x-forwarded-for']).split(',')[0].trim() : req.socket.remoteAddress) || '?';

  // ------------------------------------------------------------ páginas
  const cache = {};
  const readCached = (k, fn) => { if (!cache[k] || process.env.DEV) cache[k] = fn(); return cache[k]; };
  function gamePage() {
    return readCached('game', () => {
      const dist = path.join(ROOT, 'dist', 'index.html');
      if ((!fs.existsSync(dist) || process.env.DEV) && fs.existsSync(path.join(ROOT, 'build.js'))) require(path.join(ROOT, 'build.js'));
      return fs.readFileSync(dist, 'utf8').replace('<script>', '<script>window.RV_ONLINE=true;</script><script>');
    });
  }
  const sitePage = () => readCached('site', () => fs.readFileSync(path.join(ROOT, 'site', 'index.html'), 'utf8'));
  const coreJs = () => readCached('core', () => ['shared/data.js', 'shared/mapgen.js', 'client/sprites.js'].map((f) => fs.readFileSync(path.join(ROOT, f), 'utf8')).join('\n'));

  // ranking (lê os arquivos salvos, com cache de 30 s, e sobrepõe quem está online)
  let rankCache = { t: 0, list: [] };
  function allChars() {
    if (Date.now() - rankCache.t > 30e3) {
      const list = []; for (const f of fs.readdirSync(DATA)) { if (!f.endsWith('.json')) continue; try { const s = JSON.parse(fs.readFileSync(path.join(DATA, f), 'utf8')); list.push({ name: s.name, voc: s.voc, level: s.level, exp: s.exp, pvpKills: s.pvpKills || 0, deaths: s.deaths || 0, main: (s.quests && s.quests.main) || 0, outfit: s.outfit }); } catch (e) {} }
      rankCache = { t: Date.now(), list };
    }
    const map = new Map(rankCache.list.map((c) => [c.name.toLowerCase(), c]));
    for (const p of world.players.values()) map.set(p.name.toLowerCase(), { name: p.name, voc: p.voc, level: p.level, exp: p.exp, pvpKills: p.pvpKills || 0, deaths: p.deaths || 0, main: p.quests.main, outfit: p.outfit, online: !!p.send });
    return [...map.values()];
  }

  const send = (res, code, body, type = 'application/json; charset=utf-8', extra = {}) => {
    res.writeHead(code, Object.assign({ 'content-type': type, 'x-content-type-options': 'nosniff', 'referrer-policy': 'same-origin', 'cache-control': 'no-cache' }, extra));
    res.end(typeof body === 'string' || Buffer.isBuffer(body) ? body : JSON.stringify(body));
  };
  const readBody = (req, max = 4096) => new Promise((resolve, reject) => { let n = 0; const chunks = []; req.on('data', (c) => { n += c.length; if (n > max) { reject(new Error('grande demais')); req.destroy(); } else chunks.push(c); }); req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8'))); req.on('error', reject); });
  const status = () => ({ ok: true, name: RV.GAME_NAME, version: RV.VERSION, online: [...world.players.values()].filter((p) => p.send).length, players: [...world.players.values()].filter((p) => p.send).map((p) => ({ name: p.name, level: p.level, voc: p.voc })), maps: RV.MAPS.length, uptime: Math.round(process.uptime()), registrations: RV.CONFIG.registrations !== false, downloadsUrl: RV.CONFIG.downloadsUrl || '', repoUrl: RV.CONFIG.repoUrl || '' });

  const server = http.createServer(async (req, res) => {
    try {
      const url = new URL(req.url, 'http://x'); const p = url.pathname;
      if (req.method === 'GET' && (p === '/' || p === '/index.html')) return send(res, 200, sitePage(), 'text/html; charset=utf-8');
      if (req.method === 'GET' && (p === '/jogar' || p === '/jogar/')) return send(res, 200, gamePage(), 'text/html; charset=utf-8');
      if (req.method === 'GET' && p === '/core.js') return send(res, 200, coreJs(), 'text/javascript; charset=utf-8', { 'cache-control': 'public, max-age=300' });
      if (req.method === 'GET' && (p === '/status' || p === '/api/status')) return send(res, 200, status(), undefined, { 'access-control-allow-origin': '*' });
      if (req.method === 'GET' && p === '/health') return send(res, 200, { ok: true, tickMs: world.lastTickMs || 0 });
      if (req.method === 'GET' && p === '/api/ranking') {
        const by = url.searchParams.get('by') === 'pvp' ? 'pvp' : 'level'; const all = allChars();
        all.sort(by === 'pvp' ? (a, b) => b.pvpKills - a.pvpKills || b.level - a.level : (a, b) => b.exp - a.exp);
        return send(res, 200, { by, total: all.length, top: all.slice(0, 25).map(({ exp, ...c }) => c) }, undefined, { 'access-control-allow-origin': '*' });
      }
      if (req.method === 'GET' && p === '/api/check-name') { const n = String(url.searchParams.get('name') || '').trim(); return send(res, 200, { valid: NAME_RE.test(n), free: NAME_RE.test(n) && !loadChar(n) }); }
      if (req.method === 'POST' && p === '/api/register') {
        if (RV.CONFIG.registrations === false) return send(res, 403, { error: 'Cadastros fechados no momento.' });
        const ip = ipOf(req); if (limited('reg:' + ip, RV.CONFIG.registerPerHour || 5, 3600e3)) return send(res, 429, { error: 'Muitos cadastros deste endereço. Tente de novo mais tarde.' });
        let b; try { b = JSON.parse(await readBody(req)); } catch (e) { return send(res, 400, { error: 'Pedido inválido.' }); }
        if (!b || typeof b !== 'object' || b.website) return send(res, 400, { error: 'Pedido inválido.' }); // campo-isca contra robôs
        const r = createChar(b.name, b.pass, b.voc, b.outfit); if (r.error) return send(res, 400, { error: r.error });
        rankCache.t = 0; return send(res, 201, { ok: true, name: r.save.name, voc: r.save.voc });
      }
      send(res, 404, 'não encontrado', 'text/plain; charset=utf-8');
    } catch (e) { console.error('erro HTTP', e); try { send(res, 500, { error: 'erro interno' }); } catch (e2) {} }
  });

  // ------------------------------------------------------------ WebSocket (RFC 6455, mínimo necessário)
  const conns = new Set();
  server.on('upgrade', (req, socket) => {
    if (!req.url.startsWith('/ws') || (req.headers.upgrade || '').toLowerCase() !== 'websocket') return socket.destroy();
    const key = req.headers['sec-websocket-key']; if (!key) return socket.destroy();
    const ip = ipOf(req); if (limited('ws:' + ip, RV.CONFIG.connectionsPerMinute || 20, 60e3)) return socket.destroy();
    const accept = crypto.createHash('sha1').update(key + '258EAFA5-E914-47DA-95CA-C5AB0DC85B11').digest('base64');
    socket.write(`HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ${accept}\r\n\r\n`);
    socket.setNoDelay(true); conns.add(new Conn(socket, ip));
  });
  function frame(str, op = 1) {
    const p = Buffer.from(str); let h;
    if (p.length < 126) { h = Buffer.alloc(2); h[1] = p.length; } else if (p.length < 65536) { h = Buffer.alloc(4); h[1] = 126; h.writeUInt16BE(p.length, 2); } else { h = Buffer.alloc(10); h[1] = 127; h.writeBigUInt64BE(BigInt(p.length), 2); }
    h[0] = 0x80 | op; return Buffer.concat([h, p]);
  }
  class Conn {
    constructor(sock, ip) {
      this.sock = sock; this.ip = ip; this.buf = Buffer.alloc(0); this.player = null; this.rate = 0; this.rateT = Date.now(); this.frag = []; this.seen = Date.now(); this.loginTries = 0;
      sock.on('data', (d) => { this.seen = Date.now(); this.buf = Buffer.concat([this.buf, d]); if (this.buf.length > 1 << 20) return this.close(); try { this.parse(); } catch (e) { this.close(); } });
      sock.on('close', () => this.onClose()); sock.on('error', () => this.onClose());
    }
    parse() {
      while (this.buf.length >= 2) {
        const b0 = this.buf[0], b1 = this.buf[1], op = b0 & 15, masked = b1 & 128; let len = b1 & 127, off = 2;
        if (!masked) return this.close(); // clientes sempre mascaram (RFC 6455)
        if (len === 126) { if (this.buf.length < 4) return; len = this.buf.readUInt16BE(2); off = 4; } else if (len === 127) { if (this.buf.length < 10) return; len = Number(this.buf.readBigUInt64BE(2)); off = 10; }
        if (len > 65536) return this.close();
        const need = off + 4 + len; if (this.buf.length < need) return;
        const mk = this.buf.subarray(off, off + 4); const payload = Buffer.from(this.buf.subarray(off + 4, need)); for (let i = 0; i < payload.length; i++) payload[i] ^= mk[i & 3];
        this.buf = this.buf.subarray(need);
        if (op === 8) return this.close();
        if (op === 9) { this.sock.write(frame(payload, 10)); continue; }
        if (op === 10) continue;
        if (op === 0 || op === 1) { this.frag.push(payload); if (this.frag.length > 64) return this.close(); if (b0 & 128) { const txt = Buffer.concat(this.frag).toString('utf8'); this.frag = []; this.onText(txt); } }
      }
    }
    send(o) { if (!this.sock.destroyed && this.sock.writable) this.sock.write(frame(JSON.stringify(o))); }
    ping() { if (!this.sock.destroyed) this.sock.write(frame('', 9)); }
    close() { try { this.sock.end(Buffer.from([0x88, 0])); } catch (e) {} this.sock.destroy(); this.onClose(); }
    onText(txt) {
      const now = Date.now(); if (now - this.rateT > 1000) { this.rateT = now; this.rate = 0; } if (++this.rate > 60) return; // limite de mensagens
      let m; try { m = JSON.parse(txt); } catch (e) { return; } if (!m || typeof m !== 'object' || Array.isArray(m)) return;
      if (!this.player) { if (m.t === 'login') this.login(m); return; }
      if (m.t === 'login') return;
      world.handle(this.player, m);
      if (m.t === 'logout' && !world.ents.has(this.player.id)) { this.player = null; this.close(); }
    }
    login(m) {
      if (++this.loginTries > 8 || limited('login:' + this.ip, RV.CONFIG.loginsPerMinute || 30, 60e3)) { this.send({ t: 'loginErr', msg: 'Tentativas demais. Aguarde um minuto.' }); return this.close(); }
      const name = String(m.name || '').trim().replace(/\s+/g, ' '), pass = String(m.pass || '');
      let save;
      if (m.create) { if (RV.CONFIG.registrations === false) return this.send({ t: 'loginErr', msg: 'Cadastros fechados.' }); const r = createChar(name, pass, m.create.voc, m.create.outfit); if (r.error) return this.send({ t: 'loginErr', msg: r.error }); save = r.save; }
      else {
        if (!NAME_RE.test(name)) return this.send({ t: 'loginErr', msg: 'Nome inválido.' });
        save = loadChar(name); if (!save) return this.send({ t: 'loginErr', msg: 'Personagem não encontrado. Crie um no site ou em "Criar personagem".' });
        if (!safeEq(hashPass(pass, save.salt), save.pass)) return this.send({ t: 'loginErr', msg: 'Senha incorreta.' });
      }
      const on = world.findOnline(name);
      if (on) { if (on.send) return this.send({ t: 'loginErr', msg: 'Este personagem já está online.' }); this.player = world.reattach(on, (o) => this.send(o)); log('reconectou', name); return; }
      if ([...world.players.values()].filter((p) => p.send).length >= MAX_PLAYERS) return this.send({ t: 'loginErr', msg: 'Servidor cheio.' });
      this.player = world.addPlayer(save, (o) => this.send(o)); log('entrou', save.name, 'nível', save.level);
    }
    onClose() { if (this.closed) return; this.closed = true; conns.delete(this); if (this.player) { log('saiu', this.player.name); world.removePlayer(this.player); this.player = null; } }
  }

  // ------------------------------------------------------------ laços
  const tick = setInterval(() => { const t0 = Date.now(); try { world.tick(t0); } catch (e) { console.error('erro no tick', e); } world.lastTickMs = Date.now() - t0; }, RV.CONFIG.tickMs);
  const autosave = setInterval(() => { for (const p of world.players.values()) saveChar(world.serialize(p)); }, 60e3);
  const keepalive = setInterval(() => { const now = Date.now(); for (const c of conns) { if (now - c.seen > 90e3) c.close(); else c.ping(); } }, 25e3);
  const saveAll = () => { for (const p of world.players.values()) saveChar(world.serialize(p)); };
  const close = () => new Promise((resolve) => { saveAll(); clearInterval(tick); clearInterval(autosave); clearInterval(keepalive); for (const c of conns) c.close(); server.close(() => resolve()); });

  const ready = new Promise((resolve) => server.listen(PORT, HOST, () => {
    const port = server.address().port; const lan = Object.values(os.networkInterfaces()).flat().filter((i) => i && i.family === 'IPv4' && !i.internal).map((i) => i.address);
    log(`Runavar online: site http://localhost:${port}  jogo http://localhost:${port}/jogar  (${RV.MAPS.length} mapas)`);
    if (lan.length) log('Na rede local: ' + lan.map((a) => `http://${a}:${port}`).join('  '));
    resolve({ port, lan });
  }));
  return { server, world, ready, close, saveAll, dataDir: DATA };
}

module.exports = { start };

if (require.main === module) {
  const s = start();
  const shutdown = () => { console.log('salvando todos...'); s.close().then(() => process.exit(0)); setTimeout(() => process.exit(0), 3000).unref(); };
  process.on('SIGINT', shutdown); process.on('SIGTERM', shutdown);
}
