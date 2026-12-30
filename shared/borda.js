// RUNAVAR — combate por cima da borda entre regiões (2.2)
// ------------------------------------------------------------------------------------------------
// Cada região continua com o seu mapa e as suas coordenadas. Para dois lados da borda lutarem, quem ataca (ou o alvo do
// monstro) é "emprestado" por um instante às coordenadas da região do outro: noQuadro(). O lugar verdadeiro fica em e._q.
// Regras: cidade nunca entra em luta por cima da borda. Vale sempre a regra mais protegida das duas regiões.
// Monstro comum atravessa atrás de quem o enfrenta, não escolhe outra vítima lá e volta para casa quando a perseguição acaba.
(function () {
const RV = globalThis.RV, W = RV && RV.World && RV.World.prototype; if (!W || !RV.costurasDe) return;
const DX = [0, 1, 0, -1, 1, 1, -1, -1], DY = [-1, 0, 1, 0, -1, 1, 1, -1];
if (DX.some((v, i) => v !== RV.DX[i] || DY[i] !== RV.DY[i])) throw new Error('direções diferentes do motor');
const cheb = (a, b) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y)), PASSO = { w: 3, e: 1, n: 0, s: 2 }, LONGE = 12;
const lugar = (e) => e._q || e;
W.costuraPara = function (de, para) { const m = this.maps[de], l = m && m.costuras; if (!l) return null; for (const c of l) if (c.to === para) return c; return null; };
// as duas regiões podem lutar uma com a outra?
W.podeAlem = function (a, b) { return !!this.costuraPara(a, b) && !!this.maps[b] && this.maps[a].def.kind !== 'town' && this.maps[b].def.kind !== 'town'; };
W.distMundo = function (a, b) { const p = lugar(a), q = lugar(b); if (p.map === q.map) return cheb(p, q); const c = this.costuraPara(p.map, q.map); return c ? cheb({ x: p.x + c.ox, y: p.y + c.oy }, q) : Infinity; };
W.noQuadro = function (e, mi, fn) {
  if (e.map === mi) return fn(); if (e._q) return undefined; const c = this.costuraPara(e.map, mi); if (!c) return undefined;
  const q = (e._q = { map: e.map, x: e.x, y: e.y }); e.map = mi; e.x += c.ox; e.y += c.oy; const X = e.x, Y = e.y;
  try { return fn(); } finally {
    if (e._q === q) { e._q = null; if (e.map === mi && e.x === X && e.y === Y) { e.map = q.map; e.x = q.x; e.y = q.y; } else { const m = this.maps[q.map], i = m.i(q.x, q.y); if (this.occ[q.map][i] === e.id) this.occ[q.map][i] = 0; this._byMap = this._pBy = null; } }
  }
};
// devolve quem está emprestado ao lugar verdadeiro (morrer, salvar)
const devolve = (e) => { const q = e._q; if (!q) return; e._q = null; e.map = q.map; e.x = q.x; e.y = q.y; };

// ---------------------------------------------------------------- o que existe em cada casa do mundo
W.casaAlem = function (mi, x, y) { const l = this.maps[mi].costuras; if (l) for (const c of l) { const a = x + c.ox, b = y + c.oy; if (a >= 0 && b >= 0 && a < c.w && b < c.h && this.maps[c.to]) return [c.to, a, b]; } return null; };
W.existe = function (mi, x, y) { return this.maps[mi].inb(x, y) || !!this.casaAlem(mi, x, y); };
W.andavel = function (mi, x, y) { const m = this.maps[mi]; if (m.inb(x, y)) return m.walkable(x, y); const q = this.casaAlem(mi, x, y); return !!q && this.maps[q[0]].walkable(q[1], q[2]); };
const at = W.at;
W.at = function (mi, x, y) { const e = at.call(this, mi, x, y); if (e) return e; const m = this.maps[mi]; if (!m.costuras || (x >= 4 && y >= 4 && x < m.w - 4 && y < m.h - 4)) return null; for (const c of m.costuras) { if (!this.maps[c.to]) continue; const o = at.call(this, c.to, x + c.ox, y + c.oy); if (o) return o; } return null; };
const los = W.los;
W.los = function (mi, a, b) {
  const m = this.maps[mi]; if (!m.costuras || (m.inb(a.x, a.y) && m.inb(b.x, b.y))) return los.call(this, mi, a, b);
  let x0 = a.x, y0 = a.y; const x1 = b.x, y1 = b.y, dx = Math.abs(x1 - x0), dy = Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1; let err = dx - dy;
  while (x0 !== x1 || y0 !== y1) { const e2 = 2 * err; if (e2 > -dy) { err -= dy; x0 += sx; } if (e2 < dx) { err += dx; y0 += sy; } if (x0 === x1 && y0 === y1) break; const q = m.inb(x0, y0) ? [mi, x0, y0] : this.casaAlem(mi, x0, y0); if (!q || this.maps[q[0]].blocksProjectile(q[1], q[2])) return false; }
  return true;
};

