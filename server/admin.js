// Administração do servidor: backups automáticos, ranking que se corrige, banimentos e painel /admin.
// O painel só liga quando existe um token: variável RUNAVAR_ADMIN_TOKEN ou "adminToken" no config.json.
// Backups: um arquivo .json.gz por dia em RUNAVAR_BACKUP_DIR (padrão: pasta "backups" ao lado dos dados),
// guardando os últimos "backupKeep" (padrão 14). Hora do backup diário: "backupHour" (UTC, padrão 4).
const fs = require('fs'), path = require('path'), zlib = require('zlib'), crypto = require('crypto');
const { setupSupport } = require('./support.js');
const { setupOffsite } = require('./offsite.js');

function setupAdmin({ RV, world, store, log, dataDir, root, send: respond, readBody, ipOf, limited, offsiteFetch, conta, validName }) {
  const send = (res, status, body, type, headers) => respond(res, status, body, type, { ...headers, 'cache-control': 'no-store' });
  const support = setupSupport({ RV, world, store, conta, validName, limited, log });
  const offsite = setupOffsite({ RV, log, fetchImpl: offsiteFetch, conta, validName });
  const TOKEN = process.env.RUNAVAR_ADMIN_TOKEN || RV.CONFIG.adminToken || '';
  const BDIR = process.env.RUNAVAR_BACKUP_DIR || RV.CONFIG.backupDir || path.join(dataDir, '..', 'backups');
  const KEEP = RV.CONFIG.backupKeep || 14;
  let bans = { names: [], accs: [] }; store.loadMeta && store.loadMeta('bans').then((b) => { if (b) bans = b; }).catch(() => {});
  const saveBans = () => store.writeMeta && store.writeMeta('bans', bans).catch((e) => log('erro ao salvar banimentos', e.message));
  const low = (s) => String(s || '').trim().toLowerCase();

  // ------------------------------------------------------------ backups
  async function backup(reason) {
    fs.mkdirSync(BDIR, { recursive: true });
    for (const p of world.players.values()) store.save(world.serialize(p)); await store.flush();
    const dump = await store.dumpAll(); const stamp = new Date().toISOString().replace(/[:T]/g, '-').slice(0, 16);
    const file = path.join(BDIR, `runavar-${stamp}.json.gz`);
    fs.writeFileSync(file, zlib.gzipSync(JSON.stringify({ version: RV.VERSION, at: Date.now(), reason, ...dump })));
    const all = fs.readdirSync(BDIR).filter((f) => /^runavar-.*\.json\.gz$/.test(f)).sort(); while (all.length > KEEP) fs.unlinkSync(path.join(BDIR, all.shift()));
    log(`backup ${reason}: ${dump.players.length} personagens, ${dump.accounts.length} contas → ${file}`);
    const fora = offsite.enabled ? await offsite.send(file) : [];
    return { file: path.basename(file), players: dump.players.length, accounts: dump.accounts.length, offsite: fora };
  }
  const lastBackupAge = () => { try { const f = fs.readdirSync(BDIR).filter((x) => x.endsWith('.json.gz')).sort().pop(); return f ? Date.now() - fs.statSync(path.join(BDIR, f)).mtimeMs : Infinity; } catch (e) { return Infinity; } };
  async function rebuildRank() { try { const n = await store.rebuildRank(); log('ranking refeito a partir de', n, 'personagens'); return n; } catch (e) { log('erro ao refazer ranking', e.message); return -1; } }
  // agenda: backup diário na hora marcada (ou na subida, se o último tem mais de 24 h); ranking a cada 6 h
  if (RV.CONFIG.backups !== false && !process.env.RUNAVAR_NO_BACKUP) {
    const t1 = setTimeout(() => { if (lastBackupAge() > 24 * 3600e3) backup('inicial').catch((e) => log('erro no backup', e.message)); }, 60e3); t1.unref();
    const t2 = setInterval(() => { const h = new Date().getUTCHours(); if (h === (RV.CONFIG.backupHour ?? 4) && lastBackupAge() > 20 * 3600e3) backup('diário').catch((e) => log('erro no backup', e.message)); }, 10 * 60e3); t2.unref();
  }
  const t3 = setInterval(rebuildRank, 6 * 3600e3); t3.unref();

  // ------------------------------------------------------------ banimentos (checados no login)
  const isBanned = (name, acc) => bans.names.includes(low(name)) || (acc && bans.accs.includes(low(acc)));

  // ------------------------------------------------------------ painel
  const authed = (req) => { if (!TOKEN) return false; const h = String(req.headers['x-admin-token'] || ''); const a = Buffer.from(h), b = Buffer.from(TOKEN); return a.length === b.length && crypto.timingSafeEqual(a, b); };
  const online = () => [...world.players.values()].filter((p) => p.send).map((p) => ({ name: p.name, acc: p.acc || '', voc: p.voc, level: p.level, map: RV.MAPS[p.map].name, x: p.x, y: p.y, z: RV.mapZ(p.map) }));
  async function setLevel(name, level) {
    level = Math.max(1, Math.min(5000, level | 0)); const on = world.findOnline(name);
    if (on) { on.level = level; on.exp = RV.expForLevel(level); world.recalc(on); on.hp = on.maxHp; on.mp = on.maxMp; on.dirty.stats = 1; world.msg(on, 'log', `Um administrador ajustou seu nível para ${level}.`); store.save(world.serialize(on)); return true; }
    const s = await store.load(name); if (!s) return false; s.level = level; s.exp = RV.expForLevel(level); await store.writeNow(s); return true;
  }
  async function handle(req, res, url) {
    const p = url.pathname;
    if (p === '/admin' || p === '/admin/') { if (!TOKEN) { send(res, 404, 'Painel desligado: defina RUNAVAR_ADMIN_TOKEN (ou "adminToken" no config.json).', 'text/plain; charset=utf-8'); return true; }
      send(res, 200, fs.readFileSync(path.join(root, 'server', 'admin.html'), 'utf8').replace('__SUPPORT_ENABLED__', conta.enabled ? 'true' : 'false'), 'text/html; charset=utf-8', { 'cache-control': 'no-store' }); return true; }
    if (p === '/admin/support.js' && req.method === 'GET' && TOKEN) {
      send(res, 200, fs.readFileSync(path.join(root, 'server', 'admin-support.js'), 'utf8'),
        'text/javascript; charset=utf-8');
      return true;
    }
    if (!p.startsWith('/api/admin/')) return false;
    if (!TOKEN) { send(res, 404, { error: 'painel desligado' }); return true; }
    if (limited('admin:' + ipOf(req), 120, 60e3)) { send(res, 429, { error: 'devagar' }); return true; }
    if (!authed(req)) { send(res, 401, { error: 'token inválido' }); return true; }
    const act = p.slice(11);
    let b = {};
    if (req.method === 'POST') {
      try {
        b = JSON.parse((await readBody(req)) || '{}');
        if (!b || typeof b !== 'object' || Array.isArray(b)) throw new Error('formato');
      } catch { send(res, 400, { error: 'Pedido inválido.' }); return true; }
    }
    if (act.startsWith('suporte/')) {
      const { status, body } = await support.handle(act, req, url, b);
      send(res, status, body, undefined, { 'cache-control': 'no-store' });
      return true;
    }
    if (conta.enabled && !support.authorized(req)) {
      send(res, 401, { error: 'Confirme o código enviado ao e-mail administrativo.' });
      return true;
    }
    if (req.method !== (['estado', 'denuncias', 'opinioes', 'baixar'].includes(act) ? 'GET' : 'POST')) {
      send(res, 405, { error: 'Método inválido.' });
      return true;
    }
    if (act === 'estado') { const files = fs.existsSync(BDIR) ? fs.readdirSync(BDIR).filter((f) => f.endsWith('.json.gz')).sort().reverse() : [];
      send(res, 200, { metrics: (world.meta && world.meta.metrics) || null, version: RV.VERSION, online: online(), tickMs: world.lastTickMs || 0, ents: world.ents.size, bans, backups: files, offsite: offsite.status, storage: store.kind, uptime: process.uptime() }); return true; }
    if (act === 'aviso' && b.text) { world.broadcast({ t: 'msg', ch: 'world', text: '[Aviso] ' + String(b.text).slice(0, 300), sys: 1 }); log('aviso do administrador:', b.text); send(res, 200, { ok: true }); return true; }
    if (act === 'expulsar' && b.name) { const on = world.findOnline(b.name); if (on && on.send) { world.msg(on, 'log', 'Você foi desconectado por um administrador.'); on.send({ t: 'bye', kicked: 1 }); world.removePlayer(on, true); } send(res, 200, { ok: !!on }); return true; }
    if (act === 'banir' && (b.name || b.acc)) { if (b.name && !bans.names.includes(low(b.name))) bans.names.push(low(b.name)); if (b.acc && !bans.accs.includes(low(b.acc))) bans.accs.push(low(b.acc)); await saveBans();
      const on = b.name && world.findOnline(b.name); if (on && on.send) { on.send({ t: 'bye', kicked: 1 }); world.removePlayer(on, true); } log('banido', b.name || '', b.acc || ''); send(res, 200, { ok: true, bans }); return true; }
    if (act === 'desbanir') { bans.names = bans.names.filter((x) => x !== low(b.name)); bans.accs = bans.accs.filter((x) => x !== low(b.acc)); await saveBans(); send(res, 200, { ok: true, bans }); return true; }
    if (['nivel', 'silenciar'].includes(act) && b.name && support.editing(String(b.name))) { send(res, 409, { error: 'Personagem em atendimento.' }); return true; }
    if (act === 'nivel' && b.name) { const ok = await setLevel(b.name, b.level); log('nível ajustado', b.name, b.level, ok ? 'ok' : 'não encontrado'); send(res, ok ? 200 : 404, { ok }); return true; }
    if (act === 'denuncias') { const M = world.meta || {}; send(res, 200, { reports: (M.reports || []).slice().reverse(), motivos: RV.MOTIVOS }); return true; }
    if (act === 'resolver' && b.id) { const M = world.meta || {}; const before = (M.reports || []).length; M.reports = (M.reports || []).filter((r) => r.id !== (b.id | 0) && !(b.all && r.name.toLowerCase() === String(b.name || '').toLowerCase())); world.metaDirty = 1; send(res, 200, { ok: true, removed: before - M.reports.length }); return true; }
    if (act === 'opinioes') { send(res, 200, { opinioes: ((world.meta || {}).opinioes || []).slice().reverse(), tipos: RV.OPINIOES }); return true; }
    if (act === 'opiniao' && b.id) { // marca como lida, responde ou apaga
      const M = world.meta || {}, o = (M.opinioes || []).find((x) => x.id === (b.id | 0)); if (!o) { send(res, 404, { error: 'mensagem não encontrada' }); return true; }
      if (b.apagar) M.opinioes = M.opinioes.filter((x) => x !== o); else { o.lida = 1; if (b.resp) { o.resp = String(b.resp).trim().slice(0, 400); o.visto = 0; const on = world.findOnline(o.by); if (on) { world.msg(on, 'log', 'A administração respondeu à sua mensagem: ' + o.resp); world.opMinhas(on); } } }
      world.metaDirty = 1; send(res, 200, { ok: true }); return true; }
    if (act === 'silenciar' && b.name) { const min = Math.max(0, Math.min(60 * 24 * 30, b.min | 0)); const until = min ? Date.now() + min * 60e3 : 0; const on = world.findOnline(b.name);
      if (on) { on.mutedUntil = until; world.msg(on, 'log', min ? `Um administrador silenciou você por ${min} minutos.` : 'Um administrador removeu seu silêncio.'); store.save(world.serialize(on)); log('silenciado', b.name, min); send(res, 200, { ok: true }); return true; }
      const s0 = await store.load(b.name); if (!s0) { send(res, 404, { ok: false }); return true; } s0.mutedUntil = until; await store.writeNow(s0); log('silenciado', b.name, min); send(res, 200, { ok: true }); return true; }
    if (act === 'backup') { try { send(res, 200, await backup('manual')); } catch (e) { send(res, 500, { error: e.message }); } return true; }
    if (act === 'ranking') { send(res, 200, { ok: true, total: await rebuildRank() }); return true; }
    if (act === 'baixar' && /^runavar-[\w-]+\.json\.gz$/.test(url.searchParams.get('f') || '')) { const f = path.join(BDIR, url.searchParams.get('f')); if (!fs.existsSync(f)) { send(res, 404, { error: 'não existe' }); return true; }
      res.writeHead(200, { 'content-type': 'application/gzip', 'content-disposition': `attachment; filename="${path.basename(f)}"`, 'cache-control': 'no-store' }); fs.createReadStream(f).pipe(res); return true; }
    send(res, 404, { error: 'ação desconhecida' }); return true;
  }
  return { handle, editing: support.editing, version: support.version, backup, rebuildRank, isBanned, setLevel, enabled: !!TOKEN, backupDir: BDIR, offsite };
}
module.exports = { setupAdmin };
