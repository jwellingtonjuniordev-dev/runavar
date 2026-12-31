// Administração do servidor: backups automáticos, ranking que se corrige, banimentos e painel /admin.
// O painel só liga quando existe um token: variável RUNAVAR_ADMIN_TOKEN ou "adminToken" no config.json.
// Backups: um arquivo .json.gz por dia em RUNAVAR_BACKUP_DIR (padrão: pasta "backups" ao lado dos dados),
// guardando os últimos "backupKeep" (padrão 14). Hora do backup diário: "backupHour" (UTC, padrão 4).
const fs = require('fs'), path = require('path'), zlib = require('zlib'), crypto = require('crypto');
const { setupSupport } = require('./support.js');
const { setupOffsite } = require('./offsite.js');

function setupAdmin({ RV, world, store, log, dataDir, root, send: respond, readBody, ipOf, limited, offsiteFetch, conta, validName, addChar, maxChars }) {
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
  const online = () => [...world.players.values()].filter((p) => p.send || p.bg).map((p) => ({ name: p.name, acc: p.acc || '', voc: p.voc, level: p.level, map: RV.MAPS[p.map].name, x: p.x, y: p.y, z: RV.mapZ(p.map) }));
  async function setLevel(name, level) {
    level = Math.max(1, Math.min(5000, level | 0)); const on = world.findOnline(name);
    if (on) { on.level = level; on.exp = RV.expForLevel(level); world.recalc(on); on.hp = on.maxHp; on.mp = on.maxMp; on.dirty.stats = 1; world.msg(on, 'log', `Um administrador ajustou seu nível para ${level}.`); store.save(world.serialize(on)); return true; }
    const s = await store.load(name); if (!s) return false; s.level = level; s.exp = RV.expForLevel(level); await store.writeNow(s); return true;
  }
  // ------------------------------------------------------------ gestão do jogo (1.80): experiência, quedas, itens e personagens
  const gestao = async (act, b, url) => {
    const M = (world.meta = world.meta || {}), erro = (status, error) => ({ status, body: { error } }), ok = (o) => ({ status: 200, body: { ok: true, ...o } });
    const anota = (txt) => { (M.admHist = M.admHist || []).unshift({ at: Date.now(), txt }); M.admHist.length = Math.min(M.admHist.length, 100); world.metaDirty = 1; log('painel:', txt); };
    if (act === 'gestao') {
      const mapas = RV.MAPS.map((d, i) => ({ id: d.id, nome: d.name, nivel: RV.mapLevel(i), abismo: d.abyss || 0, caca: !d.evento && !['town', 'arena'].includes(d.kind) && (d.mons || []).length > 0 })).filter((d) => d.caca && d.abismo <= 40).sort((a, c) => a.abismo - c.abismo || a.nivel - c.nivel);
      return { status: 200, body: { adm: RV.ADM, anuncios: ((world.meta || {}).anuncios || []).filter((a) => a.ate > world.now), tiposAnuncio: RV.ANUNCIOS, testes: RV.CONFIG.testCommands ? 1 : 0, mapas, hist: M.admHist || [], maxChars: maxChars(), raridades: RV.RARITY.slice(0, 5).map((r) => r.name), upMax: RV.UP_MAX, vocs: Object.entries(RV.VOCATIONS).map(([k, v]) => [k, v.name]),
        itens: Object.entries(RV.ITEMS).filter(([k, i]) => !i.mount && k !== 'minerio_ferro').map(([k, i]) => ({ k, nome: i.name, lvl: i.lvl || 0, voc: i.voc || [], junta: i.stack ? 1 : 0, rar: RV.canRarity(k) ? 1 : 0 })) } };
    }
    if (act === 'contas') {
      const q = low(url.searchParams.get('q')).slice(0, 40); if (q.length < 2) return ok({ contas: [] });
      const nomes = (await store.accountNames()).filter((n) => n.toLowerCase().includes(q)).sort().slice(0, 15); const contas = (await Promise.all(nomes.map((n) => store.loadAccount(n)))).filter(Boolean);
      return ok({ contas: contas.map((a) => ({ acc: a.acc, chars: a.chars || [] })) });
    }
    if (act === 'aviso') {
      const a = world.anuncio({ text: b.text, tipo: String(b.tipo || 'aviso'), horas: b.horas, repete: b.repete }); if (!a) return erro(400, 'Escreva pelo menos 3 letras e escolha o tipo.');
      const n = world.players.size; anota(`Anúncio mundial (${RV.ANUNCIOS[a.tipo]}): ${a.text}`); return ok({ msg: `Anúncio enviado para ${n} jogador${n === 1 ? '' : 'es'} online${a.ate ? ' e para quem entrar no prazo' : ''}.` });
    }
    if (act === 'aviso-parar') { if (!world.anuncioParar(b.id | 0)) return erro(404, 'Esse anúncio já terminou.'); anota('Anúncio mundial encerrado'); return ok({ msg: 'Anúncio encerrado.' }); }
    // anúncio automático de uma mudança: o novo substitui o anterior do mesmo assunto; "voltou ao normal" aparece uma vez só
    const conta1 = (chave, text, normal) => { if (b.anunciar) world.anuncio({ text, tipo: 'evento', horas: normal ? 0 : 24, chave }); else if (world.meta.anuncios) world.meta.anuncios = world.meta.anuncios.filter((x) => x.chave !== chave); };
    const vezes = (x) => String(x).replace('.', ',');
    if (act === 'xp') { if (!world.admSet({ maps: b.maps, mult: b.mult }) || !b.maps.length) return erro(400, 'Escolha ao menos um mapa e um valor de 0,1 a 20.');
      { // o texto mostra tudo o que está alterado agora, para quem entrar depois não ler um valor antigo
        const nomes = (ids) => (ids.length > 4 ? `${ids.length} mapas de caça` : ids.map((id) => RV.MAPS[RV.MAP_INDEX[id]].name).join(', ')), grupos = {}; for (const [id, x] of Object.entries(RV.ADM.xp)) if (RV.own(RV.MAP_INDEX, id) != null) (grupos[x] ||= []).push(id);
        const t = Object.entries(grupos).sort((x, y) => y[0] - x[0]).map(([x, ids]) => `×${vezes(x)} em ${nomes(ids)}`).join('; '), mexeu = b.maps.filter((id) => RV.own(RV.MAP_INDEX, id) != null);
        if (mexeu.length) conta1('xp', t ? `Experiência ${t}!` : `A experiência voltou ao normal em ${nomes(mexeu)}.`, !t); }
      anota(`Experiência ×${b.mult} em ${b.maps.length > 4 ? b.maps.length + ' mapas' : b.maps.map((id) => (RV.MAPS[RV.MAP_INDEX[id]] || {}).name || '?').join(', ')}`); return ok({ adm: RV.ADM }); }
    if (act === 'quedas') { if (!world.admSet({ raro: b.raro, sorte: b.sorte, pecas: b.pecas })) return erro(400, 'Valor inválido.'); { const A = RV.ADM, t = [A.raro !== 1 && `chance de itens raros ×${vezes(A.raro)}`, A.sorte !== 1 && `sorte na raridade ×${vezes(A.sorte)}`, A.pecas > 1 && `${A.pecas} peças divinas por vitória contra Fenrir`].filter(Boolean).join(', '); conta1('quedas', t ? t[0].toUpperCase() + t.slice(1) + '!' : 'A chance de itens raros voltou ao normal.', !t); }
      anota(`Itens raros ×${RV.ADM.raro}, sorte ×${RV.ADM.sorte}, ${RV.ADM.pecas} peça(s) divina(s) por vitória`); return ok({ adm: RV.ADM }); }
    if (act === 'queda-item') { if (!world.admSet({ item: String(b.k || ''), mult: b.mult })) return erro(400, 'Escolha um item e um valor de 0 a 100.'); { const x = RV.ADM.itens[b.k] || 1, nm = RV.ITEMS[b.k].name; conta1('item:' + b.k, x === 1 ? `A chance de ${nm} voltou ao normal.` : `Chance de encontrar ${nm} ×${vezes(x)}!`, x === 1); }
      anota(`Chance de ${RV.ITEMS[b.k].name} ×${b.mult}`); return ok({ adm: RV.ADM }); }
    if (act === 'dar-item') {
      const nome = String(b.name || '').trim(), it = RV.own(RV.ITEMS, String(b.k || '')), n = Math.floor(+b.n || 1); if (!validName(nome)) return erro(400, 'Nome de personagem inválido.'); if (!it || it.mount) return erro(400, 'Escolha um item da lista.');
      if (n < 1 || n > (it.stack ? 1000 : 10)) return erro(400, it.stack ? 'Quantidade de 1 a 1000.' : 'Equipamentos: de 1 a 10 por vez.');
      const r = RV.canRarity(b.k) ? Math.max(0, Math.min(4, b.r | 0)) + 10 * Math.max(0, Math.min(RV.UP_MAX, b.up | 0)) : 0, txt = `${n}× ${RV.itemName({ k: b.k, r })}`;
      const on = world.findOnline(nome); if (support.editing(nome)) return erro(409, 'Personagem em atendimento.');
      if (on) { for (let i = 0; i < (it.stack ? 1 : n); i++) world.addItem(on, b.k, it.stack ? n : 1, true, r); on.dirty.inv = 1; world.msg(on, 'log', `A administração enviou: ${txt}.`); world.sendTo(on, { t: 'banner', title: 'Presente da administração', text: txt }); store.save(world.serialize(on)); anota(`${txt} para ${on.name}`); return ok({ msg: `${on.name} recebeu ${txt} agora, no jogo.` }); }
      const res = await support.lock(nome, async () => { if (world.findOnline(nome)) return erro(409, 'O jogador acabou de entrar. Tente de novo.'); const s = await store.load(nome); if (!s) return erro(404, 'Personagem não encontrado.');
        s.bp = RV.compactBackpack(s.bp || []); s.depot = s.depot || []; let onde = 'na mochila';
        for (let i = 0; i < (it.stack ? 1 : n); i++) { const o = r ? { k: b.k, n: it.stack ? n : 1, r } : { k: b.k, n: it.stack ? n : 1 }; if (s.bp.length < RV.bpCap() || RV.backpackStack(s.bp, b.k, r)) RV.mergeBackpackItem(s.bp, o); else if (s.depot.length < RV.depotCap()) { s.depot.push(o); onde = 'no baú'; } else return erro(409, 'A mochila e o baú deste personagem estão cheios.'); }
        await store.writeNow(s); return ok({ nome: s.name, msg: `${s.name} está fora do jogo. ${txt} ficou ${onde}.` }); });
      if (!res) return erro(409, 'Personagem em atendimento.'); if (res.status === 200) anota(`${txt} para ${res.body.nome}`); return res;
    }
    if (act === 'personagem') {
      const acc = String(b.acc || '').trim(); if (!validName(acc)) return erro(400, 'Nome de conta inválido.'); const a = await store.loadAccount(acc); if (!a) return erro(404, 'Conta não encontrada. Escolha uma da pesquisa.');
      if (!RV.own(RV.VOCATIONS, String(b.voc || ''))) return erro(400, 'Escolha a vocação.'); const nv = Math.floor(+b.level || 1); if (nv < 1 || nv > 5000) return erro(400, 'Nível de 1 a 5000.');
      const rr = await addChar(a, b.name, b.voc, { head: '#7a4a1a', body: '#2a5a9a', legs: '#4a3a2a', feet: '#3a2a1a', sex: b.sex === 'f' ? 'f' : 'm' }, true); if (rr.error) return erro(400, rr.error); const s = rr.save;
      if (nv > 1) { s.level = nv; s.exp = RV.expForLevel(nv); s.points = (s.points || 0) + (nv - 1) * RV.POINTS_PER_LEVEL; await store.writeNow(s); }
      anota(`Personagem ${s.name} (${RV.VOCATIONS[s.voc].name}, nível ${nv}) na conta ${a.acc}`); return ok({ msg: `${s.name} foi criado na conta ${a.acc}. Ele já aparece na lista de personagens do jogador.` });
    }
    return null;
  };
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
    if (req.method !== (['estado', 'denuncias', 'opinioes', 'baixar', 'gestao', 'contas'].includes(act) ? 'GET' : 'POST')) {
      send(res, 405, { error: 'Método inválido.' });
      return true;
    }
    { const g = await gestao(act, b, url); if (g) { send(res, g.status, g.body); return true; } }
    if (act === 'estado') { const files = fs.existsSync(BDIR) ? fs.readdirSync(BDIR).filter((f) => f.endsWith('.json.gz')).sort().reverse() : [];
      send(res, 200, { metrics: (world.meta && world.meta.metrics) || null, version: RV.VERSION, online: online(), tickMs: world.lastTickMs || 0, ents: world.ents.size, bans, backups: files, offsite: offsite.status, storage: store.kind, uptime: process.uptime() }); return true; }
    if (act === 'expulsar' && b.name) { const on = world.findOnline(b.name); if (on) { world.msg(on, 'log', 'Você foi desconectado por um administrador.'); world.sendTo(on, { t: 'bye', kicked: 1 }); world.removePlayer(on, true); } send(res, 200, { ok: !!on }); return true; }
    if (act === 'banir' && (b.name || b.acc)) { if (b.name && !bans.names.includes(low(b.name))) bans.names.push(low(b.name)); if (b.acc && !bans.accs.includes(low(b.acc))) bans.accs.push(low(b.acc)); await saveBans();
      const on = b.name && world.findOnline(b.name); if (on) { world.sendTo(on, { t: 'bye', kicked: 1 }); world.removePlayer(on, true); } if (b.acc) for (const o of [...world.players.values()]) if (o.bg && low(o.acc || '') === low(b.acc)) world.removePlayer(o, true); log('banido', b.name || '', b.acc || ''); send(res, 200, { ok: true, bans }); return true; }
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
