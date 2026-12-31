// RUNAVAR — notificações no celular e no computador (Web Push, sem dependências)
// ------------------------------------------------------------------------------------------------
// Avisa quem NÃO está jogando: chefe de evento chegando, alguém da guilda entrou no jogo, venda no Mercado.
// As chaves VAPID são criadas na primeira vez e ficam guardadas no banco (meta "vapid").
// As inscrições ficam por conta (meta "push"). Cada aviso do mesmo tipo vai no máximo a cada 30 minutos.
// Criptografia do conteúdo: RFC 8291 (aes128gcm) com ECDH P-256; assinatura: RFC 8292 (JWT ES256).
'use strict';
const crypto = require('crypto');

const b64u = (b) => Buffer.from(b).toString('base64url');
const unb64u = (s) => Buffer.from(String(s || ''), 'base64url');
const hmac = (key, data) => crypto.createHmac('sha256', key).update(data).digest();

// cifra a mensagem para uma inscrição (o navegador decifra com a chave dele)
function encrypt(sub, payload) {
  const uaPublic = unb64u(sub.keys.p256dh), auth = unb64u(sub.keys.auth);
  if (uaPublic.length !== 65 || auth.length < 16) throw new Error('inscrição inválida');
  const ecdh = crypto.createECDH('prime256v1'); ecdh.generateKeys(); const asPublic = ecdh.getPublicKey();
  const secret = ecdh.computeSecret(uaPublic);
  const ikm = hmac(hmac(auth, secret), Buffer.concat([Buffer.from('WebPush: info\0'), uaPublic, asPublic, Buffer.from([1])]));
  const salt = crypto.randomBytes(16); const prk = hmac(salt, ikm);
  const cek = hmac(prk, Buffer.concat([Buffer.from('Content-Encoding: aes128gcm\0'), Buffer.from([1])])).subarray(0, 16);
  const nonce = hmac(prk, Buffer.concat([Buffer.from('Content-Encoding: nonce\0'), Buffer.from([1])])).subarray(0, 12);
  const c = crypto.createCipheriv('aes-128-gcm', cek, nonce);
  const body = Buffer.concat([c.update(Buffer.concat([Buffer.from(payload), Buffer.from([2])])), c.final(), c.getAuthTag()]);
  const head = Buffer.alloc(21); salt.copy(head, 0); head.writeUInt32BE(4096, 16); head[20] = 65;
  return Buffer.concat([head, asPublic, body]);
}

