// Servidor online de Runavar: Node.js puro, sem dependências.
// Uso: node server/server.js   (porta padrão 7171; PORT=8080 node server/server.js)
// Também pode ser usado como módulo: require('./server').start({ port, dataDir })
const http = require('http'), crypto = require('crypto'), fs = require('fs'), path = require('path'), os = require('os');
const { createStore } = require('./store.js');
const { setupAdmin } = require('./admin.js');
const { setupConta, normalizeEmail } = require('./conta.js');
const { setupPush } = require('./push.js');

const NAME_RE = /^[A-Za-zÀ-ÿ][A-Za-zÀ-ÿ' ]{2,17}$/;
const HEX_RE = /^#[0-9a-f]{6}$/i;

function start(opts = {}) {
  const ROOT = opts.root || path.join(__dirname, '..');
  for (const f of ['shared/data.js', 'shared/eventos-dados.js', 'shared/bestiario.js', 'shared/historia.js', 'shared/mapgen.js', 'shared/engine.js', 'shared/sistemas.js', 'shared/temporadas.js', 'shared/social.js', 'shared/eventos.js', 'shared/classico.js', 'shared/casas.js', 'shared/segredos.js', 'shared/bolsas.js', 'shared/trajes.js', 'shared/continente.js', 'shared/sitios.js', 'shared/interiores.js', 'shared/borda.js', 'shared/segundo.js']) require(path.join(ROOT, f));
  const RV = globalThis.RV;

  // ------------------------------------------------------------ configuração
  const cfgFile = opts.configFile || process.env.RUNAVAR_CONFIG || path.join(ROOT, 'server', 'config.json');
  if (fs.existsSync(cfgFile)) {
    const cfg = JSON.parse(fs.readFileSync(cfgFile, 'utf8'));
    // servidores instalados guardam uma cópia antiga da configuração: um valor igual ao padrão antigo segue o padrão novo
    const OLD_DEFAULTS = { bossRespawnMs: 300000 }; // 1.69: chefes de 5 para 3 minutos
    for (const k in OLD_DEFAULTS) if (cfg[k] === OLD_DEFAULTS[k]) delete cfg[k];
    Object.assign(RV.CONFIG, cfg);
  }
  if (opts.config) Object.assign(RV.CONFIG, opts.config);
  if (process.env.TRUST_PROXY === '1') RV.CONFIG.trustProxy = true;
  const PORT = opts.port ?? (+process.env.PORT || RV.CONFIG.port || 7171);
  const HOST = opts.host || process.env.HOST || '0.0.0.0';
  const DATA = opts.dataDir || process.env.RUNAVAR_DATA || path.join(ROOT, 'data', 'players');
  const MAX_PLAYERS = RV.CONFIG.maxPlayers || 200;
  const log = opts.quiet ? () => {} : (...a) => console.log(new Date().toISOString().slice(0, 19).replace('T', ' '), ...a);

  // ------------------------------------------------------------ persistência
  const store = createStore({ dataDir: DATA, log });
  const hashPass = (pass, salt) => crypto.scryptSync(pass, salt, 32).toString('hex');
  const safeEq = (a, b) => a.length === b.length && crypto.timingSafeEqual(Buffer.from(a), Buffer.from(b));
  // ------------------------------------------------------------ contas (cada conta guarda vários personagens)
  const MAX_CHARS = () => RV.CONFIG.maxCharsPerAccount || 5;
  const cleanName = (n) => String(n || '').trim().replace(/\s+/g, ' ');
  const accLocks = new Map(); // evita duas criações simultâneas na mesma conta
  const withAcc = (acc, fn) => { const k = acc.toLowerCase(); const prev = accLocks.get(k) || Promise.resolve(); const run = prev.then(fn, fn); const tail = run.catch(() => {}); accLocks.set(k, tail); tail.then(() => { if (accLocks.get(k) === tail) accLocks.delete(k); }); return run; };
  const loadedVersions = new WeakMap();
  const loadChar = async (name) => {
    const version = admin.version(name);
    const on = world.findOnline(name);
    const save = on ? world.serialize(on) : await store.load(name);
    if (save) loadedVersions.set(save, version);
    return save;
  };
  const charInfo = async (a) => { const out = []; for (const n of a.chars) { const c = await loadChar(n); if (c) out.push({ name: c.name, voc: c.voc, level: c.level, map: c.map, outfit: c.outfit, eq: RV.equipmentLook(c.eq), online: !!(world.findOnline(c.name) || {}).send }); } return out; };
  // conta antiga: um personagem criado antes das contas vira uma conta com o mesmo nome e a mesma senha
  async function migrate(save, accName) {
    const acc = accName || save.name; if (await store.loadAccount(acc)) return null;
    const a = { acc, salt: save.salt, pass: save.pass, chars: [save.name], created: Date.now() }; await store.writeAccount(a);
    save.acc = acc; const on = world.findOnline(save.name); if (on) on.acc = acc; else await store.writeNow(save); log('conta criada a partir do personagem', save.name); return a;
  }
  async function authAccount(acc, pass) {
    acc = cleanName(acc); pass = String(pass || ''); if (!NAME_RE.test(acc)) return { error: 'Nome de conta inválido.' };
    let a = await store.loadAccount(acc);
    if (!a) { const save = await loadChar(acc); if (!save || save.acc) return { error: 'Conta não encontrada. Crie uma em "Criar conta".' }; if (!safeEq(hashPass(pass, save.salt), save.pass)) return { error: 'Senha incorreta.' }; a = await migrate(save); if (!a) return { error: 'Conta não encontrada.' }; return { a }; }
    if (!safeEq(hashPass(pass, a.salt), a.pass)) return { error: 'Senha incorreta.' };
    return { a };
  }
  async function createAccount(acc, pass, recoveryEmail) {
    acc = cleanName(acc); pass = String(pass || '');
    if (!NAME_RE.test(acc)) return { error: 'Nome de conta inválido: use de 3 a 18 letras (espaços e apóstrofo são permitidos).' };
    if (pass.length < 6 || pass.length > 64) return { error: 'A senha precisa ter de 6 a 64 caracteres.' };
    const email = normalizeEmail(recoveryEmail);
    if (recoveryEmail != null && !email) return { error: 'Informe um e-mail de recuperação válido.' };
    return withAcc(acc, async () => {
      if (await store.loadAccount(acc)) return { error: 'Essa conta já existe. Use "Entrar" com a senha dela.' };
      const old = await loadChar(acc); if (old && !old.acc) return { error: 'Já existe um personagem antigo com esse nome. Entre com o nome e a senha dele: ele vira sua conta.' };
      const salt = crypto.randomBytes(12).toString('hex'); const a = { acc, salt, pass: hashPass(pass, salt), chars: [], created: Date.now() };
      if (email) a.emailConfirm = { email };
      await store.writeAccount(a);
      if (email) conta.setEmail(acc, null, true).catch(() => log('erro ao iniciar confirmação de e-mail', acc));
      log('nova conta', acc);
      return { a };
    });
  }
  async function addChar(a, name, voc, outfit, livre) { // livre: o administrador pode usar nomes reservados
    name = cleanName(name);
    if (!NAME_RE.test(name)) return { error: 'Nome inválido: use de 3 a 18 letras (espaços e apóstrofo são permitidos).' };
    if (!livre && RV.nomeReservado(name)) return { error: 'Esse nome é reservado à administração. Escolha outro.' };
    return withAcc(a.acc, async () => {
      const fresh = (await store.loadAccount(a.acc)) || a; if (fresh.chars.length >= MAX_CHARS()) return { error: `Esta conta já tem ${MAX_CHARS()} personagens (o máximo).` };
      if (world.findOnline(name) || (await store.load(name))) return { error: 'Esse nome já pertence a outro Marcado.' };
      const o = outfit || {}; const hex = (c) => (HEX_RE.test(c) ? c : '#5a5a5a');
      const save = RV.newCharacter(name, RV.own(RV.VOCATIONS, voc) ? voc : 'guardiao', { head: hex(o.head), body: hex(o.body), legs: hex(o.legs), feet: hex(o.feet), sex: o.sex === 'f' ? 'f' : 'm', custom: o.custom === true, dyes: RV.outfitDyes(o), ...RV.appearanceOf(o) });
      save.acc = fresh.acc; save.salt = fresh.salt; save.pass = fresh.pass; await store.writeNow(save);
      fresh.chars.push(save.name); await store.writeAccount(fresh); a.chars = fresh.chars; log('novo personagem', name, save.voc, 'conta', fresh.acc);
      return { save };
    });
  }
  // cadastro do site e login antigo com "create": a conta usa o nome informado (ou o do personagem) e recebe o novo personagem
  async function createChar(name, pass, voc, outfit, accName, email) {
    name = cleanName(name); pass = String(pass || ''); const acc = cleanName(accName) || name;
    if (!NAME_RE.test(name)) return { error: 'Nome inválido: use de 3 a 18 letras (espaços e apóstrofo são permitidos).' };
    if (RV.nomeReservado(name)) return { error: 'Esse nome é reservado à administração. Escolha outro.' };
    if (pass.length < 6 || pass.length > 64) return { error: 'A senha precisa ter de 6 a 64 caracteres.' };
    if (world.findOnline(name) || (await store.load(name))) return { error: 'Esse nome já pertence a outro Marcado.' };
    let r = await store.loadAccount(acc) ? await authAccount(acc, pass) : await createAccount(acc, pass, email); if (r.error) return r;
    return addChar(r.a, name, voc, outfit);
  }
  // fichas curtas para voltar à lista de personagens depois de sair (sem guardar a senha no navegador)
  const tokens = new Map(); const TOKEN_MS = 30 * 60e3;
  // 2.4: passe de volta, só para um personagem; no aparelho fica só na sessão do jogo aberto. Serve para reconectar sem senha enquanto a
  // conexão existe e por até 3 h depois que ela cai (o herói caça até 2 h em segundo plano). Trocar a senha ou sair o cancela.
  // 2.5: sobrevive ao reinício do servidor. Aqui guardamos só o resumo (sha256) do passe, nunca o passe: quem lê o disco não entra com ele.
  const voltas = new Map(); const VOLTA_MS = RV.CONFIG.fundoMs + 3600e3; const resumoPasse = (k) => crypto.createHash('sha256').update(String(k)).digest('hex'); const BOOT = crypto.randomBytes(6).toString('hex'); let voltasMexeu = false;
  const voltasProntas = store.loadMeta ? store.loadMeta('voltas').then((o) => { const t = Date.now(); for (const [k, v] of Object.entries(o || {})) if (v && v.acc && v.name && v.exp > t && !voltas.has(k)) voltas.set(k, { acc: String(v.acc), name: String(v.name), exp: Math.min(+v.exp, t + VOLTA_MS) }); }).catch(() => {}) : Promise.resolve();
  const salvaVoltas = (ja) => { if ((!voltasMexeu && !ja) || !store.writeMeta) return Promise.resolve(); voltasMexeu = false; const t = Date.now(), o = {}; for (const [k, v] of voltas) if (v.exp > t) o[k] = { acc: v.acc, name: v.name, exp: v.exp === Infinity ? t + VOLTA_MS : v.exp }; else voltas.delete(k); return store.writeMeta('voltas', o).catch((e) => { voltasMexeu = true; log('erro ao salvar os passes', e.message); }); };
  const voltasTimer = setInterval(() => salvaVoltas(), 15000); voltasTimer.unref();
  // 2.7: quem estava no mundo quando o servidor desceu volta como estava (até 15 min parado). Os logins esperam isto terminar.
  const revividos = !store.loadMeta ? Promise.resolve() : store.loadMeta('vivos').then(async (o) => {
    if (!o || !Array.isArray(o.l) || !o.l.length) return; await store.writeMeta('vivos', { em: 0, l: [] }); const parado = Date.now() - o.em; if (!(parado >= 0 && parado < 15 * 60e3)) return; let n = 0;
    for (const v of o.l.slice(0, 500)) try { const s = await store.load(v.name); if (s && !admin.isBanned(s.name, s.acc) && world.reviveVivo(s, v, parado)) n++; } catch (e) { log('não voltou ao mundo:', v.name, e.message); }
    log('de volta ao mundo depois de reiniciar:', n);
  }).catch((e) => log('erro ao trazer os heróis de volta', e.message));
  const newToken = (acc) => { const t = crypto.randomBytes(18).toString('hex'); tokens.set(t, { acc, exp: Date.now() + TOKEN_MS }); if (tokens.size > 5000) { const now = Date.now(); for (const [k, v] of tokens) if (v.exp < now) tokens.delete(k); } return t; };

  // rede de segurança: uma promessa rejeitada e esquecida não pode derrubar o servidor inteiro (Node 22 encerra o processo)
  process.on('unhandledRejection', (e) => { try { console.error('[runavar] promessa rejeitada sem tratamento:', e && (e.stack || e.message || e)); } catch (x) {} });
  const world = new RV.World({ onSave: (s) => store.save(s) });
  // Mercado e Correio mexem no personagem e nos dados do mundo ao mesmo tempo: grava os dois logo em seguida,
  // para que uma queda do servidor não deixe item duplicado ou perdido entre uma gravação e outra.
  for (const fn of ['marketSell', 'marketBuy', 'marketCancel', 'mailSend', 'mailTake', 'mailDel']) {
    const orig = world[fn]; if (typeof orig !== 'function') continue;
    world[fn] = function (p, ...a) { const r = orig.call(this, p, ...a); try { if (p && p.name) store.save(world.serialize(p)); if (world.metaDirty && store.writeMeta) { world.metaDirty = 0; store.writeMeta('mundo', world.meta).catch(() => { world.metaDirty = 1; }); } } catch (e) {} return r; };
  }

  // ------------------------------------------------------------ limites por IP
  const buckets = new Map();
  const limited = (key, max, windowMs) => { const now = Date.now(); const b = buckets.get(key) || { n: 0, t: now }; if (now - b.t > windowMs) { b.n = 0; b.t = now; } b.n++; buckets.set(key, b); return b.n > max; };
  setInterval(() => { const now = Date.now(); for (const [k, b] of buckets) if (now - b.t > 3600e3) buckets.delete(k); }, 600e3).unref();
  // atrás de um proxy de confiança: o Cloudflare grava cf-connecting-ip; nos outros, vale o ÚLTIMO endereço do
  // X-Forwarded-For (o que o proxy acrescentou). O primeiro pode ter sido inventado pelo próprio cliente.
  const ipOf = (req) => {
    if (RV.CONFIG.trustProxy) {
      if (req.headers['cf-connecting-ip']) return String(req.headers['cf-connecting-ip']).trim();
      if (req.headers['x-forwarded-for']) { const hops = String(req.headers['x-forwarded-for']).split(',').map((x) => x.trim()).filter(Boolean); if (hops.length) return hops[hops.length - 1]; }
    }
    return req.socket.remoteAddress || '?';
  };

  // ------------------------------------------------------------ páginas
  const cache = {};
  const readCached = (k, fn) => { if (!cache[k] || process.env.DEV) cache[k] = fn(); return cache[k]; };
  const gameTag = () => readCached('gameTag', () => { gamePage(); return cache.gameH; });
  function gamePage() {
    return readCached('game', () => {
      const dist = path.join(ROOT, 'dist', 'index.html');
      if ((!fs.existsSync(dist) || process.env.DEV) && fs.existsSync(path.join(ROOT, 'build.js'))) require(path.join(ROOT, 'build.js'));
      const html = fs.readFileSync(dist, 'utf8'); cache.gameH = crypto.createHash('sha1').update(html).digest('hex').slice(0, 12); // o jogo aberto só recarrega se a página mudou
      return html.replace('<script>', `<script>window.RV_ONLINE=true;window.RV_TAG='${cache.gameH}';</script><script>`);
    });
  }
  // o site aponta para /core.js?v=<impressão do conteúdo>: a cada atualização o navegador e o Cloudflare buscam o arquivo novo
  const coreTag = () => readCached('coreTag', () => crypto.createHash('sha1').update(coreJs()).digest('hex').slice(0, 10));
  const sitePage = () => readCached('site', () => fs.readFileSync(path.join(ROOT, 'site', 'index.html'), 'utf8').replace('<script src="/core.js"></script>', `<script src="/core.js?v=${coreTag()}"></script>`));
  const { artScript, dcssScript } = require(path.join(ROOT, 'client', 'assets-build.js'));
  const coreJs = () => readCached('core', () => ['shared/data.js', 'shared/eventos-dados.js', 'shared/bestiario.js', 'shared/historia.js', 'shared/mapgen.js', 'shared/continente.js', 'shared/sitios.js', 'shared/interiores.js', 'shared/classico.js', 'shared/casas.js', 'shared/segredos.js', 'shared/bolsas.js', 'client/lang-en.js', 'client/i18n.js', 'client/sprites.js', 'client/arte-hd.js'].map((f) => fs.readFileSync(path.join(ROOT, f), 'utf8')).join('\n') + '\n' + artScript(ROOT) + '\n' + dcssScript(ROOT) + '\n' + ['client/arte-dcss.js', 'client/pincel.js', 'client/pecas.js', 'client/obliquo.js', 'client/obliquo-jogo.js'].map((f) => fs.readFileSync(path.join(ROOT, f), 'utf8')).join('\n'));

  // ranking (lê os arquivos salvos, com cache de 30 s, e sobrepõe quem está online)
  let rankCache = { t: 0, list: [] };
  async function allChars() {
    if (Date.now() - rankCache.t > (store.kind === 'upstash' ? 120e3 : 30e3)) { try { rankCache = { t: Date.now(), list: await store.list() }; } catch (e) { log('erro no ranking', e.message); rankCache.t = Date.now(); } }
    const map = new Map(rankCache.list.map((c) => [c.name.toLowerCase(), c]));
    for (const p of world.players.values()) map.set(p.name.toLowerCase(), { name: p.name, voc: p.voc, level: p.level, exp: p.exp, pvpKills: p.pvpKills || 0, deaths: p.deaths || 0, main: p.quests.main, outfit: p.outfit, online: !!p.send });
    return [...map.values()];
  }

  const send = (res, code, body, type = 'application/json; charset=utf-8', extra = {}) => {
    res.writeHead(code, Object.assign({ 'content-type': type, 'x-content-type-options': 'nosniff', 'referrer-policy': 'same-origin', 'cache-control': 'no-cache' }, extra));
    res.end(typeof body === 'string' || Buffer.isBuffer(body) ? body : JSON.stringify(body));
  };
  // páginas grandes: etiqueta de versão (ETag) para o navegador reaproveitar o que já tem (resposta 304)
  // e compressão gzip guardada em memória (o jogo cai de ~2,2 MB para bem menos a cada visita)
  const zlib = require('zlib');
  const sendPage = (req, res, key, body, type) => {
    const z = readCached(key + ':gz', () => { const raw = Buffer.from(body); return { raw, gz: zlib.gzipSync(raw, { level: 9 }), tag: '"' + crypto.createHash('sha1').update(raw).digest('base64').slice(0, 20) + '"' }; });
    const extra = { etag: z.tag, vary: 'accept-encoding' };
    if (req.headers['if-none-match'] === z.tag) { res.writeHead(304, Object.assign({ 'cache-control': 'no-cache' }, extra)); return res.end(); }
    if (/\bgzip\b/.test(req.headers['accept-encoding'] || '')) return send(res, 200, z.gz, type, Object.assign({ 'content-encoding': 'gzip' }, extra));
    return send(res, 200, z.raw, type, extra);
  };
  const readBody = (req, max = 4096) => new Promise((resolve, reject) => { let n = 0; const chunks = []; req.on('data', (c) => { n += c.length; if (n > max) { reject(new Error('grande demais')); req.destroy(); } else chunks.push(c); }); req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8'))); req.on('error', reject); });
  // mundos: config "worlds": [{ "name": "Brasa", "url": "https://runavar.com" }, ...] e "worldName" (nome deste mundo)
  const worlds = () => { const own = RV.CONFIG.worldName || process.env.RUNAVAR_WORLD || 'Principal'; const list = (Array.isArray(RV.CONFIG.worlds) ? RV.CONFIG.worlds : []).filter((w) => w && w.name && /^https?:\/\//.test(w.url || '')).map((w) => ({ name: String(w.name).slice(0, 30), url: String(w.url).replace(/\/$/, '') })); return { atual: own, mundos: list }; };
  const status = () => ({ ok: true, suave: 1, name: RV.GAME_NAME, world: worlds().atual, version: RV.VERSION, online: [...world.players.values()].filter((p) => p.send).length, players: [...world.players.values()].filter((p) => p.send).map((p) => ({ name: p.name, level: p.level, voc: p.voc })), maps: RV.MAPS.length, uptime: Math.round(process.uptime()), registrations: RV.CONFIG.registrations !== false, storage: store.kind, downloadsUrl: RV.CONFIG.downloadsUrl || '', repoUrl: RV.CONFIG.repoUrl || '' });

  // ------------------------------------------------------------ downloads dos instaladores
  // /download/<plataforma>: entrega o arquivo da pasta local de downloads, se existir;
  // senão redireciona direto para o arquivo da última Release do GitHub (o download começa sem abrir o GitHub).
  const DL_DIR = opts.downloadsDir || process.env.RUNAVAR_DOWNLOADS || path.join(DATA, '..', 'downloads');
  const PLATS = {
    windows: { ext: '.msi', label: 'Windows (.msi)' },
    mac: { ext: '.dmg', arch: /arm64|aarch64/i, label: 'macOS Apple Silicon (.dmg)' },
    'mac-intel': { ext: '.dmg', arch: /x64|x86_64|intel/i, not: /arm64/i, label: 'macOS Intel (.dmg)' },
    linux: { ext: '.AppImage', label: 'Linux (.AppImage)' },
    deb: { ext: '.deb', label: 'Ubuntu/Debian (.deb)' },
  };
  const pick = (names, pl) => names.find((n) => n.toLowerCase().endsWith(pl.ext.toLowerCase()) && (!pl.arch || pl.arch.test(n)) && (!pl.not || !pl.not.test(n)))
    || (pl.ext === '.dmg' ? names.find((n) => n.toLowerCase().endsWith('.dmg')) : undefined);
  const localFiles = () => { try { return fs.readdirSync(DL_DIR).filter((n) => !n.startsWith('.')); } catch (e) { return []; } };
  let relCache = { t: 0, assets: [], tag: '' };
  async function releaseAssets() {
    const m = /github\.com\/([^/]+)\/([^/#?]+)/.exec(RV.CONFIG.repoUrl || RV.CONFIG.downloadsUrl || ''); if (!m || typeof fetch !== 'function') return relCache;
    if (Date.now() - relCache.t < (relCache.assets.length ? 600e3 : 120e3)) return relCache;
    relCache.t = Date.now();
    try {
      const r = await fetch(`https://api.github.com/repos/${m[1]}/${m[2].replace(/\.git$/, '')}/releases/latest`, { headers: { 'user-agent': 'runavar-server', accept: 'application/vnd.github+json' }, signal: AbortSignal.timeout(8000) });
      if (r.ok) { const j = await r.json(); relCache = { t: Date.now(), tag: j.tag_name || '', assets: (j.assets || []).map((a) => ({ name: a.name, url: a.browser_download_url, size: a.size })) }; }
    } catch (e) { log('downloads: não consegui consultar o GitHub', e.message); }
    return relCache;
  }
  async function downloads() {
    const local = localFiles(); const rel = await releaseAssets(); const out = {};
    for (const [k, pl] of Object.entries(PLATS)) {
      const ln = pick(local, pl); if (ln) { out[k] = { label: pl.label, file: ln, size: fs.statSync(path.join(DL_DIR, ln)).size, from: 'local' }; continue; }
      const an = pick(rel.assets.map((a) => a.name), pl); if (an) { const a = rel.assets.find((x) => x.name === an); out[k] = { label: pl.label, file: an, size: a.size, url: a.url, from: 'github' }; }
    }
    return { version: rel.tag || RV.VERSION, files: out };
  }
  const dlMissing = (label) => `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Runavar: download</title><body style="background:#14100c;color:#e8dcc0;font:16px system-ui;max-width:560px;margin:60px auto;padding:0 20px;line-height:1.5"><h1 style="color:#e0b850">Instalador ainda não disponível</h1><p>O instalador para <b>${label}</b> desta versão ainda está sendo gerado. Volte daqui a alguns minutos.</p><p>Enquanto isso, você pode jogar direto no navegador, sem instalar nada.</p><p><a style="color:#e0b850" href="/jogar">Jogar no navegador</a> · <a style="color:#e0b850" href="/">Voltar ao site</a></p></body>`;

  world.nameExists = async (name) => { const on = world.findOnline(name); if (on) return on.name; const s0 = await store.load(name).catch(() => null); return s0 ? s0.name : false; };
  const push = setupPush({ RV, store, log, world, fetchImpl: opts.pushFetch });
  const revokeSessions = (acc) => {
    const key = acc.toLowerCase();
    for (const [token, session] of tokens) if (session.acc.toLowerCase() === key) tokens.delete(token);
    for (const [k, v] of voltas) if (v.acc.toLowerCase() === key) voltas.delete(k); salvaVoltas(true);
    for (const conn of conns) {
      if ((conn.account?.acc || conn.player?.acc || '').toLowerCase() === key) conn.close();
    }
  };
  const conta = setupConta({ RV, store, hashPass, cleanName, log, limited, readBody, send, ipOf,
    root: ROOT, sendMail: opts.sendMail, withAcc, revokeSessions });
  const admin = setupAdmin({ RV, world, store, log, dataDir: DATA, root: ROOT, send, readBody, ipOf, limited, offsiteFetch: opts.offsiteFetch, conta, validName: (name) => NAME_RE.test(name), addChar, maxChars: MAX_CHARS });
  const server = http.createServer(async (req, res) => {
    try {
      const url = new URL(req.url, 'http://x'); const p = url.pathname;
      if (await admin.handle(req, res, url)) return;
      if (await conta.handle(req, res, url)) return;
      if (req.method === 'GET' && (p === '/' || p === '/index.html')) return send(res, 200, sitePage(), 'text/html; charset=utf-8');
      if (req.method === 'GET' && (p === '/jogar' || p === '/jogar/')) return sendPage(req, res, 'game', gamePage(), 'text/html; charset=utf-8');
      if (req.method === 'GET' && p === '/core.js') return send(res, 200, coreJs(), 'text/javascript; charset=utf-8', { 'cache-control': url.searchParams.get('v') === coreTag() ? 'public, max-age=31536000, immutable' : 'no-cache' });
      if (req.method === 'GET' && (p === '/status' || p === '/api/status')) return send(res, 200, status(), undefined, { 'access-control-allow-origin': '*' });
      if (req.method === 'GET' && p === '/api/downloads') return send(res, 200, await downloads(), undefined, { 'access-control-allow-origin': '*' });
      if (req.method === 'GET' && p.startsWith('/download/')) {
        const k = decodeURIComponent(p.slice(10)).replace(/\/$/, ''); const pl = Object.prototype.hasOwnProperty.call(PLATS, k) ? PLATS[k] : null;
        if (!pl) return send(res, 404, 'plataforma desconhecida', 'text/plain; charset=utf-8');
        const ln = pick(localFiles(), pl);
        if (ln) { const fp = path.join(DL_DIR, ln); const st = fs.statSync(fp); res.writeHead(200, { 'content-type': 'application/octet-stream', 'content-length': st.size, 'content-disposition': `attachment; filename="${ln.replace(/"/g, '')}"`, 'x-content-type-options': 'nosniff' }); return fs.createReadStream(fp).pipe(res); }
        const rel = await releaseAssets(); const an = pick(rel.assets.map((a) => a.name), pl);
        if (an) { res.writeHead(302, { location: rel.assets.find((a) => a.name === an).url, 'cache-control': 'no-cache' }); return res.end(); }
        return send(res, 404, dlMissing(pl.label), 'text/html; charset=utf-8');
      }
      if (req.method === 'GET' && p.startsWith('/arte/cenarios/')) { const n = p.slice(15); if (!/^[a-z_]+\.png$/.test(n)) return send(res, 404, 'não encontrado', 'text/plain; charset=utf-8'); const f = path.join(ROOT, 'assets', 'cenarios', n); if (!fs.existsSync(f)) return send(res, 404, 'não encontrado', 'text/plain; charset=utf-8'); return send(res, 200, readCached('cen:' + n, () => fs.readFileSync(f)), 'image/png', { 'cache-control': 'public, max-age=86400' }); }
      if (req.method === 'GET' && (p === '/manifest.webmanifest' || p === '/icon-192.png' || p === '/icon-512.png' || p === '/favicon.ico')) { const f = path.join(ROOT, 'site', p === '/favicon.ico' ? 'icon-192.png' : p.slice(1)); return send(res, 200, readCached('pwa:' + p, () => fs.readFileSync(f)), p.endsWith('.png') || p === '/favicon.ico' ? 'image/png' : 'application/manifest+json; charset=utf-8', { 'cache-control': 'public, max-age=86400' }); }
      if (req.method === 'GET' && p === '/.well-known/assetlinks.json') { const f = path.join(ROOT, 'server', 'assetlinks.json'); return fs.existsSync(f) ? send(res, 200, fs.readFileSync(f, 'utf8'), 'application/json') : send(res, 404, '[]', 'application/json'); }
      if (req.method === 'GET' && p === '/sw.js') return send(res, 200, fs.readFileSync(path.join(ROOT, 'client', 'sw.js'), 'utf8'), 'text/javascript; charset=utf-8', { 'cache-control': 'no-cache', 'service-worker-allowed': '/' });
      if (req.method === 'GET' && p === '/api/mundos') return send(res, 200, worlds(), undefined, { 'access-control-allow-origin': '*' });
      if (req.method === 'GET' && p === '/health') return send(res, 200, { ok: true, tickMs: world.lastTickMs || 0 });
      if (req.method === 'GET' && p === '/api/ranking') {
        const by = url.searchParams.get('by') === 'pvp' ? 'pvp' : 'level'; const all = await allChars();
        all.sort(by === 'pvp' ? (a, b) => b.pvpKills - a.pvpKills || b.level - a.level : (a, b) => b.exp - a.exp);
        return send(res, 200, { by, total: all.length, top: all.slice(0, 25).map(({ exp, ...c }) => c) }, undefined, { 'access-control-allow-origin': '*' });
      }
      if (req.method === 'GET' && p === '/api/check-name') { const n = String(url.searchParams.get('name') || '').trim(); const valid = NAME_RE.test(n); return send(res, 200, { valid, free: valid && !world.findOnline(n) && !(await store.load(n)) }); }
      if (req.method === 'POST' && p === '/api/register') {
        if (RV.CONFIG.registrations === false) return send(res, 403, { error: 'Cadastros fechados no momento.' });
        const ip = ipOf(req); if (limited('reg:' + ip, RV.CONFIG.registerPerHour || 5, 3600e3)) return send(res, 429, { error: 'Muitos cadastros deste endereço. Tente de novo mais tarde.' });
        let b; try { b = JSON.parse(await readBody(req)); } catch (e) { return send(res, 400, { error: 'Pedido inválido.' }); }
        if (!b || typeof b !== 'object' || b.website) return send(res, 400, { error: 'Pedido inválido.' }); // campo-isca contra robôs
        const r = await createChar(b.name, b.pass, b.voc, b.outfit, b.acc, b.email); if (r.error) return send(res, 400, { error: r.error });
        rankCache.t = 0; return send(res, 201, { ok: true, name: r.save.name, voc: r.save.voc, acc: r.save.acc });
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
        if (op === 0 || op === 1) { this.frag.push(payload); this.fragLen = (this.fragLen || 0) + payload.length; if (this.frag.length > 64 || this.fragLen > 65536) return this.close(); if (b0 & 128) { const txt = Buffer.concat(this.frag).toString('utf8'); this.frag = []; this.fragLen = 0; this.onText(txt); } }
      }
    }
    send(o) { if (!this.sock.destroyed && this.sock.writable) this.sock.write(frame(JSON.stringify(o))); }
    ping() { if (!this.sock.destroyed) this.sock.write(frame('', 9)); }
    close() { try { this.sock.end(Buffer.from([0x88, 0])); } catch (e) {} this.sock.destroy(); this.onClose(); }
    onText(txt) {
      const now = Date.now(); if (now - this.rateT > 1000) { this.rateT = now; this.rate = 0; } if (++this.rate > 60) return; // limite de mensagens
      let m; try { m = JSON.parse(txt); } catch (e) { return; } if (!m || typeof m !== 'object' || Array.isArray(m)) return;
      if (m.t === 'email' || m.t === 'emailStatus') {
        if (this.account) this.recoveryEmail(m).catch(() => this.send({ t: 'email', msg: 'Falha ao atualizar o e-mail. Tente novamente.' }));
        return;
      }
      if (!this.player) { if (m.t === 'frente') return this.send({ t: 'fora' }); if ((m.t === 'login' || m.t === 'play' || m.t === 'newchar' || m.t === 'volta') && !this.logging) { this.logging = true; this.login(m).catch((e) => { log('erro no login', e.message); this.send({ t: 'loginErr', msg: 'Erro no servidor. Tente de novo.' }); }).finally(() => (this.logging = false)); } return; }
      if (m.t === 'login' || m.t === 'volta') return;
      // o telefone avisa quando sai da tela e quando volta (a conexão dele pode continuar aberta, mas congelada)
      if (m.t === 'fundo') { if (!this.player.bg && world.ents.has(this.player.id)) world.emFundo(this.player); return; }
      if (!world.ents.has(this.player.id)) { this.player = null; if (m.t === 'frente') this.send({ t: 'fora' }); return; }
      if (m.t === 'frente') { if (this.player.bg) world.reattach(this.player, (o) => this.send(o)); else this.send({ t: 'aqui' }); return; }
      if (this.player.bg) return;
      if (m.t === 'push') { if (!this.account) return; push.subscribe(this.account.acc, m).then((r) => this.send({ t: 'push', ...r })).catch((e) => { log('erro na inscrição de avisos', e && e.message); this.send({ t: 'push', ok: false, msg: 'Inscrição inválida.' }); }); return; }
      world.handle(this.player, m);
      if (m.t === 'logout' && !world.ents.has(this.player.id)) { this.player = null; voltas.delete(this.passe); voltasMexeu = true; if (!this.account) this.close(); }
    }
    async recoveryEmail(m) {
      const acc = this.account.acc;
      const change = m.t === 'email';
      let r;
      if (change) {
        if (limited('verify-ip:' + this.ip, 15, 3600e3)) r = { error: 'Muitos pedidos. Tente mais tarde.' };
        else if (m.resend !== true && typeof m.email !== 'string') r = { error: 'E-mail inválido.' };
        else r = await conta.setEmail(acc, m.email, m.resend === true);
      }
      const a = await store.loadAccount(acc);
      this.send({ t: 'email', ok: !r?.error, msg: r?.error || r?.msg, ...conta.emailStatus(a) });
    }
    async login(m) {
      await revividos;
      if (m.t === 'play') return this.play(m);
      if (m.t === 'newchar') return this.newChar(m);
      if (m.t === 'volta') {
        if (++this.loginTries > 8 || limited('volta:' + this.ip, 60, 60e3)) { this.send({ t: 'voltaErr' }); return this.close(); }
        await voltasProntas; const h = resumoPasse(m.k), v = voltas.get(h); if (!v || v.exp < Date.now()) return this.send({ t: 'voltaErr' });
        const a = await store.loadAccount(v.acc); if (!a || !voltas.has(h) || admin.isBanned('', a.acc)) return this.send({ t: 'voltaErr' });
        this.loginTries = 0; this.account = a; this.passe = h; return this.play({ name: v.name });
      }
      if (++this.loginTries > 8 || limited('login:' + this.ip, RV.CONFIG.loginsPerMinute || 30, 60e3)) { this.send({ t: 'loginErr', msg: 'Tentativas demais. Aguarde um minuto.' }); return this.close(); }
      // conta: {acc, pass} entra na lista de personagens; {acc, pass, newAcc} cria a conta; {acc, token} volta depois de sair
      if (m.acc != null) {
        let r;
        if (m.token) { const t = tokens.get(String(m.token)); if (!t || t.exp < Date.now() || t.acc.toLowerCase() !== cleanName(m.acc).toLowerCase()) return this.send({ t: 'loginErr', msg: 'Sessão expirada. Digite a senha de novo.', expired: 1 }); const a = await store.loadAccount(t.acc); if (!tokens.has(String(m.token))) return this.send({ t: 'loginErr', msg: 'Sessão expirada. Digite a senha de novo.', expired: 1 }); r = a ? { a } : { error: 'Conta não encontrada.' }; }
        else if (m.newAcc) { if (RV.CONFIG.registrations === false) return this.send({ t: 'loginErr', msg: 'Cadastros fechados.' }); if (limited('reg:' + this.ip, RV.CONFIG.registerPerHour || 5, 3600e3)) return this.send({ t: 'loginErr', msg: 'Muitos cadastros deste endereço. Tente de novo mais tarde.' }); r = await createAccount(m.acc, m.pass, m.email); }
        else r = await authAccount(m.acc, m.pass);
        if (r.error) return this.send({ t: 'loginErr', msg: r.error });
        if (admin.isBanned('', r.a.acc)) return this.send({ t: 'loginErr', msg: 'Esta conta está banida deste servidor.' });
        this.account = r.a; return this.sendChars();
      }
      // jeito antigo: {name, pass} entra direto no personagem; {name, pass, create} cria conta + personagem
      const name = cleanName(m.name), pass = String(m.pass || '');
      let save;
      if (m.create) { if (RV.CONFIG.registrations === false) return this.send({ t: 'loginErr', msg: 'Cadastros fechados.' }); if (limited('reg:' + this.ip, RV.CONFIG.registerPerHour || 5, 3600e3)) return this.send({ t: 'loginErr', msg: 'Muitos cadastros deste endereço. Tente de novo mais tarde.' }); const r = await createChar(name, pass, m.create.voc, m.create.outfit, undefined, m.create.email ?? m.email); if (r.error) return this.send({ t: 'loginErr', msg: r.error }); save = r.save; this.account = await store.loadAccount(save.acc); }
      else {
        if (!NAME_RE.test(name)) return this.send({ t: 'loginErr', msg: 'Nome inválido.' });
        save = await loadChar(name); if (!save) return this.send({ t: 'loginErr', msg: 'Personagem não encontrado. Crie um no site ou em "Criar conta".' });
        if (save.acc) { const a = await store.loadAccount(save.acc); if (!a || !safeEq(hashPass(pass, a.salt), a.pass)) return this.send({ t: 'loginErr', msg: 'Senha incorreta.' }); this.account = a; }
        else { if (!safeEq(hashPass(pass, save.salt), save.pass)) return this.send({ t: 'loginErr', msg: 'Senha incorreta.' }); this.account = (await migrate(save).catch(() => null)) || null; }
      }
      return this.enter(save);
    }
    async sendChars() { const a = this.account; this.token = newToken(a.acc); this.send({ t: 'chars', acc: a.acc, token: this.token, max: MAX_CHARS(), list: await charInfo(a), ...conta.emailStatus(a) }); }
    async play(m) {
      if (!this.account) return this.send({ t: 'loginErr', msg: 'Entre na conta primeiro.' });
      const a = (await store.loadAccount(this.account.acc)) || this.account; this.account = a;
      const name = a.chars.find((n) => n.toLowerCase() === cleanName(m.name).toLowerCase()); if (!name) return this.send({ t: 'loginErr', msg: 'Esse personagem não é desta conta.' });
      const save = await loadChar(name); if (!save) return this.send({ t: 'loginErr', msg: 'Personagem não encontrado.' });
      return this.enter(save);
    }
    async newChar(m) {
      if (!this.account) return this.send({ t: 'loginErr', msg: 'Entre na conta primeiro.' });
      if (RV.CONFIG.registrations === false) return this.send({ t: 'loginErr', msg: 'Cadastros fechados.' });
      if (limited('newchar:' + this.ip, RV.CONFIG.registerPerHour || 5, 3600e3)) return this.send({ t: 'loginErr', msg: 'Muitos personagens criados deste endereço. Tente mais tarde.' });
      const r = await addChar(this.account, m.name, m.voc, m.outfit); if (r.error) return this.send({ t: 'loginErr', msg: r.error });
      this.send({ t: 'created', name: r.save.name }); return this.enter(r.save);
    }
    enter(save) {
      const name = save.name; const on = world.findOnline(name);
      if (this.closed) return;
      if (admin.editing(name) || (loadedVersions.has(save) && loadedVersions.get(save) !== admin.version(name))) return this.send({ t: 'loginErr', msg: 'Personagem em atendimento. Tente novamente em instantes.' });
      if (admin.isBanned(name, save.acc)) { log('login recusado (banido)', name); return this.send({ t: 'loginErr', msg: 'Este personagem está banido deste servidor.' }); }
      // o mesmo dono abriu em outra janela ou aparelho (ou o telefone voltou antes de a conexão velha cair): a nova assume
      for (const c of [...conns]) if (c !== this && on && c.player === on) { c.player = null; c.send({ t: 'outro' }); c.close(); }
      if (on) { this.player = world.reattach(on, (o) => this.send(o)); log('reconectou', name); }
      else {
        const dentro = [...world.players.values()].filter((p) => p.send || p.bg);
        if (dentro.length >= MAX_PLAYERS) { // servidor cheio: quem está em segundo plano há mais tempo cede a vaga
          const cede = dentro.filter((p) => p.bg && !(p.pzLock > world.now)).sort((a, b) => a.bg.desde - b.bg.desde)[0];
          if (!cede) return this.send({ t: 'loginErr', msg: 'Servidor cheio.' }); world.saiDoFundo(cede, 'cheio');
        }
        this.player = world.addPlayer(save, (o) => this.send(o)); log('entrou', save.name, 'nível', save.level); push.guildOnline(this.player).catch(() => {});
      }
      if (this.account) {
        this.send({ t: 'acct', acc: this.account.acc, token: newToken(this.account.acc), ...conta.emailStatus(this.account), vapid: push.publicKey() });
        let novo; if (voltas.get(this.passe)?.name !== name) { novo = crypto.randomBytes(24).toString('hex'); this.passe = resumoPasse(novo); voltas.set(this.passe, { acc: this.account.acc, name, exp: Infinity }); if (voltas.size > 5000) { const t = Date.now(); for (const [k, v] of voltas) if (v.exp < t) voltas.delete(k); } }
        voltas.get(this.passe).exp = Infinity; voltasMexeu = true; this.send({ t: 'passe', ...(novo ? { k: novo } : {}), b: BOOT, v: RV.VERSION, h: gameTag() });
      }
    }
    onClose() { if (this.closed) return; this.closed = true; conns.delete(this); { const v = voltas.get(this.passe); if (v && ![...conns].some((c) => c.passe === this.passe)) { v.exp = Date.now() + VOLTA_MS; voltasMexeu = true; } } if (this.player) { log('saiu', this.player.name); if (this.player.bg == null || this.player.send) world.removePlayer(this.player); this.player = null; } }
  }

  // ------------------------------------------------------------ laços
  const tick = setInterval(() => { const t0 = Date.now(); try { world.tick(t0); } catch (e) { console.error('erro no tick', e); } world.lastTickMs = Date.now() - t0; }, RV.CONFIG.tickMs);
  const autosave = setInterval(() => { for (const p of world.players.values()) store.save(world.serialize(p)); }, (RV.CONFIG.autosaveSec || 60) * 1000);
  const keepalive = setInterval(() => { const now = Date.now(); for (const c of conns) { if (now - c.seen > 90e3) c.close(); else c.ping(); } }, 25e3);
  // mercado, guildas, guerras e eventos (world.meta) — carregados na subida e salvos a cada 20 s quando mudam
  const saveMeta = () => { if (!world.metaDirty || !store.writeMeta) return Promise.resolve(); world.metaDirty = 0; return store.writeMeta('mundo', world.meta).catch((e) => { world.metaDirty = 1; log('erro ao salvar o mundo', e.message); }); };
  if (store.loadMeta) store.loadMeta('mundo').then((m) => { if (m) world.meta = Object.assign(m, world.meta && world.meta.market && world.meta.market.length ? world.meta : {}); world.admLoad(); }).catch((e) => log('erro ao ler o mundo', e.message));
  const metaTimer = setInterval(saveMeta, 20000); metaTimer.unref();
  const saveAll = () => { for (const p of world.players.values()) store.save(world.serialize(p)); saveMeta(); return store.flush(); };
  // atualização suave (2.7): avisa quem está jogando, espera a contagem e só então desce. Sem ninguém na tela, desce na hora.
  let descendo = null;
  const atualiza = (seg = RV.CONFIG.avisoAtualizarSeg ?? 120) => (descendo = descendo || (async () => {
    const olhando = () => [...world.players.values()].some((p) => p.send), avisa = (s) => { world.broadcast({ t: 'atualiza', s }); world.broadcast({ t: 'msg', ch: 'world', sys: 1, text: s >= 60 ? `O jogo vai atualizar em ${Math.round(s / 60)} minuto(s). Você volta sozinho para o mesmo lugar.` : `O jogo vai atualizar em ${s} segundos.` }); };
    log('atualização: aviso de', seg, 's'); for (let s = seg, dito = Infinity; s > 0 && olhando(); s--) { const marca = [seg, 60, 30, 10].find((x) => x === s); if (marca && marca < dito) { dito = marca; avisa(marca); } await new Promise((f) => setTimeout(f, 1000)); }
    world.broadcast({ t: 'reinicia' }); await new Promise((f) => setTimeout(f, 300)); await close();
  })());
  const close = async () => { const vivos = world.guardaVivos(); clearInterval(metaTimer); clearInterval(tick); clearInterval(autosave); clearInterval(keepalive); for (const c of conns) c.close(); clearInterval(voltasTimer); await salvaVoltas(true); if (store.writeMeta) await store.writeMeta('vivos', vivos).catch((e) => log('erro ao guardar quem está no mundo', e.message)); await saveAll(); await store.close(); await new Promise((resolve) => server.close(() => resolve())); };

  const ready = new Promise((resolve) => server.listen(PORT, HOST, () => {
    const port = server.address().port; const lan = Object.values(os.networkInterfaces()).flat().filter((i) => i && i.family === 'IPv4' && !i.internal).map((i) => i.address);
    log(`Personagens salvos em: ${store.kind} (${store.where})`); if (store.ping) store.ping().then(() => log('Upstash conectado.'), (e) => log('ATENÇÃO: falha ao falar com o Upstash:', e.message));
    log(`Runavar online: site http://localhost:${port}  jogo http://localhost:${port}/jogar  (${RV.MAPS.length} mapas)`);
    if (lan.length) log('Na rede local: ' + lan.map((a) => `http://${a}:${port}`).join('  '));
    resolve({ port, lan });
  }));
  return { server, world, ready, close, atualiza, revividos, saveAll, store, dataDir: DATA, admin };
}

module.exports = { start };

if (require.main === module) {
  const s = start();
  const shutdown = () => { console.log('salvando todos...'); s.close().then(() => process.exit(0)); setTimeout(() => process.exit(0), 20000).unref(); };
  process.on('SIGUSR2', () => s.atualiza().then(() => process.exit(0), () => process.exit(1))); // deploy/atualizar.sh
  process.on('SIGINT', shutdown); process.on('SIGTERM', shutdown);
}