// ---------------------------------------------------------------- avisos na tela, para os dois lados
W.playersOn = function (mi) { if (!this._inTick) return this.players.values(); if (!this._pBy) { this._pBy = new Map(); for (const p of this.players.values()) { const k = lugar(p).map, a = this._pBy.get(k); if (a) a.push(p); else this._pBy.set(k, [p]); } } return this._pBy.get(mi) || []; };
const PONTOS = { fx: [1], tx: [1], dd: [1], wn: [1], pr: [1, 3], sw: [2], cs: [], ch: [], cr: [], su: [] };
W.event = function (mi, x, y, ev) {
  const vx = RV.VISTA[0] + 1, vy = RV.VISTA[1] + 1; for (const p of this.playersOn(mi)) { const q = lugar(p); if (q.map === mi && Math.abs(q.x - x) <= vx && Math.abs(q.y - y) <= vy) p.outbox.push(ev); }
  const m = this.maps[mi], n = PONTOS[ev[0]]; if (!n || !m || !m.costuras) return;
  for (const c of m.costuras) { const a = x + c.ox, b = y + c.oy; if (a < -vx || b < -vy || a > c.w + vx || b > c.h + vy) continue; let e2 = null; for (const p of this.playersOn(c.to)) { const q = lugar(p); if (q.map !== c.to || Math.abs(q.x - a) > vx || Math.abs(q.y - b) > vy) continue; if (!e2) { e2 = ev.slice(); for (const i of n) { e2[i] += c.ox; e2[i + 1] += c.oy; } } p.outbox.push(e2); } }
};
const serialize = W.serialize; W.serialize = function (p) { const q = p._q; if (!q) return serialize.call(this, p); const g = [p.map, p.x, p.y]; p.map = q.map; p.x = q.x; p.y = q.y; try { return serialize.call(this, p); } finally { [p.map, p.x, p.y] = g; } };

// ---------------------------------------------------------------- quem pode ferir quem
const canAttack = W.canAttack;
W.canAttack = function (a, t, quiet) {
  if (!t || !a) return false;
  if (a.map !== t.map && !a._q) {
    if (!this.costuraPara(a.map, t.map) || t.dead || t.kind === 'npc') return false;
    if (!this.podeAlem(a.map, t.map)) { if (!quiet && a.kind === 'player') this.msg(a, 'log', 'Não dá para lutar por cima da borda de uma cidade.'); return false; }
    const m = this.maps[a.map]; if (m.isPZ(a.x, a.y)) { if (!quiet) this.msg(a, 'log', 'Não é possível atacar numa zona de proteção.'); return false; }
    if (t.kind === 'player' && (m.def.pvp === 'safe' || m.def.pvp === 'arena')) { if (!quiet) this.msg(a, 'log', 'Esta região é protegida. A Marca não permite combate aqui.'); return false; }
    return !!this.noQuadro(a, t.map, () => canAttack.call(this, a, t, quiet));
  }
  return canAttack.call(this, a, t, quiet);
};
const isFoe = W.isFoe; W.isFoe = function (p, e) { if (e && e.map !== p.map && !p._q) return this.podeAlem(p.map, e.map) && !!this.noQuadro(p, e.map, () => isFoe.call(this, p, e)); return isFoe.call(this, p, e); };
const damage = W.damage;
W.damage = function (src, t, n, el, o) {
  if (src && t && src.map !== t.map && !src._q && !t._q && this.costuraPara(src.map, t.map)) { if (!this.podeAlem(src.map, t.map)) return 0; if (src.kind === 'player') return this.noQuadro(src, t.map, () => damage.call(this, src, t, n, el, o)); }
  return damage.call(this, src, t, n, el, o);
};
const die = W.die; W.die = function (t, k, m) { devolve(t); return die.call(this, t, k, m); };
// inimigos dos dois lados, com a posição já nas coordenadas do herói
W.bestCenter = function (p, r, range, allowSelf) {
  const foes = [], junta = (e, x, y) => foes.push({ id: e.id, x, y }); for (const e of this.entsOn(p.map)) if (this.isFoe(p, e) && cheb(p, e) <= range && this.los(p.map, p, e)) junta(e, e.x, e.y);
  if (!p._q) for (const c of this.maps[p.map].costuras || []) { const a = p.x + c.ox, b = p.y + c.oy; if (a < -range || b < -range || a >= c.w + range || b >= c.h + range || !this.podeAlem(p.map, c.to)) continue; for (const e of this.entsOn(c.to)) { const q = { x: e.x - c.ox, y: e.y - c.oy }; if (cheb(p, q) <= range && this.isFoe(p, e) && this.los(p.map, p, q)) junta(e, q.x, q.y); } }
  let best = null, bn = 0; const near = (c) => foes.filter((e) => (e.x - c.x) ** 2 + (e.y - c.y) ** 2 <= r * r + 1).length;
  if (allowSelf) { const n = near(p); if (n > 0) { best = { x: p.x, y: p.y }; bn = n; } } for (const e of foes) { const n = near(e) + (e.id === p.target ? 0.5 : 0); if (n > bn) { bn = n; best = e; } } return best;
};