function setupPush({ RV, store, log, world, fetchImpl }) {
  const doFetch = fetchImpl || ((...a) => fetch(...a));
  let vapid = null, subs = {}, dirty = false; const last = new Map(); // acc|tipo → hora do último aviso
  const contact = process.env.RUNAVAR_PUSH_CONTACT || RV.CONFIG.pushContact || 'mailto:admin@runavar.com';
  const ready = (async () => {
    let v = store.loadMeta ? await store.loadMeta('vapid').catch(() => null) : null;
    if (!v || !v.d) { const { privateKey } = crypto.generateKeyPairSync('ec', { namedCurve: 'prime256v1' }); const j = privateKey.export({ format: 'jwk' }); v = { d: j.d, x: j.x, y: j.y }; if (store.writeMeta) await store.writeMeta('vapid', v).catch(() => {}); }
    vapid = { key: crypto.createPrivateKey({ key: { kty: 'EC', crv: 'P-256', d: v.d, x: v.x, y: v.y }, format: 'jwk' }), pub: b64u(Buffer.concat([Buffer.from([4]), unb64u(v.x), unb64u(v.y)])) };
    subs = (store.loadMeta && (await store.loadMeta('push').catch(() => null))) || {};
  })();
  const save = () => { dirty = true; };
  const t = setInterval(() => { if (dirty && store.writeMeta) { dirty = false; store.writeMeta('push', subs).catch((e) => log('erro ao salvar inscrições', e.message)); } }, 15e3); t.unref && t.unref();

  function jwt(aud) {
    const h = b64u(JSON.stringify({ typ: 'JWT', alg: 'ES256' })), p = b64u(JSON.stringify({ aud, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: contact }));
    const sig = crypto.sign('sha256', Buffer.from(h + '.' + p), { key: vapid.key, dsaEncoding: 'ieee-p1363' }); return `${h}.${p}.${b64u(sig)}`;
  }
  async function sendOne(acc, sub, msg) {
    const u = new URL(sub.endpoint); const r = await doFetch(sub.endpoint, { method: 'POST', headers: { TTL: '3600', Urgency: 'normal', 'Content-Encoding': 'aes128gcm', 'Content-Type': 'application/octet-stream', Authorization: `vapid t=${jwt(u.origin)}, k=${vapid.pub}` }, body: encrypt(sub, JSON.stringify(msg)) });
    if (r.status === 404 || r.status === 410) { const a = subs[acc]; if (a) { a.subs = a.subs.filter((s) => s.endpoint !== sub.endpoint); if (!a.subs.length) delete subs[acc]; save(); } }
    return r.status;
  }
  // msg: { pt: {title, body}, en: {title, body}, tag }
  async function notify(acc, kind, msg) {
    await ready; const k = String(acc || '').toLowerCase(); const a = subs[k]; if (!a || !a.subs.length || (a.off || {})[kind]) return 0;
    const key = k + '|' + kind; if (last.get(key) > Date.now() - (kind === 'heroi' ? 2 : 30) * 60e3) return 0; last.set(key, Date.now());
    let n = 0; for (const s of a.subs) { const m = (s.lang === 'en' ? msg.en : msg.pt) || msg.pt; try { const st = await sendOne(k, s, { title: m.title, body: m.body, tag: msg.tag || kind, url: '/jogar' }); if (st < 300) n++; } catch (e) { log('aviso não enviado', e.message); } }
    return n;
  }
  const onlineAcc = (acc) => { for (const p of world.players.values()) if (p.send && String(p.acc || '').toLowerCase() === acc) return true; return false; };
  async function accOf(name) { const on = world.findOnline(name); if (on) return on.acc || on.name; const s = await store.load(name).catch(() => null); return s ? s.acc || s.name : null; }

  // ---------------------------------------------------------------- o que gera aviso
  world.onNotify = (kind, d) => {
    if (kind === 'event') { // chefe de evento em 10 minutos: avisa todo mundo inscrito que não está jogando
      ready.then(() => { for (const k of Object.keys(subs)) if (!onlineAcc(k)) notify(k, 'event', { tag: 'event', pt: { title: 'Runavar: chefe de evento!', body: 'Um Arauto das Eras vai surgir em 10 minutos. Entre e junte-se à caçada.' }, en: { title: 'Runavar: event boss!', body: 'A Herald of Ages will appear in 10 minutes. Log in and join the hunt.' } }); });
    }
    if (kind === 'friend') accOf(d.name).then((acc) => { if (acc && !onlineAcc(String(acc).toLowerCase())) notify(acc, 'friend', { tag: 'friend', pt: { title: `Runavar: ${d.friend} entrou`, body: `Seu amigo ${d.friend} está jogando agora.` }, en: { title: `Runavar: ${d.friend} is online`, body: `Your friend ${d.friend} is playing now.` } }); });
    if (kind === 'mail') accOf(d.name).then((acc) => { if (acc && !onlineAcc(String(acc).toLowerCase())) notify(acc, 'mail', { tag: 'mail', pt: { title: 'Runavar: carta nova', body: `${d.from} mandou uma carta para ${d.name}.` }, en: { title: 'Runavar: new letter', body: `${d.from} sent a letter to ${d.name}.` } }); });
    if (kind === 'heroi' && d.acc && !onlineAcc(String(d.acc).toLowerCase())) { // 2.5: o herói em segundo plano parou
      const pt = { tempo: 'Ele caçou até o limite de tempo.', vida: 'Vida baixa e sem poções de vida.', mochila: 'A mochila e o baú encheram.', morte: 'Ele morreu e voltou para o templo.', parou: 'A caça automática se desligou.' }, en = { tempo: 'He hunted until the time limit.', vida: 'Low health and no health potions.', mochila: 'The backpack and the chest filled up.', morte: 'He died and returned to the temple.', parou: 'Auto-hunt switched itself off.' };
      notify(d.acc, 'heroi', { tag: 'heroi', pt: { title: d.motivo === 'morte' ? `Runavar: ${d.name} morreu` : `Runavar: ${d.name} parou de caçar`, body: pt[d.motivo] + ' Abra o jogo para ver o resumo.' }, en: { title: d.motivo === 'morte' ? `Runavar: ${d.name} died` : `Runavar: ${d.name} stopped hunting`, body: en[d.motivo] + ' Open the game to see the summary.' } }).catch(() => {});
    }
    if (kind === 'sale') accOf(d.name).then((acc) => { if (acc && !onlineAcc(String(acc).toLowerCase())) notify(acc, 'sale', { tag: 'sale', pt: { title: 'Runavar: venda no Mercado', body: `${d.buyer} comprou ${d.item} por ${d.price} moedas.` }, en: { title: 'Runavar: Market sale', body: `${d.buyer} bought ${d.item} for ${d.price} coins.` } }); });
  };
  async function guildOnline(p) {
    const M = world.meta || {}; const g = p.guild && (M.guilds || {})[p.guild]; if (!g) return;
    const names = Object.keys(g.members || {}).filter((n) => n.toLowerCase() !== p.name.toLowerCase()).slice(0, 60);
    for (const n of names) { if (world.findOnline(n)) continue; const acc = await accOf(n); if (acc && !onlineAcc(String(acc).toLowerCase())) notify(acc, 'guild', { tag: 'guild', pt: { title: `Runavar: ${p.name} entrou`, body: `Alguém da guilda [${g.tag}] está jogando agora.` }, en: { title: `Runavar: ${p.name} is online`, body: `Someone from the [${g.tag}] guild is playing now.` } }); }
  }

  // ---------------------------------------------------------------- inscrição (mensagem do jogo)
  async function subscribe(acc, m) {
    await ready; const k = String(acc).toLowerCase();
    if (m.off) { if (m.endpoint && subs[k]) { subs[k].subs = subs[k].subs.filter((s) => s.endpoint !== m.endpoint); if (!subs[k].subs.length) delete subs[k]; } save(); return { ok: true, on: false }; }
    const s = m.sub; if (!s || typeof s.endpoint !== 'string' || !/^https:\/\//.test(s.endpoint) || s.endpoint.length > 600 || !s.keys || !s.keys.p256dh || !s.keys.auth) return { ok: false, msg: 'Inscrição inválida.' };
    const a = (subs[k] = subs[k] || { subs: [] }); a.subs = a.subs.filter((x) => x.endpoint !== s.endpoint); a.subs.push({ endpoint: s.endpoint, keys: { p256dh: String(s.keys.p256dh).slice(0, 200), auth: String(s.keys.auth).slice(0, 60) }, lang: m.lang === 'en' ? 'en' : 'pt', at: Date.now() });
    if (a.subs.length > 5) a.subs.splice(0, a.subs.length - 5); save(); return { ok: true, on: true };
  }
  return { ready, notify, subscribe, guildOnline, publicKey: () => vapid && vapid.pub, _subs: () => subs };
}
module.exports = { setupPush, encrypt };
