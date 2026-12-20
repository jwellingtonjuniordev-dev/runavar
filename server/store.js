const crypto = require('crypto');
// Onde os personagens ficam guardados.
//  - Arquivos (padrão): uma pasta com um JSON por personagem. Ideal para VPS e para o app desktop.
//  - Upstash Redis (REST): usado quando UPSTASH_REDIS_REST_URL e UPSTASH_REDIS_REST_TOKEN existem.
//    Necessário em hospedagens sem disco permanente (Koyeb, Render), que apagam arquivos ao reiniciar.
// As gravações entram numa fila que junta várias mudanças do mesmo personagem numa só (economiza comandos).
const fs = require('fs'), path = require('path');

const summary = (s) => ({ name: s.name, voc: s.voc, level: s.level, exp: s.exp, pvpKills: s.pvpKills || 0, deaths: s.deaths || 0, main: (s.quests && s.quests.main) || 0, outfit: s.outfit });
const key = (name) => name.toLowerCase();

function fileStore(dir) {
  fs.mkdirSync(dir, { recursive: true });
  const fileOf = (name) => path.join(dir, encodeURIComponent(key(name)) + '.json');
  return {
    kind: 'arquivos', where: dir,
    async load(name) { try { return JSON.parse(fs.readFileSync(fileOf(name), 'utf8')); } catch (e) { return null; } },
    async write(s) { const f = fileOf(s.name); fs.writeFileSync(f + '.tmp', JSON.stringify(s)); fs.renameSync(f + '.tmp', f); },
    // contas (várias personagens por conta) ficam numa subpasta própria
    async loadAccount(acc) { try { return JSON.parse(fs.readFileSync(path.join(dir, 'contas', encodeURIComponent(key(acc)) + '.json'), 'utf8')); } catch (e) { return null; } },
    async accountNames() {
      const dir = path.join(this.where, 'contas');
      if (!fs.existsSync(dir)) return [];
      return fs.readdirSync(dir).filter((f) => f.endsWith('.json')).map((f) => decodeURIComponent(f.slice(0, -5)));
    },
    async writeAccount(a) { const d = path.join(dir, 'contas'); fs.mkdirSync(d, { recursive: true }); const f = path.join(d, encodeURIComponent(key(a.acc)) + '.json'); fs.writeFileSync(f + '.tmp', JSON.stringify(a)); fs.renameSync(f + '.tmp', f); },
    async list() { const out = []; for (const f of fs.readdirSync(dir)) { if (!f.endsWith('.json')) continue; try { out.push(summary(JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')))); } catch (e) {} } return out; },
    // dados gerais do servidor (banimentos, métricas...)
    async loadMeta(k) { try { return JSON.parse(fs.readFileSync(path.join(dir, 'meta', k + '.json'), 'utf8')); } catch (e) { return null; } },
    async writeMeta(k, v) { const d = path.join(dir, 'meta'); fs.mkdirSync(d, { recursive: true }); fs.writeFileSync(path.join(d, k + '.json.tmp'), JSON.stringify(v)); fs.renameSync(path.join(d, k + '.json.tmp'), path.join(d, k + '.json')); },
    // tudo de uma vez (para o backup)
    async dumpAll() { const read = (d) => { const out = []; if (!fs.existsSync(d)) return out; for (const f of fs.readdirSync(d)) if (f.endsWith('.json')) { try { out.push(JSON.parse(fs.readFileSync(path.join(d, f), 'utf8'))); } catch (e) {} } return out; };
      const md = path.join(dir, 'meta'); const meta = {}; if (fs.existsSync(md)) for (const f of fs.readdirSync(md)) if (f.endsWith('.json')) { try { meta[f.slice(0, -5)] = JSON.parse(fs.readFileSync(path.join(md, f), 'utf8')); } catch (e) {} }
      return { players: read(dir), accounts: read(path.join(dir, 'contas')), meta }; },
    async rebuildRank() { return (await this.list()).length; },
  };
}

function upstashStore(url, token, prefix = 'rv') {
  url = url.replace(/\/+$/, '');
  const run = async (cmds) => {
    const res = await fetch(url + '/pipeline', { method: 'POST', headers: { authorization: 'Bearer ' + token, 'content-type': 'application/json' }, body: JSON.stringify(cmds), signal: AbortSignal.timeout(10000) });
    if (!res.ok) throw new Error('Upstash respondeu ' + res.status + ': ' + (await res.text()).slice(0, 200));
    const out = await res.json(); for (const r of out) if (r.error) throw new Error('Upstash: ' + r.error); return out.map((r) => r.result);
  };
  const pk = (name) => `${prefix}:p:${key(name)}`, rank = `${prefix}:rank`;
  return {
    kind: 'upstash', where: new URL(url).host,
    async load(name) { const [v] = await run([['GET', pk(name)]]); return v ? JSON.parse(v) : null; },
    async write(s) { await run([['SET', pk(s.name), JSON.stringify(s)], ['HSET', rank, key(s.name), JSON.stringify(summary(s))]]); },
    async loadAccount(acc) { const [v] = await run([['GET', `${prefix}:a:${key(acc)}`]]); return v ? JSON.parse(v) : null; },
    async accountNames() {
      const start = `${prefix}:a:`;
      return [...new Set(await this.scanKeys(start + '*'))].map((k) => k.slice(start.length));
    },
    async writeAccount(a) { await run([['SET', `${prefix}:a:${key(a.acc)}`, JSON.stringify(a)]]); },
    async list() { const [flat] = await run([['HGETALL', rank]]); const out = []; for (let i = 1; i < (flat || []).length; i += 2) { try { out.push(JSON.parse(flat[i])); } catch (e) {} } return out; },
    async ping() { await run([['PING']]); },
    async loadMeta(k) { const [v] = await run([['GET', `${prefix}:m:${k}`]]); return v ? JSON.parse(v) : null; },
    async writeMeta(k, v) { await run([['SET', `${prefix}:m:${k}`, JSON.stringify(v)]]); },
    async scanKeys(match) { const keys = []; let cur = '0'; do { const [r] = await run([['SCAN', cur, 'MATCH', match, 'COUNT', 500]]); cur = String(r[0]); keys.push(...r[1]); } while (cur !== '0' && keys.length < 200000); return keys; },
    async mget(keys) { const out = []; for (let i = 0; i < keys.length; i += 200) { const [vals] = await run([['MGET', ...keys.slice(i, i + 200)]]); for (const v of vals || []) if (v) { try { out.push(JSON.parse(v)); } catch (e) {} } } return out; },
    async dumpAll() { const mk = await this.scanKeys(`${prefix}:m:*`); const meta = {}; for (const k of mk) { const v = await this.loadMeta(k.slice(prefix.length + 3)); if (v != null) meta[k.slice(prefix.length + 3)] = v; } return { players: await this.mget(await this.scanKeys(`${prefix}:p:*`)), accounts: await this.mget(await this.scanKeys(`${prefix}:a:*`)), meta }; },
    // o ranking é guardado à parte: refaz a partir dos personagens (corrige qualquer diferença)
    async rebuildRank() { const players = await this.mget(await this.scanKeys(`${prefix}:p:*`)); const cmds = [['DEL', rank]]; for (const s of players) cmds.push(['HSET', rank, key(s.name), JSON.stringify(summary(s))]); for (let i = 0; i < cmds.length; i += 300) await run(cmds.slice(i, i + 300)); return players.length; },
  };
}

// fila de gravação: guarda só a versão mais recente de cada personagem e tenta de novo se falhar
function withQueue(store, log) {
  const pending = new Map(); const written = new Map(); let busy = null, failures = 0;
  const flush = async () => {
    if (busy) return busy;
    busy = (async () => {
      while (pending.size) {
        const [k, s] = pending.entries().next().value; pending.delete(k);
        const str = JSON.stringify(s), sum = crypto.createHash('sha1').update(str).digest('base64'); if (written.get(k) === sum) continue;
        try { await store.write(s); written.set(k, sum); failures = 0; }
        catch (e) { if (!pending.has(k)) pending.set(k, s); failures++; log('erro ao salvar', s.name, e.message); await new Promise((r) => setTimeout(r, Math.min(30000, 1000 * failures))); if (failures > 5) break; }
      }
    })().finally(() => { busy = null; });
    return busy;
  };
  const timer = setInterval(() => { if (pending.size) flush(); }, 2000); timer.unref();
  return Object.assign(Object.create(store), {
    save(s) { pending.set(key(s.name), JSON.parse(JSON.stringify(s))); },
    async load(name) { const k = key(name); if (pending.has(k)) return JSON.parse(JSON.stringify(pending.get(k))); return store.load(name); },
    async writeNow(s) { pending.delete(key(s.name)); await store.write(s); written.set(key(s.name), crypto.createHash('sha1').update(JSON.stringify(s)).digest('base64')); },
    flush, async close() { clearInterval(timer); await flush(); },
  });
}

function createStore({ dataDir, log = () => {} }) {
  const url = process.env.UPSTASH_REDIS_REST_URL, token = process.env.UPSTASH_REDIS_REST_TOKEN;
  const base = url && token ? upstashStore(url, token, process.env.RUNAVAR_PREFIX || 'rv') : fileStore(dataDir);
  return withQueue(base, log);
}
module.exports = { createStore, fileStore, upstashStore, summary };
