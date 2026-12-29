'use strict';

const crypto = require('node:crypto');

const ADMIN_EMAIL = 'jwellingtonjuniordev@gmail.com';
const equal = (a, b) => {
  const x = Buffer.from(a), y = Buffer.from(b);
  return x.length === y.length && crypto.timingSafeEqual(x, y);
};

function setupSupport({ RV, world, store, conta, validName, limited, log }) {
  const changing = new Set();
  const versions = new Map();
  const editing = (name) => changing.has(name.toLowerCase());
  const version = (name) => versions.get(name.toLowerCase()) || 0;
  let challenge, session;
  let queue = Promise.resolve();
  const serialize = (fn) => {
    const next = queue.then(fn);
    queue = next.catch(() => {});
    return next;
  };
  const authorized = (req) => !!(session && session.expires > Date.now() &&
    equal(session.token, String(req.headers['x-admin-session'] || '')));
  const fail = (status, error) => ({ status, body: { error } });
  const result = (body) => ({ status: 200, body });
  const itemView = (slot, item) => ({ slot, key: item.k, quantity: item.n || 1, name: RV.itemName(item) });
  const revision = (character) => {
    const { pass, salt, ...data } = character;
    return crypto.createHash('sha256').update(JSON.stringify(data)).digest('hex');
  };
  const chestMaps = new Map([...world.maps.entries()].filter(([, map]) => map.chests?.length)
    .map(([index, map]) => [map.id, RV.MAPS[index].name]));

  async function login(act, body) {
    if (!conta.enabled) return fail(503, 'Configure o envio de e-mail do Runavar para entrar no painel de suporte.');
    if (act === 'suporte/codigo') {
      if (limited('support-code', 3, 10 * 60e3)) return fail(429, 'Aguarde antes de pedir outro código.');
      const code = String(crypto.randomInt(10000000, 100000000));
      const pending = { code, expires: Date.now() + 10 * 60e3, attempts: 5 };
      challenge = pending;
      try {
        await conta.sendMail(ADMIN_EMAIL, 'Runavar — código administrativo',
          `<p>Seu código é <strong>${code}</strong>. Ele vale por 10 minutos.</p>`,
          `Seu código é ${code}. Ele vale por 10 minutos.`);
      } catch {
        if (challenge === pending) challenge = null;
        return fail(502, 'O servidor de e-mail não aceitou o envio do código.');
      }
      return result({ ok: true, email: ADMIN_EMAIL });
    }
    if (!challenge || challenge.expires <= Date.now() || challenge.attempts <= 0 ||
        !(challenge.attempts-- && equal(challenge.code, String(body.code || '')))) {
      return fail(401, 'Código inválido ou vencido.');
    }
    challenge = null;
    session = { token: crypto.randomBytes(32).toString('base64url'), expires: Date.now() + 30 * 60e3 };
    log('sessão de suporte iniciada', ADMIN_EMAIL);
    return result({ session: session.token });
  }

  async function accountList(url) {
    const query = (url.searchParams.get('q') || '').slice(0, 80).trim().toLowerCase();
    const page = Math.max(0, Number.parseInt(url.searchParams.get('page'), 10) || 0);
    const names = (await store.accountNames()).filter((name) => name.toLowerCase().includes(query)).sort();
    const accounts = (await Promise.all(names.slice(page * 20, page * 20 + 20)
      .map((name) => store.loadAccount(name)))).filter(Boolean);
    return result({ total: names.length, page, accounts: accounts.map((a) => ({
      name: a.acc, ...conta.emailStatus(a), characters: a.chars || [], created: a.created,
    })) });
  }

  async function character(name) {
    if (!validName(name)) return fail(400, 'Nome de personagem inválido.');
    const online = world.findOnline(name);
    const s = online ? world.serialize(online) : await store.load(name);
    if (!s) return fail(404, 'Personagem não encontrado.');
    s.bp = RV.compactBackpack(s.bp);
    const contents = (items) => Object.entries(items || {}).filter(([, item]) => item)
      .map(([slot, item]) => itemView(slot, item));
    const account = s.acc && await store.loadAccount(s.acc);
    return result({
      name: s.name, account: account?.acc, recoveryEmail: conta.mask(account?.email), recoveryVerified: !!account?.emailVerifiedAt, recoveryPending: conta.emailStatus(account).pending, level: s.level, vocation: RV.VOCATIONS[s.voc]?.name,
      online: !!online, gold: s.gold, map: RV.MAPS[s.map]?.name, revision: revision(s),
      inventory: contents(s.bp), equipment: contents(s.eq), depot: contents(s.depot), overflow: contents(s.overflow),
      chests: [...chestMaps].map(([key, name]) => ({ key, name, opened: !!s.quests?.chests?.[key] })),
    });
  }

  async function record(details) {
    const audit = (await store.loadMeta('supportAudit')) || [];
    audit.unshift({ at: Date.now(), by: ADMIN_EMAIL, ...details });
    await store.writeMeta('supportAudit', audit.slice(0, 200));
  }

  async function assignEmail(body) {
    const name = typeof body.account === 'string' ? body.account.trim() : '';
    const email = typeof body.email === 'string' ? body.email.trim() : '';
    const reason = typeof body.reason === 'string' ? body.reason.trim() : '';
    if (!validName(name)) return fail(400, 'Nome de conta inválido.');
    if (!email || !reason || reason.length > 200) return fail(400, 'Informe o e-mail e o motivo da alteração.');
    const saved = await conta.setEmail(name, email);
    if (saved.error) return fail(400, saved.error);
    if (saved.changed) await record({
      action: 'Confirmação de e-mail solicitada', target: name, reason,
      previous: conta.mask(saved.previous) || 'Sem e-mail cadastrado', current: conta.mask(saved.email),
    });
    return result({ ok: true, changed: saved.changed, sent: !!saved.sent, msg: saved.msg });
  }

  async function resetPassword(body) {
    const name = typeof body.account === 'string' ? body.account.trim() : '';
    if (!validName(name)) return fail(400, 'Nome de conta inválido.');
    const publicUrl = process.env.RUNAVAR_PUBLIC_URL || RV.CONFIG.publicUrl;
    if (!publicUrl || !/^https:\/\/[a-z\d.-]+(?::\d+)?\/?$/i.test(publicUrl)) {
      return fail(503, 'Configure RUNAVAR_PUBLIC_URL com o endereço HTTPS do jogo.');
    }
    if (limited('support-reset:' + name.toLowerCase(), 3, 3600e3)) return fail(429, 'Aguarde antes de reenviar.');
    let sent;
    try {
      sent = await conta.requestReset(name);
    } catch {
      return fail(502, 'Falha ao enviar o link de recuperação.');
    }
    if (!sent) return fail(409, 'Conta sem e-mail confirmado ou envio indisponível.');
    await record({ action: 'Recuperação enviada', target: name });
    return result({ ok: true });
  }

  function editItem(s, body) {
    const quantity = body.quantity;
    if (!Number.isSafeInteger(quantity) || quantity < 1) return 'Informe uma quantidade inteira positiva.';
    if (body.operation === 'grant') {
      const item = RV.own(RV.ITEMS, body.item);
      if (!item || item.mount || quantity > 100 || (body.target === 'depot' && !item.stack && quantity !== 1)) return 'Item ou quantidade inválida.';
      if (!['bp', 'depot'].includes(body.target)) return 'Selecione mochila ou depósito.';
      const list = (s[body.target] ||= []);
      const cap = body.target === 'bp' ? RV.bpCap() : RV.depotCap();
      if (body.target === 'bp') {
        if (list.length >= cap && !RV.backpackStack(list, body.item, 0)) return 'A mochila está cheia.';
        RV.mergeBackpackItem(list, { k: body.item, n: quantity });
        return null;
      }
      const stack = item.stack && list.find((entry) => entry.k === body.item && !entry.r && entry.n + quantity <= 100);
      if (stack) stack.n += quantity;
      else {
        if (list.length >= cap) return 'A mochila ou o depósito está cheio.';
        list.push({ k: body.item, n: quantity });
      }
      return null;
    }
    if (body.operation !== 'remove' || !['bp', 'depot', 'eq', 'overflow'].includes(body.target)) return 'Operação inválida.';
    const list = s[body.target] || [];
    const slot = body.slot;
    if (body.target !== 'eq' && (!Number.isInteger(slot) || slot < 0)) return 'Posição inválida.';
    const item = RV.own(list, slot);
    if (!item?.k || quantity > (item.n || 1)) return 'Item ou quantidade indisponível.';
    body.item = item.k;
    if (quantity < (item.n || 1)) item.n -= quantity;
    else if (Array.isArray(list)) list.splice(slot, 1);
    else delete list[slot];
    return null;
  }

  async function changeCharacter(act, body) {
    const name = typeof body.name === 'string' ? body.name.trim() : '';
    if (!validName(name)) return fail(400, 'Nome de personagem inválido.');
    const key = name.toLowerCase();
    changing.add(key);
    versions.set(key, version(name) + 1);
    try {
      if (world.findOnline(name)) return fail(409, 'O personagem precisa sair do jogo antes da alteração.');
      await store.flush();
      let s = await store.load(name);
      if (!s) return fail(404, 'Personagem não encontrado.');
      s.bp = RV.compactBackpack(s.bp);
      if (body.revision !== revision(s)) return fail(409, 'A ficha mudou. Atualize o personagem e tente novamente.');
      const reason = typeof body.reason === 'string' ? body.reason.trim().slice(0, 200) : '';
      if (!reason) return fail(400, 'Informe o motivo da alteração.');
      const audit = { target: s.name, reason };
      if (act === 'suporte/reset-personagem' || act === 'suporte/restaurar-personagem') {
        if (body.confirm !== s.name) return fail(400, 'Digite o nome exato do personagem para confirmar.');
        let fresh;
        if (act === 'suporte/restaurar-personagem') {
          if (typeof body.backup !== 'string' || !/^[a-f0-9-]{36}$/.test(body.backup)) return fail(400, 'Identificador de cópia inválido.');
          const saved = (await store.loadMeta('support-reset-' + body.backup))?.character;
          if (!saved || saved.name !== s.name || (saved.acc || '') !== (s.acc || '')) return fail(404, 'Cópia deste personagem não encontrada.');
          fresh = saved;
        } else fresh = RV.newCharacter(s.name, s.voc, s.outfit);
        const backup = crypto.randomUUID();
        const { pass, salt, ...snapshot } = s;
        for (const field of ['acc', 'created', 'pass', 'salt', 'guild', 'friends', 'mutedUntil']) {
          if (Object.hasOwn(s, field)) fresh[field] = s[field];
        }
        await store.writeMeta('support-reset-' + backup, { at: Date.now(), character: snapshot });
        s = fresh;
        Object.assign(audit, { action: act === 'suporte/reset-personagem' ? 'Personagem reiniciado' : 'Personagem restaurado', backup });
      } else if (act === 'suporte/bau') {
        if (!chestMaps.has(body.chest) || !s.quests?.chests?.[body.chest]) return fail(400, 'O baú ainda não foi aberto ou não existe.');
        delete s.quests.chests[body.chest];
        Object.assign(audit, { action: 'Baú reaberto', chest: body.chest });
      } else if (act === 'suporte/recurso') {
        const { resource, amount } = body;
        if (!Number.isSafeInteger(amount) || amount <= 0) return fail(400, 'Informe um valor inteiro positivo.');
        if (resource === 'gold') {
          const previous = s.gold || 0;
          const balance = previous + amount;
          if (!Number.isSafeInteger(balance)) return fail(400, 'O saldo ultrapassa o limite permitido.');
          s.gold = balance;
          Object.assign(audit, { action: 'Ouro entregue', quantity: amount, previous, current: balance });
        } else if (resource === 'level') {
          if (amount <= s.level || amount > 5000) return fail(400, 'Informe um nível acima do atual, até 5000.');
          const previous = s.level;
          s.points = (s.points || 0) + (amount - previous) * RV.POINTS_PER_LEVEL;
          s.level = amount;
          s.exp = RV.expForLevel(amount);
          Object.assign(audit, { action: 'Nível aumentado', previous, current: amount });
        } else return fail(400, 'Recurso inválido.');
      } else {
        const error = editItem(s, body);
        if (error) return fail(400, error);
        Object.assign(audit, { action: body.operation === 'grant' ? 'Item entregue' : 'Item removido',
          item: body.item, quantity: body.quantity, location: body.target });
      }
      await store.writeNow(s);
      await record(audit);
      return result({ ok: true, backup: audit.backup, action: audit.action });
    } finally {
      versions.set(key, version(name) + 1);
      changing.delete(key);
    }
  }

  async function handle(act, req, url, body) {
    if (act === 'suporte/codigo' || act === 'suporte/entrar') {
      return req.method === 'POST' ? login(act, body) : fail(405, 'Use POST.');
    }
    if (!authorized(req)) return fail(401, 'Sessão administrativa expirada. Entre com um novo código.');
    if (req.method === 'GET') {
      if (act === 'suporte/contas') return accountList(url);
      if (act === 'suporte/personagem') return character((url.searchParams.get('name') || '').trim());
      if (act === 'suporte/auditoria') return result({ entries: (await store.loadMeta('supportAudit')) || [] });
      if (act === 'suporte/catalogo') return result({ items: Object.entries(RV.ITEMS)
        .filter(([, item]) => !item.mount).map(([key, item]) => ({ key, name: item.name, stack: !!item.stack })) });
    }
    if (req.method === 'POST') {
      if (act === 'suporte/sair') { session = null; return result({ ok: true }); }
      const whileAuthorized = (fn) => serialize(() => authorized(req) ? fn() : fail(401, 'Sessão administrativa expirada.'));
      if (act === 'suporte/email') return whileAuthorized(() => assignEmail(body));
      if (act === 'suporte/reset-senha') return whileAuthorized(() => resetPassword(body));
      if (['suporte/recurso', 'suporte/item', 'suporte/bau', 'suporte/reset-personagem', 'suporte/restaurar-personagem'].includes(act)) {
        return whileAuthorized(() => changeCharacter(act, body));
      }
    }
    return fail(404, 'Ação desconhecida.');
  }
  // 1.80: segura um personagem desligado enquanto o painel grava nele (o login espera e relê a ficha)
  async function lock(name, fn) {
    const key = name.toLowerCase(); if (changing.has(key)) return null; changing.add(key); versions.set(key, version(name) + 1);
    try { await store.flush(); return await fn(); } finally { versions.set(key, version(name) + 1); changing.delete(key); }
  }
  return { handle, authorized, editing, version, lock };
}

module.exports = { setupSupport };
