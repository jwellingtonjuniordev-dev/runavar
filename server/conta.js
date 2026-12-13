// RUNAVAR — e-mail da conta e recuperação de senha
// ------------------------------------------------------------------------------------------------
// O jogador cadastra um e-mail (Opções → E-mail para recuperar a senha). Em /recuperar ele pede um link,
// que chega por e-mail e vale 1 hora, uma vez só. O e-mail sai por uma API de envio:
//   RUNAVAR_EMAIL_PROVIDER = brevo | resend   (sem isso, a recuperação fica desligada)
//   RUNAVAR_EMAIL_KEY      = chave da API
//   RUNAVAR_EMAIL_FROM     = remetente verificado no provedor (ex.: jogo@runavar.com)
//   RUNAVAR_PUBLIC_URL     = endereço do site (ex.: https://runavar.com); obrigatório para links de confirmação e recuperação
'use strict';
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const EMAIL_RE = /^[^\s@<>"']{1,64}@[^\s@<>"']{1,190}\.[a-z]{2,24}$/i;

function normalizeEmail(value) {
  const email = typeof value === 'string' ? value.trim().toLowerCase() : '';
  return email.length <= 254 && EMAIL_RE.test(email) ? email : '';
}

function setupConta({ RV, store, hashPass, cleanName, log, limited, readBody, send, ipOf, root, sendMail: sendMailOpt, withAcc = (_acc, fn) => fn(), revokeSessions = () => {} }) {
  const PROVIDER = (process.env.RUNAVAR_EMAIL_PROVIDER || RV.CONFIG.emailProvider || '').toLowerCase();
  const KEY = process.env.RUNAVAR_EMAIL_KEY || RV.CONFIG.emailKey || '';
  const FROM = process.env.RUNAVAR_EMAIL_FROM || RV.CONFIG.emailFrom || '';
  const publicUrl = process.env.RUNAVAR_PUBLIC_URL || RV.CONFIG.publicUrl || '';
  const base = /^https:\/\/[a-z\d.-]+(?::\d+)?\/?$/i.test(publicUrl) ? publicUrl.replace(/\/$/, '') : '';
  const enabled = !!(sendMailOpt || (['brevo', 'resend'].includes(PROVIDER) && KEY && FROM));
  const recoveryEnabled = !!(enabled && base);
  const sha = (t) => crypto.createHash('sha256').update(t).digest('hex');

  async function sendMail(to, subject, html, text) {
    if (sendMailOpt) return sendMailOpt(to, subject, html, text);
    if (PROVIDER === 'brevo') {
      const r = await fetch('https://api.brevo.com/v3/smtp/email', { method: 'POST', signal: AbortSignal.timeout(10000), headers: { 'api-key': KEY, 'content-type': 'application/json', accept: 'application/json' }, body: JSON.stringify({ sender: { email: FROM, name: RV.GAME_NAME || 'Runavar' }, to: [{ email: to }], subject, htmlContent: html, textContent: text }) });
      if (!r.ok) throw new Error('Brevo ' + r.status + ' ' + (await r.text()).slice(0, 200));
    } else if (PROVIDER === 'resend') {
      const r = await fetch('https://api.resend.com/emails', { method: 'POST', signal: AbortSignal.timeout(10000), headers: { authorization: 'Bearer ' + KEY, 'content-type': 'application/json' }, body: JSON.stringify({ from: `${RV.GAME_NAME || 'Runavar'} <${FROM}>`, to: [to], subject, html, text }) });
      if (!r.ok) throw new Error('Resend ' + r.status + ' ' + (await r.text()).slice(0, 200));
    } else throw new Error('provedor de e-mail não configurado');
  }

  const mask = (e) => (e ? e.replace(/^(.)(.*)(@.*)$/, (m, a, b, c) => a + '*'.repeat(Math.min(6, b.length)) + c) : '');
  const emailStatus = (a) => ({
    email: mask(a?.email), verified: !!a?.emailVerifiedAt,
    pending: mask(a?.emailConfirm?.email || (!a?.emailVerifiedAt && a?.email) || ''),
    mailOn: recoveryEnabled,
  });
  const matchesToken = (record, token) => record?.exp > Date.now() &&
    /^[\w-]{32}$/.test(token) && /^[a-f0-9]{64}$/.test(record.h) &&
    crypto.timingSafeEqual(Buffer.from(sha(token)), Buffer.from(record.h));

  // Um endereço já confirmado continua válido até a confirmação do substituto.
  async function setEmail(acc, input, resend = false) {
    const email = normalizeEmail(input);
    if (!resend && input && !email) return { error: 'E-mail inválido.' };
    const prepared = await withAcc(acc, async () => {
      const a = await store.loadAccount(acc);
      if (!a) return { error: 'Conta não encontrada.' };
      const previous = a.emailConfirm?.email || a.email || '';
      const next = resend ? (a.emailConfirm?.email || (!a.emailVerifiedAt && a.email)) : email;
      if (resend && !next) return { error: 'Não há e-mail pendente para confirmar.' };
      if (!next) {
        delete a.email; delete a.emailVerifiedAt; delete a.emailConfirm; delete a.reset;
        await store.writeAccount(a);
        return { changed: !!previous, previous, email: '', msg: 'E-mail removido.' };
      }
      if (a.emailVerifiedAt && a.email === next) return { changed: false, email: next, msg: 'Este e-mail já está confirmado.' };
      const canSend = recoveryEnabled && !limited('verify-acc:' + a.acc.toLowerCase(), 5, 3600e3) &&
        !limited('verify-address:' + sha(next), 5, 3600e3);
      if (!canSend && a.emailConfirm?.email === next && a.emailConfirm.exp > Date.now()) {
        return { changed: false, email: next, msg: 'Já existe um link válido. Confira a caixa de entrada ou tente reenviar mais tarde.' };
      }
      const token = canSend ? crypto.randomBytes(24).toString('base64url') : '';
      a.emailConfirm = { email: next, ...(token ? { h: sha(token), exp: Date.now() + 24 * 3600e3 } : {}) };
      await store.writeAccount(a);
      return { changed: previous !== next, previous, email: next, ...(token ? { token, acc: a.acc } : {
        msg: recoveryEnabled ? 'E-mail pendente. Limite de envio atingido. Reenvie mais tarde.' : 'E-mail pendente. O envio de confirmação está indisponível neste servidor.',
      }) };
    });
    if (!prepared.token) return prepared;
    const { token, acc: account, ...result } = prepared;
    const link = `${base}/confirmar-email#c=${encodeURIComponent(account)}&t=${token}`;
    const validity = 'O link vale por 24 horas e só pode ser usado uma vez.';
    try {
      await sendMail(result.email, 'Runavar — confirmar e-mail de recuperação',
        `<p><a href="${link}">Confirmar e-mail de recuperação</a></p><p>${validity}</p>`,
        `Confirme o seu e-mail de recuperação em ${link}\n${validity}`);
      return { ...result, sent: true, msg: 'Link de confirmação enviado. Confira também o spam.' };
    } catch {
      log('erro ao enviar confirmação de e-mail', account);
      return { ...result, sent: false, msg: 'E-mail pendente. Falha no envio. Tente reenviar mais tarde.' };
    }
  }

  async function requestReset(acc) {
    if (!recoveryEnabled) return false;
    return withAcc(acc, async () => {
      const account = await store.loadAccount(acc);
      if (!account?.emailVerifiedAt || !normalizeEmail(account.email)) return false;
      const token = crypto.randomBytes(24).toString('base64url');
      account.reset = { h: sha(token), exp: Date.now() + 3600e3 };
      await store.writeAccount(account);
      const link = `${base}/recuperar?c=${encodeURIComponent(account.acc)}&t=${token}`;
      const message = 'O link vale por 1 hora e só pode ser usado uma vez.';
      await sendMail(account.email, 'Runavar — redefinir senha',
        `<p><a href="${link}">Escolher uma nova senha</a></p><p>${message}</p>`,
        `Escolha uma nova senha em ${link}\n${message}`);
      log('link de senha enviado', account.acc);
      return true;
    });
  }

  async function handle(req, res, url) {
    const p = url.pathname;
    if (req.method === 'GET' && p === '/confirmar-email') {
      send(res, 200, fs.readFileSync(path.join(root, 'site', 'confirmar-email.html'), 'utf8'),
        'text/html; charset=utf-8', { 'cache-control': 'no-store', 'referrer-policy': 'no-referrer' });
      return true;
    }
    if (req.method === 'POST' && p === '/api/confirmar-email') {
      if (limited('confirm-email:' + ipOf(req), 15, 3600e3)) { send(res, 429, { error: 'Muitas tentativas. Tente mais tarde.' }); return true; }
      let body;
      try { body = JSON.parse(await readBody(req)); } catch { send(res, 400, { error: 'Pedido inválido.' }); return true; }
      const acc = cleanName(body?.acc), token = String(body?.t || '');
      const confirmed = acc && acc.length <= 18 && await withAcc(acc, async () => {
        const a = await store.loadAccount(acc);
        if (!matchesToken(a?.emailConfirm, token) || !normalizeEmail(a.emailConfirm.email)) return false;
        a.email = a.emailConfirm.email;
        a.emailVerifiedAt = Date.now();
        delete a.emailConfirm;
        delete a.reset;
        await store.writeAccount(a);
        return true;
      });
      if (!confirmed) { send(res, 400, { error: 'Link inválido, vencido ou já usado. Peça outro nas Opções do jogo.' }); return true; }
      send(res, 200, { ok: true, msg: 'E-mail confirmado. Já pode usá-lo para recuperar a senha.' });
      return true;
    }
    if (req.method === 'GET' && p === '/recuperar') { send(res, 200, fs.readFileSync(path.join(root, 'site', 'recuperar.html'), 'utf8').replace('__LIGADO__', recoveryEnabled ? '1' : '0'), 'text/html; charset=utf-8', { 'cache-control': 'no-store' }); return true; }
    if (req.method === 'POST' && p === '/api/recuperar') {
      if (!recoveryEnabled) { send(res, 503, { error: 'A recuperação por e-mail não está ligada neste servidor. Fale com a administração.' }); return true; }
      if (limited('rec:' + ipOf(req), 5, 3600e3)) { send(res, 429, { error: 'Muitos pedidos. Tente de novo mais tarde.' }); return true; }
      let b; try { b = JSON.parse(await readBody(req)); } catch (e) { send(res, 400, { error: 'Pedido inválido.' }); return true; }
      const acc = cleanName(b && b.acc); const ok = { ok: true, msg: 'Se a conta existir e tiver um e-mail confirmado, o link chega em alguns minutos. Confira também o spam.' };
      if (!acc || limited('rec-acc:' + acc.toLowerCase(), 3, 3600e3)) { send(res, 200, ok); return true; }
      requestReset(acc).catch(() => log('erro ao enviar e-mail de recuperação', acc));
      send(res, 200, ok); return true;
    }
    if (req.method === 'POST' && p === '/api/redefinir') {
      if (limited('redef:' + ipOf(req), 10, 3600e3)) { send(res, 429, { error: 'Muitas tentativas. Tente mais tarde.' }); return true; }
      let b; try { b = JSON.parse(await readBody(req)); } catch (e) { send(res, 400, { error: 'Pedido inválido.' }); return true; }
      const acc = cleanName(b && b.acc), pass = String((b && b.pass) || ''), token = String((b && b.t) || '');
      if (pass.length < 6 || pass.length > 64) { send(res, 400, { error: 'A senha precisa ter de 6 a 64 caracteres.' }); return true; }
      const changed = acc && await withAcc(acc, async () => {
        const a = await store.loadAccount(acc);
        const r = a?.reset;
        if (!a?.emailVerifiedAt || !matchesToken(r, token)) return false;
        a.salt = crypto.randomBytes(12).toString('hex');
        a.pass = hashPass(pass, a.salt);
        delete a.reset;
        await store.writeAccount(a);
        revokeSessions(a.acc);
        log('senha redefinida pelo e-mail', a.acc);
        return true;
      });
      if (!changed) { send(res, 400, { error: 'Link inválido ou vencido. Peça um novo.' }); return true; }
      send(res, 200, { ok: true, msg: 'Senha trocada. Já pode entrar no jogo com a senha nova.' }); return true;
    }
    return false;
  }
  return { handle, setEmail, emailStatus, mask, enabled, sendMail, requestReset };
}
module.exports = { setupConta, normalizeEmail };
