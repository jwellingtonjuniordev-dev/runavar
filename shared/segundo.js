// RUNAVAR — herói em segundo plano (2.4)
// O telefone congela o jogo segundos depois de sair da tela; quem continua é o servidor. Quando a conexão cai ou o
// aparelho avisa que saiu da tela, o herói fica no mundo: caçando (até 2 h, se a caça automática estava ligada) ou
// esperando (2 min). p.bg = { tipo, desde, ate, ...fotografia para o resumo }. Um herói em segundo plano por conta.
(function () {
const RV = (globalThis.RV = globalThis.RV || {});
const W = RV.World && RV.World.prototype; if (!W) return;
RV.CONFIG.fundoMs ??= 2 * 3600e3; RV.CONFIG.esperaMs ??= 120e3;
const CURA = ['pocao_vida_suprema', 'pocao_vida_forte', 'pocao_vida'];
const conta = (p) => { const o = {}; const soma = (s) => { if (s && s.k) { const c = s.k + '|' + (s.r | 0); o[c] = (o[c] || 0) + s.n; } }; for (const l of [p.bp, p.depot || [], p.overflow || [], ...(p.bolsas || []).map((b) => b.itens)]) l.forEach(soma); Object.values(p.eq || {}).forEach(soma); return o; };

// deixa o herói no mundo sem ninguém na tela; devolve false quando ele deve sair já
W.emFundo = function (p) {
  if (!this.players.has(p.id)) return false; if (p.bg) return true;
  const caca = !!(p.autoHunt && this.isFarmZone(p.map)), now = this.now || Date.now();
  this.tradeClose(p, 'saiu do jogo e cancelou'); p.open = null; if (p.traveling) this.setTravel(p, { v: 0 });
  p.send = null; p.logoutAt = 0;
  p.bg = { tipo: caca ? 'caca' : 'espera', desde: now, ate: now + (caca ? RV.CONFIG.fundoMs : RV.CONFIG.esperaMs), xp: p.exp, lv: p.level, ouro: p.gold, kills: p.kills | 0, mortes: p.deaths | 0, itens: conta(p) };
  this.fechaFundo(p.acc, p); return true;
};
// só um herói da conta fica em segundo plano: os outros saem (quem está preso em combate espera o bloqueio acabar)
W.fechaFundo = function (acc, menos) { if (!acc) return; for (const o of [...this.players.values()]) if (o !== menos && o.bg && !o.send && o.acc === acc) { if (o.pzLock > this.now) { o.bg.ate = 0; o.bg.motivo = 'outro'; } else this.saiDoFundo(o, 'outro'); } };
W.resumoFundo = function (p, motivo) {
  const b = p.bg, agora = conta(p), ganhos = [], gastos = [];
  for (const c of new Set([...Object.keys(agora), ...Object.keys(b.itens)])) { const d = (agora[c] || 0) - (b.itens[c] || 0); if (!d) continue; const [k, r] = c.split('|'); (d > 0 ? ganhos : gastos).push({ k, r: +r, n: Math.abs(d) }); }
  const valor = (i) => i.r * 1e6 + ((RV.ITEMS[i.k] || {}).sell || 0) * i.n; ganhos.sort((x, y) => valor(y) - valor(x)); gastos.sort((x, y) => y.n - x.n);
  return { tipo: b.tipo, ms: Math.max(0, (this.now || Date.now()) - b.desde), xp: p.exp - b.xp, lv: b.lv, lv2: p.level, ouro: p.gold - b.ouro, kills: (p.kills | 0) - b.kills, mortes: (p.deaths | 0) - b.mortes, ganhos: ganhos.slice(0, 12), mais: Math.max(0, ganhos.length - 12), gastos: gastos.slice(0, 6), bau: b.bau || 0, motivo: motivo || b.motivo || '' };
};
const vale = (r) => r && (r.mortes > 0 || (r.tipo === 'caca' && r.ms >= 60e3) || (r.tipo === 'caca' && r.motivo && r.motivo !== 'ativo'));
W.saiDoFundo = function (p, motivo) {
  p.bg.motivo = motivo; const b = p.bg; this.removePlayer(p, true);
  if (this.onNotify && (motivo === 'morte' || (b.tipo === 'caca' && ['tempo', 'vida', 'mochila', 'parou'].includes(motivo)))) this.onNotify('heroi', { acc: p.acc, name: p.name, motivo });
};

const removePlayer = W.removePlayer; W.removePlayer = function (p, force) { if (!force && this.emFundo(p)) return; return removePlayer.call(this, p, force); };
const serialize = W.serialize; W.serialize = function (p) { const o = serialize.call(this, p); const r = p.bg ? this.resumoFundo(p) : null; if (vale(r)) o.resumo = r; return o; };
const addPlayer = W.addPlayer; W.addPlayer = function (save, send) {
  const r = save.resumo, p = addPlayer.call(this, save, send); p.resumo = null; p.bg = null; if (send) this.fechaFundo(p.acc, p);
  if (vale(r)) this.sendTo(p, { t: 'resumo', r: { ...r, motivo: r.motivo || 'servidor' } }); return p;
};
const reattach = W.reattach; W.reattach = function (p, send) {
  const r = p.bg && this.resumoFundo(p, 'ativo'); p.bg = null; p.seq = 0; reattach.call(this, p, send); this.fechaFundo(p.acc, p);
  this.sendTo(p, { t: 'target', id: p.target || 0 }); if (vale(r)) this.sendTo(p, { t: 'resumo', r });
  if ((p.overflow || []).length) this.sendTo(p, { t: 'bpFull', items: p.overflow.map((o) => ({ k: o.k, n: o.n, r: o.r | 0 })) });
  return p;
};
// 2.5: em segundo plano o que não couber vai para o baú; só para quando o baú também encheu
const overflow = W.overflow; W.overflow = function (p, items) {
  if (!p.bg || p.send) return overflow.call(this, p, items); const cap = RV.depotCap();
  for (const o of items) if (RV.backpackStack(p.depot, o.k, o.r) || p.depot.length < cap) { RV.mergeBackpackItem(p.depot, o); p.bg.bau = (p.bg.bau || 0) + o.n; } else { p.overflow = (p.overflow || []).concat(o).slice(-60); p.bg.cheio = 1; } p.dirty.inv = 1;
};
// chefes só contam com alguém no comando: o herói em segundo plano não os fere, e eles o ignoram (engine.js, monsterThink)
const damage = W.damage; W.damage = function (src, t, ...r) { if (src && src.bg && !src.send && t && t.kind === 'mon' && RV.MONSTERS[t.key].boss) return 0; return damage.call(this, src, t, ...r); };
// 2.7: o servidor vai reiniciar. Quem está no mundo é guardado como está (caçando ou parado) e volta igual quando ele subir
W.guardaVivos = function () { const l = []; for (const p of this.players.values()) { if (!p.bg) this.emFundo(p); if (p.bg && !p.bg.motivo) l.push({ name: p.name, bg: p.bg, pz: Math.max(0, (p.pzLock || 0) - this.now), alvo: 0 }); } return { em: Date.now(), l }; };
W.reviveVivo = function (save, v, parado) {
  if (this.findOnline(save.name)) return null; const p = this.addPlayer({ ...save, resumo: null }, null), b = v.bg; if (v.pz > 0) p.pzLock = this.now + v.pz; const caca = b.tipo === 'caca'; if (caca) { this.setHunt(p, true); p.fundoTip = p.huntTip = 1; }
  if (!this.emFundo(p)) return p; if (caca && p.bg.tipo !== 'caca') return p; // a região mudou e ali não se caça mais: espera os 2 minutos
  Object.assign(p.bg, { xp: b.xp, lv: b.lv, ouro: b.ouro, kills: b.kills, mortes: b.mortes, itens: b.itens, bau: b.bau || 0, desde: b.desde, ate: b.ate + parado }); if (!caca) p.bg.ate = this.now + RV.CONFIG.esperaMs; return p;
};
W.fundoTick = function (p) {
  const b = p.bg, now = this.now; if (now < (b.prox || 0) || p.pzLock > now) return; b.prox = now + 500; // preso em combate com outro jogador: o corpo fica
  if (b.motivo) return this.saiDoFundo(p, b.motivo); if ((p.deaths | 0) > b.mortes) return this.saiDoFundo(p, 'morte'); if (now >= b.ate) return this.saiDoFundo(p, 'tempo');
  if (b.tipo !== 'caca') { if (p.hp < p.maxHp * 0.5) this.saiDoFundo(p, 'vida'); return; }
  if (b.cheio) return this.saiDoFundo(p, 'mochila'); if (!p.autoHunt) return this.saiDoFundo(p, 'parou');
  if (p.hp < p.maxHp * 0.3 && !CURA.some((k) => this.count(p, k) > 0 && p.level >= (RV.ITEMS[k].lvl || 0))) return this.saiDoFundo(p, 'vida');
};
const playerTick = W.playerTick; W.playerTick = function (p) { playerTick.call(this, p); if (p.bg && !p.send && this.players.has(p.id)) this.fundoTick(p); };
const setHunt = W.setHunt; W.setHunt = function (p, on) { setHunt.call(this, p, on); if (p.autoHunt && !p.fundoTip) { p.fundoTip = 1; this.msg(p, 'log', 'Pode bloquear o telefone ou abrir outro aplicativo: seu herói segue caçando por até 2 horas.'); } };
})();
