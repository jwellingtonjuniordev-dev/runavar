// RUNAVAR — amigos e correio (carregado depois de temporadas.js)
// ------------------------------------------------------------------------------------------------
// Amigos: lista de até 100 nomes por personagem; avisa quando um amigo entra ou sai (e, pelo servidor,
// manda notificação para quem está fora do jogo). Correio: cartas com texto, até 5 itens e moedas,
// entregues mesmo a quem está offline. Enviar só nas cidades; custa 10 moedas + 5 por item.
// Os dados ficam em world.meta (salvos pelo servidor): fans (quem tem você como amigo) e mail (caixas).
(function () {
const RV = (globalThis.RV = globalThis.RV || {});
const W = RV.World && RV.World.prototype; if (!W) return;
const low = (s) => String(s || '').trim().toLowerCase();
const NAME = /^[A-Za-zÀ-ÿ][A-Za-zÀ-ÿ' ]{2,17}$/;
RV.MAIL_MAX = 50; RV.MAIL_ITEMS = 5; RV.FRIENDS_MAX = 100;
const meta = (w) => { w.meta = w.meta || {}; const m = w.meta; m.fans = m.fans || {}; m.mail = m.mail || {}; m.mailId = m.mailId || 1; return m; };
const touch = (w) => { w.metaDirty = 1; };

const prev = W.handleSys;
W.handleSys = function (p, m) {
  switch (m.t) {
    case 'fAdd': return this.friendAdd(p, String(m.name || ''));
    case 'fDel': return this.friendDel(p, String(m.name || ''));
    case 'fList': return this.sendFriends(p);
    case 'mailList': return this.sendMail(p);
    case 'mailSend': return this.mailSend(p, m);
    case 'mailTake': return this.mailTake(p, m.id | 0);
    case 'mailDel': return this.mailDel(p, m.id | 0);
  }
  return prev.call(this, p, m);
};

// ---------------------------------------------------------------- amigos
W.friendAdd = function (p, name) {
  name = name.trim().replace(/\s+/g, ' '); if (!NAME.test(name)) { this.msg(p, 'log', 'Nome inválido.'); return; }
  if (low(name) === low(p.name)) { this.msg(p, 'log', 'Você não pode adicionar a si mesmo.'); return; }
  p.friends = p.friends || []; if (p.friends.some((n) => low(n) === low(name))) { this.msg(p, 'log', `${name} já está na sua lista.`); return; }
  if (p.friends.length >= RV.FRIENDS_MAX) { this.msg(p, 'log', `Sua lista já tem ${RV.FRIENDS_MAX} amigos.`); return; }
  const on = this.findOnline(name); const fix = on ? on.name : name;
  const add = () => { p.friends.push(fix); const M = meta(this); const f = (M.fans[low(fix)] = M.fans[low(fix)] || []); if (!f.includes(p.name)) f.push(p.name); touch(this); this.msg(p, 'log', `${fix} entrou na sua lista de amigos.`); this.sendFriends(p); };
  if (on || !this.nameExists) return add();
  this.nameExists(fix).then((ok) => { if (!this.ents.has(p.id)) return; if (ok) add(); else this.msg(p, 'log', `Não existe personagem chamado ${fix}.`); });
};
W.friendDel = function (p, name) {
  p.friends = (p.friends || []).filter((n) => low(n) !== low(name)); const M = meta(this); const f = M.fans[low(name)]; if (f) { M.fans[low(name)] = f.filter((n) => low(n) !== low(p.name)); if (!M.fans[low(name)].length) delete M.fans[low(name)]; touch(this); }
  this.sendFriends(p);
};
W.sendFriends = function (p) {
  const list = (p.friends || []).map((n) => { const o = this.findOnline(n); return o && o.send ? { name: o.name, on: 1, lv: o.level, voc: o.voc, map: RV.MAPS[o.map].name } : { name: n, on: 0 }; });
  list.sort((a, b) => b.on - a.on || a.name.localeCompare(b.name)); this.sendTo(p, { t: 'friends', list });
};
// a cada poucos segundos: quem entrou e quem saiu (avisa quem tem a pessoa como amigo)
W.socialTick = function () {
  const now = new Set(); for (const p of this.players.values()) if (p.send) now.add(p.name);
  const was = this._onlineNames || now; this._onlineNames = now; const M = meta(this);
  const tell = (name, on) => { for (const fan of M.fans[low(name)] || []) { const f = this.findOnline(fan); if (f && f.send) { this.msg(f, 'log', on ? `Seu amigo ${name} entrou no jogo.` : `Seu amigo ${name} saiu do jogo.`); this.sendFriends(f); } else if (on && this.onNotify) this.onNotify('friend', { name: fan, friend: name }); } };
  for (const n of now) if (!was.has(n)) { tell(n, true); const p = this.findOnline(n); const box = M.mail[low(n)] || []; const unread = box.filter((c) => !c.read).length; if (p && unread) this.msg(p, 'log', `Você tem ${unread} ${unread === 1 ? 'carta nova' : 'cartas novas'} no Correio.`); }
  for (const n of was) if (!now.has(n)) tell(n, false);
};

// ---------------------------------------------------------------- correio
W.sendMail = function (p) { const box = meta(this).mail[low(p.name)] || []; this.sendTo(p, { t: 'mail', box: box.slice().reverse() }); };
W.mailSend = function (p, m) {
  const to = String(m.to || '').trim().replace(/\s+/g, ' '); const txt = String(m.txt || '').slice(0, 500); const gold = Math.max(0, Math.floor(+m.gold || 0));
  if (!NAME.test(to)) { this.msg(p, 'log', 'Nome do destinatário inválido.'); return; }
  if (low(to) === low(p.name)) { this.msg(p, 'log', 'Você não pode mandar uma carta para si mesmo.'); return; }
  if (!this.inTown(p)) { this.msg(p, 'log', 'O Correio só funciona dentro das cidades.'); return; }
  const idx = [...new Set((Array.isArray(m.items) ? m.items : []).map((x) => x | 0))].filter((i) => p.bp[i]).slice(0, RV.MAIL_ITEMS + 1);
  if (idx.length > RV.MAIL_ITEMS) { this.msg(p, 'log', `No máximo ${RV.MAIL_ITEMS} itens por carta.`); return; }
  if (idx.some((i) => (RV.ITEMS[p.bp[i].k] || {}).quest)) { this.msg(p, 'log', 'Itens de missão não podem ir pelo Correio.'); return; }
  if (!txt.trim() && !idx.length && !gold) { this.msg(p, 'log', 'Escreva algo ou anexe itens ou moedas.'); return; }
  const fee = 10 + 5 * idx.length; if (p.gold < gold + fee) { this.msg(p, 'log', `Moedas insuficientes: a carta custa ${fee} moedas${gold ? ` além das ${gold} enviadas` : ''}.`); return; }
  const deliver = (fix) => {
    if (!this.ents.has(p.id)) return; const M = meta(this); const box = (M.mail[low(fix)] = M.mail[low(fix)] || []);
    if (box.length >= RV.MAIL_MAX) { this.msg(p, 'log', `A caixa de ${fix} está cheia.`); return; }
    // confere de novo (a mochila pode ter mudado enquanto procurava o destinatário)
    const its = idx.map((i) => p.bp[i]).filter(Boolean); if (its.length !== idx.length || p.gold < gold + fee) { this.msg(p, 'log', 'A mochila mudou; tente de novo.'); return; }
    for (const it of its) p.bp.splice(p.bp.indexOf(it), 1); p.gold -= gold + fee; p.dirty.inv = 1;
    const c = { id: M.mailId++, from: p.name, at: Date.now(), txt, items: its.map((it) => ({ k: it.k, n: it.n, r: it.r | 0 })), gold, read: 0 }; box.push(c); touch(this);
    this.msg(p, 'log', `Carta enviada para ${fix}${its.length || gold ? ' com ' + [its.length ? `${its.length} ${its.length === 1 ? 'item' : 'itens'}` : '', gold ? `${gold} moedas` : ''].filter(Boolean).join(' e ') : ''} (custo ${fee} moedas).`);
    const o = this.findOnline(fix); if (o && o.send) { this.msg(o, 'log', `Você recebeu uma carta de ${p.name}. Abra o Correio.`); this.sendTo(o, { t: 'mailNew', n: box.filter((x) => !x.read).length }); }
    else if (this.onNotify) this.onNotify('mail', { name: fix, from: p.name });
    this.onSave && this.onSave(this.serialize(p));
  };
  const on = this.findOnline(to); if (on) return deliver(on.name);
  if (!this.nameExists) { if (meta(this).mail[low(to)]) return deliver(to); this.msg(p, 'log', `${to} não está online.`); return; }
  this.nameExists(to).then((ok) => { if (ok) deliver(typeof ok === 'string' ? ok : to); else this.msg(p, 'log', `Não existe personagem chamado ${to}.`); });
};
W.mailTake = function (p, id) {
  const box = meta(this).mail[low(p.name)] || []; const c = box.find((x) => x.id === id); if (!c) return;
  c.read = 1; let left = [];
  for (const it of c.items) { if (this.canAdd(p, it.k, it.n)) this.addItem(p, it.k, it.n, true, it.r); else left.push(it); }
  if (c.gold) p.gold += c.gold; const got = c.items.length - left.length; c.items = left; c.gold = 0; p.dirty.inv = 1; touch(this);
  if (left.length) this.msg(p, 'log', `Mochila cheia: ${left.length} ${left.length === 1 ? 'item ficou' : 'itens ficaram'} na carta.`); else if (got) this.msg(p, 'log', 'Você pegou o que veio na carta.');
  this.sendMail(p); this.onSave && this.onSave(this.serialize(p));
};
W.mailDel = function (p, id) {
  const M = meta(this); const box = M.mail[low(p.name)] || []; const c = box.find((x) => x.id === id); if (!c) return;
  if (c.items.length || c.gold) { this.msg(p, 'log', 'Pegue os itens e moedas antes de apagar a carta.'); return; }
  M.mail[low(p.name)] = box.filter((x) => x.id !== id); if (!M.mail[low(p.name)].length) delete M.mail[low(p.name)]; touch(this); this.sendMail(p);
};
})();