// ---------------------------------------------------------------- o herói
const setTarget = W.setTarget;
W.setTarget = function (p, id) { const t = id && this.ents.get(id); if (!t || t.map === p.map || !this.costuraPara(p.map, t.map)) return setTarget.call(this, p, id); if (this.canAttack(p, t)) p.target = id; else { p.target = 0; this.sendTo(p, { t: 'target', id: 0 }); } };
const castSpell = W.castSpell;
W.castSpell = function (p, words, manual) { const t = p.target && this.ents.get(p.target), s = Object.hasOwn(RV.SPELLS, words) ? RV.SPELLS[words] : null; if (s && s.kind === 'strike' && t && t.map !== p.map && !p._q && this.canAttack(p, t, true)) return this.noQuadro(p, t.map, () => castSpell.call(this, p, words, manual)); return castSpell.call(this, p, words, manual); };
const usaRuna = W.usaRuna;
if (usaRuna) W.usaRuna = function (p, i, it, mira) {
  if (!p._q && it.runa.tipo !== 'cura') { const t = !mira && p.target && this.ents.get(p.target); if (t && t.map !== p.map && this.canAttack(p, t, true)) return this.noQuadro(p, t.map, () => usaRuna.call(this, p, i, it, mira));
    if (mira && !this.maps[p.map].inb(mira.x, mira.y)) { const q = this.casaAlem(p.map, mira.x, mira.y); if (q && this.podeAlem(p.map, q[0])) return this.noQuadro(p, q[0], () => usaRuna.call(this, p, i, it, { x: q[1], y: q[2] })); } }
  return usaRuna.call(this, p, i, it, mira);
};
const autoTarget = W.autoTarget;
W.autoTarget = function (p) {
  if (p._alem) return; const antes = p.nextAuto; autoTarget.call(this, p); if (p.target || p.nextAuto === antes || p._q) return; // só procura do outro lado quando não há ninguém deste, e só o que já está ao alcance
  this.alvoAlem(p);
};
W.alvoAlem = function (p) {
  const R = this.reachOf(p), m = this.maps[p.map]; if (!m.costuras || m.isPZ(p.x, p.y) || p.autoOffUntil > this.now || p.traveling) return; let best = null, bd = R + 1;
  for (const c of m.costuras) { const a = p.x + c.ox, b = p.y + c.oy; if (a < -R || b < -R || a >= c.w + R || b >= c.h + R || !this.podeAlem(p.map, c.to)) continue; for (const e of this.entsOn(c.to)) { if (e.kind !== 'mon' || e.dead) continue; const q = { x: e.x - c.ox, y: e.y - c.oy }, d = cheb(p, q); if (d < bd && this.canAttack(p, e, true) && this.los(p.map, p, q)) { bd = d; best = e; } } }
  if (best) { p.target = p.autoT = best.id; p.nextAttack = Math.max(p.nextAttack || 0, this.now + 200); this.sendTo(p, { t: 'target', id: best.id }); }
};
const playerTick = W.playerTick;
W.playerTick = function (p) {
  const t = p.target && this.ents.get(p.target);
  if (!t || t.dead || t.map === p.map || !this.podeAlem(p.map, t.map) || this.distMundo(p, t) > 10) { playerTick.call(this, p); if (p.autoHunt && !p.target && this.now >= (p.nextAlem || 0)) { p.nextAlem = this.now + 500; this.alvoAlem(p); } return; }
  // alvo do outro lado: o resto do ciclo corre sem alvo e o golpe é dado nas coordenadas dele
  const id = p.target, auto = p.autoT; p._alem = 1; p.target = 0; try { playerTick.call(this, p); } finally { p._alem = 0; } if (!this.players.has(p.id) || p.dead) return; if (p.target) return; p.target = id; p.autoT = auto; const now = this.now;
  if (!this.canAttack(p, t, true)) { p.target = 0; p.autoT = 0; this.sendTo(p, { t: 'target', id: 0 }); return; }
  const d = this.distMundo(p, t), reach = this.reachOf(p);
  if (p.chase && auto !== id && !p.autoHunt && !p.traveling && d > reach && now >= p.nextMove && !(p.cond.paralyze > now)) this.segueAlem(p, t);
  if (p.map === t.map || t.dead) return;
  if (now >= p.nextAttack) this.noQuadro(p, t.map, () => { if (this.los(p.map, p, t) && this.playerAttack(p, t)) { p.nextAttack = now + RV.CONFIG.attackMs; this.event(p.map, p.x, p.y, ['sw', p.id, t.x, t.y, p.eq.rhand ? p.eq.rhand.k : '']); } else p.nextAttack = now + 250; if (t.kind === 'player') p.pzLock = Math.max(p.pzLock, now + RV.CONFIG.pzLockMs); });
};
// segue o alvo escolhido à mão, atravessando a borda se preciso
W.segueAlem = function (p, t) {
  const c = this.costuraPara(p.map, t.map), m = this.maps[p.map], g = { x: t.x - c.ox, y: t.y - c.oy }; let best = -1, bd = Math.hypot(p.x - g.x, p.y - g.y);
  for (let d = 0; d < 4; d++) { const x = p.x + DX[d], y = p.y + DY[d]; if (!m.walkable(x, y, true) || this.at(p.map, x, y)) continue; const v = Math.hypot(x - g.x, y - g.y); if (v < bd - 0.01) { bd = v; best = d; } } if (best < 0) return;
  const x = p.x + DX[best], y = p.y + DY[best], ex = m.exitAt(x, y); if (!ex) { this.moveEnt(p, best); return; }
  const ms = Math.floor(this.stepMs(p, best)); this.place(p, p.map, x, y); p.dir = best; p.lastStep = ms; p.nextMove = this.now + ms; this.useExit(p, ex);
};

// ---------------------------------------------------------------- o monstro
// casas por onde um monstro consegue atravessar: a de dentro, neste mapa, e a de chegada, no outro
W.portoes = function (mi, c) {
  if (c._portoes) return c._portoes; const m = this.maps[mi], o = this.maps[c.to], v = c.lado === 'n' || c.lado === 's', d = PASSO[c.lado], fixo = c.lado === 'w' || c.lado === 'n' ? 2 : v ? m.h - 3 : m.w - 3, l = [];
  for (let t = 2; t < (v ? m.w : m.h) - 2; t++) { const x = v ? t : fixo, y = v ? fixo : t, a = x + DX[d] + c.ox, b = y + DY[d] + c.oy; if (m.walkable(x, y) && m.walkable(x + DX[d], y + DY[d]) && m.exitAt(x + DX[d], y + DY[d]) && o.inb(a, b) && o.walkable(a, b) && !o.exitAt(a, b)) l.push([x, y, a, b]); } return (c._portoes = l);
};
W.voltaCasa = function (e) { const s = e.spawn || e, casa = e.casa; e.casa = null; e.target = 0; e.charge = null; e.dmgBy.clear(); e.hp = e.maxHp; e.fled = 0; this.fx(e.map, e.x, e.y, 'puff'); const [x, y] = this.findFree(casa, s.x, s.y); this.place(e, casa, x, y); e.nextMove = this.now + 1000; };
const monsterThink = W.monsterThink;
W.monsterThink = function (e) {
  const m = this.maps[e.map], now = this.now; if (!m.costuras) return monsterThink.call(this, e); const md = RV.MONSTERS[e.key]; let t = e.target ? this.ents.get(e.target) : null;
  if (e.casa != null && (!t || t.dead || t.kind !== 'player' || (t.map !== e.map && !this.podeAlem(e.map, t.map)) || this.distMundo(e, t) > LONGE || this.maps[t.map].isPZ(t.x, t.y) || this.fundo(e) > LONGE)) return this.voltaCasa(e);
  const fora = t && t.map !== e.map;
  if (fora && (t.dead || !this.podeAlem(e.map, t.map) || this.maps[t.map].isPZ(t.x, t.y) || this.distMundo(e, t) > LONGE)) { e.target = 0; t = null; }
  if (!t || !fora) { monsterThink.call(this, e); if (!e.target && !e.dead && !md.passive && e.casa == null && now >= (e.nextOlha || 0)) { e.nextOlha = now + 500; this.olhaAlem(e, md); } return; }
  // o alvo está do outro lado: chega perto da passagem e atravessa; quem não atravessa ataca de onde der
  const c = this.costuraPara(e.map, t.map), alvo = { x: t.x - c.ox, y: t.y - c.oy }, d = cheb(e, alvo);
  if (!md.boss && !e.charge && !(e.stunUntil > now) && now >= e.nextMove && d > Math.max(1, md.keep || 0) && !(md.flee && e.hp < e.maxHp * md.flee)) {
    let g = null, bv = 1e9; for (const q of this.portoes(e.map, c)) { const v = cheb(e, { x: q[0], y: q[1] }) + Math.max(Math.abs(q[2] - t.x), Math.abs(q[3] - t.y)) * 1.01; if (v < bv) { bv = v; g = q; } }
    if (g && e.x === g[0] && e.y === g[1]) { if (!this.at(c.to, g[2], g[3])) { const k = PASSO[c.lado], ms = Math.floor(this.stepMs(e, k) * (e.slowUntil > now ? 1.9 : 1)); if (e.casa == null) e.casa = e.map; else if (e.casa === c.to) e.casa = null; this.place(e, c.to, g[2], g[3]); e.dir = k; e.lastStep = ms; e.nextMove = now + ms; return; } }
    else if (g) { const k = this.pathStep(e, g[0], g[1], false); if (k >= 0) this.moveEnt(e, k); }
    if (e.nextMove <= now) e.nextMove = now + 300;
  }
  this.noQuadro(t, e.map, () => monsterThink.call(this, e));
};
// quantas casas o monstro entrou na região vizinha
W.fundo = function (e) { const c = this.costuraPara(e.map, e.casa), m = this.maps[e.map]; if (!c) return Infinity; return c.lado === 'w' ? e.x : c.lado === 'n' ? e.y : c.lado === 'e' ? m.w - 1 - e.x : m.h - 1 - e.y; };
W.olhaAlem = function (e, md) {
  const m = this.maps[e.map], L = md.look; if (e.x > L + 3 && e.y > L + 3 && e.x < m.w - L - 4 && e.y < m.h - L - 4) return; let best = null, bd = L + 1;
  for (const c of m.costuras) if (this.podeAlem(e.map, c.to)) for (const p of this.playersOn(c.to)) { if (p.map !== c.to || p.dead || (md.faction && p.faction === md.faction) || this.maps[c.to].isPZ(p.x, p.y)) continue; const d = cheb({ x: p.x - c.ox, y: p.y - c.oy }, e); if (d < bd) { bd = d; best = p; } }
  if (best) e.target = best.id;
};
// mapas que precisam estar acordados: o do herói e o vizinho, quando ele está perto da borda
W.mapasAtivos = function (p, s) { s.add(p.map); for (const c of this.maps[p.map].costuras || []) { const a = p.x + c.ox, b = p.y + c.oy; if (a > -16 && b > -16 && a < c.w + 16 && b < c.h + 16) s.add(c.to); } };
})();
