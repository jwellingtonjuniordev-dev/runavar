// Cliente de Runavar: rede, previsão de movimento, renderização e interface
(function () {
const RV = globalThis.RV, SP = RV.SP;
const $ = (id) => document.getElementById(id);
const T = 32; let VW = 15, VH = 11, HX = 7, HY = 5;
const DX = RV.DX, DY = RV.DY, FACE = RV.FACE;
const store = { get(k, d) { try { const v = localStorage.getItem('rv_' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem('rv_' + k, JSON.stringify(v)); } catch (e) {} } };
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// ------------------------------------------------------------------ estado
const S = {
  net: null, online: false, myId: 0, name: '', voc: 'guardiao', mapIdx: -1, map: null, maps: {},
  me: { x: 0, y: 0, dir: 2, fx: 0, fy: 0, ws: 0, wd: 0, frame: 0 }, seq: 0, walkEnd: 0, pendingExit: 0,
  ents: new Map(), ground: [], st: null, inv: { eq: {}, bp: [], gold: 0 }, cont: null, shop: null, target: 0,
  fx: [], projs: [], texts: [], speech: [], dying: [], keys: {}, path: null, onArrive: null,
  tab: 'default', tabs: {}, explored: {}, opts: store.get('opts', { names: 1, bars: 1, light: 1 }), hot: null, wins: {},
};

// ------------------------------------------------------------------ rede
class WSNet {
  constructor(url) { this.url = url; this.q = []; }
  open() { return new Promise((res, rej) => { this.ws = new WebSocket(this.url); this.ws.onopen = () => res(); this.ws.onerror = () => rej(new Error('Não foi possível conectar ao servidor.')); this.ws.onmessage = (e) => { if (!this.fim) onMsg(JSON.parse(e.data)); }; this.ws.onclose = () => { if (S.myId && !this.fim) reconecta(); }; }); }
  solta() { this.fim = 1; const w = this.ws; if (w) { w.onclose = w.onmessage = w.onerror = null; try { w.close(); } catch (e) {} } }
  send(o) { if (this.ws && this.ws.readyState === 1) this.ws.send(JSON.stringify(o)); }
}
// 2.4: volta sozinho quando a conexão cai ou quando o telefone reabre o jogo. O servidor deu um "passe" para este herói.
const guardaVolta = (v) => { try { if (v) sessionStorage.setItem('rv_volta', JSON.stringify(v)); else sessionStorage.removeItem('rv_volta'); } catch (e) {} };
const passeAgora = () => S.passe && { k: S.passe, b: S.boot, ah: S.st && S.st.ah ? 1 : 0 };
const recarrega = () => { S.recarregando = 1; guardaVolta(passeAgora()); location.reload(); };
const rede = { on: false, n: 0, presa: 0, t: 0, aviso: 0 };
function reconecta() { if (!S.online || rede.on) return; S.cacava = S.st && S.st.ah; rede.on = true; rede.n = rede.presa = 0; clearTimeout(rede.aviso); rede.aviso = setTimeout(() => { if (rede.on && !document.hidden) { rede.modal = 1; showModal(...(S.reinicia ? ['Atualizando o jogo…', '<p>Seu herói está guardado. O jogo volta sozinho em alguns segundos.</p>'] : ['Reconectando…', '<p>A conexão com o servidor caiu. Tentando voltar sozinho.</p>']), [['Recarregar', recarrega]]); } }, 1200); tentaVoltar(); }
function tentaVoltar() {
  clearTimeout(rede.t); if (!rede.on) return; if (document.hidden && IS_MOBILE) { rede.espera = 1; return; } rede.espera = 0;
  if (!S.passe) return semVolta('A conexão com o servidor caiu.');
  // no iPhone a conexão nova às vezes fica presa para sempre depois de voltar do segundo plano; se o site responde, recarregar resolve
  if (S.net.ws && S.net.ws.readyState === 0 && ++rede.presa >= 2) fetch('/api/mundos', { cache: 'no-store' }).then((q) => { if (q.ok && rede.on) recarrega(); }).catch(() => {});
  S.net.solta(); const net = (S.net = new WSNet(S.net.url)); net.open().then(() => net.send({ t: 'volta', k: S.passe })).catch(() => {}); rede.t = setTimeout(tentaVoltar, Math.min(10000, 3000 + 1000 * rede.n++));
}
function semVolta(txt) { rede.on = false; rede.modal = 0; clearTimeout(rede.t); clearTimeout(rede.aviso); if (S.net) S.net.solta(); showModal('Conexão perdida', `<p>${esc(txt)}</p>`, [['Recarregar', () => { guardaVolta(null); location.reload(); }]]); }
const veu = (on, t) => { $('voltando').hidden = !on; if (t) $('voltandoTxt').textContent = t; };
function contagem(s) { clearInterval(S.contaT); let e = $('atualiza'); if (!(s > 0)) { if (e) e.remove(); return; } if (!e) { e = document.createElement('div'); e.id = 'atualiza'; document.body.appendChild(e); } const fim = Date.now() + s * 1000, pinta = () => { const r = Math.max(0, Math.ceil((fim - Date.now()) / 1000)); e.textContent = `Atualização em ${Math.floor(r / 60)}:${String(r % 60).padStart(2, '0')}. Você volta sozinho.`; }; pinta(); S.contaT = setInterval(pinta, 500); }
function voltou() { S.reinicia = 0; contagem(0); veu(0); rede.on = false; clearTimeout(rede.t); clearTimeout(rede.aviso); clearTimeout(rede.resp); guardaVolta(null); if (rede.modal) { rede.modal = 0; closeModal(); } }
document.addEventListener('visibilitychange', () => {
  if (!S.online || !S.myId || !IS_MOBILE || !S.net || !S.net.ws || S.recarregando) return;
  if (document.hidden) { S.keys = {}; S.path = null; S.net.send({ t: 'fundo' }); guardaVolta(passeAgora()); return; } // guarda o passe: o aparelho pode descartar a página enquanto está fora
  if (S.net.fim && !rede.on) return; if (rede.on) return tentaVoltar(); if (S.net.ws.readyState !== 1) return reconecta();
  S.net.send({ t: 'frente' }); clearTimeout(rede.resp); rede.resp = setTimeout(reconecta, 3000);
});
const MOTIVO = { ativo: 'Seu herói ainda está caçando.', tempo: 'Ele parou porque o limite de tempo acabou.', vida: 'Ele parou com a vida baixa e sem poções de vida.', mochila: 'Ele parou porque a mochila e o baú encheram.', morte: 'Ele morreu e voltou para o templo.', parou: 'A caça automática se desligou.', outro: 'Ele parou porque outro herói da sua conta entrou no jogo.', cheio: 'Ele cedeu a vaga porque o servidor encheu.', servidor: 'Ele parou porque o servidor foi reiniciado.' };
function mostraResumo(r, n = 0) {
  if ($('modalBg').classList.contains('on') && n < 600) return setTimeout(() => mostraResumo(r, n + 1), 500);
  const min = Math.floor(r.ms / 60000), num = (v) => (v > 0 ? '+' : '') + Number(v).toLocaleString(RV.LANG === 'en' ? 'en' : 'pt-BR'), it = (l) => l.map((i) => `${i.n}x ${esc(RV.itemName(i))}`).join(', ');
  const L = [['Tempo', min >= 60 ? `${Math.floor(min / 60)} h ${min % 60} min` : `${min} min`], ['Experiência', num(r.xp)], ['Criaturas derrotadas', r.kills], ['Ouro', num(r.ouro)]]; if (r.lv2 > r.lv) L.splice(2, 0, ['Nível', `${r.lv} → ${r.lv2}`]); if (r.mortes) L.push(['Mortes', r.mortes]);
  showModal('Enquanto você esteve fora', `<p>${MOTIVO[r.motivo] || ''}</p>` + L.map(([a, v]) => `<div class="sk"><span>${a}</span><b>${v}</b></div>`).join('') + (r.ganhos.length ? `<p><b>Ganhou</b><br><span>${it(r.ganhos)}</span>${r.mais ? ` <span>e mais ${r.mais} tipos de item</span>` : ''}</p>` : '') + (r.bau ? `<p class="dim">O que não coube na mochila foi para o baú: ${r.bau} itens.</p>` : '') + (r.gastos.length ? `<p><b>Gastou</b><br><span>${it(r.gastos)}</span></p>` : ''), [['Ok', closeModal], ...(r.tipo === 'caca' && pushOk() && !store.get('pushOn', 0) ? [['Avisar no telefone quando ele parar', () => { closeModal(); togglePush(); }]] : [])]);
}
class LocalNet {
  constructor() { RV.CONFIG.testCommands = true; this.world = new RV.World({ onSave: (s) => store.set('save_' + s.name.toLowerCase(), s) }); this.timer = setInterval(() => { this.world.tick(Date.now()); this.bots(); }, RV.CONFIG.tickMs); this.addBots(); }
  open() { return Promise.resolve(); }
  login(name, pass, create) {
    let save = store.get('save_' + name.toLowerCase(), null);
    if (create) { if (save) return onMsg({ t: 'loginErr', msg: 'Já existe um personagem com esse nome neste navegador.' }); save = RV.newCharacter(name, create.voc, create.outfit); }
    if (!save) return onMsg({ t: 'loginErr', msg: 'Personagem não encontrado neste navegador. Crie um novo.' });
    this.p = this.world.addPlayer(save, (o) => queueMicrotask(() => onMsg(JSON.parse(JSON.stringify(o)))));
    if (create) setTimeout(showLore, 400);
  }
  // offline: a "conta" é este navegador; a lista mostra os personagens salvos aqui
  localChars() { const out = []; try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k.startsWith('rv_save_')) { const c = JSON.parse(localStorage.getItem(k)); if (c && c.name) out.push({ name: c.name, voc: c.voc, level: c.level, map: c.map, outfit: c.outfit, eq: RV.equipmentLook(c.eq) }); } } } catch (e) {} return out.sort((a, b) => b.level - a.level); }
  send(o) { if (o.t === 'login' && o.acc != null) { this.acc = o.acc; return onMsg({ t: 'chars', acc: o.acc, max: 20, list: this.localChars() }); }
    if (o.t === 'play') return this.login(o.name, '', null);
    if (o.t === 'newchar') return this.login(o.name, '', { voc: o.voc, outfit: o.outfit });
    if (o.t === 'login') return this.login(o.name, o.pass, o.create); if (o.t === 'logout') { if (this.p.pzLock > Date.now()) return onMsg({ t: 'msg', ch: 'log', text: 'Você não pode sair logo após lutar contra um Marcado.' }); this.world.removePlayer(this.p, true); try { sessionStorage.setItem('rv_sess', JSON.stringify({ acc: this.acc || 'local', token: 'local' })); } catch (e) {} location.reload(); return; } this.world.handle(this.p, o); }
  // Marcados controlados pelo computador (para testar PvP no modo offline)
  addBots() {
    const W = this.world; this.botList = [];
    const mk = (name, voc, lv, mapId, aggressive, outfit) => { const c = RV.newCharacter(name, voc, outfit); c.level = lv; c.exp = RV.expForLevel(lv); c.skills.melee.lv = 10 + lv; c.skills.dist.lv = 10 + lv; c.ml = Math.floor(lv / 2); c.map = RV.MAP_INDEX[mapId]; const m = W.maps[c.map]; const p = (() => { for (let i = 0; i < 400; i++) { const x = 6 + Math.floor(Math.random() * (m.w - 12)), y = 6 + Math.floor(Math.random() * (m.h - 12)); if (W.free(c.map, x, y)) return [x, y]; } return m.temple; })(); c.x = p[0]; c.y = p[1];
      const b = W.addPlayer(c, null); b.bot = { aggressive, home: [c.x, c.y], map: c.map, eq: JSON.parse(JSON.stringify(c.eq)) }; b.secure = !aggressive; b.chase = true; if (aggressive) { b.redUntil = Date.now() + 864e5; } this.botList.push(b); };
    mk('Lyra Brasa', 'batedor', 12, 'bosque_sussurrante', false, { head: '#2a6a2a', body: '#4a8a3a', legs: '#5a4020', feet: '#3a2a14' });
    mk('Tomas Ferro', 'guardiao', 16, 'vale_ventos', false, { head: '#8a8a8a', body: '#7a1a1a', legs: '#4a4a4a', feet: '#2a2a2a' });
    mk('Kael Rubro', 'guardiao', 20, 'vale_ventos', true, { head: '#3a1010', body: '#2a2a2a', legs: '#5a1010', feet: '#1a1a1a' });
    mk('Ysolde', 'ritualista', 30, 'ruinas_aldrath', true, { head: '#e0e0e0', body: '#3a3a8a', legs: '#2a2a5a', feet: '#1a1a2a' });
  }
  bots() {
    const W = this.world, now = Date.now(); if (now < (this.nextBot || 0)) return; this.nextBot = now + 600;
    for (const b of this.botList) { if (!W.ents.has(b.id)) continue;
      if (b.map !== b.bot.map) { b.eq = JSON.parse(JSON.stringify(b.bot.eq)); W.recalc(b); const [x, y] = W.findFree(b.bot.map, ...b.bot.home); W.place(b, b.bot.map, x, y); if (b.bot.aggressive) b.redUntil = now + 864e5; continue; }
      if (b.hp < b.maxHp * 0.45 && now > (b.itemCd.heal || 0)) { const i = b.bp.findIndex((x) => x.k === 'pocao_vida'); if (i >= 0) W.handle(b, { t: 'useInv', i }); else if (b.voc === 'ritualista') W.castSpell(b, 'sana kor'); b.mp = b.maxMp; }
      const retaliate = [...b.dmgBy.keys()].map((id) => W.ents.get(id)).find((e) => e && e.kind === 'player' && e.map === b.map && Math.abs(e.x - b.x) < 8);
      const near = (pred) => { let best = null, bd = 99; for (const e of W.ents.values()) if (e.map === b.map && e !== b && pred(e)) { const d = Math.max(Math.abs(e.x - b.x), Math.abs(e.y - b.y)); if (d < bd) { bd = d; best = e; } } return bd < 8 ? best : null; };
      let t = retaliate || (b.bot.aggressive && near((e) => e.kind === 'player' && W.canAttack(b, e, true))) || (!b.target && near((e) => e.kind === 'mon'));
      if (t && t.id !== b.target) W.setTarget(b, t.id);
      if (!b.target && now >= b.nextMove) { const d = Math.floor(Math.random() * 4); const [hx, hy] = b.bot.home; const dd = Math.abs(b.x - hx) + Math.abs(b.y - hy) > 10 ? W.greedyStep(b, hx, hy) : d; if (dd >= 0) W.moveEnt(b, dd); }
      if (b.target && b.voc !== 'guardiao' && Math.random() < 0.3) W.castSpell(b, b.voc === 'batedor' ? 'sagitta' : 'gelu');
      if (b.target && b.voc === 'guardiao' && Math.random() < 0.25) W.castSpell(b, 'kor ash');
      if (b.dead === undefined && b.hp <= 0) continue;
    }
  }
}

// ------------------------------------------------------------------ mapa e minimapa
function loadMap(idx) { if (RV.garanteMapa) RV.garanteMapa(idx); if (RV.MAPS[idx]) SP.setMap(RV.MAPS[idx].id);
  if (!S.maps[idx]) S.maps[idx] = RV.generateMap(idx);
  S.mapIdx = idx; S.map = S.maps[idx]; S.ents.clear(); S.ground = []; S.fx = []; S.projs = []; S.texts = []; S.speech = []; S.dying = []; S.path = null; S.onArrive = null; S.pendingExit = 0; S.warns = []; S.syncedWarnings = false;
  S.viz = new Map(); S.vizG = []; S.poda = 0; S.depois = null; S.mapa3d = mundoDe(idx);
  buildMiniBase(); nomeDoMapa(); avisoRegiao();
}
const MINI_COL = {};
// ---------------------------------------------------------------- 2.0: mundo contínuo
// As regiões de um continente são desenhadas num mapa só, em coordenadas do mundo. O resto do jogo (andar, clicar, minimapa)
// continua nas coordenadas da região; só o desenho soma o canto dela. As vizinhas são geradas aos poucos, sem travar.
class Mundo {
  constructor(idx) {
    this.pos = RV.continenteDe(idx); this.regs = [...this.pos].map(([i, p]) => ({ i, x: p.x, y: p.y, w: RV.MAPS[i].w, h: RV.MAPS[i].h, d: RV.MAPS[i], m: null }));
    const X = this.regs.map((q) => q.x), Y = this.regs.map((q) => q.y); this.bx = Math.min(...X); this.by = Math.min(...Y); this.gw = Math.max(...this.regs.map((q) => q.x + q.w)) - this.bx; this.gh = Math.max(...this.regs.map((q) => q.y + q.h)) - this.by;
    this.dono = new Uint8Array(this.gw * this.gh); this.regs.forEach((q, n) => { for (let y = 0; y < q.h; y++) { const o = (q.y + y - this.by) * this.gw + q.x - this.bx; for (let x = 0; x < q.w; x++) if (!this.dono[o + x]) this.dono[o + x] = n + 1; } });
    this.id = 'mundo'; this.buildings = []; this.lights = []; this.exits = []; this.npcs = []; this.signs = {}; this.def = RV.MAPS[idx];
  }
  em(x, y) { const a = x - this.bx, b = y - this.by; if (a < 0 || b < 0 || a >= this.gw || b >= this.gh) return null; const n = this.dono[b * this.gw + a]; return n ? this.regs[n - 1] : null; }
  inb(x, y) { const q = this.em(x, y); return !!(q && q.m); }
  g(x, y) { const q = this.em(x, y); return q.m.g(x - q.x, y - q.y); }
  o(x, y) { const q = this.em(x, y); return q.m.o(x - q.x, y - q.y); }
  isPZ(x, y) { const q = this.em(x, y); return !!(q && q.m && q.d.pvp !== 'safe' && q.m.isPZ(x - q.x, y - q.y)); }
  walkable(x, y, h) { const q = this.em(x, y); return !!(q && q.m && q.m.walkable(x - q.x, y - q.y, h)); }
  exitAt(x, y) { const q = this.em(x, y); return q && q.m ? q.m.exitAt(x - q.x, y - q.y) : undefined; }
  // região mais próxima: dá o chão e a mata do que fica fora do mapa
  fora(x, y) { let b = this.regs[0], d = 1e9; for (const q of this.regs) { const e = Math.max(q.x - x, x - q.x - q.w + 1, q.y - y, y - q.y - q.h + 1); if (e < d) { d = e; b = q; } } return b; }
  poe(i) {
    const q = this.regs.find((r) => r.i === i); if (!q || q.m) return; q.m = gmap(i);
    for (const b of q.m.buildings || []) this.buildings.push(Object.assign({}, b, { x0: b.x0 + q.x, y0: b.y0 + q.y, cx: b.cx + q.x, cy: b.cy + q.y, door: [b.door[0] + q.x, b.door[1] + q.y] }));
    for (const [x, y, ...l] of q.m.lights) this.lights.push([x + q.x, y + q.y, ...l]); for (const n of q.m.npcs || []) this.npcs.push(Object.assign({}, n, { x: n.x + q.x, y: n.y + q.y }));
    if (groundCache.map === this) for (const k of [...groundCache.chunks.keys()]) { const [x, y] = k.split(',').map(Number), n = GROUND_CHUNK; if (x + n >= q.x - 1 && x <= q.x + q.w && y + n >= q.y - 1 && y <= q.y + q.h) groundCache.chunks.delete(k); }
  }
}
function mundoDe(idx) {
  const d = RV.MAPS[idx], base = d.sobre ? RV.MAP_INDEX[d.sobre] : idx; if (!RV.continenteDe || !RV.costurasDe(RV.MAPS[base].id).length) return null;
  let M = (S.mundos ||= []).find((q) => q.pos.has(base)); if (!M) S.mundos.push((M = new Mundo(base))); M.poe(base); const p = M.pos.get(base);
  const falta = RV.costurasDe(RV.MAPS[base].id).map((c) => c.to).filter((i) => !M.regs.find((r) => r.i === i).m); clearTimeout(S._mundoT); const vai = () => { const i = falta.shift(); if (i == null) return; M.poe(i); S._mundoT = setTimeout(vai, 120); }; S._mundoT = setTimeout(vai, 60);
  return { M, x: p.x, y: p.y };
}
// passa tudo o que está na tela para as coordenadas da região nova (dx, dy): quem anda não vê corte nenhum
function deslocaTela(dx, dy) {
  const e2 = (e) => { if (!e) return; e.x += dx; e.y += dy; if (e.fx != null) { e.fx += dx; e.fy += dy; } if (e.swTx != null) { e.swTx += dx; e.swTy += dy; } }; for (const e of S.ents.values()) e2(e); for (const e of S.viz.values()) e2(e); e2(S.me);
  for (const l of [S.ground, S.vizG, S.campos || []]) for (const g of l) { g[0] += dx; g[1] += dy; } for (const l of [S.fx, S.texts, S.speech, S.dying, S.warns || []]) for (const f of l) if (f.x != null) { f.x += dx; f.y += dy; } for (const p of S.projs) { p.x0 += dx; p.x1 += dx; p.y0 += dy; p.y1 += dy; } if (S.mira && S.mira.xy) { S.mira.xy[0] += dx; S.mira.xy[1] += dy; }
}
// mesma tela, outra região: quem estava nela vira gente daqui, e quem ficou para trás passa a ser vizinho
function atravessaMapa(m) {
  const c = S.map && S.map.costuras && S.map.costuras.find((q) => q.to === m.map); if (!c || !S.mapa3d) return false;
  const antes = S.mapIdx; deslocaTela(c.ox, c.oy); const eu = S.ents.get(S.myId), fica = new Map(); for (const [id, e] of S.viz) if (e.nv === 1) { fica.set(id, e); } const sai = new Map(); for (const [id, e] of S.ents) if (id !== S.myId) { e.nv = 1; sai.set(id, e); }
  S.ents = fica; if (eu) S.ents.set(S.myId, eu); S.viz = sai; for (const g of S.ground) S.vizG.push(g); S.ground = []; S.poda = 1; if (RV.garanteMapa) RV.garanteMapa(m.map); S.mapIdx = m.map; S.map = gmap(m.map); if (!SP.HD) { SP.setMap(RV.MAPS[m.map].id); groundCache.map = null; } S.mapa3d = mundoDe(m.map); S.path = null; S.onArrive = null; S.pendingExit = 0; S.target = 0;
  buildMiniBase(); nomeDoMapa(); if (S.mapIdx !== antes) avisoRegiao(); if (m.x !== S.me.x || m.y !== S.me.y) { S.me.x = m.x; S.me.y = m.y; S.me.ws = 0; S.walkEnd = 0; }
  const d = S.depois; S.depois = null; if (d && d.map === m.map) walkTo(d.x, d.y); else if (S.travel) S.path = null; reveal(); return true;
}
function nomeDoMapa() { const m = S.map, z = RV.mapZ(S.mapIdx); $('mapName').textContent = m.name + (z ? ` · andar ${z > 0 ? '+' : ''}${z}` : ''); $('mapName').title = `Posição salva como mapa ${m.id}, X/Y e Z = ${z} (0 = superfície)`; }
function avisoRegiao() { const m = S.map; showCenter(m.name, m.def.evento ? 'Evento: cair aqui não custa nada' : m.def.pvp === 'safe' ? 'Zona protegida' : m.def.pvp === 'open' ? 'Terra sem Lei — PvP sem penalidade' : m.def.pvp === 'arena' ? 'Arena — sem perdas' : 'PvP com Marcas'); }
function buildMiniBase(m = S.map) { if (m._mini) return; m._mini = miniOf(m);
  const ex = SP.mkCanvas(m.w, m.h); m._exp = ex; const saved = store.get('exp2_' + S.name + '_' + m.id, null);
  if (saved) { const img = new Image(); img.onload = () => ex.getContext('2d').drawImage(img, 0, 0); img.src = saved; } }
function miniOf(m) {
  const c = SP.mkCanvas(m.w, m.h), ctx = c.getContext('2d'); const id = ctx.createImageData(m.w, m.h);
  for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) { const i = (y * m.w + x) * 4; let col = RV.GROUNDS[m.g(x, y)].c[0]; const ob = m.o(x, y);
    if (ob) { const od = RV.OBJECTS[ob]; if (od.w) col = '#5a5a5a'; else if (od.big) col = '#1f4a1a'; else if (od.b) col = '#4a4a3a'; if (od.exit) col = '#ffe040'; }
    const n = parseInt(col.slice(1), 16); id.data[i] = n >> 16; id.data[i + 1] = (n >> 8) & 255; id.data[i + 2] = n & 255; id.data[i + 3] = 255; }
  ctx.putImageData(id, 0, 0); return c;
}
function reveal() { const m = S.map; if (!m || !m._exp) return; const ctx = m._exp.getContext('2d');
  if (S.st?.explored?.[m.id]) { ctx.drawImage(m._mini, 0, 0); return; }
  const x0 = Math.max(0, S.me.x - 8), y0 = Math.max(0, S.me.y - 6), w = Math.min(m.w - x0, 17), h = Math.min(m.h - y0, 13); ctx.drawImage(m._mini, x0, y0, w, h, x0, y0, w, h);
  if (!S._expSave || Date.now() - S._expSave > 5000) { S._expSave = Date.now(); try { store.set('exp2_' + S.name + '_' + m.id, m._exp.toDataURL()); } catch (e) {} } }
function drawMini() {
  const c = $('mini'), ctx = c.getContext('2d'), m = S.map; if (!m) return; ctx.imageSmoothingEnabled = false; ctx.fillStyle = '#000'; ctx.fillRect(0, 0, c.width, c.height);
  const z = S.miniZ || 1, vw = c.width / z, vh = c.height / z; const sx = S.me.x - vw / 2, sy = S.me.y - vh / 2;
  if (S.mapa3d && m.costuras) for (const q of m.costuras) { const v = S.maps[q.to]; if (!v || S.me.x + q.ox < -vw / 2 || S.me.y + q.oy < -vh / 2 || S.me.x + q.ox > q.w + vw / 2 || S.me.y + q.oy > q.h + vh / 2) continue; buildMiniBase(v); if (S.st?.explored?.[v.id] && !v._expT) { v._expT = 1; v._exp.getContext('2d').drawImage(v._mini, 0, 0); } ctx.drawImage(v._exp, sx + q.ox, sy + q.oy, vw, vh, 0, 0, c.width, c.height); }
  ctx.drawImage(m._exp, sx, sy, vw, vh, 0, 0, c.width, c.height);
  ctx.fillStyle = '#fff'; ctx.fillRect(c.width / 2 - 3, c.height / 2, 7, 1); ctx.fillRect(c.width / 2, c.height / 2 - 3, 1, 7);
  const tg = trackTarget(); if (tg && !tg.here) { let px = (tg.x - sx) * z, py = (tg.y - sy) * z; px = Math.max(3, Math.min(c.width - 4, px)); py = Math.max(3, Math.min(c.height - 4, py)); ctx.fillStyle = '#000'; ctx.fillRect(px - 3, py - 3, 7, 7); ctx.fillStyle = (performance.now() / 300 | 0) % 2 ? '#ffd040' : '#ff8020'; ctx.fillRect(px - 2, py - 2, 5, 5); }
  for (const e of S.ents.values()) if (e.kind === 0 && e.id !== S.myId) { ctx.fillStyle = e.skull === 2 ? '#ff3030' : '#60c0ff'; ctx.fillRect((e.x - sx) * z, (e.y - sy) * z, 2, 2); }
}
$('miniZoom').onclick = () => { S.miniZ = { 1: 2, 2: 4, 4: 1 }[S.miniZ || 1]; $('miniZoom').textContent = S.miniZ + '×'; store.set('miniZ', S.miniZ); };
S.miniZ = store.get('miniZ', 1); $('miniZoom').textContent = S.miniZ + '×';
$('mini').addEventListener('click', (ev) => { const c = $('mini'); const r = c.getBoundingClientRect(); const z = S.miniZ || 1, k = c.width / r.width; const tx = Math.floor(S.me.x - c.width / z / 2 + (ev.clientX - r.left) * k / z), ty = Math.floor(S.me.y - c.height / z / 2 + (ev.clientY - r.top) * k / z); walkTo(tx, ty); });

const COMBAT_MOTION = {
  melee: { poses: [5, 6, 7], windup: 80, release: 160, end: 320 },
  dist: { poses: [8, 11, 12], windup: 105, release: 165, end: 320 },
  magic: { poses: [9, 10, 13], windup: 100, release: 215, end: 380 },
};
const CAST_COLORS = { fire: '#ff8030', ice: '#90e0ff', energy: '#c080ff', earth: '#60e060', death: '#a050a0', holy: '#ffe070', heal: '#80ff90' };

// animação de ataque: o herói avança um pouco na direção do alvo e mexe a arma (espada gira, arco puxa, cajado e varinha apontam com brilho)
function drawSwing(e, t, cx, cy) {
  const dx = Math.sign((e.swTx ?? e.x) - e.x), dy = Math.sign((e.swTy ?? e.y) - e.y); const lunge = Math.sin(t * Math.PI) * 4;
  const w = e.wpn; const it = w && RV.ITEMS[w]; const wk = it ? it.wk : 'melee'; const ice = it && (it.el === 'ice' || it.spr.k === 'rod');
  const ang0 = Math.atan2(dy || (dx ? 0 : 1), dx || (dy ? 0 : 1)); const px = cx + 16 + dx * (6 + lunge), py = cy + 14 + dy * (6 + lunge); const icon = it && !(SP.directionalHeroes && e.kind === 0) ? SP.item(w) : null;
  nctx.save(); nctx.translate(px, py);
  if (wk === 'melee') { const a = ang0 - 1.4 + t * 2.8; nctx.rotate(a + Math.PI / 4); if (icon) nctx.drawImage(icon, -8, -32, 30, 30); nctx.restore(); nctx.save(); nctx.globalAlpha = 0.75 * (1 - t * 0.6); nctx.strokeStyle = '#ffffff'; nctx.lineWidth = 3; nctx.beginPath(); nctx.arc(px, py, 20, ang0 - 1.4 + Math.max(0, t - 0.45) * 2.8, ang0 - 1.4 + t * 2.8); nctx.stroke(); }
  else if (wk === 'dist') {
    const release = COMBAT_MOTION.dist.windup / COMBAT_MOTION.dist.end;
    const pull = t < release ? t / release : Math.max(0, 1 - (t - release) * 8);
    nctx.rotate(ang0);
    if (icon) nctx.drawImage(icon, -12 - pull * 4, -14, 28, 28);
    if (it.spr.k === 'bow' || it.spr.k === 'xbow') {
      nctx.strokeStyle = '#e8e0c8'; nctx.lineWidth = 1; nctx.beginPath();
      nctx.moveTo(-2 - pull * 6, -9); nctx.lineTo(-6 - pull * 8, 0); nctx.lineTo(-2 - pull * 6, 9); nctx.stroke();
    }
  }
  else { const lift = Math.sin(t * Math.PI); nctx.rotate(ang0 - 0.9 + lift * 0.9); if (icon) nctx.drawImage(icon, -4, -22 - lift * 3, 26, 26); nctx.globalAlpha = lift; nctx.fillStyle = ice ? '#a0e8ff' : '#ffb040'; nctx.beginPath(); nctx.arc(14, -14 - lift * 3, 2 + lift * 3, 0, 7); nctx.fill(); }
  nctx.restore();
}

// ------------------------------------------------------------------ mensagens do servidor
function onMsg(m) {
  switch (m.t) {
    case 'atualiza': contagem(m.s); break;
    case 'reinicia': S.reinicia = 1; contagem(0); break;
    case 'passe': {
      if (m.k) S.passe = m.k; const caiu = S.boot && m.b && S.boot !== m.b, cacava = S.cacava; S.boot = m.b || S.boot; S.cacava = 0;
      // o servidor voltou com outra versão: recarrega uma vez para pegar o jogo novo, já entrando no herói
      let velha = 0; try { const eu = window.RV_TAG && m.h ? window.RV_TAG : RV.VERSION, la = window.RV_TAG && m.h ? m.h : m.v; velha = la && la !== eu && sessionStorage.getItem('rv_versao') !== la; if (velha) sessionStorage.setItem('rv_versao', la); } catch (e) {}
      if (velha) { // baixa a página nova com o jogo ainda na tela; assim a recarga é quase instantânea
        S.recarregando = 1; const vai = () => { if (vai.f) return; vai.f = 1; guardaVolta({ k: S.passe, b: caiu ? 'antes' : S.boot, ah: cacava ? 1 : 0 }); location.reload(); }; showModal('Atualizando o jogo…', '<p>Baixando a versão nova. Seu herói continua no jogo.</p>', []);
        fetch('/jogar', { cache: 'no-cache' }).then((q) => q.text()).then(vai, vai); setTimeout(vai, 20000); break; }
      if (caiu && cacava) setTimeout(() => { if (S.st && !S.st.ah) S.net.send({ t: 'autohunt', v: true }); }, 1500); // o servidor reiniciou no meio da caça
      break; }
    case 'aqui': clearTimeout(rede.resp); break;
    case 'fora': clearTimeout(rede.resp); if (S.passe) { S.net.send({ t: 'volta', k: S.passe }); rede.resp = setTimeout(reconecta, 4000); } else semVolta('A conexão com o servidor caiu.'); break;
    case 'voltaErr': guardaVolta(null); veu(0); if (S.myId) semVolta('Sua sessão terminou. Entre de novo na conta: seu herói está salvo.'); else if (S.semPasse) S.semPasse(); break;
    case 'outro': semVolta('Este herói foi aberto em outro aparelho ou janela.'); break;
    case 'resumo': setTimeout(() => mostraResumo(m.r), 700); break;
    case 'loginErr': if (S.myId) { semVolta(m.msg); break; } if ($('loginErr')) $('loginErr').textContent = m.msg; if (S.onLoginErr) S.onLoginErr(m); break;
    case 'chars': if (S.onChars) S.onChars(m); break;
    case 'acct': if (S.onAcct) S.onAcct(m); break;
    case 'push': status(m.ok ? (m.on ? 'Notificações ligadas neste aparelho.' : 'Notificações desligadas neste aparelho.') : (m.msg || 'Não foi possível ligar as notificações.')); store.set('pushOn', m.ok && m.on ? 1 : 0); if ($('pushBtn')) $('pushBtn').textContent = m.ok && m.on ? 'Desligar notificações' : 'Ligar notificações'; break;
    case 'email': if (m.msg) status(m.msg); updateRecoveryEmail(m); break;
    case 'created': setTimeout(showLore, 600); break;
    case 'welcome': voltou(); if (m.adm) RV.ADM = Object.assign(RV.ADM_PADRAO(), m.adm); if (m.now) S.timeOff = m.now - Date.now(); if (m.season != null) S.season = m.season; SFX.music(RV.musicOf(RV.MAPS[m.map])); S.myId = m.id; S.name = m.name; S.voc = m.voc; if (S.dentro) { S.seq = 0; S.walkEnd = 0; S.travel = false; S.travelGoal = null; S.me.ws = 0; S.cont = null; S.keys = {}; loadMap(m.map); S.me.x = m.x; S.me.y = m.y; reveal(); renderSide(); break; } S.dentro = 1; enterGame(); loadMap(m.map); S.me.x = m.x; S.me.y = m.y; reveal(); setTimeout(() => S.net && S.net.send({ t: 'opMinhas' }), 5000); setTimeout(() => { if (store.get('semTutorial')) return; /* só os testes automáticos */ if (S.st && S.st.fl && (S.st.fl.tut || S.st.fl.guia)) return; if (S.st && S.st.lv > 5) { guideDone(); return; } startTutorial(); }, 1500); break;
    case 'map': if (m.c === 1 && atravessaMapa(m)) { SFX.music(RV.musicOf(RV.MAPS[m.map])); S.travelTeleportUntil = 0; showNpc({ close: 1 }); break; }
      if (!RV.MAPS[m.map]?.evento) eventHud({}); S.travelTeleportUntil = 0; showNpc({ close: 1 }); SFX.play('stairs'); SFX.music(RV.musicOf(RV.MAPS[m.map])); loadMap(m.map); S.me.x = m.x; S.me.y = m.y; S.me.ws = 0; S.walkEnd = 0; reveal(); break;
    case 's': onSnap(m); break;
    case 'inv': if (S.inv) { if (m.gold > S.inv.gold) SFX.play('coin'); else if (m.bp.length > S.inv.bp.length) SFX.play('loot'); } S.inv = m; renderInv(); if (S.wins.forge || S.wins.quest || S.wins.spells) renderSide(); if (S.shop && S._shopRedraw && $('sl')) S._shopRedraw(); break;
    case 'msg': onChat(m); break;
    case 'cont': if (m.close) { S.cont = null; } else S.cont = m; renderSide(); break;
    case 'shop': if (m.close) { if (S.shop) closeModal(); S.shop = null; } else openShop(m); break;
    case 'target': S.target = m.id; break;
    case 'npc': if (S.tut && !m.close) S.tut.talked = 1; showNpc(m); break;
    case 'treq': showModal('Pedido de negociação', `<p><b>${esc(m.from)}</b> quer negociar com você.</p><p class="dim">Cada um escolhe itens e ouro; a troca só acontece quando os dois aceitam.</p>`, [['Aceitar', () => { S.net.send({ t: 'tacc', id: m.id }); closeModal(); }], ['Recusar', () => { S.net.send({ t: 'tdec', id: m.id }); closeModal(); }]]); break;
    case 'trade': if (m.close) { S.trade = null; S.wins.trade = 0; } else { S.trade = m; S.wins.trade = 1; S.topWin = 'trade'; } renderSide(); break;
    case 'ev': S.ev = m; S.evAt = Date.now(); if (S.wins.events) { const b = document.querySelector('.win[data-id="events"] .body'); if (b) { const y = b.scrollTop; renderEvents(b); b.scrollTop = y; } else renderSide(); } break;
    case 'casa': mostraCasa(m.c); break;
    case 'casas': listaCasas(m.l); break;
    case 'semFlechas': showCenter('Suas flechas acabaram', m.x); break;
    case 'lojaMsg': S.lojaMsg = S.lojaMsg && S.lojaMsg.x && m.ok === 2 ? { ok: 2, x: S.lojaMsg.x + ' ' + m.x } : m; if (S.shop && S._shopRedraw) S._shopRedraw(); else if (!m.ok) { status(m.x); showCenter('Compra não feita', m.x); } break;
    case 'trajes': { const aberto = $('trLista'), y = aberto ? aberto.scrollTop : 0; S.trajes = m; S.trMt = ''; if (m.abre) S.trAba = m.abre === 2 ? 'mt' : 'tr'; mostraTraje(); if (aberto && !m.abre && $('trLista')) $('trLista').scrollTop = y; break; }
    case 'moveis': aplicaMoveis(m); break;
    case 'tiles': { const mp = m.map === S.mapIdx ? S.map : null; if (!mp) break; const t = (mp._til ||= new Map()); if (m.tudo) { for (const [k, o] of t) { const [x, y] = k.split(',').map(Number); mp.setO(x, y, o); } t.clear(); } for (const [x, y, o] of m.l) { const k = x + ',' + y; if (!t.has(k)) t.set(k, mp.o(x, y)); mp.setO(x, y, o); } break; }
    case 'evErr': status(m.text); break;
    case 'opOk': opResposta(m); break;
    case 'opMinhas': S.opMinhas = m.l; m.l.filter((o) => o.nova).forEach((o) => eventBanner({ title: 'Resposta da administração', text: o.resp })); if ($('opLista')) opLista(); break;
    case 'evh': eventHud(m); break;
    case 'banner': eventBanner(m); break;
    case 'warp': S.me.x = m.x; S.me.y = m.y; S.me.ws = 0; S.walkEnd = 0; break;
    case 'adm': RV.ADM = Object.assign(RV.ADM_PADRAO(), m.adm); renderSide(); break;
    case 'evAsk': showModal('Missão em grupo', `<p><b>${esc(m.de)}</b> abriu <b>${esc(RV.tr(m.nome))}</b>.</p><p class="dim">Cair lá dentro não custa nada. A missão começa quando dois ou mais do grupo entrarem.</p>`, [['Entrar', () => { S.net.send(m.id === 'fenrir' ? { t: 'evFenrir' } : { t: 'evPacto', id: m.id }); closeModal(); }], ['Agora não', closeModal]]); break;
    case 'pinv': showModal('Convite para grupo', `<p><b>${esc(m.from)}</b> convidou você para um grupo.</p><p class="dim">No grupo, a experiência dos monstros é dividida entre quem estiver perto (com bônus para vocações diferentes), o ouro é repartido, vocês podem abrir os corpos uns dos outros e não se ferem.</p>`, [['Aceitar', () => { S.net.send({ t: 'paccept', id: m.id }); closeModal(); }], ['Recusar', () => { S.net.send({ t: 'pdecline', id: m.id }); closeModal(); }]]); break;
    case 'cooldown': {
      const now = performance.now();
      S.cooldowns ||= {};
      S.itemReady ||= {}; // por efeito: vida, mana, comida...
      if (m.item) S.itemReady[m.item] = now + m.duration; else S.cooldowns[m.spell] = now + m.duration;
      updateHotbar();
      break;
    }
    case 'death': S.travel = false; S.travelGoal = null; SFX.play('death'); showModal(m.arena ? (/Quedas:|levado para fora/.test(m.text) ? 'Você caiu' : 'Derrota na Arena') : 'Você morreu', `<p>${esc(m.text)}</p>${m.arena || !m.lost ? '' : '<p class="dim">A Chama do templo refez seu corpo. Volte até ele para recuperar o que ficou lá.</p>'}`, [['Ok', closeModal]]); S.path = null; break;
    case 'bye': guardaVolta(null); location.reload(); break;
    case 'travelOff': if (S.travel) { S.travel = false; S.travelGoal = null; S.path = null; updateTracker(); status('Viagem encerrada: caça automática ligada.'); } break;
    case 'bestiary': S.bestiary = m.b; S.marcas = m.mk || {}; S.marcasOk = m.ok || []; renderSide(); break;
    case 'forge': S.wins.forge = 1; S.topWin = 'forge'; if (IS_MOBILE && !floatingPanel('forge')) $('right').classList.add('open'); S.fgTab = m.upgrade ? 'up' : 'make'; soloWin('forge'); renderSide(); break;
    case 'market': S.market = m; renderSide(); break;
    case 'guild': S.guild = m.g; renderSide(); break;
    case 'ach': S.ach = m; renderSide(); break;
    case 'friendInvite':
      S.friendInvites = [...new Set([...(S.friendInvites || []), m.name])];
      $('frBtn').textContent = 'Amigos (' + S.friendInvites.length + ')';
      status(m.name + ' enviou um pedido de amizade. Abra Amigos para responder.');
      if (S.wins.friends) renderSide();
      break;
    case 'friends': S.friends = m.list; S.friendInvites = m.invites || []; $('frBtn').textContent = S.friendInvites.length ? 'Amigos (' + S.friendInvites.length + ')' : 'Amigos'; if (S.wins.friends) renderSide(); break;
    case 'mail': S.mailBox = m.box; S.mailUnread = m.box.filter((c) => !c.read).length; mailBadge(); if (S.wins.mail) renderSide(); break;
    case 'mailNew': S.mailUnread = m.n; mailBadge(); SFX.play('quest'); if (S.wins.mail) S.net.send({ t: 'mailList' }); break;
    case 'gInv': showModal('Convite de guilda', `<p><b>${esc(m.from)}</b> convidou você para a guilda <b>${esc(m.name)} [${esc(m.tag)}]</b>.</p>`, [['Aceitar', () => { closeModal(); S.net.send({ t: 'gAccept', id: m.id }); }], ['Recusar', closeModal]]); break;
    case 'tpFail': S.travelTeleportUntil = 0; status(m.msg); break;
    case 'bpFull': { const list = m.items.map((o) => `${o.n > 1 ? o.n + 'x ' : ''}${esc(RV.itemName(o))}`).join(', ');
      showModal('Mochila cheia', `<p>Não coube na mochila: <b>${list}</b>.</p><p>Quer mandar para o seu baú (depósito)? Você pega depois em qualquer depósito.</p>`, [
        ['Enviar ao baú', () => { closeModal(); S.net.send({ t: 'bpFull', to: 'bau' }); }], ['Sempre enviar ao baú', () => { closeModal(); S.net.send({ t: 'bpFull', to: 'bau', always: 1 }); }], ['Deixar no chão', () => { closeModal(); S.net.send({ t: 'bpFull', to: 'chao' }); }]]); SFX.play('warn'); break; }
    case 'gate': if (S.travel) toggleTravel(false); showCenter(`Nível ${m.need} necessário`, `${m.name} exige nível ${m.need}. Você está no nível ${m.lv}.`); status(`A escada/passagem para ${m.name} só abre no nível ${m.need}.`); SFX.play('warn'); break;
  }
}
function onSnap(msg) {
  const now = performance.now(); const ev = msg.ev;
  if (S.poda && (msg.a || msg.m)) { S.poda = 0; const a = new Set((msg.a || []).map((q) => q[0])), v = new Set((msg.va || []).map((q) => q[0])); for (const id of [...S.ents.keys()]) if (!a.has(id) && id !== S.myId) S.ents.delete(id); for (const id of [...S.viz.keys()]) if (!v.has(id)) S.viz.delete(id); if (!msg.vg) S.vizG = []; } // logo depois de atravessar chega a lista inteira
  for (const row of [...(msg.a || []), ...(msg.va || [])]) { const [id, kind, name, x, y, dir, hp, look, skull, step, lvl, xt, conditions = 0, nv = 0] = row; const casa = nv ? S.viz : S.ents, outra = nv ? S.ents : S.viz;
    let e = casa.get(id); if (outra.has(id)) { if (!e) { e = outra.get(id); casa.set(id, e); } outra.delete(id); }
    if (!e) { e = { id, x, y, fx: x, fy: y, ws: 0, wd: 0, frame: 0 }; casa.set(id, e); }
    else if (e.x !== x || e.y !== y) { if (Math.abs(e.x - x) <= 1 && Math.abs(e.y - y) <= 1) { [e.fx, e.fy] = rpos(e, now); e.ws = now; e.wd = step || 300; e.frame = e.frame === 1 ? 2 : 1; } else e.ws = 0; e.x = x; e.y = y; }
    Object.assign(e, { nv, kind, name, dir, hp, look: kind === 2 ? (RV.NPCS[look.slice(2)] || {}).traje || look : look, skull, step, lvl, conditions }); if (kind === 0) { const [mt, gt, ti, eq] = String(xt || '').split('|'); e.mt = mt; e.gtag = gt; e.title = ti; e.eq = eq || ''; } }
  const veio = new Set((msg.va || []).map((q) => q[0])), foi = new Set((msg.a || []).map((q) => q[0])); for (const id of msg.r || []) if (!veio.has(id)) S.ents.delete(id); for (const id of msg.vr || []) if (!foi.has(id)) S.viz.delete(id);
  if (msg.g) S.ground = msg.g; if (msg.vg) S.vizG = msg.vg;
  if (msg.f) S.campos = msg.f;
  if (msg.aw) syncWarnings(msg.aw, now);
  if (!msg.m) { onEvents(ev, now); return; }
  const me = msg.m;
  if (S.pendingExit && me.s >= S.pendingExit) S.pendingExit = 0;
  const old = S.st; S.st = me; if (!old || old.explored?.[S.map?.id] !== me.explored?.[S.map?.id]) reveal(); S.target = me.tgt; if (me.depth && RV.abismoAte && me.depth >= RV.ABISMO.max) RV.abismoAte(me.depth);
  // reconciliação da posição prevista
  if (me.s >= S.seq && (me.x !== S.me.x || me.y !== S.me.y)) {
    if (Math.abs(me.x - S.me.x) <= 1 && Math.abs(me.y - S.me.y) <= 1 ) { const self = S.ents.get(S.myId); [S.me.fx, S.me.fy] = rpos(S.me, now); S.me.ws = now; S.me.wd = (self && self.step) || 300; S.walkEnd = now + S.me.wd; S.me.frame = S.me.frame === 1 ? 2 : 1; }
    else { S.me.ws = 0; S.walkEnd = 0; }
    S.me.x = me.x; S.me.y = me.y; S.path = null; reveal();
  }
  const self = S.ents.get(S.myId); if (self && performance.now() >= S.walkEnd) S.me.dir = self.dir;
  if (S.travel && old && me.hp < old.hp && me.hp < me.mhp * 0.3 && !(S._travWarn > performance.now() - 8000)) { S._travWarn = performance.now(); status('Cuidado: vida baixa durante a viagem. Beba uma poção ou aperte Esc para parar.'); }
  onEvents(ev, now);
  updateStats(old);
  if (S.pendingExtraRoute && me.side?.[S.pendingExtraRoute]) {
    const id = S.pendingExtraRoute; S.pendingExtraRoute = null; goToExtra(id);
  }
}
function syncWarnings([serverNow, attacks], now) {
  S.syncedWarnings = true;
  const previous = S.warns || [];
  const warns = previous.filter((warning) => warning.owner == null);
  const known = new Set(previous.map((warning) => warning.owner));
  let shouldWarn = false;
  for (const [owner, start, deadline, element, tiles] of attacks) {
    const s = now + start - serverNow, d = Math.max(1, deadline - start);
    const entity = S.ents.get(owner);
    if (entity) {
      entity.chargeElement = element;
      entity.chargeStart = s;
      entity.chargeUntil = s + d;
      entity.releaseAt = null;
    }
    for (const [x, y] of tiles) {
      warns.push({ x, y, owner, element, s, d });
      if (!known.has(owner) && Math.abs(x - S.me.x) <= 1 && Math.abs(y - S.me.y) <= 1) shouldWarn = true;
    }
  }
  S.warns = warns;
  if (shouldWarn) SFX.play('warn');
}
// as palavras da magia sobem em laranja sobre quem lança, também quando a caça automática lança
function falaMagia(e, txt, now) { S.speech = S.speech.filter((q) => !(q.magia && q.id === e.id)); S.speech.push({ id: e.id, magia: 1, x: e.x, y: e.y, who: '', txt, c: '#fe6500', s: now, d: 1600 }); }
function onEvents(ev, now) {
  const sounds = new Set();
  for (const e of ev || []) {
    if (e[0] === 'fx') { S.fx.push({ x: e[1], y: e[2], t: e[3], role: e[4], s: now }); const sn = { heal: 'heal', holy: 'spell', fire: 'fire', firearea: 'fire', ice: 'ice', energy: 'spell', teleport: 'spell', mana: 'heal' }[e[3]]; if (sn) sounds.add(sn); }
    else if (e[0] === 'ch' || e[0] === 'cr') {
      const en = S.ents.get(e[1]) || S.viz.get(e[1]);
      if (en) {
        if (e[0] === 'ch') {
          if (!(en.chargeUntil > now)) en.chargeStart = now;
          en.chargeUntil = now + e[2];
          en.releaseAt = null;
        } else {
          en.chargeUntil = 0;
          en.releaseAt = now;
        }
      }
      if (e[0] === 'cr' && S.warns) S.warns = S.warns.filter((warning) => warning.owner !== e[1]);
    }
    else if (e[0] === 'dd') {
      S.dying.push({ x: e[1], y: e[2], look: e[3], dir: e[4], s: now });
      if (S.warns && e[5] != null) S.warns = S.warns.filter((warning) => warning.owner !== e[5]);
    }
    else if (e[0] === 'cs') { const en = S.ents.get(e[1]) || S.viz.get(e[1]); if (en) { en.castAt = now; en.castEl = e[2]; en.castDir = e[3]; en.castStyle = e[4]; if (e[5]) falaMagia(en, e[5], now); } }
    else if (e[0] === 'su') {
      const en = S.ents.get(e[1]) || S.viz.get(e[1]);
      if (en) en.summonAt = now;
    }
    else if (e[0] === 'wn') {
      if (S.syncedWarnings && e[4] != null) continue;
      const warns = S.warns || (S.warns = []);
      const existing = e[4] == null ? null : warns.find(w => w.owner === e[4] && w.x === e[1] && w.y === e[2]);
      if (existing) { existing.s = now; existing.d = e[3]; }
      else warns.push({ x: e[1], y: e[2], s: now, d: e[3], owner: e[4], element: e[5] });
      if (Math.abs(e[1] - S.me.x) <= 1 && Math.abs(e[2] - S.me.y) <= 1) SFX.play('warn');
    }
    else if (e[0] === 'sw') { const en = S.ents.get(e[1]) || S.viz.get(e[1]); { const wk = e[4] && RV.ITEMS[e[4]] ? RV.ITEMS[e[4]].wk : 'melee'; SFX.play(wk === 'dist' ? 'bow' : wk === 'wand' ? 'wand' : 'swing'); } if (en) { en.swing = now; en.swTx = e[2]; en.swTy = e[3]; en.wpn = e[4] || ''; } }
    else if (e[0] === 'pr') S.projs.push({ x0: e[1], y0: e[2], x1: e[3], y1: e[4], t: e[5], s: now, d: 70 + Math.hypot(e[3] - e[1], e[4] - e[2]) * 45 });
    else if (e[0] === 'tx') { if (/^\d+$/.test(String(e[3])) && e[4] !== '#ffffff') SFX.play(e[1] === S.me.x && e[2] === S.me.y ? 'hurt' : 'hit'); markHurt(e, now); }
    if (e[0] === 'tx') { const stack = S.texts.filter((q) => q.x === e[1] && q.y === e[2] && now - q.s < 300).length; S.texts.push({ x: e[1], y: e[2], txt: RV.tr(e[3]), c: e[4], s: now + stack * 120 }); }
  }
  for (const sound of sounds) SFX.play(sound);
}

// ------------------------------------------------------------------ previsão de movimento
function occupied(x, y) { for (const e of S.ents.values()) if (e.id !== S.myId && e.x === x && e.y === y) return !(S.travel && e.kind === 1 && !/^m:boss_/.test(e.look || '')) || S.map.isPZ(S.me.x, S.me.y); return false; } // viajando, o herói passa pelos monstros
// Começa o próximo passo no ritmo do servidor, sem acumular antecipação.
function canStep() { return !S.pendingExit && performance.now() >= S.walkEnd && S.st && !S.st.rooted; }
function step(d) {
  if (!canStep()) return false; const m = S.map; const nx = S.me.x + DX[d], ny = S.me.y + DY[d];
  if (FACE[d] !== S.me.dir) { S.me.dir = FACE[d]; }
  if (!m.walkable(nx, ny, true) || occupied(nx, ny)) { if (!S.path) { S.net.send({ t: 'turn', d: FACE[d] }); status('Não há espaço.'); } S.walkEnd = performance.now() + (S.travel ? 250 : 150); return false; }
  if (m.isPZ(nx, ny) && !m.isPZ(S.me.x, S.me.y) && S.st.pz) { status('Você está em combate: não pode entrar na zona de proteção.'); S.path = null; return false; }
  const ms = Math.floor(RV.stepTime(m.groundSpeed(nx, ny), S.st.speed, d >= 4) * (S.st.slow ? 1.6 : 1)); const now = performance.now();
  [S.me.fx, S.me.fy] = rpos(S.me, now); S.me.ws = now; S.me.wd = ms; S.me.frame = S.me.frame === 1 ? 2 : 1; S.me.x = nx; S.me.y = ny; S.walkEnd = now + ms;
  S.seq++;
  // Um portal depende de validação do servidor. Não prevê outro passo no mapa antigo.
  if (m.exitAt(nx, ny)) S.pendingExit = S.seq;
  S.net.send({ t: 'move', d, s: S.seq }); reveal(); return true;
}
function rpos(e, now) { if (e.ws && now < e.ws + e.wd) { const t = Math.max(0, (now - e.ws) / e.wd); return [e.fx + (e.x - e.fx) * t, e.fy + (e.y - e.fy) * t, true]; } return [e.x, e.y, false]; }
function findPath(tx, ty, adj, ignoreEnts) {
  const m = S.map, sx = S.me.x, sy = S.me.y; if (!m.inb(tx, ty)) return null; const W = m.w, N = m.w * m.h; const key = (x, y) => y * W + x;
  const g = new Float32Array(N).fill(1e9), came = new Int32Array(N).fill(-1), cdir = new Int8Array(N), closed = new Uint8Array(N);
  const heap = []; const push = (f, k) => { heap.push([f, k]); let i = heap.length - 1; while (i > 0) { const pa = (i - 1) >> 1; if (heap[pa][0] <= heap[i][0]) break; [heap[pa], heap[i]] = [heap[i], heap[pa]]; i = pa; } };
  const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let i = 0; for (;;) { const l = 2 * i + 1, r = l + 1; let mn = i; if (l < heap.length && heap[l][0] < heap[mn][0]) mn = l; if (r < heap.length && heap[r][0] < heap[mn][0]) mn = r; if (mn === i) break; [heap[mn], heap[i]] = [heap[i], heap[mn]]; i = mn; } } return top; };
  g[key(sx, sy)] = 0; push(0, key(sx, sy)); let n = 0;
  while (heap.length && n++ < 20000) { const [, ck] = pop(); if (closed[ck]) continue; closed[ck] = 1; const cx = ck % W, cy = (ck / W) | 0;
    if (adj ? Math.max(Math.abs(cx - tx), Math.abs(cy - ty)) <= 1 : cx === tx && cy === ty) { const path = []; let k = ck; while (came[k] >= 0) { path.unshift(cdir[k]); k = came[k]; } return path; }
    for (let d = 0; d < 8; d++) { const nx = cx + DX[d], ny = cy + DY[d]; const goal = nx === tx && ny === ty; if (!m.walkable(nx, ny, true) || (!ignoreEnts && occupied(nx, ny) && !goal)) continue; if (m.exitAt(nx, ny) && !goal) continue; if (d >= 4 && (!m.walkable(cx + DX[d], cy, true) || !m.walkable(cx, cy + DY[d], true))) continue;
      const k = key(nx, ny); const ng = g[ck] + (d >= 4 ? 1.6 : 1); if (ng < g[k]) { g[k] = ng; came[k] = ck; cdir[k] = d; push(ng + Math.max(Math.abs(nx - tx), Math.abs(ny - ty)), k); } } }
  return null;
}
// toque numa casa da região ao lado: anda até a borda, atravessa e continua até lá
function andaVizinha(x, y) {
  const m = S.map, c = (m.costuras || []).find((q) => (q.lado === 'w' ? x < 1 : q.lado === 'e' ? x > m.w - 2 : q.lado === 'n' ? y < 1 : y > m.h - 2) && x + q.ox >= 0 && y + q.oy >= 0 && x + q.ox < q.w && y + q.oy < q.h); if (!c) return false; const v = c.lado === 'n' || c.lado === 's', L = v ? m.w : m.h, fixo = { n: 1, w: 1, s: m.h - 2, e: m.w - 2 }[c.lado], alvo = v ? x : y;
  for (let k = 0; k < 14; k++) for (const t of k ? [alvo - k, alvo + k] : [alvo]) { if (t < 2 || t > L - 3) continue; const a = v ? t : fixo, b = v ? fixo : t; if (!m.exitAt(a, b)) continue; const p = findPath(a, b); if (p) { S.path = p; S.onArrive = null; S.depois = { map: c.to, x: x + c.ox, y: y + c.oy }; return true; } }
  return false;
}
function walkTo(x, y, adj, then) { S.depois = null; if (S.mapa3d && !adj && (x < 1 || y < 1 || x > S.map.w - 2 || y > S.map.h - 2) && andaVizinha(x, y)) return; if (x === S.me.x && y === S.me.y && !adj) return; if (adj && Math.max(Math.abs(x - S.me.x), Math.abs(y - S.me.y)) <= 1) { then && then(); return; } const p = findPath(x, y, adj); if (!p) { status('Não há caminho.'); return; } S.path = p; S.onArrive = then || null; }

// ------------------------------------------------------------------ guia de missões
const LINKG = {}; RV.LINKS.forEach(([a, , b]) => { (LINKG[a] = LINKG[a] || []).push(b); (LINKG[b] = LINKG[b] || []).push(a); });
for (const d of RV.ANDARES || []) { const b = d.z > 1 ? RV.ANDARES.find((q) => q.sobre === d.sobre && q.z === d.z - 1).id : d.sobre; (LINKG[b] = LINKG[b] || []).push(d.id); (LINKG[d.id] = LINKG[d.id] || []).push(b); }
function routeMaps(fi, ti) { const from = RV.MAPS[fi].id, to = RV.MAPS[ti].id; const prev = { [from]: null }; const q = [from];
  while (q.length) { const c = q.shift(); if (c === to) break; for (const nb of LINKG[c] || []) if (!(nb in prev)) { prev[nb] = c; q.push(nb); } }
  if (!(to in prev)) return null; const r = []; let c = to; while (c) { r.unshift(RV.MAP_INDEX[c]); c = prev[c]; } return r; }
const gmap = (i) => S.maps[i] || (S.maps[i] = RV.generateMap(i));
const BOSS_OF = { frag_ferro: 'boss_grakk', frag_lodo: 'boss_morvena', frag_sal: 'boss_akhet', frag_gelo: 'boss_hjalmor', frag_selva: 'boss_ixquema', frag_chama: 'boss_vorrak', frag_lua: 'boss_selenyth' };
const BOSS_LVL = { boss_grakk: 25, boss_morvena: 30, boss_akhet: 40, boss_hjalmor: 50, boss_ixquema: 55, boss_selenyth: 60, boss_vorrak: 65, boss_nhalzur: 90 };
const HUNT = [[1, 'campos_aurora'], [4, 'cripta_brasa'], [7, 'bosque_sussurrante'], [12, 'pantano_morvena'], [15, 'costa_naufragios'], [18, 'vale_ventos'], [22, 'deserto_kahrsun'], [26, 'recifes_coral'], [30, 'tumbas_sal'], [34, 'selva_ixtal'], [38, 'catacumbas'], [42, 'ermos_cinza'], [48, 'floresta_lunar'], [55, 'caldeirao'], [65, 'abismo_cristal'], [75, 'ruinas_aldrath']];
function nearestMap(list) { let best = null, bl = 1e9; for (const i of list) { const r = routeMaps(S.mapIdx, i); if (r && r.length < bl) { bl = r.length; best = i; } } return best; }
const mapsWith = (pred) => RV.MAPS.map((_, i) => i).filter((i) => pred(RV.MAPS[i]));
function npcGoal(id, keys, title, desc) { const mi = nearestMap(mapsWith((d) => (d.npcs || []).some((n) => keys.includes(n[0])))); if (mi == null) return null; const n = (gmap(mi).npcs || []).find((n) => keys.includes(n.key)); return { id, title, desc, map: mi, x: n.x, y: n.y, near: 1 }; }
function spawnGoal(id, mk, title, desc) {
  const regions = mapsWith((d) => d.mons.some(([k]) => k === mk))
    .map((map) => ({ map, spawn: gmap(map).spawns.find((s) => s.m === mk) }))
    .filter((region) => region.spawn);
  const mi = nearestMap(regions.filter(({ map }) => RV.mapLevel(map) <= S.st.lv).map(({ map }) => map))
    ?? nearestMap(regions.map(({ map }) => map));
  if (mi == null) return null;
  const { spawn } = regions.find(({ map }) => map === mi);
  return { id, title, desc, map: mi, x: spawn.x, y: spawn.y, near: 1 };
}
function extraGoal(q, state) {
  const id = 'side:' + q.id, turnIn = () => npcGoal(id, [q.npc], q.name, 'Volte ao NPC para entregar a missão.');
  if (state.s !== 1) return null;
  if (q.type === 'steps') {
    const index = state.step | 0, current = q.steps[index], title = q.name + ' (' + (index + 1) + '/' + q.steps.length + ')';
    if (!current) return turnIn();
    const map = RV.MAP_INDEX[current.map], sg = RV.MAPS[map] && RV.MAPS[map].segredo;
    if (sg && S.mapIdx !== map && current.t !== 'talk') { const rm = RV.MAP_INDEX[sg.regiao], q0 = gmap(rm).segredo; return { id, title, desc: current.d, map: rm, x: q0.x, y: q0.y, near: 2 }; } // lugar secreto: leva até a terra remexida (1.88)
    if (current.t === 'reach') return { id, title, desc: current.d, map, x: -1, y: -1 };
    if (current.t === 'kill') {
      const spawn = gmap(map).spawns.find((s) => s.m === current.m);
      return { id, title, desc: current.d, map, x: spawn ? spawn.x : -1, y: spawn ? spawn.y : -1, near: 1 };
    }
    return npcGoal(id, [q.npc], title, current.d);
  }
  if (q.type === 'kill') return state.p >= q.n ? turnIn() : spawnGoal(id, q.m, q.name, 'Derrote ' + RV.MONSTERS[q.m].name + ' em combate manual. Depois, volte para entregar a missão.');
  if (countItem(q.k) >= q.n) return turnIn();
  const map = nearestMap(mapsWith((d) => (d.mons || []).some(([k]) => RV.MONSTERS[k].loot.some(([item]) => item === q.k))));
  return map == null ? null : { id, title: q.name, desc: 'Procure o material nesta região.', map, x: -1, y: -1 };
}
function goToExtra(id, waitForSnapshot = false) {
  const target = objectives().find((o) => o.id === 'side:' + id);
  if (!target) {
    if (waitForSnapshot && !S.st?.side?.[id]) S.pendingExtraRoute = id;
    else status('Não há uma rota automática para esta etapa.');
    return;
  }
  if (!routeMaps(S.mapIdx, target.map)) { status('Não há rota disponível para este mapa.'); return; }
  S.opts.tracker = 1; store.set('opts', S.opts); setTrack(target.id); toggleTravel(true);
}
function canStartSetQuest(q, state) {
  return q.setTier && S.st.lv >= q.lvl && !state[q.id] && (!q.requires || state[q.requires]?.s === 2);
}
function objectives() {
  const st = S.st; if (!st) return []; const q = st.q; const out = [];
  if (S.forgeGoal) out.push(S.forgeGoal);
  if (S.dest != null) { if (S.dest === S.mapIdx) S.dest = null; else out.push({ id: 'dest', title: 'Ir para ' + RV.MAPS[S.dest].name, desc: 'Destino escolhido no Atlas.', map: S.dest, x: -1, y: -1 }); }
  if (q.main === 0) out.push(npcGoal('main', ['teodric'], 'Fale com o Ancião Teodric', 'No templo, clique no Ancião Teodric e escolha o botão Missão para começar A Coroa Partida.'));
  else if (q.main === 1) { const missing = RV.FRAGMENTS.filter((f) => !q.frags.includes(f));
    if (!missing.length) out.push(npcGoal('main', ['teodric'], 'Leve os 7 fragmentos a Teodric', 'Clique em Teodric e escolha Missão para fundir a Coroa de Cinza.'));
    missing.map((f) => BOSS_OF[f]).sort((a, b) => BOSS_LVL[a] - BOSS_LVL[b]).forEach((bk) => { const f = Object.keys(BOSS_OF).find((k) => BOSS_OF[k] === bk); out.push(spawnGoal('frag:' + f, bk, 'Derrote ' + RV.MONSTERS[bk].name, `Guarda o ${RV.ITEMS[f].name}. Nível sugerido: ${BOSS_LVL[bk]}+ (melhor em grupo).`)); }); }
  else if (q.main === 2) {
    const inThrone = S.mapIdx === RV.MAP_INDEX.trono_eclipse;
    out.push(spawnGoal('main', 'boss_nhalzur', inThrone ? "Derrote Nhal'Zur" : 'Atravesse o Portal Selado',
      inThrone ? 'O Devorador do Eclipse. Leve um grupo.' : 'Siga até o Trono do Eclipse pelo portal das Ruínas de Aldrath.'));
  }
  const sd = st.side || {};
  for (const q of RV.SIDEQUESTS) {
    if (sd[q.id]) out.push(extraGoal(q, sd[q.id]));
    else if (canStartSetQuest(q, sd)) out.push(npcGoal('side:' + q.id, [q.npc], q.name, 'Fale com o NPC e escolha Missões extras.'));
    else if (st.lv >= q.lvl && q.id === 'chama_fria') out.push(npcGoal('side:' + q.id, [q.npc], 'Missão em grupo: ' + q.name, 'Fale com o NPC e escolha Missões extras.'));
  }
  // 1.76: mudança de classe passo a passo no guia da tela
  if (st.promotion === 'active' && RV.PROMOTIONS[S.voc] && S.inv) {
    const path = RV.PROMOTIONS[S.voc], falta = path.items.find(([k, n]) => countItem(k) < n);
    if (falta) { const s = RV.bestSource(falta[0], st.lv); if (s) out.push(spawnGoal('promo', s.m, `Mudança de classe: ${RV.ITEMS[falta[0]].name} ${countItem(falta[0])}/${falta[1]}`, `Cace ${RV.MONSTERS[s.m].name}. O passo a passo está em Guias.`)); }
    else { const vila = RV.MAP_INDEX.vila_brasa, t = gmap(vila).temple; out.push({ id: 'promo', title: 'Mudança de classe: entregue os materiais', desc: 'Na praça da Vila de Brasa, abra Guias e toque em Entregar.', map: vila, x: t[0], y: t[1], near: 2 }); }
  }
  const tk = q.task;
  if (tk && tk.p < tk.n) out.push(spawnGoal('task', tk.m, `Tarefa: ${RV.MONSTERS[tk.m].name} ${tk.p}/${tk.n}`, 'Cace nesta região e depois volte a quem te contratou.'));
  else if (tk) out.push(npcGoal('task', ['caçadora', 'ermitao'], 'Entregue sua tarefa', 'Clique em Kaia ou no Ermitão Hollis e escolha Entregar tarefa para receber a recompensa.'));
  else if (st.lv >= 2) out.push(npcGoal('task', ['caçadora', 'ermitao'], 'Pegue uma tarefa de caça', 'Clique em Kaia ou no Ermitão Hollis e escolha Tarefa. Recompensa em experiência, ouro e pergaminhos.'));
  // só recomenda mapas que o nível já permite entrar (a tabela indicava regiões ainda trancadas)
  const h = HUNT.filter(([l, id]) => l <= st.lv && ((RV.MAP_LEVEL || {})[id] || 0) <= st.lv).pop() || HUNT[0]; const hm = RV.MAP_INDEX[h[1]]; out.push({ id: 'hunt', title: 'Caça recomendada: ' + RV.MAPS[hm].name, desc: 'Região adequada ao seu nível ' + st.lv + '.', map: hm, x: -1, y: -1 });
  return out.filter(Boolean);
}
const SIDE_TXT = (e) => (e.sealed ? 'Portal Selado' : e.side === 'down' ? 'escada para baixo' : e.side === 'up' ? 'escada para cima' : e.side.startsWith('boat') ? 'barco no cais' : e.side.startsWith('portal') ? 'portal' : 'trilha ' + { n: 'ao norte', s: 'ao sul', e: 'a leste', w: 'a oeste' }[e.side]);
function tracked() { if (!S.st) return null; const list = objectives(); if (!list.length) return null; return list.find((o) => o.id === S.trackId) || list[0]; }
function trackTarget() {
  const o = S.travelGoal || S._obj; if (!o || !S.map) return null;
  if (o.map === S.mapIdx) return { final: 1, x: o.x, y: o.y, near: o.near, here: o.x < 0, label: o.title };
  const r = routeMaps(S.mapIdx, o.map); if (!r) return null; const next = r[1]; const ex = S.map.exits.filter((e) => e.to === next).sort((a, b) => Math.hypot(a.x - S.me.x, a.y - S.me.y) - Math.hypot(b.x - S.me.x, b.y - S.me.y))[0]; if (!ex) return null;
  return { final: 0, x: ex.x, y: ex.y, label: 'Rumo a ' + RV.MAPS[next].name, via: SIDE_TXT(ex), route: r };
}
function updateTracker() {
  S._obj = tracked(); const el = $('tracker'); const o = S._obj; if (!o) { el.style.display = 'none'; return; }
  const t = trackTarget(); let line2 = '';
  if (t && !t.final) line2 = `Rota: ${t.route.map((i) => esc(RV.MAPS[i].name)).join(' → ')}<br>Próximo passo: ${esc(t.via)} · ${Math.max(Math.abs(t.x - S.me.x), Math.abs(t.y - S.me.y))} casas`;
  if (t && t.route) { const lock = t.route.find((i) => RV.mapLevel(i) > S.st.lv); if (lock != null) line2 += `<br><span style="color:#ff8060">⚠ ${esc(RV.MAPS[lock].name)} exige nível ${RV.mapLevel(lock)} (você: ${S.st.lv})</span>`; }
  else if (t && t.here) line2 = 'Você está na região certa.';
  else if (t) line2 = `${esc(RV.MAPS[o.map].name)} · ${Math.max(Math.abs(t.x - S.me.x), Math.abs(t.y - S.me.y))} casas daqui`;
  const h = `<b>◆ ${esc(o.title)}</b><br><span class="dim">${esc(o.desc)}</span><br>${line2}<div style="margin-top:3px;display:flex;gap:3px"><button data-tr="go">${S.travel ? 'Parar viagem' : 'Viajar até lá'}</button><button data-tr="list">Missões</button><button data-tr="hide">Ocultar</button></div>`;
  if (el.dataset.h !== h) { el.dataset.h = h; el.innerHTML = h; }
  el.style.display = S.opts.tracker === 0 ? 'none' : 'block';
}
function setTrack(id) { S.trackId = id; store.set('track_' + S.name, id); S._obj = tracked(); updateTracker(); }
// cidades (e andares do Abismo já alcançados) por teleporte; locais de missão a pé
function huntMap(i) { return ['outdoor', 'cave', 'dungeon'].includes(RV.MAPS[i]?.kind); }
function canTp(i) {
  const d = RV.MAPS[i];
  return !!d && (d.kind === 'town' || (d.abyss && d.abyss <= (S.st?.depth || 0)) ||
    (huntMap(i) && S.st?.explored?.[d.id]));
}
function toggleTravel(on, arrived = false) {
  const next = on == null ? !S.travel : on;
  if (next) {
    const goal = S._obj;
    if (!goal) return;
    S.travel = true;
    S.travelGoal = { ...goal };
    S.travelTeleportUntil = 0;
    S._tpTry = null;
    S.target = 0;
    if (IS_MOBILE) $('right').classList.remove('open');
    S.net.send({ t: 'travel', v: 1, map: goal.map, purpose: goal.id === 'forge' ? 'visit' : (goal.id === 'hunt' || goal.id === 'dest') ? (huntMap(goal.map) ? 'farm' : 'visit') : 'quest' });
    status('Viajando até: ' + goal.title + '. Use as setas ou Esc para parar.');
  } else if (S.travel) {
    S.travel = false;
    S.travelGoal = null;
    S.travelTeleportUntil = 0;
    S.net.send({ t: 'travel', v: 0, arrived });
  }
  S.path = null;
  updateTracker();
}

$('tracker').addEventListener('click', (ev) => { const a = ev.target.dataset.tr; if (a === 'go') toggleTravel(); if (a === 'list') { S.wins.quest = 1; store.set('wins', S.wins); renderSide(); } if (a === 'hide') { S.opts.tracker = 0; store.set('opts', S.opts); updateTracker(); status('Guia oculto. Reative em Opções ou no Diário de Missões.'); } });
function drawGuide(now, ox, oy, sc) {
  const t = trackTarget(); if (!t || t.here) return; const cxp = (t.x * T - ox + 16) * sc, cyp = (t.y * T - oy + 16) * sc; const W = view.width / (S.dpr || 1), H = view.height / (S.dpr || 1); const pad = 26 * sc / 2, ex = S.cover ? Math.max(0, (W - $('viewWrap').clientWidth) / 2) : 0, ey = S.cover && !S.cover.largo ? 150 : 0; // em tela cheia sobra mapa fora da tela e há botões por cima
  vctx.save();
  if (cxp > pad + ex && cxp < W - pad - ex && cyp > pad + ey / 2 && cyp < H - pad - ey / 2) { const b = Math.sin(now / 180) * 4 * sc / 2; const y = cyp - 30 * sc / 2 + b; vctx.fillStyle = '#ffd040'; vctx.strokeStyle = '#000'; vctx.lineWidth = 2; vctx.beginPath(); vctx.moveTo(cxp - 9, y - 10); vctx.lineTo(cxp + 9, y - 10); vctx.lineTo(cxp, y + 2); vctx.closePath(); vctx.fill(); vctx.stroke(); }
  else { const mx = W / 2, my = H / 2; const ang = Math.atan2(cyp - my, cxp - mx); const rx = W / 2 - 30 - ex, ry = H / 2 - 30 - ey; const k = Math.min(Math.abs(rx / Math.cos(ang)), Math.abs(ry / Math.sin(ang))); const ax = mx + Math.cos(ang) * k, ay = my + Math.sin(ang) * k;
    vctx.translate(ax, ay); vctx.rotate(ang); const pu = 1 + Math.sin(now / 200) * 0.1; vctx.scale(pu, pu); vctx.fillStyle = '#ffd040'; vctx.strokeStyle = '#000'; vctx.lineWidth = 2; vctx.beginPath(); vctx.moveTo(16, 0); vctx.lineTo(-8, -11); vctx.lineTo(-3, 0); vctx.lineTo(-8, 11); vctx.closePath(); vctx.fill(); vctx.stroke(); }
  vctx.restore();
}

// ------------------------------------------------------------------ renderização
const view = $('view'), vctx = view.getContext('2d');
let nat = SP.mkCanvas(VW * T, VH * T), nctx = nat.getContext('2d');
let light = SP.mkCanvas(VW * T, VH * T), lctx = light.getContext('2d');
let scale = 2;
// ---------------------------------------------------------------- tela: área visível, qualidade e tamanho
// retrato: celular em pé (11×15 cabe no alcance que o servidor envia, 9 casas para os lados e 7 para cima/baixo)
const VIEWS = { normal: [15, 11], ampla: [17, 13], maxima: [19, 13], retrato: [11, 15] };
function screenOpts() { return Object.assign({ view: 'auto', q: 'auto', chat: 'm', side: 1, int: 'auto' }, S.opts.screen || {}); }
// 1.76: celular em pé, o mapa ocupa a tela toda e os botões ficam por cima. O servidor envia 9 casas para os lados e 10 para cima e para baixo.
// 1.78: vale sempre que o celular está em pé, qualquer que seja a "Área visível" salva (ela só manda com ele de lado ou no PC).
// App instalado no iPhone: o sistema informa uma altura menor que a tela (falta a barra de status) e sobrava uma faixa vazia embaixo.
let iosGap = 0;
function screenGap() {
  if (!IS_MOBILE || navigator.standalone !== true || innerWidth >= innerHeight) return 0;
  const probe = document.createElement('div'); probe.style.cssText = 'position:fixed;visibility:hidden;height:env(safe-area-inset-top,0px)'; document.body.appendChild(probe); const top = probe.offsetHeight; probe.remove();
  const g = Math.max(screen.height, screen.width) - innerHeight; if (g >= 0 && g <= 100) iosGap = top > 0 || S.testGap ? g : 0; // teclado aberto (diferença grande): mantém o valor de antes
  return iosGap;
}
function fullPortrait() {
  if (!IS_MOBILE || innerWidth >= innerHeight) return null;
  const gap = screenGap(); document.documentElement.style.setProperty('--gap', gap + 'px');
  const w = innerWidth, h = innerHeight + gap, dpr = Math.min(3, window.devicePixelRatio || 1), odd = (x) => 2 * Math.ceil((x - 1) / 2) + 1; let k = 0;
  for (let s = 1; s <= 12; s++) { const rows = (h * dpr) / (T * s), cols = (w * dpr) / (T * s); if (rows <= 21 && cols <= 19) { if (rows >= 15 && cols >= 8.2) k = s; break; } } // pixels exatos, se couber
  const sc = k ? k / dpr : Math.max(h / (19 * T), w / (19 * T)); return { sc, k, vw: Math.min(19, odd(w / (T * sc))), vh: Math.min(21, odd(h / (T * sc))) };
}
// 1.82: no computador e no celular de lado, o mapa preenche a área toda, sem faixas pretas (o que sobra fica fora da borda)
function fullWide(view) {
  if (VIEWS[view]) return null; const el = $('viewWrap'), w = el.clientWidth, h = el.clientHeight; if (!w || !h || w < h * 0.95) return null;
  const dpr = Math.min(3, window.devicePixelRatio || 1), odd = (x) => 2 * Math.ceil((x - 1) / 2) + 1, MC = 2 * RV.VISTA[0] + 1, MR = 15; let k = 0, melhor = 1e9;
  for (let s = 1; s <= 12; s++) { const rows = (h * dpr) / (T * s), cols = (w * dpr) / (T * s); if (rows <= MR && cols <= MC && rows >= 10 && Math.abs(rows - 11.5) < melhor) { melhor = Math.abs(rows - 11.5); k = s; } } // pixels exatos, se couber sem perder campo de visão
  const sc = k ? k / dpr : Math.max(h / (11 * T), w / (MC * T)); return { sc, k, largo: 1, vw: Math.min(MC, odd(w / (T * sc))), vh: Math.min(MR, odd(h / (T * sc))) };
}
function applyScreen() {
  const cover = fullPortrait() || fullWide(screenOpts().view); S.cover = cover; document.body.classList.toggle('telaCheia', !!cover && !cover.largo);
  const o = screenOpts(); document.body.dataset.chat = o.chat; document.body.classList.toggle('sideOff', !o.side);
  let key = o.view; if (!VIEWS[key] || (IS_MOBILE && key === 'retrato')) { const w = $('viewWrap'); const r = (w.clientWidth || 4) / (w.clientHeight || 3); key = r > 1.42 ? 'maxima' : r > 1.3 ? 'ampla' : r < 0.95 ? 'retrato' : 'normal'; }
  const [vw, vh] = cover ? [cover.vw, cover.vh] : VIEWS[key]; VW = vw; VH = vh; HX = (VW - 1) / 2; HY = (VH - 1) / 2; S.viewKey = key; resize();
}
function resize() { const w = $('viewWrap'); const aw = w.clientWidth - 4, ah = w.clientHeight - 4; scale = Math.max(0.05, Math.min(aw / (VW * T), ah / (VH * T)));
  const dpr = Math.min(3, window.devicePixelRatio || 1); S.dpr = dpr;
  // escala inteira: cada pixel da arte vira um bloco exato de pixels da tela (sem borrar nem distorcer)
  const o0 = screenOpts(); let qForce = 0; S.intScale = 0;
  if (S.cover) { scale = S.cover.sc; const k = S.cover.k; if (k) { S.intScale = k; qForce = o0.q !== 'auto' && k % +o0.q === 0 ? +o0.q : k % 3 === 0 ? 3 : k % 2 === 0 ? 2 : 1; } }
  else { let si = Math.floor(scale * dpr); const ok = o0.int === '1' || (o0.int !== '0' && si >= 1 && si / (scale * dpr) >= 0.8);
    if (ok && si >= 1) { if (o0.q !== 'auto') { const qq = +o0.q; if (si >= qq) si -= si % qq; qForce = si % qq === 0 ? qq : 1; } else { if (si >= 4 && si % 2 && si % 3) si -= 1; qForce = si % 3 === 0 ? 3 : si % 2 === 0 ? 2 : 1; } scale = si / dpr; S.intScale = si; } }
  view.style.width = Math.floor(VW * T * scale) + 'px'; view.style.height = Math.floor(VH * T * scale) + 'px'; view.width = Math.floor(VW * T * scale * dpr); view.height = Math.floor(VH * T * scale * dpr);
  // qualidade automática: quanto maior a tela (e a densidade de pixels), mais detalhados os desenhos
  const o = screenOpts(); const q = Math.min(S.qCap || 3, qForce || (o.q === 'auto' ? Math.max(1, Math.min(3, Math.round(scale * dpr * 0.85))) : +o.q)); SP.setQuality(q); S.Q = SP.Q;
  if (nat.width !== VW * T * SP.Q || nat.height !== VH * T * SP.Q) { nat = SP.mkCanvas(VW * T * SP.Q, VH * T * SP.Q); nctx = nat.getContext('2d'); light = SP.mkCanvas(VW * T, VH * T); lctx = light.getContext('2d'); } }
function refit() { if (S.myId) applyScreen(); else resize(); }
// O celular avisa o giro antes de terminar de arrumar a página: além do aviso, observamos o tamanho real da área do jogo.
let lastTurn = innerWidth > innerHeight;
function onScreenChange() {
  refit();
  const turned = innerWidth > innerHeight; if (turned === lastTurn) return;
  lastTurn = turned; S.releaseStick?.(); window.scrollTo(0, 0); // o dedo some no giro: o herói não pode continuar andando sozinho
  if (S.myId) renderSide(); // janelas abertas voltam para dentro da tela
}
window.addEventListener('resize', onScreenChange);
window.addEventListener('orientationchange', () => { for (const ms of [0, 250, 700]) setTimeout(onScreenChange, ms); });
if (window.ResizeObserver) { let size = ''; new ResizeObserver(() => { const w = $('viewWrap'), now = w.clientWidth + 'x' + w.clientHeight; if (now !== size && w.clientWidth) { size = now; refit(); } }).observe($('viewWrap')); }
const HPCOL = (p) => (p > 75 ? '#00c000' : p > 50 ? '#60c060' : p > 25 ? '#c0c000' : p > 10 ? '#c03030' : '#c00000');
const PZ_TINT = 'rgba(60,200,60,0.08)';
// gráficos detalhados: cantos arredondados, espuma na água e sombra ao pé das paredes
const FACADES = new Set(['w_stone', 'w_brick', 'w_wood', 'w_sand']);
const NOSHADOW = new Set(['door', 'stairs_down', 'stairs_up', 'ladder', 'hole', 'web', 'portal', 'sealed_portal', 'pathway', 'torch', 'sign', 'banner']);
const DIAG = [['nw', -1, -1], ['ne', 1, -1], ['sw', -1, 1], ['se', 1, 1]], ORTO = [['n', 0, -1], ['s', 0, 1], ['w', -1, 0], ['e', 1, 0]];
// prioridade de cada chão nas transições; no modo Detalhado, terrenos naturais de mesma prioridade também se misturam
const GP = (g) => { const d = RV.GROUNDS[g]; return d.p + (SP.HD && d.pat !== 'tiles' && d.pat !== 'planks' && d.pat !== 'cobble' ? g / 1000 : 0); };
const SHORE_ANGLE = { n: 0, e: Math.PI / 2, s: Math.PI, w: -Math.PI / 2 };
// Margens, cais e pontes no modo Detalhado.
//  - água junto à terra: fica mais rasa (turquesa) perto da beira, com espuma;
//  - terra junto à água: faixa molhada, mais escura;
//  - água junto a madeira (cais/ponte): sem espuma de praia; a lateral de madeira aparece sobre a água
//    com sombra, e estacas entram na água com uma marola que se move.
// água rasa (turquesa) junto à terra: pintada ANTES das bordas, para ficar por baixo da margem ondulada
function waterShallow(ctx, m, x, y, px, py) {
  for (const [side, dx, dy] of ORTO) {
    if (!m.inb(x + dx, y + dy)) continue;
    const adj = RV.GROUNDS[m.g(x + dx, y + dy)]; if (adj.pat === 'water' || adj.block || adj.k === 'wood') continue;
    ctx.save(); ctx.translate(px + 16, py + 16); ctx.rotate(SHORE_ANGLE[side]); ctx.translate(-16, -16);
    const g = ctx.createLinearGradient(0, 0, 0, 18); g.addColorStop(0, 'rgba(120,200,190,0.42)'); g.addColorStop(1, 'rgba(120,200,190,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, 32, 18); ctx.restore();
  }
}
// a parte da margem que avança sobre a água fica molhada (mais escura), seguindo a curva da beira
const wetCache = new WeakMap();
function wetBorder(bd, side) {
  let cache = wetCache.get(bd); if (!cache) wetCache.set(bd, (cache = {})); if (cache[side]) return cache[side];
  const w = SP.mkCanvas(bd.width, bd.height), c = w.getContext('2d'), N = w.width; c.drawImage(bd, 0, 0);
  // seca junto à terra (beira da casa) e fica molhada perto da água: a beira reta da casa não aparece
  const d = N * 12 / 32, g = side === 'n' ? c.createLinearGradient(0, 0, 0, d) : side === 's' ? c.createLinearGradient(0, N, 0, N - d) : side === 'w' ? c.createLinearGradient(0, 0, d, 0) : c.createLinearGradient(N, 0, N - d, 0);
  g.addColorStop(0, 'rgba(38,28,18,0)'); g.addColorStop(1, 'rgba(38,28,18,0.46)');
  c.globalCompositeOperation = 'source-atop'; c.fillStyle = g; c.fillRect(0, 0, N, N);
  w._q = bd._q; return (cache[side] = w);
}
// Cantos de lago e rio: onde a água tem terra natural dos dois lados (norte+oeste, por exemplo), uma
// curva de terra molhada cobre o canto. Só desenho: a casa continua sendo água para andar e colidir.
const CORNERS = [[-1, -1, 0, 0], [1, -1, 32, 0], [-1, 1, 0, 32], [1, 1, 32, 32]];
function roundWaterCorners(ctx, m, x, y, px, py, tms = 0) {
  for (const [dx, dy, cx, cy] of CORNERS) {
    if (!m.inb(x + dx, y) || !m.inb(x, y + dy)) continue;
    const ga = m.g(x + dx, y), gb = m.g(x, y + dy), A = RV.GROUNDS[ga], B = RV.GROUNDS[gb];
    if (!NATURAL_SHORE.has(A.k) || !NATURAL_SHORE.has(B.k)) continue;
    const land = GP(ga) >= GP(gb) ? ga : gb, r = 22;
    ctx.save(); ctx.translate(px, py); ctx.beginPath(); ctx.rect(0, 0, 32, 32); ctx.clip();
    const disc = new Path2D(); disc.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.save(); ctx.clip(disc); SP.draw(ctx, SP.ground(land, x + dx, y, 0), 0, 0);
    // a beira curva fica molhada, como as bordas retas ao lado
    const wet = ctx.createRadialGradient(cx, cy, r - 7, cx, cy, r); wet.addColorStop(0, 'rgba(38,28,18,0)'); wet.addColorStop(1, 'rgba(38,28,18,0.4)');
    ctx.fillStyle = wet; ctx.fillRect(0, 0, 32, 32); ctx.restore();
    // espuma acompanhando a curva
    ctx.strokeStyle = 'rgba(236,248,250,0.75)'; ctx.lineWidth = 1; ctx.setLineDash([3, 2]); ctx.lineDashOffset = -Math.floor(tms / 260); ctx.beginPath(); ctx.arc(cx, cy, r + 1, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
  }
}
const NATURAL_SHORE = new Set(['sand', 'dirt', 'grass', 'swamp', 'mud', 'jungle', 'snow', 'ash']);
function waterShore(ctx, m, x, y, px, py, tms) {
  for (const [side, dx, dy] of ORTO) {
    if (!m.inb(x + dx, y + dy)) continue;
    const adj = RV.GROUNDS[m.g(x + dx, y + dy)]; if (adj.pat === 'water' || adj.block) continue;
    if (adj.k === 'wood') { ctx.save(); ctx.translate(px, py); dockOverWater(ctx, side, x, y, tms); ctx.restore(); continue; }
    // espuma seguindo a borda ondulada da terra (a mesma curva usada pela borda)
    ctx.save(); ctx.translate(px, py);
    SP.draw(ctx, SP.borderFoam ? SP.borderFoam(m.g(x + dx, y + dy), side, x + dx, y + dy, Math.floor(tms / 260)) : SP.foam(side, Math.floor(tms / 200) % 8), 0, 0);
    ctx.restore();
  }
}
// casa de água ao lado de cais/ponte, desenhada sem girar (as estacas ficam sempre em pé)
function dockOverWater(ctx, side, x, y, tms) {
  const h = SP.hash2(x * 13 + (side === 'n' ? 1 : side === 'e' ? 2 : side === 's' ? 3 : 4), y * 7);
  // sombra do cais na água, do lado em que ele está
  const sh = side === 'n' ? ctx.createLinearGradient(0, 5, 0, 15) : side === 'w' ? ctx.createLinearGradient(0, 0, 8, 0) : side === 'e' ? ctx.createLinearGradient(32, 0, 24, 0) : ctx.createLinearGradient(0, 32, 0, 29);
  sh.addColorStop(0, 'rgba(4,14,22,0.55)'); sh.addColorStop(1, 'rgba(4,14,22,0)'); ctx.fillStyle = sh;
  if (side === 'n') ctx.fillRect(0, 5, 32, 10); else if (side === 'w') ctx.fillRect(0, 0, 8, 32); else if (side === 'e') ctx.fillRect(24, 0, 8, 32); else ctx.fillRect(0, 29, 32, 3);
  if (side === 'n') {
    // lateral de madeira vista de frente: tábua, frisos e a linha escura que encosta na água
    ctx.fillStyle = '#5b3b25'; ctx.fillRect(0, 0, 32, 5);
    ctx.fillStyle = '#8c6038'; ctx.fillRect(0, 1, 32, 1);
    ctx.fillStyle = '#3a2416'; ctx.fillRect(0, 3, 32, 1); ctx.fillRect(0, 5, 32, 1);
    for (const sx of [(h & 7) + 2, ((h >> 3) & 7) + 17]) { ctx.fillStyle = '#2e1c12'; ctx.fillRect(sx, 0, 1, 5); }
  }
  if (side === 's') return;
  // estacas com marola animada
  const posts = side === 'n' ? [[5 + ((h >> 4) & 3), 5, 7], [23 + ((h >> 7) & 3), 5, 7]] : (h & 1) ? [] : [[side === 'w' ? 1 : 27, 6 + ((h >> 5) & 15), 6]];
  for (const [sx, top, len] of posts) {
    ctx.fillStyle = '#2f1e14'; ctx.fillRect(sx, top, 4, len);
    ctx.fillStyle = '#6e4a2c'; ctx.fillRect(sx, top, 1, len);
    ctx.fillStyle = '#8a6040'; ctx.fillRect(sx, top, 4, 1);
    const ph = (tms / 700 + (h & 15) / 4) % 1;
    ctx.strokeStyle = `rgba(200,236,240,${(0.55 * (1 - ph)).toFixed(2)})`; ctx.lineWidth = 0.8;
    ctx.beginPath(); ctx.ellipse(sx + 2, top + len, 3 + ph * 4, 1.2 + ph * 1.2, 0, 0, Math.PI * 2); ctx.stroke();
  }
}
function shoreDetail(ctx, m, x, y, tile, px, py, tms) {
  if (tile.pat === 'water') return waterShore(ctx, m, x, y, px, py, tms);
  const dock = tile.k === 'wood';
  if (!dock && !NATURAL_SHORE.has(tile.k)) return;
  for (const [side, dx, dy] of ORTO) {
    if (!m.inb(x + dx, y + dy)) continue;
    if (RV.GROUNDS[m.g(x + dx, y + dy)].pat !== 'water') continue;
    ctx.save(); ctx.translate(px + 16, py + 16); ctx.rotate(SHORE_ANGLE[side]); ctx.translate(-16, -16);
    if (dock) {
      // borda do tabuleiro: viga com a luz batendo em cima
      ctx.fillStyle = '#4d3023'; ctx.fillRect(0, 0, 32, 3);
      ctx.fillStyle = '#b7895a'; ctx.fillRect(0, 2, 32, 1);
    }
    ctx.restore();
  }
}
// Dano: quem está na casa atingida pisca em vermelho e recua um pouco para longe de quem bateu.
// O aviso é o número vermelho que o servidor manda sobre a casa (curas e ouro têm outras cores).
function markHurt(ev, now) {
  if (!/^\d+$/.test(String(ev[3])) || !/^#[0-9a-f]{6}$/i.test(ev[4] || '')) return;
  const r = parseInt(ev[4].slice(1, 3), 16), g = parseInt(ev[4].slice(3, 5), 16); if (r < 0xc0 || g > 0x70) return;
  for (const en of S.ents.values()) {
    if (en.x !== ev[1] || en.y !== ev[2]) continue;
    en.hurtAt = now; en.hurtDx = 0; en.hurtDy = 0;
    // quem acabou de golpear esta casa define o lado do recuo
    for (const a of S.ents.values()) if (a !== en && a.swing && now - a.swing < 600 && a.swTx === en.x && a.swTy === en.y) { en.hurtDx = Math.sign(en.x - a.x); en.hurtDy = Math.sign(en.y - a.y); break; }
  }
}
// Barco de viagem no Detalhado: ancorado na água mais próxima (até 3 casas, em linha reta), balançando,
// com prancha até a casa de embarque; sem água por perto, fica em terra.
function boatSpot(m, x, y) {
  if (m._boatSpots && m._boatSpots.has(x + ',' + y)) return m._boatSpots.get(x + ',' + y);
  let best = null;
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) for (let d = 1; d <= 3; d++) {
    if (!m.inb(x + dx * d, y + dy * d)) break; const gd = RV.GROUNDS[m.g(x + dx * d, y + dy * d)];
    if (gd.pat === 'water') { if (!best || d < best.d) best = { dx, dy, d }; break; }
    if (gd.block || m.o(x + dx * d, y + dy * d) && RV.OBJECTS[m.o(x + dx * d, y + dy * d)].b) break;
  }
  (m._boatSpots || (m._boatSpots = new Map())).set(x + ',' + y, best); return best;
}
function drawBoat(m, x, y, px, py, tms) {
  const spot = boatSpot(m, x, y), q = SP.Q;
  if (!spot) { const img = SP.boatHD(0, true); nctx.drawImage(SP.shadow(40), px - 4, py + 22); nctx.drawImage(img, px + 16 - 28, py + 32 - 46, 56, 52); return; }
  const off = spot.d * 32 + (spot.dx ? 10 : spot.dy < 0 ? 2 : 14), cx = px + 16 + spot.dx * off, cy = py + 16 + spot.dy * off;
  // prancha de embarque: tábuas atravessadas, com borda escura
  const slats = (x0, y0, w, h, across) => {
    nctx.fillStyle = '#8a5e38'; nctx.fillRect(x0, y0, w, h); nctx.fillStyle = '#3a2414';
    if (across) for (let i = 0; i < w; i += 4) nctx.fillRect(x0 + i, y0, 1, h); else for (let i = 0; i < h; i += 4) nctx.fillRect(x0, y0 + i, w, 1);
    nctx.strokeStyle = '#2c1a0e'; nctx.lineWidth = 1; nctx.strokeRect(x0 + 0.5, y0 + 0.5, w - 1, h - 1);
  };
  if (spot.dx) { const x0 = Math.min(px + 20, cx - spot.dx * 20), x1 = Math.max(px + 12, cx - spot.dx * 20); slats(x0, py + 17, x1 - x0, 8, true); }
  else { const y0 = Math.min(py + 20, cy + (spot.dy < 0 ? 6 : -14)), y1 = Math.max(py + 12, cy + (spot.dy < 0 ? 6 : -14)); slats(px + 11, y0, 10, y1 - y0, false); }
  // marola em volta do casco
  const ph = (tms / 1100) % 1; nctx.save(); nctx.strokeStyle = `rgba(210,240,245,${(0.5 * (1 - ph)).toFixed(2)})`; nctx.lineWidth = 1;
  nctx.beginPath(); nctx.ellipse(cx, cy + 8, 24 + ph * 6, 5 + ph * 2, 0, 0, Math.PI * 2); nctx.stroke();
  nctx.fillStyle = 'rgba(4,14,22,0.35)'; nctx.beginPath(); nctx.ellipse(cx + 2, cy + 9, 24, 5, 0, 0, Math.PI * 2); nctx.fill(); nctx.restore();
  // o casco é desenhado depois dos objetos: copas de árvores vizinhas não o escondem
  lateBoats.push([SP.boatHD(Math.floor(tms / 420 + x) % 4), cx - 28, cy + 8 - 40]);
}
const lateBoats = [];
const HURT_MS = 260, hurtCache = new WeakMap();
function hurtTint(img) {
  let c = hurtCache.get(img); if (c) return c;
  c = SP.mkCanvas(img.width, img.height); const x = c.getContext('2d'); x.drawImage(img, 0, 0);
  x.globalCompositeOperation = 'source-atop'; x.fillStyle = '#ff2a1c'; x.fillRect(0, 0, c.width, c.height);
  hurtCache.set(img, c); return c;
}
function hdGroundExtras(ctx, m, x, y, g, p, px, py, tms) {
  if (SP.desgaste && !m.isPZ(x, y)) { const w = SP.desgaste(g, SP.hash2(x * 3 + 11, y * 5 + 7)); if (w) SP.draw(ctx, w, px, py); }
  for (const [cn, dx, dy] of DIAG) { if (!m.inb(x + dx, y + dy)) continue; const g2 = m.g(x + dx, y + dy); if (g2 === g || GP(g2) <= p) continue; if (RV.GROUNDS[g2].k === 'wood') continue; /* madeira construída: borda reta */
    const a = m.inb(x + dx, y) ? m.g(x + dx, y) : -1, b = m.inb(x, y + dy) ? m.g(x, y + dy) : -1;
    if (a !== g2 && b !== g2 && (a < 0 || GP(a) <= GP(g2)) && (b < 0 || GP(b) <= GP(g2))) SP.draw(ctx, SP.corner(g2, cn, false, x + dx, y + dy), px, py);
    else if (a === g2 && b === g2) SP.draw(ctx, SP.corner(g2, cn, true, x + dx, y + dy), px, py); }
  shoreDetail(ctx, m, x, y, RV.GROUNDS[g], px, py, tms);
  const ob = m.o(x, y); if (ob) { const od = RV.OBJECTS[ob]; if (!od.w && (od.b || od.k === 'rock') && !NOSHADOW.has(od.k)) { const sw = od.big ? 34 : 22; ctx.drawImage(SP.shadow(sw), px + 16 - sw / 2 + (od.big ? 3 : 1), py + 24); } }
  const wn = m.inb(x, y - 1) && m.o(x, y - 1), ww = m.inb(x - 1, y) && m.o(x - 1, y);
  if (wn && RV.OBJECTS[wn].w) SP.draw(ctx, SP.wallShade('n'), px, py); if (ww && RV.OBJECTS[ww].w) SP.draw(ctx, SP.wallShade('w'), px, py);
  const wnw = m.inb(x - 1, y - 1) && m.o(x - 1, y - 1); if (wnw && RV.OBJECTS[wnw].w && !(wn && RV.OBJECTS[wn].w) && !(ww && RV.OBJECTS[ww].w)) SP.draw(ctx, SP.wallShade('nw'), px, py); // canto
}
function winterScene(m, ox, oy, tms) {
  if (m.def.kind === 'town' && m.temple) {
    if (m._xmas === undefined) { m._xmas = null; const [tx, ty] = m.temple; for (let r = 3; r <= 7 && !m._xmas; r++) for (let dy = -r; dy <= r && !m._xmas; dy++) for (let dx = -r; dx <= r; dx++) { const x = tx + dx, y = ty + dy; if (Math.max(Math.abs(dx), Math.abs(dy)) !== r || !m.inb(x, y) || !m.walkable(x, y) || m.o(x, y) || m.exitAt(x, y) || !m.walkable(x, y + 1)) continue; m._xmas = [x, y]; break; } }
    if (m._xmas) { const [x, y] = m._xmas; const px = x * T - ox, py = y * T - oy; const g = (a, b, c, d, e, f, col) => { nctx.fillStyle = col; nctx.beginPath(); nctx.moveTo(a, b); nctx.lineTo(c, d); nctx.lineTo(e, f); nctx.closePath(); nctx.fill(); };
      nctx.fillStyle = '#5a3a20'; nctx.fillRect(px + 13, py + 24, 6, 7);
      g(px + 16, py - 22, px + 3, py + 2, px + 29, py + 2, '#1f5a2e'); g(px + 16, py - 10, px, py + 14, px + 32, py + 14, '#246a34'); g(px + 16, py + 1, px - 3, py + 26, px + 35, py + 26, '#2a7a3a');
      const cols = ['#ff4040', '#ffd040', '#60c0ff', '#ff80e0', '#80ff80']; const pts = [[16, -12], [10, -2], [22, -4], [6, 9], [26, 8], [13, 12], [19, 18], [3, 21], [29, 21], [16, 23]];
      pts.forEach(([dx, dy], i) => { const on = (Math.floor(tms / 400) + i) % 3 !== 0; nctx.fillStyle = on ? cols[i % cols.length] : '#3a3a3a'; nctx.fillRect(px + dx - 1, py + dy - 1, 3, 3); });
      nctx.fillStyle = '#ffe060'; nctx.beginPath(); for (let k = 0; k < 10; k++) { const a = -Math.PI / 2 + k * Math.PI / 5, r = k % 2 ? 2.5 : 6; nctx.lineTo(px + 16 + Math.cos(a) * r, py - 22 + Math.sin(a) * r); } nctx.fill(); }
  }
  if (m.def.kind === 'town' || m.def.kind === 'outdoor') { const W = VW * T + 64, H = VH * T + 64; nctx.fillStyle = 'rgba(255,255,255,0.85)';
    for (let i = 0; i < 90; i++) { const h = (i * 2654435761) >>> 0; const sx = ((h % W) + tms * (0.008 + (i % 5) * 0.003) + Math.sin(tms / 900 + i) * 12) % W, sy = (((h >> 8) % H) + tms * (0.03 + (i % 7) * 0.006)) % H; const sz = i % 4 === 0 ? 2 : 1; nctx.fillRect(Math.round(sx) - 32, Math.round(sy) - 32, sz, sz); } }
}
const GROUND_CHUNK = 8;
let groundCache = { map: null, quality: 0, detailed: false, chunks: new Map() };
const foraG = (m, x, y, g) => (m.fora ? RV.G[m.fora(x, y).d.base] || g : g);
function foraO(d) { if (d.wall && d.kind !== 'town') return d.wall; const big = (d.deco || []).find((k) => RV.OBJECTS[RV.O[k]].big); return big || 'boulder'; }
function paintGroundTile(ctx, m, x, y, px, py, tms, outG) {
  if (SP.HD && (m.id === 'minas_ferro' || m.id === 'abismo_cristal')) {
    const art = m.id === 'minas_ferro' ? SP.ironMineArt : SP.crystalCaveArt;
    SP.draw(ctx, art('floor', x, y), px, py);
    if (m.inb(x, y) && m.isPZ(x, y)) {
      ctx.fillStyle = PZ_TINT;
      ctx.fillRect(px, py, T, T);
    }
    return;
  }
  if (!m.inb(x, y)) { SP.draw(ctx, SP.ground(foraG(m, x, y, outG), x, y, tms), px, py); if (SP.HD) { ctx.fillStyle = 'rgba(6,12,8,0.32)'; ctx.fillRect(px, py, T, T); } return; } const g = m.g(x, y); SP.draw(ctx, SP.ground(g, x, y, tms), px, py); if (SP.HD && RV.GROUNDS[g].pat === 'water') { const sub = SP.subaqua && SP.subaqua(RV.GROUNDS[g].k === 'deepwater', SP.hash2(x * 5 + 2, y * 11 + 9)); if (sub) SP.draw(ctx, sub, px, py); waterShallow(ctx, m, x, y, px, py); }
    const p = GP(g); const nb = [['n', 0, -1], ['s', 0, 1], ['w', -1, 0], ['e', 1, 0]];
    for (const [sd, dx, dy] of nb) { if (!m.inb(x + dx, y + dy)) continue; const g2 = m.g(x + dx, y + dy); if (g2 !== g && GP(g2) > p && !(SP.HD && RV.GROUNDS[g2].k === 'wood')) { const bd = SP.border(g2, sd, x + dx, y + dy); SP.draw(ctx, SP.HD && RV.GROUNDS[g].pat === 'water' && NATURAL_SHORE.has(RV.GROUNDS[g2].k) ? wetBorder(bd, sd) : bd, px, py); } }
    if (SP.HD) hdGroundExtras(ctx, m, x, y, g, p, px, py, tms);
    if (SP.HD && RV.GROUNDS[g].pat === 'water') roundWaterCorners(ctx, m, x, y, px, py, tms);
    if (m.isPZ(x, y) && m.def.pvp !== 'safe') { ctx.fillStyle = PZ_TINT; ctx.fillRect(px, py, T, T); }
}
const waterTiles = [];
function terrainLayer(m, x0, y0, x1, y1, ox, oy, tms, outG) {
  waterTiles.length = 0;
  if (groundCache.map !== m || groundCache.quality !== SP.Q || groundCache.detailed !== SP.HD) {
    groundCache = { map: m, quality: SP.Q, detailed: SP.HD, chunks: new Map() };
  }
  const size = GROUND_CHUNK, pixels = size * T, chunks = groundCache.chunks;
  for (let by = Math.floor(y0 / size) * size; by <= y1; by += size) {
    for (let bx = Math.floor(x0 / size) * size; bx <= x1; bx += size) {
      const key = bx + ',' + by;
      let chunk = chunks.get(key);
      if (!chunk) {
        const canvas = SP.mkCanvas(pixels * SP.Q, pixels * SP.Q), ctx = canvas.getContext('2d');
        ctx.scale(SP.Q, SP.Q); ctx.imageSmoothingEnabled = false;
        const animated = [];
        for (let dy = 0; dy < size; dy++) for (let dx = 0; dx < size; dx++) {
          const x = bx + dx, y = by + dy, ground = RV.GROUNDS[m.inb(x, y) ? m.g(x, y) : foraG(m, x, y, outG)];
          if (ground.anim || ground.pat === 'water') animated.push([x, y]);
          else paintGroundTile(ctx, m, x, y, dx * T, dy * T, 0, outG);
        }
        chunk = { canvas, animated }; chunks.set(key, chunk);
        if (chunks.size > 48) chunks.delete(chunks.keys().next().value);
      } else {
        chunks.delete(key); chunks.set(key, chunk);
      }
      nctx.drawImage(chunk.canvas, bx * T - ox, by * T - oy, pixels, pixels);
      for (const [x, y] of chunk.animated) if (x >= x0 && x <= x1 && y >= y0 && y <= y1) {
        paintGroundTile(nctx, m, x, y, x * T - ox, y * T - oy, tms, outG);
        if (RV.GROUNDS[m.inb(x, y) ? m.g(x, y) : foraG(m, x, y, outG)].pat === 'water') waterTiles.push(x * T - ox, y * T - oy);
      }
    }
  }
}
// ---------------------------------------------------------------- 1.86: telhados, placas das lojas e bichos da cidade
// O telhado cobre o prédio visto de fora e some quando o herói entra ou chega à porta. As fileiras com porta e a fachada
// ficam à mostra. É desenhado depois da última fileira que cobre: quem passa na frente aparece por cima.
const TELHADO = { w_wood: ['#7a4a2a', '#8f5a34', '#5c3620', '#a87044'], w_brick: ['#a0402c', '#b8523a', '#782c20', '#cf6e50'], w_stone: ['#56606e', '#66717f', '#3e4652', '#7f8b99'], w_sand: ['#c08a4e', '#d09c60', '#96683a', '#e4b87c'], w_obsidian: ['#3c3648', '#4a4358', '#282431', '#625a74'] };
const telhadoArte = new Map();
const topoTelhado = (b) => (b.lado === 'n' ? b.y0 + 1 : b.y0); // não vem do desenho guardado: prédios iguais dividem a mesma arte
function telhadoImg(b, m) {
  const y0 = b.lado === 'n' ? b.y0 + 1 : b.y0, y1 = b.y0 + b.h - 2, W = b.w * T + 8, H = (y1 - y0 + 1) * T + 6, id = [b.wall, b.w, H, SP.Q, b.x0 & 1, b.torre | 0].join(':'); let t = telhadoArte.get(id); if (t) return t;
  const [c, l, d, h] = TELHADO[b.wall] || TELHADO.w_wood, cv = SP.mkCanvas(W, H), g = cv.getContext('2d'), meio = Math.round(H * 0.46), rn = RV.rng(b.w * 31 + H);
  g.fillStyle = c; g.fillRect(0, 0, W, H);
  if (b.torre) { // alto da torre: lajes e ameias
    for (let y = 0; y < H; y += 32) for (let x = 0; x < W; x += 32) { g.fillStyle = (x + y) & 32 ? '#8a8f96' : '#7e838a'; g.fillRect(x, y, 31, 31); } const R = (x, y, w, h, q) => { g.fillStyle = q; g.fillRect(x, y, w, h); };
    for (const y of [0, H - 26]) { R(0, y, W, 26, '#565e6a'); for (let x = 0; x < W; x += 18) { R(x, y, 13, 15, '#6c7583'); R(x, y, 13, 3, '#a4adba'); } } for (const x of [0, W - 26]) for (let y = 0; y < H; y += 20) { R(x, y, 26, 15, '#6c7583'); R(x, y, 26, 3, '#a4adba'); R(x, y + 15, 26, 5, '#454c57'); }
  } else if (b.wall === 'w_sand') { // terraço de barro, com mureta e viga
    g.fillStyle = l; g.fillRect(5, 5, W - 10, H - 10); g.fillStyle = h; g.fillRect(0, 0, W, 3); g.fillRect(0, 0, 3, H); g.fillStyle = d; g.fillRect(0, H - 4, W, 4); g.fillRect(W - 3, 0, 3, H); g.fillRect(5, 5, W - 10, 2); g.fillRect(5, 5, 2, H - 10);
    for (let i = 0; i < W * H / 260; i++) { g.fillStyle = rn() < 0.5 ? c : h; g.fillRect(6 + Math.floor(rn() * (W - 14)), 7 + Math.floor(rn() * (H - 16)), 2 + Math.floor(rn() * 3), 1); }
    for (let x = 14; x < W - 10; x += 22) { g.fillStyle = '#6a4424'; g.fillRect(x, H - 6, 5, 6); g.fillStyle = '#8f6236'; g.fillRect(x, H - 6, 5, 2); }
  } else { // telhas em fileiras, com cumeeira: a água de trás recebe menos luz
    const passo = 8, larg = 10; for (let y = 0, i = 0; y < H; y += passo, i++) for (let x = -(i % 2) * (larg / 2); x < W; x += larg) { const frente = y >= meio, v = rn(); g.fillStyle = frente ? (v < 0.25 ? h : v < 0.7 ? l : c) : (v < 0.3 ? d : c); g.fillRect(x + 1, y, larg - 1, passo - 1); g.fillStyle = frente ? h : l; g.globalAlpha = 0.5; g.fillRect(x + 1, y, larg - 1, 1); g.globalAlpha = 1; g.fillStyle = d; g.fillRect(x, y, 1, passo); g.fillRect(x + 1, y + passo - 2, 1, 1); g.fillRect(x + larg - 1, y + passo - 2, 1, 1); }
    g.fillStyle = '#0006'; for (let y = passo - 1; y < H; y += passo) g.fillRect(0, y, W, 1);
    g.fillStyle = h; g.fillRect(0, meio - 3, W, 2); g.fillStyle = l; g.fillRect(0, meio - 1, W, 3); g.fillStyle = d; g.fillRect(0, meio + 2, W, 2); for (let x = 6; x < W; x += 12) g.fillRect(x, meio - 3, 1, 5);
    g.fillStyle = d; g.fillRect(0, 0, 2, H); g.fillRect(W - 2, 0, 2, H); g.fillStyle = '#0008'; g.fillRect(0, H - 2, W, 2);
    if (b.w >= 7) { const x = b.x0 & 1 ? 26 : W - 42; g.fillStyle = '#0005'; g.fillRect(x + 4, 22, 18, 8); g.fillStyle = '#6a625c'; g.fillRect(x, 8, 16, 20); g.fillStyle = '#8a827a'; g.fillRect(x, 8, 16, 4); g.fillRect(x, 8, 3, 20); g.fillStyle = '#1c1816'; g.fillRect(x + 4, 10, 8, 4); g.fillStyle = '#4a443f'; for (const [a, e] of [[3, 16], [9, 19], [4, 23]]) g.fillRect(x + a, e, 5, 1); }
  }
  g.fillStyle = '#100c0a'; g.fillRect(0, 0, W, 1); g.fillRect(0, H - 1, W, 1); g.fillRect(0, 0, 1, H); g.fillRect(W - 1, 0, 1, H);
  t = { img: cv, W, H, chamine: b.w >= 7 && !b.torre && b.wall !== 'w_sand' ? [b.x0 & 1 ? 34 : W - 34, 9] : null }; if (telhadoArte.size > 60) telhadoArte.clear(); telhadoArte.set(id, t); return t;
}
function placas(m, y, ox, oy) {
  if (m._donos) for (const c of m.casas) { if (c.door[1] !== y - 1) continue; const X = (c.door[0] + 1) * T - ox + 7, Y = c.door[1] * T - oy + 3, dono = m._donos[c.id]; nctx.fillStyle = '#1a120c'; nctx.fillRect(X - 1, Y - 1, 18, 14); nctx.fillStyle = dono ? '#8a5f34' : '#2f7a3a'; nctx.fillRect(X, Y, 16, 12); nctx.fillStyle = dono ? '#b08048' : '#5ac06a'; nctx.fillRect(X, Y, 16, 2); nctx.fillStyle = '#f4e8c0'; if (dono) { nctx.fillRect(X + 3, Y + 5, 10, 1); nctx.fillRect(X + 3, Y + 8, 7, 1); } else { nctx.fillRect(X + 7, Y + 3, 2, 8); nctx.fillRect(X + 5, Y + 4, 6, 1); nctx.fillRect(X + 5, Y + 7, 6, 1); nctx.fillRect(X + 5, Y + 9, 6, 1); } }
}
const PLACA = { mirela: 'pocao_vida', borin: 'espada_longa', yara: 'runa_clarao', 'caçadora': 'arco_longo', ermitao: 'pocao_mana' };
function desenhaTelhados(m, y, ox, oy, now, ultima) {
  if (!SP.HD) return;
  for (const b of m.buildings) {
    if (Math.min(b.y0 + b.h - 1, ultima) !== y || b.y0 > ultima || b.x0 * T - ox > nat.width / SP.Q + T || (b.x0 + b.w) * T - ox < -T) continue;
    const dentro = S.me.x >= b.x0 && S.me.x < b.x0 + b.w && S.me.y >= b.y0 && S.me.y < b.y0 + b.h, porta = Math.max(Math.abs(S.me.x - b.door[0]), Math.abs(S.me.y - b.door[1])) <= 1, alvo = !S.noAlto && (dentro || porta) ? 0 : 1;
    const onde = S.local ? 'mundo' : S.mapIdx; if (b._m !== onde) { b._m = onde; b._a = alvo; } b._a += Math.max(-1, Math.min(1, alvo - b._a)) * Math.min(1, (now - (b._t || now)) / 160); b._t = now; if (b._a < 0.02) continue; if (b._a > 0.98) b._a = 1;
    const t = telhadoImg(b, m), px = b.x0 * T - ox - 4, py = topoTelhado(b) * T - oy - 4; nctx.save(); nctx.globalAlpha = b._a; nctx.drawImage(t.img, px, py); const s = nctx.createLinearGradient(0, py + t.H, 0, py + t.H + 9); s.addColorStop(0, '#0007'); s.addColorStop(1, '#0000'); nctx.fillStyle = s; nctx.fillRect(px + 4, py + t.H, t.W - 8, 9);
    if (t.chamine && !S.lowFx) for (let i = 0; i < 4; i++) { const f = ((now / 3400 + i / 4 + b.x0 * 0.13) % 1 + 1) % 1, r = 2 + f * 6; nctx.globalAlpha = b._a * 0.34 * (1 - f); nctx.fillStyle = '#d8d4d0'; nctx.beginPath(); nctx.arc(px + t.chamine[0] + Math.sin(f * 5 + i) * 3 + f * 9, py + t.chamine[1] - f * 26, r, 0, 7); nctx.fill(); }
    nctx.restore();
  }
  if (S.local) { S.local((dx, dy) => { if (S.map._donos) placas(S.map, y - dy, ox - dx * T, oy - dy * T); }); } else if (m._donos) placas(m, y, ox, oy);
  for (const b of m.buildings) { if (b.door[1] !== y - 1) continue; if (b._p === undefined) { const n = (m.npcs || []).find((q) => PLACA[q.key] && q.x > b.x0 && q.x < b.x0 + b.w && q.y > b.y0 && q.y < b.y0 + b.h); b._p = n ? PLACA[n.key] : ''; } if (!b._p) continue;
    const X = (b.door[0] + 1) * T - ox + 7, Y = b.door[1] * T - oy + 2; nctx.fillStyle = '#1a120c'; nctx.fillRect(X - 1, Y - 1, 22, 22); nctx.fillStyle = '#8a5f34'; nctx.fillRect(X, Y, 20, 20); nctx.fillStyle = '#b08048'; nctx.fillRect(X, Y, 20, 2); nctx.fillStyle = '#d8b880'; nctx.fillRect(X + 2, Y + 3, 16, 15); nctx.drawImage(SP.item(b._p), X + 2, Y + 3, 16, 16); }
}
// galinhas, gatos e pombos: só enfeite, desenhados neste aparelho; não ocupam lugar e fogem de quem chega perto
const BICHO = { galinha: [['..ww....', '.orww..w', '..wwwwww', '..wwwwww', '...wwww.', '...o.o..'], { w: '#f2ece0', o: '#e8902a', r: '#c83028' }], galo: [['..rr....', '.obbb..k', '..bbbbkk', '..bbbbbk', '...bbb..', '...o.o..'], { b: '#a8562a', o: '#e8b02a', r: '#d03028', k: '#2a3a4a' }], gato: [['k.k....k', 'kkk...k.', 'gkg...k.', 'kkkkkkk.', '.kkkkkk.', '.k.k.k.k'], { k: '#3a3440', g: '#a8e060' }], gato2: [['l.l....l', 'lll...l.', 'glg...d.', 'llldldl.', '.lldldl.', '.l.l.l.l'], { l: '#d88a3a', d: '#a85a20', g: '#4a7a30' }], pombo: [['.pp.....', 'opgg....', '.ggggg..', '..gggppp', '...r.r..'], { p: '#6a7088', g: '#a8aec0', o: '#e0a040', r: '#c86050' }], pombo2: [['pp....pp', '.ppggpp.', 'o.gggg..', '...ggpp.', '........'], { p: '#6a7088', g: '#a8aec0', o: '#e0a040' }] };
const bichoArte = {};
function bichoImg(k, v) { const id = k + v; if (bichoArte[id]) return bichoArte[id]; const [l, c] = BICHO[k], cv = SP.mkCanvas(16, 12), g = cv.getContext('2d'); if (v) { g.translate(16, 0); g.scale(-1, 1); } l.forEach((r, y) => [...r].forEach((p, x) => { if (c[p]) { g.fillStyle = c[p]; g.fillRect(x * 2, y * 2, 2, 2); } })); return (bichoArte[id] = cv); }
function fauna(m, ox, oy, now) {
  if (!SP.HD || m.def.kind !== 'town' || S.lowFx) return;
  if (!m._bichos) { m._bichos = []; const r = RV.rng(m.w * 31 + S.mapIdx * 977 + 3), cx = m.w >> 1, cy = m.h >> 1, livre = (x, y) => m.inb(x, y) && m.walkable(x, y) && !m.o(x, y) && !(m.flags[m.i(x, y)] & 5);
    const poe = (k, n, dx, dy, fx, fy) => { for (let i = 0; i < n; i++) for (let t = 0; t < 60; t++) { const x = dx + Math.floor((r() - 0.5) * fx), y = dy + Math.floor((r() - 0.5) * fy); if (livre(x, y)) { m._bichos.push({ k, x: x + 0.5, y: y + 0.5, tx: x + 0.5, ty: y + 0.5, h: [x + 0.5, y + 0.5], ate: 0, v: 0, voa: 0 }); break; } } }; poe('pombo', 7, cx, cy, 11, 9); m._livre = livre;
    for (const b of (m.buildings || []).slice(0, 7)) { const d = r(); if (d < 0.55) poe(r() < 0.25 ? 'galo' : 'galinha', 2 + Math.floor(r() * 2), b.cx, b.y0 + b.h + 2, 8, 4); else poe(r() < 0.5 ? 'gato' : 'gato2', 1, b.x0 - 1, b.cy, 4, 8); } }
  const dt = Math.min(0.1, (now - (m._bT || now)) / 1000); m._bT = now;
  for (const b of m._bichos) {
    const perto = Math.hypot(S.me.x + 0.5 - b.x, S.me.y + 0.5 - b.y);
    if (b.voa) { const f = (now - b.voa) / 1100; if (f > 9 && perto > 4) { b.voa = 0; b.x = b.tx = b.h[0]; b.y = b.ty = b.h[1]; } else { if (f < 1) { nctx.globalAlpha = 1 - f; nctx.drawImage(bichoImg(Math.floor(now / 90) % 2 ? 'pombo2' : 'pombo', b.v), b.x * T - ox - 8 + (b.v ? 1 : -1) * f * 60, b.y * T - oy - 8 - f * 90); nctx.globalAlpha = 1; } continue; } }
    if (perto < 1.9) { if (b.k === 'pombo') { b.voa = now; b.v = b.x > S.me.x ? 1 : 0; continue; } const a = Math.atan2(b.y - S.me.y - 0.5, b.x - S.me.x - 0.5), x = b.x + Math.cos(a) * 1.5, y = b.y + Math.sin(a) * 1.5; if (m._livre(Math.floor(x), Math.floor(y))) { b.tx = x; b.ty = y; b.ate = now + 900; b.corre = 1; } }
    else if (now > b.ate) { b.ate = now + 1200 + ((b.h[0] * 7919 + now) % 4200); b.corre = 0; const x = b.h[0] + (Math.random() - 0.5) * 5, y = b.h[1] + (Math.random() - 0.5) * 4; if (Math.random() < 0.6 && m._livre(Math.floor(x), Math.floor(y)) && m._livre(Math.floor((x + b.x) / 2), Math.floor((y + b.y) / 2))) { b.tx = x; b.ty = y; } }
    const dx = b.tx - b.x, dy = b.ty - b.y, d = Math.hypot(dx, dy), v = (b.corre ? 3.2 : 0.9) * dt; if (d > 0.04) { b.x += dx / d * Math.min(d, v); b.y += dy / d * Math.min(d, v); if (Math.abs(dx) > 0.05) b.v = dx > 0 ? 1 : 0; }
    const px = Math.round(b.x * T - ox - 8), py = Math.round(b.y * T - oy - 8), pulo = d > 0.04 && b.k !== 'pombo' ? Math.abs(Math.sin(now / 70)) * 1.5 : 0, bica = d <= 0.04 && b.k !== 'gato' && b.k !== 'gato2' && Math.floor(now / 260 + b.h[0] * 3) % 7 === 0 ? 1 : 0;
    nctx.fillStyle = '#0004'; nctx.fillRect(px + 3, py + 11, 10, 2); nctx.drawImage(bichoImg(b.k, b.v), px, py - pulo + bica);
  }
}
// 1.83: brasa, musgo e raio no chão
const CAMPO_COR = { fire: '#ff7a20', earth: '#6ec040', energy: '#b48aff' };
function desenhaCampo(el, px, py, x, y, tms) {
  nctx.save(); const p = 0.5 + 0.5 * Math.sin(tms / 260 + x * 2 + y * 3); nctx.globalAlpha = 0.22 + 0.14 * p; nctx.fillStyle = CAMPO_COR[el] || '#fff'; nctx.beginPath(); nctx.ellipse(px + 16, py + 19, 15, 11, 0, 0, 7); nctx.fill(); nctx.globalAlpha = 1;
  const f = Math.floor(tms / 110) + x * 3 + y * 5;
  if (el === 'fire') { nctx.drawImage(SP.flame(f % 6), px + 1, py + 7); nctx.drawImage(SP.flame((f + 2) % 6), px + 15, py + 5); nctx.drawImage(SP.flame((f + 4) % 6), px + 8, py + 14); }
  else if (el === 'energy') { nctx.strokeStyle = f % 3 ? '#d8c4ff' : '#ffffff'; nctx.lineWidth = 1.5; for (let i = 0; i < 2; i++) { let lx = px + 6 + i * 14, ly = py + 5; nctx.beginPath(); nctx.moveTo(lx, ly); for (let j = 1; j < 5; j++) { const h = ((f + i * 7) * 31 + j * 17) % 11; lx += h - 5; ly += 5; nctx.lineTo(Math.max(px + 1, Math.min(px + 31, lx)), ly); } nctx.stroke(); } }
  else { nctx.fillStyle = '#4f9a30'; for (const [a, b, c] of [[8, 12, 4], [21, 10, 3], [14, 21, 5], [25, 22, 3]]) { const q = 0.7 + 0.3 * Math.sin(tms / 300 + a + b + x); nctx.beginPath(); nctx.arc(px + a, py + b, c * q, 0, 7); nctx.fill(); } nctx.fillStyle = '#b8f080'; for (const [a, b] of [[7, 11], [20, 9], [13, 19]]) nctx.fillRect(px + a, py + b, 2, 2); }
  nctx.restore();
}
function render(now) {
  if (!S.map || !S.st) return; const q = S.mapa3d; if (!q) return desenha(now, S.map, null);
  const M = q.M, real = S.map, alto = real.sobre != null ? real : null; M.def = alto ? M.pos.has(real.sobre) ? RV.MAPS[real.sobre] : real.def : real.def;
  deslocaTela(q.x, q.y); S.map = M; S.noAlto = !!alto; S.local = (f) => { deslocaTela(-q.x, -q.y); S.map = real; try { f(q.x, q.y); } finally { deslocaTela(q.x, q.y); S.map = M; } };
  try { desenha(now, M, alto, q); } finally { deslocaTela(-q.x, -q.y); S.map = real; S.local = null; }
}
function desenha(now, m, alto, desl) {
  const [cx, cy] = rpos(S.me, now); const ox = Math.round((cx - HX) * T), oy = Math.round((cy - HY) * T);
  nctx.setTransform(1, 0, 0, 1, 0, 0); nctx.imageSmoothingEnabled = false; nctx.fillStyle = '#000'; nctx.fillRect(0, 0, nat.width, nat.height); nctx.setTransform(SP.Q, 0, 0, SP.Q, 0, 0);
  const x0 = Math.floor(cx) - HX - 1, y0 = Math.floor(cy) - HY - 1, x1 = x0 + VW + 3, y1 = y0 + VH + 3; const tms = Date.now();
  const outG = RV.G[m.def.base] || 1, outOm = m._outO || (m._outO = foraO(m.def));
  terrainLayer(m, x0, y0, x1, y1, ox, oy, tms, outG); const altos = new Map();
  if (SP.HD && !S.lowFx && SP.waterGlint && waterTiles.length) SP.waterGlint(nctx, waterTiles, ox, oy, tms);
  if (SP.HD && !S.lowFx && SP.macro) SP.macro(nctx, ox, oy, nat.width / SP.Q, nat.height / SP.Q);
  // criaturas por tile
  const byTile = new Map(); const add = (k, e) => { const a = byTile.get(k); a ? a.push(e) : byTile.set(k, [e]); };
  const addAlto = (k, e) => { const a = altos.get(k); a ? a.push(e) : altos.set(k, [e]); }, meu = alto ? addAlto : add; for (const e of S.viz.values()) if (e.nv !== 4) (e.nv === 2 ? addAlto : add)(e.x + ',' + e.y, e);
  for (const e of S.ents.values()) if (e.id !== S.myId) meu(e.x + ',' + e.y, e);
  const meEnt = S.ents.get(S.myId); if (meEnt) meu(S.me.x + ',' + S.me.y, Object.assign({}, meEnt, { x: S.me.x, y: S.me.y, fx: S.me.fx, fy: S.me.fy, ws: S.me.ws, wd: S.me.wd, frame: S.me.frame, dir: S.me.dir, isMe: 1 }));
  const gi = new Map(); for (const [x, y, k, big, loot] of alto ? S.vizG : [...S.vizG, ...S.ground]) gi.set(x + ',' + y, [k, big, loot]);
  const campos = new Map(); for (const [x, y, el] of S.campos || []) campos.set(x + ',' + y, el);
  const labels = [], swings = [];
  const ironMine = m.id === 'minas_ferro';
  const crystalCave = m.id === 'abismo_cristal';
  const caveArt = ironMine ? SP.ironMineArt : crystalCave ? SP.crystalCaveArt : null;
  SP.emCidade = m.def.kind === 'town'; if (S.local) { if (!alto) S.local((dx, dy) => { if (S.map.buildings) fauna(S.map, ox - dx * T, oy - dy * T, now); }); } else if (m.buildings) fauna(m, ox, oy, now);
  const pinta = (cs) => { for (const e of cs) {
      const [rx, ry, walking] = rpos(e, now); const prog = walking ? (now - e.ws) / e.wd : 0; const frame = walking ? (e.frame === 2 ? 3 : 1) + (prog >= 0.5 ? 1 : 0) : 0;
      const swT = e.swing ? now - e.swing : 1e9;
      const castT = e.castAt ? now - e.castAt : Infinity;
      const casting = castT < COMBAT_MOTION.magic.end && castT <= swT;
      const weaponKind = RV.ITEMS[e.wpn]?.wk;
      const attackStyle = weaponKind === 'wand' ? 'magic' : weaponKind === 'dist' ? 'dist' : 'melee';
      const movement = COMBAT_MOTION[casting ? e.castStyle : attackStyle] || COMBAT_MOTION.magic;
      let pose = frame, facing = e.dir & 3;
      if (SP.directionalHeroes && e.kind === 0) {
        const elapsed = casting ? castT : swT;
        if (elapsed < movement.end) {
          const phase = elapsed < movement.windup ? 0 : elapsed < movement.release ? 1 : 2;
          pose = movement.poses[phase];
          if (casting) {
            facing = e.castDir ?? facing;
          } else {
            const dx = (e.swTx ?? e.x) - e.x, dy = (e.swTy ?? e.y) - e.y;
            if (dx || dy) facing = Math.abs(dx) >= Math.abs(dy) ? (dx > 0 ? 1 : 3) : (dy > 0 ? 2 : 0);
          }
        }
      } else if (SP.dcssReady && e.kind === 1) {
        const boss = SP.bossSequence(e.look);
        if (e.chargeUntil > now) {
          const duration = e.chargeUntil - e.chargeStart;
          pose = boss && now - e.chargeStart >= duration * 0.53 ? 12 : 11;
        } else if (e.look === 'm:boss_morvena' && e.summonAt != null && now - e.summonAt < 650) {
          const elapsed = now - e.summonAt;
          pose = elapsed < 170 ? 12 : elapsed < 380 ? 13 : 14;
        } else if (boss && e.releaseAt != null && now - e.releaseAt < 560) {
          pose = now - e.releaseAt < 195 ? 13 : 14;
        }
      }
      const px = Math.round(rx * T - ox), py = Math.round(ry * T - oy);
      const look = e.kind === 0 ? e.look + '|' + e.eq + (e.mt ? '@' + e.mt : '') : e.look;
      const sprite = SP.worldCreature(look, facing, pose, false, e.chargeElement);
      const shadow = sprite.shadow;
      if (SP.HD) nctx.drawImage(SP.shadow(shadow), px + 16 - shadow / 2, py + 21);
      if (e.id === S.target) { nctx.strokeStyle = healTarget(e.id) ? '#74edad' : '#ff2020'; nctx.lineWidth = 1; nctx.strokeRect(px + 0.5, py + 0.5, T - 1, T - 1); }
      if (e.chargeUntil > now) { const k = Math.max(0, Math.min(1, (now - e.chargeStart) / Math.max(1, e.chargeUntil - e.chargeStart))); nctx.save(); nctx.globalAlpha = 0.25 + 0.35 * Math.abs(Math.sin(now / 70)); nctx.fillStyle = '#ff3010'; nctx.beginPath(); nctx.ellipse(Math.round(rx * T - ox) + 16, Math.round(ry * T - oy) + 26, 12 + k * 8, 5 + k * 3, 0, 0, 7); nctx.fill(); nctx.restore(); }
      if (casting) { const k = castT / COMBAT_MOTION.magic.end; nctx.save(); nctx.globalAlpha = 1 - k; nctx.strokeStyle = CAST_COLORS[e.castEl] || '#ffe070'; nctx.lineWidth = 2; nctx.beginPath(); nctx.ellipse(Math.round(rx * T - ox) + 16, Math.round(ry * T - oy) + 24, 6 + k * 18, 3 + k * 8, 0, 0, 7); nctx.stroke(); nctx.restore(); }
      const shake = e.chargeUntil > now ? Math.round(Math.sin(now / 25) * 1.5) : 0;
      let shiftX = shake, shiftY = 0;
      if (!casting && swT < movement.end) {
        const progress = swT / movement.end;
        const lunge = attackStyle === 'melee' ? Math.sin(progress * Math.PI) * 4 : 0;
        shiftX = Math.sign((e.swTx ?? e.x) - e.x) * lunge;
        shiftY = Math.sign((e.swTy ?? e.y) - e.y) * lunge;
        swings.push([e, progress, px, py]);
      }
      const hurtT = e.hurtAt ? now - e.hurtAt : Infinity;
      if (hurtT < HURT_MS) {
        const kick = Math.sin((hurtT / HURT_MS) * Math.PI) * 2.5;
        if (e.hurtDx || e.hurtDy) { shiftX += e.hurtDx * kick; shiftY += e.hurtDy * kick; } else shiftX += Math.sin(hurtT / 18) * 1.2;
      }
      const drawX = px + sprite.dx + Math.round(shiftX), drawY = py + sprite.dy + Math.round(shiftY);
      // Detalhado: respiração leve de quem está parado e halo de chefe (pulsa suave)
      const lift = SP.HD && !S.lowFx && e.kind !== 0 && pose === 0 && SP.breath ? SP.breath(sprite.h, e.id, now) : 0;
      const aura = SP.HD && !S.lowFx && e.kind === 1 && SP.bossAura ? SP.bossAura(e.look, sprite.img) : null;
      if (aura) { nctx.save(); nctx.globalAlpha = 0.62 + 0.3 * Math.sin(now / 340 + e.id); nctx.drawImage(aura, drawX, drawY - lift, sprite.w, sprite.h + lift); nctx.restore(); }
      nctx.drawImage(sprite.img, drawX, drawY - lift, sprite.w, sprite.h + lift);
      if (hurtT < HURT_MS) { nctx.save(); nctx.globalAlpha = 0.62 * (1 - hurtT / HURT_MS); nctx.drawImage(hurtTint(sprite.img), px + sprite.dx + Math.round(shiftX), py + sprite.dy + Math.round(shiftY), sprite.w, sprite.h); nctx.restore(); }
      labels.push({ e, sx: px + 16, sy: py + sprite.top - 3 });
    } };
  for (let y = y0; y <= y1 + 1; y++) for (let x = x0; x <= x1 + 1; x++) { if (x === x0 && m.buildings) desenhaTelhados(m, y, ox, oy, now, y1 + 1); const px = x * T - ox, py = y * T - oy, k = x + ',' + y; if (!m.inb(x, y)) { if (caveArt && SP.HD) { SP.draw(nctx, caveArt('wall', x, y), px, py); continue; } const outO = m.fora ? foraO(m.fora(x, y).d) : outOm, od0 = RV.OBJECTS[RV.O[outO]]; if (SP.HD && !od0.w && SP.hash2) { const h = SP.hash2(x, y); if ((h & 3) !== 0) { /* borda do mapa no modo Detalhado: árvores e pedras em posições soltas, não em fileira */ const [dx, dy] = SP.objOffset(outO); SP.draw(nctx, SP.obj(outO, x, y, tms), px + dx + ((h >> 4) & 7) - 3, py + dy + ((h >> 8) & 7) - 4); } } else if (od0.w || (x + y * 3) % 2 === 0 || od0.big) { const [dx, dy] = SP.objOffset(outO); SP.draw(nctx, SP.obj(outO, x, y, tms), px + dx, py + dy); } continue; }
    if (campos.size && campos.has(k)) desenhaCampo(campos.get(k), px, py, x, y, tms);
    const it = gi.get(k); if (it) { const [key, , loot] = it; SP.draw(nctx, key.startsWith('i:') ? SP.item(key.slice(2)) : SP.corpse(key), px, py); if (loot && !key.startsWith('i:')) { nctx.save(); nctx.globalAlpha = 0.55 + 0.35 * Math.sin(tms / 160 + x); nctx.drawImage(SP.fx('holy', (Math.floor(tms / 140) + x + y) % SP.fxFrames), px + 8, py + 6, 16, 16); nctx.restore(); } }
    const ob = m.o(x, y); if (ob) { const od = RV.OBJECTS[ob];
      if (ironMine && RV.isMineable(m, od)) SP.draw(nctx, SP.ironMineArt('vein', x, y), px, py);
      else if (ironMine && SP.HD && od.k === 'w_cave') SP.draw(nctx, SP.ironMineArt('wall', x, y), px, py);
      else if (crystalCave && SP.HD && od.k === 'w_crystal') SP.draw(nctx, SP.crystalCaveArt('wall', x, y), px, py);
      else if (crystalCave && SP.HD && od.k === 'crystal') SP.draw(nctx, SP.crystalCaveArt('crystal', x, y), px, py);
      else if (od.k === 'corrimao') corrimaoArt(m, x, y, px, py);
      else if (SP.peca && SP.peca[od.k]) SP.peca[od.k](nctx, px, py, x, y, tms, (a, b) => m.inb(x + a, y + b) && RV.OBJECTS[m.o(x + a, y + b)]?.k === od.k);
      else if (SP.HD && SP.boatHD && od.k === 'boat') drawBoat(m, x, y, px, py, tms);
      else {
      let [dx, dy] = SP.objOffset(od.k); if (SP.HD && od.nat && od.big && SP.hash2) { /* árvores grandes fora de fileira: alguns pixels para os lados */ const hj = SP.hash2(x * 7 + 3, y * 5 + 1); dx += (hj & 7) - 3; dy += ((hj >> 3) & 3) - 2; } const see = od.nat && od.big && S.me && Math.abs(S.me.x - x) <= 1 && y - S.me.y >= 0 && y - S.me.y <= 1; if (see) { nctx.save(); nctx.globalAlpha = 0.45; } SP.draw(nctx, SP.obj(od.k, x, y, tms, SP.HD && m.def.kind === 'town' && FACADES.has(od.k) &&
        m.inb(x, y + 1) && !RV.OBJECTS[m.o(x, y + 1)]?.w), px + dx, py + dy); if (see) nctx.restore();
      if (od.w && SP.HD && SP.rochaBorda) SP.rochaBorda(nctx, od.k, px + dx, py + dy, (a, b) => { const v = m.inb(x + a, y + b) ? RV.OBJECTS[m.o(x + a, y + b)] : od; return !!(v && v.w); }, x, y);
      }
      if (ironMine && SP.HD && od.k === 'stairs_up') SP.draw(nctx, SP.ironMineArt('entry', x, y), px, py);
      if (od.k === 'torch' || od.k === 'brazier') nctx.drawImage(SP.flame(Math.floor(tms / 120 + x * 3) % 6), px + 8, py + (od.k === 'torch' ? 2 : 4));
      if (od.k === 'portal' || od.k === 'sealed_portal') { nctx.save(); nctx.globalAlpha = 0.5 + 0.3 * Math.sin(tms / 200); nctx.drawImage(SP.fx('teleport', Math.floor(tms / 120) % SP.fxFrames), px, py); nctx.restore(); } }
    const cs = byTile.get(k); if (cs) pinta(cs); }
  { let f = null, real = S.map; const acha = () => { real = S.map; f = RV.buracoPerto && RV.buracoPerto(S.map, S.me.x, S.me.y, (i) => (RV.MAPS[i] ? gmap(i) : null)); }; if (S.local) S.local(acha); else acha(); espiaBaixo(f, real, desl || { x: 0, y: 0 }, pinta, labels, ox, oy, tms, now, meEnt); }
  if (alto || altos.size) desenhaAltos(m, alto, altos, pinta, x0, y0, x1, y1, ox, oy, tms, desl);
  for (const [img, bx, by] of lateBoats) nctx.drawImage(img, bx, by, 56, 52); lateBoats.length = 0;
  for (const sw of swings) drawSwing(...sw);
  // A morte encolhe a silhueta a partir do mesmo ponto em que ela estava apoiada.
  if (S.dying.length) {
    S.dying = S.dying.filter((d) => now - d.s < 450);
    for (const d of S.dying) {
      const k = (now - d.s) / 450;
      const { img, w, h, dx, dy, foot } = SP.worldCreature(d.look, d.dir & 3, 0);
      const height = 1 - k * 0.6;
      nctx.save();
      nctx.globalAlpha = 1 - k;
      nctx.drawImage(img, d.x * T - ox + dx, d.y * T - oy + foot + (dy - foot) * height, w, h * height);
      nctx.restore();
    }
  }
  // casas marcadas por um ataque que o monstro está preparando: saia de cima antes de acabar o tempo
  if (!SP.HD && S.warns && S.warns.length) { S.warns = S.warns.filter((w) => now - w.s < w.d); for (const w of S.warns) { const k = (now - w.s) / w.d; const px = w.x * T - ox, py = w.y * T - oy; nctx.save(); nctx.globalAlpha = 0.18 + 0.32 * k + 0.12 * Math.sin(now / 60); nctx.fillStyle = '#ff2a10'; nctx.fillRect(px + 1, py + 1, T - 2, T - 2); nctx.globalAlpha = 0.9; nctx.strokeStyle = '#ffd040'; nctx.lineWidth = 1; nctx.strokeRect(px + 1.5 + (1 - k) * 6, py + 1.5 + (1 - k) * 6, T - 3 - (1 - k) * 12, T - 3 - (1 - k) * 12); nctx.restore(); } }
  // efeitos
  S.fx = S.fx.filter((f) => now - f.s < SP.efeitoMs);
  for (const f of S.fx) {
    const elapsed = now - f.s, frame = Math.floor(elapsed / 85);
    const x = f.x * T - ox, y = f.y * T - oy;
    nctx.save();
    // 2.1: cada casa atingida tem a sua animação cheia, como nos clássicos
    const novo = SP.desenhaEfeito(nctx, f.t, elapsed, x, y); if (!novo) nctx.drawImage(SP.fx(f.t, Math.min(SP.fxFrames - 1, frame)), x, y);
    if (!novo && (f.role === 'recovery' || f.role === 'impact') && elapsed < 210) {
      const k = elapsed / 210;
      nctx.globalAlpha = (1 - k) * 0.9;
      nctx.strokeStyle = f.role === 'recovery' ? '#9bffc7' : '#fff1c8';
      nctx.lineWidth = 1.5;
      nctx.beginPath();
      nctx.ellipse(x + 16, y + 22, 7 + k * 7, 4 + k * 3, 0, 0, Math.PI * 2);
      nctx.stroke();
    }
    nctx.restore();
  }
  S.projs = S.projs.filter((p) => now - p.s < p.d); for (const p of S.projs) { if (SP.desenhaProjetil(nctx, p, now, (a, b) => [a * T - ox + 16, b * T - oy + 10])) continue; const t = (now - p.s) / p.d; const x = (p.x0 + (p.x1 - p.x0) * t) * T - ox + 16, y = (p.y0 + (p.y1 - p.y0) * t) * T - oy + 16; nctx.save(); nctx.translate(x, y); nctx.rotate(Math.atan2(p.y1 - p.y0, p.x1 - p.x0)); if (SP.HD) {
      const col = ({ fire: '#f99b50', ice: '#9ae4ff', energy: '#dbb1ff', death: '#c49ef0', poison: '#aadb78' })[p.t];
      if (col) {
        nctx.fillStyle = '#161725';
        nctx.fillRect(-15, -1.5, 15, 3);
        nctx.fillStyle = col;
        nctx.fillRect(-14, -0.5, 14, 1);
      }
    }
    nctx.drawImage(SP.proj(p.t), -8, -8); nctx.restore(); }
  // temporada: Inverno das Luzes (neve na superfície e uma árvore enfeitada perto do templo de cada cidade)
  if (S.season === 'natal' && RV.mapZ(S.mapIdx) === 0 && m.def.kind !== 'arena') { if (S.local) S.local((dx, dy) => winterScene(S.map, ox - dx * T, oy - dy * T, tms)); else winterScene(m, ox, oy, tms); }
  if (S.mira && S.mira.xy) { const [mx, my] = S.mira.xy, q = RV.ITEMS[S.mira.k].runa.r || 0, longe = Math.max(Math.abs(mx - S.me.x), Math.abs(my - S.me.y)) > 7; nctx.save(); nctx.globalAlpha = 0.28; nctx.fillStyle = longe ? '#ff3020' : '#ffe070'; nctx.fillRect((mx - q) * T - ox, (my - q) * T - oy, (2 * q + 1) * T, (2 * q + 1) * T); nctx.globalAlpha = 0.9; nctx.strokeStyle = nctx.fillStyle; nctx.lineWidth = 1; nctx.strokeRect((mx - q) * T - ox + 0.5, (my - q) * T - oy + 0.5, (2 * q + 1) * T - 1, (2 * q + 1) * T - 1); nctx.restore(); }
  // luz
  const caveAmbient = ironMine ? 76 : 94;
  const surf = RV.mapZ(S.mapIdx) >= 0 && m.def.kind !== 'arena'; const ambQ = surf ? Math.min(m.def.light, Math.max(m.def.kind === 'town' ? 105 : 70, RV.dayLight(Date.now() + (S.timeOff || 0)))) : (SP.HD && caveArt ? caveAmbient : m.def.light); const amb = S.local && S._amb != null ? (Math.abs(ambQ - S._amb) < 1.5 ? ambQ : S._amb + (ambQ - S._amb) * 0.04) : ambQ; S._amb = amb; /* de uma região para outra a luz muda aos poucos */ if (S.opts.light && amb < 250) {
    lctx.globalCompositeOperation = 'source-over'; lctx.clearRect(0, 0, light.width, light.height); lctx.fillStyle = `rgba(4,2,10,${(1 - amb / 255) * 0.96})`; lctx.fillRect(0, 0, light.width, light.height);
    lctx.globalCompositeOperation = 'destination-out';
    const hole = (x, y, r) => { const g = lctx.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(0.55, 'rgba(0,0,0,0.75)'); g.addColorStop(1, 'rgba(0,0,0,0)'); lctx.fillStyle = g; lctx.fillRect(x - r, y - r, r * 2, r * 2); };
    hole(cx * T - ox + 16, cy * T - oy + 8, (S.st.light ? 6.5 : 3) * T);
    for (const e of S.ents.values()) if (e.kind === 0 && e.id !== S.myId) { const [rx, ry] = rpos(e, now); hole(rx * T - ox + 16, ry * T - oy + 8, 2.5 * T); }
    const entry = SP.HD && caveArt ? m.exits.find(e => e.side === 'up') : null;
    const lights = entry ? [...m.lights, [entry.x, entry.y, 3.5, ironMine ? '#ffc58a' : '#a9afff']] : m.lights;
    for (const [lx, ly, r] of lights) if (Math.abs(lx - cx) < 17 && Math.abs(ly - cy) < 13) hole(lx * T - ox + 16, ly * T - oy + 16, (r + 0.4 * Math.sin(tms / 300 + lx)) * T);
    for (const f of S.fx) if (f.role !== 'area') hole(f.x * T - ox + 16, f.y * T - oy + 16, 1.6 * T);
    nctx.drawImage(light, 0, 0);
    nctx.globalCompositeOperation = 'lighter'; for (const [lx, ly, r, c] of lights) if (Math.abs(lx - cx) < 15 && Math.abs(ly - cy) < 11) { const x = lx * T - ox + 16, y = ly * T - oy + 16, rr = r * T * 0.8; const g = nctx.createRadialGradient(x, y, 0, x, y, rr); g.addColorStop(0, c + '30'); g.addColorStop(1, c + '00'); nctx.fillStyle = g; nctx.fillRect(x - rr, y - rr, rr * 2, rr * 2); } nctx.globalCompositeOperation = 'source-over';
  }
  if (SP.HD && S.warns?.length) {
    S.warns = S.warns.filter((warning) => now - warning.s < warning.d);
    // Um contorno por casa. A barra representa o ataque que chega primeiro.
    const areas = new Map(), colors = { fire: '#c84a1a', ice: '#237fba', death: '#8b5ed3', earth: '#4d872f', energy: '#7662cf' };
    for (const w of S.warns) {
      const key = w.x + ',' + w.y, previous = areas.get(key);
      if (!previous) areas.set(key, { first: w, second: null });
      else if (w.s + w.d < previous.first.s + previous.first.d) {
        previous.second = previous.first;
        previous.first = w;
      } else if (!previous.second || w.s + w.d < previous.second.s + previous.second.d) {
        previous.second = w;
      }
    }
    for (const { first: w, second } of areas.values()) {
      const x = w.x * T - ox, y = w.y * T - oy;
      const progress = Math.max(0, Math.min(1, (now - w.s) / w.d));
      nctx.save();
      nctx.fillStyle = colors[w.element] || '#cf432c';
      nctx.globalAlpha = 0.26 + 0.29 * progress;
      nctx.fillRect(x + 1, y + 1, T - 2, T - 2);
      nctx.globalAlpha = 0.95;
      nctx.strokeStyle = '#211829';
      nctx.lineWidth = 3;
      nctx.strokeRect(x + 2, y + 2, T - 4, T - 4);
      nctx.strokeStyle = '#fff0cc';
      nctx.lineWidth = 1;
      nctx.strokeRect(x + 2, y + 2, T - 4, T - 4);
      if (second) {
        nctx.fillStyle = '#211829';
        nctx.fillRect(x + 4, y + 4, 17, 7);
        nctx.fillStyle = colors[second.element] || '#b14428';
        nctx.fillRect(x + 5, y + 6, 6, 3);
        nctx.fillStyle = '#fff0cc';
        nctx.fillRect(x + 13, y + 7, 5, 1);
        nctx.fillRect(x + 15, y + 5, 1, 5);
      }
      nctx.fillStyle = '#fff0cc';
      nctx.fillRect(x + 4, y + T - 6, Math.floor((T - 8) * progress), 2);
      nctx.restore();
    }
  }
  // compõe na tela
  nctx.setTransform(1, 0, 0, 1, 0, 0); vctx.setTransform(1, 0, 0, 1, 0, 0); vctx.imageSmoothingEnabled = false; vctx.drawImage(nat, 0, 0, view.width, view.height);
  vctx.setTransform(S.dpr || 1, 0, 0, S.dpr || 1, 0, 0); const sc = scale; const fs = Math.round(Math.min(17, 9 + sc * 2)); vctx.textAlign = 'center'; vctx.lineJoin = 'round';
  const presas = new Set(RV.presasDoDia(Date.now() + (S.timeOff || 0)).map((k) => 'm:' + k));
  const ptIds = new Map(); if (S.st && S.st.pt) for (const x of S.st.pt.m) ptIds.set(x[0], x[0] === S.st.pt.l);
  // nomes sem sobreposição (1.82): o seu e os dos jogadores têm preferência; os outros sobem um degrau ou, sem lugar, ficam só com a barra
  const caixas = [], livreNome = (X, Y, w) => { for (let n = 0; n < 4; n++) { const y = Y - n * (fs + 2), b = [X - w / 2 - 2, y - fs + 2, X + w / 2 + 2, y]; if (!caixas.some((c) => b[0] < c[2] && b[2] > c[0] && b[1] < c[3] && b[3] > c[1])) { caixas.push(b); return y; } } return null; };
  labels.sort((a, b) => (b.e.id === S.myId) - (a.e.id === S.myId) || (b.e.id === S.target) - (a.e.id === S.target) || a.e.kind - b.e.kind || b.sy - a.sy);
  for (const { e, sx, sy } of labels) {
    if (e.kind === 2 && !S.opts.names) continue; const X = sx * sc, Y0 = sy * sc; let Y = Y0; const col = e.kind === 2 ? '#5ff7f7' : HPCOL(e.hp), presa = e.kind === 1 && presas.has(e.look);
    if (S.opts.names) { vctx.font = `bold ${fs}px Verdana`; vctx.lineWidth = 3; vctx.strokeStyle = '#000'; const nm = e.kind === 0 ? e.name : (presa ? '★ ' : '') + RV.tr(e.name), pos = livreNome(X, Y - 6, vctx.measureText(nm).width); if (pos != null) { Y = pos + 6; vctx.strokeText(nm, X, Y - 6); vctx.fillStyle = presa ? '#ffd860' : col; vctx.fillText(nm, X, Y - 6); }
      if (pos != null && e.kind === 0 && (e.gtag || e.title) && livreNome(X, Y - 7 - fs, 60) === Y - 7 - fs) { const sub = `${e.gtag ? '[' + e.gtag + '] ' : ''}${e.title || ''}`; vctx.font = `${Math.max(8, fs - 2)}px Verdana`; vctx.strokeText(sub, X, Y - 7 - fs); vctx.fillStyle = '#e0c070'; vctx.fillText(sub, X, Y - 7 - fs); vctx.font = `bold ${fs}px Verdana`; }
      if (pos != null && e.skull) { const w = vctx.measureText(e.name).width; vctx.drawImage(SP.icon('skull' + e.skull), X + w / 2 + 3, Y - 6 - fs + 1, 12, 12); }
      if (pos != null && ptIds.has(e.id)) { const w = vctx.measureText(e.name).width; const cx = X - w / 2 - 8, cy = Y - 6 - fs / 2 + 1; vctx.beginPath(); vctx.arc(cx, cy, 5, 0, 7); vctx.fillStyle = ptIds.get(e.id) ? '#e0b850' : '#40c060'; vctx.fill(); vctx.lineWidth = 1.5; vctx.strokeStyle = '#000'; vctx.stroke(); } }
    Y = Y0;
    if (e.conditions) {
      const colors = [[RV.COMBAT_STATUS.rooted, '#ffdc76'], [RV.COMBAT_STATUS.slow, '#83d6ff'], [RV.COMBAT_STATUS.poison, '#a7ed72']];
      let offset = 0;
      for (const [flag, color] of colors) if (e.conditions & flag) {
        vctx.fillStyle = '#18131c'; vctx.fillRect(X + 17 + offset, Y - 3, 6, 6);
        vctx.fillStyle = color; vctx.fillRect(X + 18 + offset, Y - 2, 4, 4);
        offset += 7;
      }
    }
    if (S.opts.bars && e.kind !== 2) { vctx.fillStyle = '#000'; vctx.fillRect(X - 14, Y - 2, 28, 4); vctx.fillStyle = col; vctx.fillRect(X - 13, Y - 1, 26 * e.hp / 100, 2); }
  }
  S.texts = S.texts.filter((q) => now - q.s < 1100); vctx.font = `bold ${fs}px Verdana`;
  for (const q of S.texts) { if (now < q.s) continue; const t = (now - q.s) / 1100; const X = (q.x * T - ox + 16) * sc, Y = (q.y * T - oy - 4 - t * 26) * sc; vctx.lineWidth = 3; vctx.strokeStyle = '#000'; vctx.strokeText(q.txt, X, Y); vctx.fillStyle = q.c; vctx.fillText(q.txt, X, Y); }
  if (S.opts.tracker !== 0) { if (S.local) S.local((dx, dy) => drawGuide(now, ox - dx * T, oy - dy * T, sc)); else drawGuide(now, ox, oy, sc); }
  S.speech = S.speech.filter((q) => now - q.s < q.d);
  for (const q of S.speech) { const e = q.id && S.ents.get(q.id); let wx = q.x, wy = q.y; if (e) { const [rx, ry] = e.id === S.myId ? rpos(S.me, now) : rpos(e, now); wx = rx; wy = ry; }
    const X = (wx * T - ox + 16) * sc, Y = (wy * T - oy - 30) * sc; const lines = wrap(q.txt, 34); vctx.font = `bold ${fs}px Verdana`; const all = [q.who + (q.who ? ':' : ''), ...lines].filter(Boolean);
    all.forEach((ln, i) => { const yy = Y - (all.length - 1 - i) * (fs + 2); vctx.lineWidth = 3; vctx.strokeStyle = '#000'; vctx.strokeText(ln, X, yy); vctx.fillStyle = q.c; vctx.fillText(ln, X, yy); }); }
}
// andar de cima: a região de baixo já está na tela; ela escurece um pouco e o piso, os objetos e quem está aqui em cima vêm por cima
function desenhaAltos(m, alto, altos, pinta, x0, y0, x1, y1, ox, oy, tms, desl) {
  if (alto) { nctx.fillStyle = `rgba(10,16,34,${alto.def.z > 1 ? 0.42 : 0.3})`; nctx.fillRect(0, 0, nat.width / SP.Q, nat.height / SP.Q); for (const b of m.buildings) if (b.alt !== 0 && noAlto(alto, b, desl)) telhadoDe(b, m, ox, oy); }
  for (let y = y0; y <= y1 + 1; y++) for (let x = x0; x <= x1 + 1; x++) {
    const px = x * T - ox, py = y * T - oy, a = x - desl.x, b = y - desl.y;
    if (alto && alto.inb(a, b)) { const g = RV.GROUNDS[alto.g(a, b)]; if (g.k === 'prancha') pranchaArt(alto, a, b, px, py); else if (g.k !== 'ceu' && g.k !== 'telha') { SP.draw(nctx, SP.ground(alto.g(a, b), x, y, tms), px, py); nctx.fillStyle = '#0006'; if (RV.GROUNDS[alto.inb(a, b + 1) ? alto.g(a, b + 1) : 0]?.k === 'ceu') nctx.fillRect(px, py + T, T, 10); } }
    const ob = alto && alto.inb(a, b) && alto.o(a, b); if (ob) { const od = RV.OBJECTS[ob], [dx, dy] = SP.objOffset(od.k); if (od.k === 'ameia') ameiaArt(px, py); else if (od.k === 'stairs_down') alcapaoArt(px, py); else SP.draw(nctx, SP.obj(od.k, x, y, tms, false), px + dx, py + dy); if (od.k === 'torch' || od.k === 'brazier') nctx.drawImage(SP.flame(Math.floor(tms / 120 + x * 3) % 6), px + 8, py + (od.k === 'torch' ? 2 : 4)); }
    const cs = altos.get(x + ',' + y); if (cs) { const q = alto ? cs : cs.filter((e) => { const p = m.buildings.find((p) => x >= p.x0 && x < p.x0 + p.w && y >= p.y0 && y < p.y0 + p.h); return !p || p._a === 1; }); if (q.length) pinta(q); }
  }
}
// 2.2: encostado num buraco ou numa escada para baixo, uma abertura redonda mostra o andar de baixo e quem está lá
const RAIO = 2.6;
function espiaBaixo(f, real, d, pinta, labels, ox, oy, tms, now, eu) {
  const E = S.espia || (S.espia = { a: 0, t: now }), dt = Math.min(100, now - E.t); E.t = now; if (f) E.f = f; E.a = Math.max(0, Math.min(1, E.a + (f ? dt : -dt) / 220)); if (!E.a || !E.f || !real.exits.includes(E.f.ex)) { if (!f) { E.f = null; E.a = 0; } return; }
  const { ex, t } = E.f, X = ex.x + d.x, Y = ex.y + d.y, dx = E.f.ox - d.x, dy = E.f.oy - d.y, cx = X * T - ox + 16, cy = Y * T - oy + 16, R = RAIO * T * suaviza(E.a), n = 3; nctx.save(); nctx.beginPath(); nctx.ellipse(cx, cy, R, R * 0.92, 0, 0, Math.PI * 2); nctx.clip(); nctx.fillStyle = '#07060a'; nctx.fillRect(cx - R, cy - R, R * 2, R * 2);
  for (let y = Y - n; y <= Y + n; y++) for (let x = X - n; x <= X + n; x++) if (t.inb(x + dx, y + dy)) SP.draw(nctx, SP.ground(t.g(x + dx, y + dy), x + dx, y + dy, tms), x * T - ox, y * T - oy);
  const gente = [...S.viz.values()].filter((e) => e.nv === 4), k = labels.length;
  for (let y = Y - n; y <= Y + n + 1; y++) { for (let x = X - n; x <= X + n; x++) { const o = t.inb(x + dx, y + dy) && t.o(x + dx, y + dy); if (!o) continue; const od = RV.OBJECTS[o], [a, b] = SP.objOffset(od.k); SP.draw(nctx, SP.obj(od.k, x + dx, y + dy, tms, false), x * T - ox + a, y * T - oy + b); } const l = gente.filter((e) => e.y === y); if (l.length) pinta(l); }
  const g = nctx.createRadialGradient(cx, cy, R * 0.35, cx, cy, R); g.addColorStop(0, 'rgba(8,8,20,0.18)'); g.addColorStop(0.75, 'rgba(8,8,20,0.5)'); g.addColorStop(1, 'rgba(4,4,10,0.95)'); nctx.fillStyle = g; nctx.fillRect(cx - R, cy - R, R * 2, R * 2); nctx.restore();
  nctx.strokeStyle = '#1a120c'; nctx.lineWidth = 3; nctx.beginPath(); nctx.ellipse(cx, cy, R, R * 0.92, 0, 0, Math.PI * 2); nctx.stroke(); nctx.strokeStyle = '#8a6a48'; nctx.lineWidth = 1; nctx.beginPath(); nctx.ellipse(cx, cy, R + 1.5, R * 0.92 + 1.5, 0, 0, Math.PI * 2); nctx.stroke();
  // quem está neste andar, por cima da abertura
  const aqui = [...S.ents.values()].filter((e) => e.id !== S.myId && Math.hypot(e.x - X, e.y - Y) < RAIO + 0.6); if (eu) aqui.push(Object.assign({}, eu, { x: S.me.x, y: S.me.y, fx: S.me.fx, fy: S.me.fy, ws: S.me.ws, wd: S.me.wd, dir: S.me.dir ?? eu.dir, frame: S.me.frame ?? eu.frame })); aqui.sort((a, b) => a.y - b.y); pinta(aqui); labels.length = k;
}
const suaviza = (t) => t * t * (3 - 2 * t);
const noAlto = (alto, b, d) => { const x = b.x0 - d.x, y = b.cy - d.y; return alto.inb(x, y) && RV.GROUNDS[alto.g(x, y)].k === 'telha'; };
function telhadoDe(b, m, ox, oy) { const t = telhadoImg(b, m); nctx.drawImage(t.img, b.x0 * T - ox - 4, topoTelhado(b) * T - oy - 4); }
function pranchaArt(m, a, b, px, py) { const cima = [[0, -1], [0, 1]].some(([i, j]) => m.inb(a + i, b + j) && ['prancha', 'telha'].includes(RV.GROUNDS[m.g(a + i, b + j)].k)) && !(RV.GROUNDS[m.g(a - 1, b)].k === 'prancha' || RV.GROUNDS[m.g(a + 1, b)].k === 'prancha'), R = (x, y, w, h, c) => { nctx.fillStyle = c; if (cima) nctx.fillRect(px + y, py + x, h, w); else nctx.fillRect(px + x, py + y, w, h); };
  R(0, 5, 32, 24, '#0005'); for (let i = 0; i < 4; i++) { R(i * 8, 4, 7, 21, i % 2 ? '#94663a' : '#a27444'); R(i * 8, 4, 7, 2, '#bd8f5a'); R(i * 8 + 7, 4, 1, 21, '#3c2614'); R(i * 8 + 2, 7, 1, 1, '#2a1a10'); R(i * 8 + 2, 21, 1, 1, '#2a1a10'); } R(0, 2, 32, 2, '#5e4126'); R(0, 25, 32, 3, '#5e4126'); }
// guarda da ponte: fica sobre a água, encostada no tabuleiro
function corrimaoArt(m, x, y, px, py) {
  const R = (a, b, w, h, c) => { nctx.fillStyle = c; nctx.fillRect(px + a, py + b, w, h); }, pe = (a, b) => m.inb(x + a, y + b) && ['wood', 'darkstone'].includes(RV.GROUNDS[m.g(x + a, y + b)].k), escura = m.def.lava, [l, c, d] = escura ? ['#8a8494', '#5c5666', '#2c2834'] : ['#b98a50', '#8a5f34', '#4a2f18'];
  for (const [b, y0] of [[1, 20], [-1, -6]]) if (pe(0, b)) { R(0, y0 + 10, 32, 2, '#0005'); R(0, y0, 32, 4, c); R(0, y0, 32, 1, l); R(0, y0 + 4, 32, 1, d); for (const a of [2, 26]) { R(a, y0 - 3, 4, 14, c); R(a, y0 - 3, 1, 14, l); R(a + 3, y0 - 3, 1, 14, d); R(a, y0 - 4, 4, 1, l); } }
  for (const [a, x0] of [[1, 27], [-1, 1]]) if (pe(a, 0)) { R(x0, -8, 4, 32, c); R(x0, -8, 1, 32, l); R(x0 + 3, -8, 1, 32, d); for (const b of [-10, 14]) { R(x0 - 1, b, 6, 12, c); R(x0 - 1, b, 6, 2, l); R(x0 - 1, b + 11, 6, 1, d); R(x0 + 4, b, 1, 12, d); } }
}
function ameiaArt(px, py) { const R = (x, y, w, h, c) => { nctx.fillStyle = c; nctx.fillRect(px + x, py + y, w, h); }; R(0, 8, 32, 24, '#565e6a'); R(0, 8, 32, 3, '#8b94a2'); for (const x of [0, 18]) { R(x, -2, 14, 14, '#6c7583'); R(x, -2, 14, 3, '#a4adba'); R(x, -2, 2, 14, '#8b94a2'); R(x + 12, -2, 2, 14, '#454c57'); } R(0, 20, 32, 1, '#3e444e'); R(9, 11, 1, 9, '#3e444e'); R(24, 21, 1, 11, '#3e444e'); R(0, 31, 32, 1, '#1c1f25'); }
function alcapaoArt(px, py) { const R = (x, y, w, h, c) => { nctx.fillStyle = c; nctx.fillRect(px + x, py + y, w, h); }; R(3, 4, 26, 25, '#3a2614'); R(5, 6, 22, 21, '#0d0a0a'); for (let i = 0; i < 4; i++) { R(9, 8 + i * 5, 14, 2, `rgba(176,128,72,${1 - i * 0.2})`); } R(8, 6, 2, 21, '#8a5f34'); R(22, 6, 2, 21, '#8a5f34'); R(3, 4, 26, 2, '#a87848'); R(3, 4, 2, 25, '#8a5f34'); }
function wrap(t, n) { const out = []; let line = ''; for (const w of t.split(' ')) { if ((line + ' ' + w).trim().length > n) { if (line) out.push(line); line = w; } else line = (line + ' ' + w).trim(); } if (line) out.push(line); return out.slice(0, 5); }

// ------------------------------------------------------------------ laço do jogo
const KEYDIR = { KeyW: 0, KeyD: 1, KeyS: 2, KeyA: 3, KeyE: 4, KeyC: 5, KeyZ: 6, KeyQ: 7, ArrowUp: 0, ArrowRight: 1, ArrowDown: 2, ArrowLeft: 3, Numpad8: 0, Numpad6: 1, Numpad2: 2, Numpad4: 3, Numpad9: 4, Numpad3: 5, Numpad1: 6, Numpad7: 7 };
// qualidade automática: se o aparelho não sustenta ~30 quadros por segundo por 4 s seguidos, desliga os
// efeitos mais caros do modo Detalhado (manchas de luz no chão e brilho da água) até recarregar a página
function watchFps(now) {
  const f = (S.fpsW ||= { t: now, n: 0, slow: 0 });
  f.n++; if (now - f.t < 2000) return;
  const fps = f.n * 1000 / (now - f.t); f.t = now; f.n = 0;
  f.slow = fps < 30 ? f.slow + 1 : 0;
  if (f.slow < 2 || document.hidden) return; f.slow = 0;
  // 1º degrau: tira os efeitos caros do Detalhado; 2º em diante: baixa a resolução dos desenhos (até 1 pixel por pixel)
  if (SP.HD && !S.lowFx) { S.lowFx = 1; console.info('[runavar] efeitos leves: ' + fps.toFixed(0) + ' FPS'); return; }
  if (SP.Q > 1) { S.qCap = SP.Q - 1; console.info('[runavar] qualidade ' + S.qCap + ': ' + fps.toFixed(0) + ' FPS'); resize(); }
}
function loop(now) {
  requestAnimationFrame(loop);
  if (!S.map || !S.st) return;
  watchFps(now);
  let dir = -1; for (const k in S.keys) if (S.keys[k] && KEYDIR[k] != null) dir = KEYDIR[k]; if (S.touchDir >= 0) dir = S.touchDir;
  const promotionKey = S.name + ':' + S.myId;
  const promoDay = 'promoVista_' + String(S.name || '').toLowerCase(), today = new Date().toISOString().slice(0, 10);
  if (S.st.lv >= 30 && (!S.st.promotion || S.st.promotion === 'later') && S.promotionOffered !== promotionKey && store.get(promoDay) !== today && !$('modalBg').classList.contains('on')) {
    S.promotionOffered = promotionKey; store.set(promoDay, today); // no máximo uma vez por dia por personagem
    const path = RV.PROMOTIONS[S.voc];
    if (path) showModal('Evolução de classe', `<p>Deseja iniciar a missão para se tornar <b>${esc(path.title)}</b>?</p><p>${path.items.map(([key, n]) => n + ' × ' + esc(RV.ITEMS[key].name)).join(' · ')}</p>`,
      [['Sim', () => { closeModal(); promo('start'); openGuia('classe'); }], ['Ver como funciona', () => { closeModal(); openGuia('classe'); }],
        ['Agora não', () => { closeModal(); S.net.send({ t: 'promotion', action: 'later' }); }]]);
  }
  if (dir >= 0 && S.travel) toggleTravel(false);
  const goal = S.travelGoal;
  if (S.travel && goal && goal.map !== S.mapIdx && canTp(goal.map) && !(S._tpTry > now - 9000)) {
    S._tpTry = now;
    S.travelTeleportUntil = now + 900;
    S.net.send({ t: 'tp', map: goal.map });
  }
  if (S.travel && dir < 0 && !S.path && canStep() && !(S.travelTeleportUntil > now)) { const t = trackTarget(); if (!t) toggleTravel(false); else if (t.final && (t.here || Math.max(Math.abs(t.x - S.me.x), Math.abs(t.y - S.me.y)) <= 1)) { toggleTravel(false, true); status('Você chegou: ' + t.label); showCenter('Destino alcançado', t.label); } else { const pth = findPath(t.x, t.y, t.final && t.near ? 1 : 0) || findPath(t.x, t.y, t.final && t.near ? 1 : 0, true); if (pth && pth.length) S.path = pth; else { toggleTravel(false); status('Caminho bloqueado. Tente andar um pouco e viajar de novo.'); } } }
  if (dir >= 0 && !S.keys.ctrl) { S.path = null; if (canStep()) step(dir); }
  else if (S.path && canStep()) { if (S.path.length) { const d = S.path.shift(); if (!step(d)) { S.path = null; } } else { S.path = null; const f = S.onArrive; S.onArrive = null; f && f(); } }
  render(now); if (!S._mt || now - S._mt > 250) { S._mt = now; drawMini(); drawMapOverview(); renderBattle(); renderParty(); renderSkills(); updateNear(); updateHotbar(); updateTracker(); }
}

// ------------------------------------------------------------------ chat / console
const CHANNELS = [['default', 'Padrão'], ['log', 'Servidor'], ['party', 'Grupo'], ['guild', 'Guilda'], ['world', 'Mundo'], ['trade', 'Comércio'], ['npc', 'NPCs']];
function initTabs() { CHANNELS.forEach(([k, n]) => (S.tabs[k] = { name: n, lines: [], unread: 0 })); renderTabs(); }
function renderTabs() { const el = $('tabs'); el.innerHTML = ''; for (const k in S.tabs) { const t = S.tabs[k]; const d = document.createElement('div'); d.className = 'tab' + (k === S.tab ? ' on' : '') + (t.unread && k !== S.tab ? ' unread' : ''); d.textContent = t.name; d.onclick = () => { S.tab = k; t.unread = 0; renderTabs(); renderLog(); }; if (k.startsWith('pm:')) d.ondblclick = () => { delete S.tabs[k]; S.tab = 'default'; renderTabs(); renderLog(); }; el.appendChild(d); } }
function renderLog() { const el = $('chatlog'); const t = S.tabs[S.tab]; el.innerHTML = t.lines.map((l) => `<div style="color:${l.c}"${l.pl ? ' data-notr' : ''}>${esc(l.txt)}</div>`).join(''); el.scrollTop = el.scrollHeight; }
function addLine(tab, txt, c) { const t = S.tabs[tab]; if (!t) return; const hh = new Date(); const ts = String(hh.getHours()).padStart(2, '0') + ':' + String(hh.getMinutes()).padStart(2, '0'); const pl = !!S._pl; t.lines.push({ txt: ts + ' ' + txt, c, pl }); if (t.lines.length > 300) t.lines.shift(); if (tab === S.tab) { const el = $('chatlog'); const d = document.createElement('div'); d.style.color = c; if (pl) d.setAttribute('data-notr', ''); d.textContent = ts + ' ' + txt; el.appendChild(d); el.scrollTop = el.scrollHeight; } else { t.unread = 1; renderTabs(); } }
// silenciar (só no seu navegador) e denunciar jogadores
const muted = () => (S._muted = S._muted || new Set(store.get('muted', [])));
const isMuted = (n) => !!n && muted().has(String(n).toLowerCase());
function toggleMute(n) { const s = muted(), k = n.toLowerCase(); if (s.has(k)) { s.delete(k); status(`${n} não está mais silenciado.`); } else { s.add(k); status(`${n} foi silenciado: você não verá mais as mensagens dele (pode desfazer no mesmo menu).`); } store.set('muted', [...s]); if (S.near) S.near.dataset.k = ''; }
function reportPlayer(n) { showModal('Denunciar ' + n, `<div class="dim" style="margin-bottom:6px">A denúncia vai para a administração junto com as últimas mensagens de ${esc(n)} no chat. Denúncias falsas podem levar a punição.</div><select id="repWhy" style="width:100%;margin-bottom:6px">${Object.entries(RV.MOTIVOS).map(([k, t]) => `<option value="${k}">${esc(t)}</option>`).join('')}</select><textarea id="repTxt" maxlength="300" rows="3" style="width:100%" placeholder="O que aconteceu? (opcional)"></textarea>`,
  [['Enviar denúncia', () => { S.net.send({ t: 'report', name: n, why: $('repWhy').value, txt: $('repTxt').value }); closeModal(); }], ['Cancelar', closeModal]]); }
// 1.79: dúvidas frequentes e envio de reclamações e ideias
function showAjuda(aba = 'duvidas') {
  const abas = `<div class="opAbas"><button data-aba="duvidas" class="${aba === 'duvidas' ? 'on' : ''}">Dúvidas frequentes</button><button data-aba="opiniao" class="${aba === 'opiniao' ? 'on' : ''}">Reclamação ou ideia</button></div>`;
  const corpo = aba === 'duvidas' ? RV.FAQ.map((q) => `<details class="faq"><summary>${esc(q.p)}</summary><p>${esc(q.r)}</p></details>`).join('')
    : `<label>Tipo<br><select id="opTipo">${Object.entries(RV.OPINIOES).map(([k, t]) => `<option value="${k}">${esc(t)}</option>`).join('')}</select></label><label>Sua mensagem<br><textarea id="opTxt" maxlength="600" rows="5" placeholder="Conte o que aconteceu ou o que você mudaria."></textarea></label><div id="opAviso" role="status"></div><button id="opEnviar">Enviar</button><p class="dim">A administração recebe a mensagem com o nome do seu herói, o nível e o mapa. Não escreva senhas aqui.</p><div id="opLista"></div>`;
  showModal('Ajuda e opinião', abas + corpo, [['Fechar', closeModal]]); document.querySelectorAll('#mBody [data-aba]').forEach((b) => (b.onclick = () => showAjuda(b.dataset.aba)));
  if (aba !== 'opiniao') return;
  $('opTxt').value = S.opRascunho || ''; $('opTipo').value = S.opTipo || 'melhoria'; $('opTxt').oninput = () => { S.opRascunho = $('opTxt').value; }; $('opTipo').onchange = () => { S.opTipo = $('opTipo').value; };
  $('opEnviar').onclick = () => S.net.send({ t: 'opiniao', tipo: $('opTipo').value, txt: $('opTxt').value }); opLista(); S.net.send({ t: 'opMinhas' });
}
function opResposta(m) { if (m.ok) { S.opRascunho = ''; if ($('opTxt')) $('opTxt').value = ''; } const el = $('opAviso'); if (!el) return status(m.text); el.className = m.ok ? 'ok' : 'no'; el.textContent = m.text; }
function opLista() {
  const l = S.opMinhas || []; $('opLista').innerHTML = l.length ? '<b>Suas últimas mensagens</b>' + l.map((o) => `<div class="opMsg"><span class="dim">${new Date(o.at).toLocaleDateString()} · <span>${esc(RV.OPINIOES[o.tipo] || '')}</span> · <span>${o.resp ? 'Respondida' : o.lida ? 'Lida' : 'Enviada'}</span></span><div data-notr>${esc(o.txt)}</div>${o.resp ? `<div class="ok"><span>Resposta:</span> <span data-notr>${esc(o.resp)}</span></div>` : ''}</div>`).join('') : '';
}
function onChat(m) {
  const sysMsg = m.ch === 'log' || m.npc || m.sys || (m.ch === 'local' && [...S.ents.values()].some((x) => x.name === m.from && x.kind === 1));
  if (RV.LANG === 'en' && sysMsg) m = Object.assign({}, m, { text: RV.tr(m.text), from: m.from && RV.tr(m.from) });
  S._pl = !sysMsg; try { onChat1(m); } finally { S._pl = false; }
}
function onChat1(m) {
  if (m.from && m.ch !== 'log' && !m.npc && !m.sys && m.from !== S.name && isMuted(m.from)) return;
  if (m.ch === 'log') { addLine('log', m.text, '#ffffff'); status(m.text); if (/avançou|Missão|Marca|despertou|concluída/.test(m.text)) addLine('default', m.text, '#ffffff'); return; }
  if (m.ch === 'local' || m.ch === 'npc') { const isSpell = RV.SPELLS[String(m.text).toLowerCase()]; const c = m.npc ? '#5ff7f7' : isSpell ? '#fe6500' : '#ffff00';
    addLine(m.npc ? 'npc' : 'default', `${m.from}${m.lvl ? ' [' + m.lvl + ']' : ''}: ${m.text}`, c); if (m.npc) addLine('default', `${m.from}: ${m.text}`, c);
    const e = [...S.ents.values()].find((x) => x.name === m.from); S.speech = S.speech.filter((q) => q.who !== m.from || isSpell); if (!isSpell) S.speech.push({ id: e && e.id, x: m.x, y: m.y, who: isSpell ? '' : m.from + (m.npc ? '' : RV.LANG === 'en' ? ' says' : ' diz'), txt: m.text, c, s: performance.now(), d: 2500 + m.text.length * 60 }); return; }
  if (m.ch === 'world' || m.ch === 'trade') { addLine(m.ch, m.sys ? m.text : `${m.from} [${m.lvl}]: ${m.text}`, m.adm ? '#ffe060' : m.sys ? '#ffa040' : m.ch === 'trade' ? '#c0e0ff' : '#f0f0a0'); if (m.sys) addLine('log', m.text, m.adm ? '#ffe060' : '#ffa040'); if (m.adm) addLine('default', m.text, '#ffe060'); return; }
  if (m.ch === 'guild') { addLine('guild', m.sys ? m.text : `${m.from} [${m.lvl}]: ${m.text}`, '#e0c070'); addLine('default', m.sys ? '[Guilda] ' + m.text : `[Guilda] ${m.from}: ${m.text}`, '#e0c070'); return; }
  if (m.ch === 'party') { addLine('party', m.sys ? m.text : `${m.from} [${m.lvl}]: ${m.text}`, m.sys ? '#80ff80' : '#a0ffa0'); addLine('default', m.sys ? m.text : `[Grupo] ${m.from}: ${m.text}`, '#a0ffa0'); if (m.sys) status(m.text); return; }
  if (m.ch === 'pm') { const k = 'pm:' + m.peer; if (!S.tabs[k]) { S.tabs[k] = { name: m.peer, lines: [], unread: 0 }; renderTabs(); } addLine(k, `${m.from}: ${m.text}`, '#9ad0ff'); if (m.from !== S.name) status(`${m.from}: ${m.text}`); }
}
let statusT = 0; function status(t) { $('statusMsg').textContent = t; clearTimeout(statusT); statusT = setTimeout(() => ($('statusMsg').textContent = ''), 3500); }
let centerT = 0; function showCenter(a, b) { const el = $('centerMsg'); el.innerHTML = esc(a) + (b ? `<small>${esc(b)}</small>` : ''); el.style.opacity = 1; clearTimeout(centerT); centerT = setTimeout(() => (el.style.opacity = 0), 3200); }
// o chat só recebe teclas depois de apertar Enter ou o botão Falar; assim WASD movimenta o personagem
function chatMode(on, prefill) {
  const inp = $('chatInput'); S.chatOn = !!on; document.body.classList.toggle('chatting', S.chatOn); inp.readOnly = !S.chatOn;
  inp.placeholder = S.chatOn ? 'Digite e aperte Enter para enviar (Esc cancela). Palavras mágicas lançam magias.' : 'Aperte Enter ou o botão Falar para conversar. WASD ou setas para andar.';
  $('chatBtn').textContent = S.chatOn ? 'Fechar' : 'Falar';
  if (S.chatOn) { if (document.body.classList.contains('chatOff')) { document.body.classList.remove('chatOff'); setTimeout(resize, 30); } if (prefill != null) inp.value = prefill; inp.focus(); } else { inp.blur(); }
}
function sendChat() {
  const inp = $('chatInput'); let txt = inp.value.trim(); inp.value = ''; if (!txt) return;
  const pm = txt.match(/^\*([^*]+)\*\s*(.+)$/); if (pm) { S.net.send({ t: 'say', ch: 'pm', to: pm[1].trim(), text: pm[2] }); return; }
  let ch = S.tab; if (ch.startsWith('pm:')) return S.net.send({ t: 'say', ch: 'pm', to: ch.slice(3), text: txt });
  if (ch === 'world' || ch === 'trade' || ch === 'party' || ch === 'guild') return S.net.send({ t: 'say', ch, text: txt });
  S.net.send({ t: 'say', ch: 'local', text: txt });
}

// ------------------------------------------------------------------ painéis
const SLOTS = [['neck', 'Amuleto'], ['head', 'Cabeça'], ['back', 'Mochila'], ['rhand', 'Arma'], ['body', 'Armadura'], ['lhand', 'Escudo'], ['ring', 'Anel'], ['legs', 'Pernas'], ['ammo', 'Munição'], [null], ['feet', 'Pés'], [null]];
const SLOT_PH = { neck: 'amuleto_brasa', head: 'elmo_ferro', back: 'mochila', rhand: 'espada_curta', body: 'cota_malha', lhand: 'escudo_madeira', ring: 'anel_vigor', legs: 'calca_malha', ammo: 'flecha', feet: 'botas_couro' };
function itemEl(k, n, ph, r) { const c = document.createElement('canvas'); c.width = SP.HD ? 64 : 32; c.height = c.width; c.style.width = '32px'; c.style.height = '32px'; c.className = 'it' + (ph ? ' ph' : ''); if (r) { c.style.boxShadow = `inset 0 0 0 2px ${RV.RARITY[RV.rarIdx(r)].c}, 0 0 6px ${RV.RARITY[RV.rarIdx(r)].c}`; c.style.borderRadius = '3px'; } (SP.drawIcon ? SP.drawIcon(c.getContext('2d'), k) : c.getContext('2d').drawImage(SP.item(k), 0, 0)); const f = document.createDocumentFragment(); f.appendChild(c); if (n > 1) { const i = document.createElement('i'); i.textContent = n; f.appendChild(i); } const up = RV.upOf({ r }); if (up > 0) { const b = document.createElement('b'); b.className = 'up'; b.textContent = '+' + up; f.appendChild(b); } return f; }
// filtro da mochila (1.85): apaga o que não é do tipo escolhido, sem mudar nada de lugar
const TIPOS_ITEM = [['', 'Tudo'], ['eq', 'Equipar'], ['uso', 'Usar'], ['runa', 'Runas'], ['mat', 'Materiais']];
const tipoItem = (k) => { const it = RV.ITEMS[k] || {}; return it.slot ? 'eq' : it.runa || k === 'runa_branca' ? 'runa' : it.use ? 'uso' : 'mat'; };
function filtroMochila(b) {
  const kg = S.inv.kg; if (kg) { const d = document.createElement('div'); d.className = 'carga'; d.innerHTML = `<span>Carga</span><i><b style="width:${Math.min(100, (100 * kg[0]) / kg[1])}%;background:${kg[0] > kg[1] * 0.9 ? '#d06040' : '#8a9a5a'}"></b></i><span>${kg[0]}/${kg[1]}</span>`; b.appendChild(d); }
  const f = document.createElement('div'); f.className = 'filtros'; for (const [k, n] of TIPOS_ITEM) { const x = document.createElement('button'); x.textContent = n; if ((S.bpFiltro || '') === k) x.className = 'on'; x.onclick = () => { S.bpFiltro = k; renderSide(); }; f.appendChild(x); } b.appendChild(f);
}
// ---------------------------------------------------------------- bolsas (1.89)
function abreWin(id) { S.wins[id] = S.wins[id] ? 0 : 1; if (S.wins[id]) { S.topWin = id; soloWin(id); } renderSide(); }
function chipsBolsas(b) { const l = S.inv.bolsas || []; if (!l.length) return; const f = document.createElement('div'); f.className = 'filtros'; l.forEach((bg, j) => { const x = document.createElement('button'); x.className = S.wins['bolsa' + j] ? 'on' : ''; x.textContent = `Bolsa ${j + 1} · ${bg[2].length}/${RV.ITEMS[bg[0]].esp}`; x.onclick = () => abreWin('bolsa' + j); f.appendChild(x); }); b.appendChild(f); }
function janelaBolsa(b, bg, j) {
  const cmd = (a, x) => S.net.send(Object.assign({ t: 'bolsa', a, b: j }, x)); const top = document.createElement('div'); top.className = 'filtros'; top.innerHTML = `<select>${Object.entries(RV.BOLSAS.tipos).map(([k, n]) => `<option value="${k}" ${bg[1] === k ? 'selected' : ''}>${n}</option>`).join('')}</select><button>Mochila</button>${bg[2].length ? '' : '<button>Soltar</button>'}`; const bt = top.querySelectorAll('button'); top.querySelector('select').onchange = (ev) => cmd('tipo', { v: ev.target.value }); bt[0].onclick = () => { if (IS_MOBILE || !S.wins.bp) abreWin('bp'); }; if (bt[1]) bt[1].onclick = () => { S.wins['bolsa' + j] = 0; cmd('soltar'); }; b.appendChild(top);
  const g = document.createElement('div'); g.className = 'grid4 grid5'; for (let i = 0; i < RV.ITEMS[bg[0]].esp; i++) { const it = bg[2][i], d = document.createElement('div'); d.className = 'slot inset'; if (it) { d.appendChild(itemEl(it.k, it.n, false, it.r)); itemTip(d, it, 'Clique: passar para a mochila.'); d.onclick = () => { if (IS_MOBILE && S._bgPick !== j + ':' + i) { S._bgPick = j + ':' + i; d._tip = { it, hint: 'Toque de novo para passar à mochila.' }; showTip(d); return; } S._bgPick = ''; cmd('tirar', { i }); }; d.draggable = true; d.ondragstart = (ev) => ev.dataTransfer.setData('text', `bg:${j}:${i}`); } g.appendChild(d); }
  b.ondragover = (ev) => ev.preventDefault(); b.ondrop = (ev) => { const v = ev.dataTransfer.getData('text'); if (v.startsWith('bp:')) cmd('guardar', { i: +v.slice(3) }); }; b.appendChild(g);
}
// ---------------------------------------------------------------- mira de runa (1.89): sem alvo escolhido, a próxima casa tocada recebe a runa
function comecaMira(k) { S.mira = { k, xy: null }; view.classList.add('mira'); status(IS_MOBILE ? 'Toque onde a runa deve cair.' : 'Clique onde a runa deve cair. Esc cancela.'); if (IS_MOBILE) $('right').classList.remove('open'); }
function paraMira() { S.mira = null; view.classList.remove('mira'); }
function usaRunaCli(k) { const r = RV.ITEMS[k].runa; if (r.tipo !== 'cura' && countItem(k) && (S.opts.mirar || !S.target)) return comecaMira(k); S.net.send({ t: 'hotkeyItem', k }); }
function renderInv() {
  const g = $('eqGrid'); g.innerHTML = '';
  for (const [s, label] of SLOTS) { const d = document.createElement('div'); if (!s) { g.appendChild(d); continue; } d.className = 'slot inset'; d.title = label; const it = S.inv.eq[s];
    d.appendChild(it ? itemEl(it.k, it.n, false, it.r) : itemEl(SLOT_PH[s], 1, true)); if (it) itemTip(d, it, 'Clique: desequipar.');
    if (it) { d.onclick = () => S.net.send({ t: 'useEq', slot: s }); d.oncontextmenu = (ev) => { ev.preventDefault(); ctxMenu(ev, [['Olhar', () => status(itemDesc(it))], ['Desequipar', () => S.net.send({ t: 'useEq', slot: s })]]); }; d.draggable = true; d.ondragstart = (ev) => ev.dataTransfer.setData('text', 'eq:' + s); }
    d.ondragover = (ev) => ev.preventDefault(); d.ondrop = (ev) => { ev.preventDefault(); const v = ev.dataTransfer.getData('text'); if (v.startsWith('bp:')) S.net.send({ t: 'useInv', i: +v.slice(3) }); };
    g.appendChild(d); }
  $('goldLine').textContent = 'Ouro: ' + S.inv.gold; renderSide();
}
// atributos de um item e quanto mudam em relação ao que está equipado no mesmo lugar
const STAT_LABEL = { atk: 'Ataque', dmg: 'Dano', def: 'Defesa', arm: 'Armadura', speed: 'Mobilidade', mlv: 'Nível mágico', hpRegen: 'Regeneração de vida', mpRegen: 'Regeneração de mana', range: 'Alcance' };
function itemStats(it) {
  const d = RV.ITEMS[it.k]; if (!d) return []; const st = (inst, f) => { const v = inst && RV.ITEMS[inst.k] && RV.itemStat(inst, f); return Array.isArray(v) ? (v[0] + v[1]) / 2 : v || 0; };
  const slot = d.slot === 'ring' || d.slot === 'neck' || d.slot ? d.slot : null; const cur = slot && S.inv && S.inv.eq[slot] && S.inv.eq[slot] !== it ? S.inv.eq[slot] : null; const out = [];
  for (const f of Object.keys(STAT_LABEL)) { if (!d[f]) continue; const v = RV.itemStat(it, f); const txt = Array.isArray(v) ? v.join('–') : (f === 'range' ? v + ' casas' : '+' + v); const diff = slot && slot !== 'ammo' && f !== 'range' && S.inv && S.inv.eq[slot] !== it ? st(it, f) - st(cur, f) : 0; out.push([STAT_LABEL[f], txt, Math.round(diff)]); }
  const rr = RV.rarityOf(it); const ub = RV.upBonus(it); if (rr.hp || ub) out.push(['Vida e mana', `+${rr.hp + ub} / +${rr.mp + ub}`, 0]);
  { const ec = RV.encDe(it); if (ec) out.push(['Encantamento', RV.tr(ec.e.nome) + ' ' + ['I', 'II', 'III'][ec.g - 1] + ': ' + RV.tr(ec.e.d).replace('{}', String(ec.v).replace('.', ',')), 0]); }
  if (d.resist) for (const [el, v] of Object.entries(d.resist)) out.push(['Resistência a ' + ({ fire: 'fogo', ice: 'gelo', energy: 'energia', earth: 'terra', holy: 'sagrado', poison: 'veneno' }[el] || el), Math.round(v * 100) + '%', 0]);
  if (d.cap) out.push(['Espaços', '+' + d.cap, 0]);
  if (d.runa) { const r = d.runa, st = S.st; if (st) { const [a, b] = RV.runaDano({ ml: st.ml, level: st.lv, skills: { melee: { lv: st.sk[0] }, dist: { lv: st.sk[1] } } }, r); out.push([r.tipo === 'cura' ? 'Recupera vida' : r.tipo === 'campo' ? 'Dano por pisada' : 'Dano', a + '–' + b, 0]); } if (r.r) out.push(['Área', `${2 * r.r + 1}×${2 * r.r + 1} casas`, 0]); if (r.dur) out.push(['Fica no chão', r.dur + ' s', 0]); if (r.slow) out.push(['Deixa lento', r.slow / 1000 + ' s', 0]); out.push(['Requer nível', d.lvl, 0]); }
  if (d.use === 'heal' || d.use === 'mana') out.push([d.use === 'heal' ? 'Recupera vida' : 'Recupera mana', d.val.join('–'), 0]); if (d.use === 'food') out.push(['Alimenta', Math.round(d.val / 60) + ' min', 0]); if (d.use === 'xpboost') out.push(['Experiência', '+50% por ' + d.val + ' min', 0]);
  return out;
}
const canUseItem = (k) => !S.voc || RV.canUse(S.voc, k);
function moveBackpackItem(action, index) {
  const item = S.inv.bp[index];
  if (!item) return;
  const send = (n) => S.net.send({ t: action, i: index, n });
  if (item.n === 1) { send(1); return; }
  const input = '<label>Quantidade <input id="bpAmount" type="number" min="1" max="' + item.n + '" value="1"></label>';
  showModal(action === 'store' ? 'Guardar no depósito' : 'Largar no chão',
    '<p>' + esc(RV.itemName(item)) + ' · ' + item.n + ' disponível(is)</p>' + input,
    [['Cancelar', closeModal], ['Confirmar', () => {
      const field = $('bpAmount');
      if (!field.reportValidity() || !Number.isInteger(field.valueAsNumber)) return;
      const current = S.inv.bp[index];
      if (!current || current.k !== item.k || (current.r | 0) !== (item.r | 0)) {
        closeModal(); status('A mochila mudou. Escolha o item novamente.'); return;
      }
      send(field.valueAsNumber); closeModal();
    }]]);
}
function renderQuestSets(panel) {
  const details = document.createElement('details');
  details.className = 'q questSets';
  details.open = !!S.questSetsOpen;
  details.ontoggle = () => { S.questSetsOpen = details.open; };
  const state = S.st.side || {};
  const equipped = RV.equippedQuestSets(S.voc, S.st.lv, S.inv?.eq);
  const bonusText = (hp, mp) => [hp && '+' + hp + ' vida', mp && '+' + mp + ' mana'].filter(Boolean).join(' e ');
  const sets = Object.entries(RV.QUEST_SETS).filter(([, set]) => set.voc === S.voc && !set.divino);
  details.innerHTML = '<summary><b>Conjuntos da vocação</b></summary>' + sets.map(([id, set]) => {
    const quests = RV.SIDEQUESTS.filter((q) => q.setTier === set.lvl);
    const count = equipped.get(id) || 0;
    const complete = quests.filter((q) => state[q.id]?.s === 2).length;
    const bonus = count >= 3 ? 'Bônus ativo · ' + bonusText(set.hp * (count === 5 ? 2 : 1), set.mp * (count === 5 ? 2 : 1)) : 'Bônus ao equipar 3 peças · ' + bonusText(set.hp, set.mp);
    const stages = quests.map((q) => {
      const step = state[q.id];
      const active = step?.s === 1;
      const objective = active ? q.steps[step.step | 0] : null;
      const available = canStartSetQuest(q, state);
      const status = step?.s === 2 ? 'Concluída' : active ? (objective?.t === 'talk' ? 'Pronta para entregar' : 'Em andamento')
        : available ? 'Disponível' : S.st.lv < q.lvl ? 'Disponível no nível ' + q.lvl : 'Conclua a missão anterior';
      const progress = objective?.t === 'kill' ? ' (' + (step.p | 0) + '/' + objective.n + ')' : '';
      const rewards = q.rewardsBy[S.voc].map((item) => {
        const rarity = RV.rarityOf(item);
        return '<li style="color:' + rarity.c + '">' + esc(RV.ITEMS[item.k].name + ' · ' + rarity.name) + '</li>';
      }).join('');
      return `<div class="setStage"><b>${esc(q.name)}</b><div class="dim">${esc(status)}</div>
        ${objective ? '<div>' + esc(objective.d + progress) + '</div>' : ''}
        <ul>${rewards}</ul>
        ${active || available ? '<button data-extra-route="' + esc(q.id) + '">' + (active ? 'Ir ao objetivo' : 'Ir ao NPC') + '</button>' : ''}</div>`;
    }).join('');
    return `<section class="questSet"><b>${esc(set.name)} · Nível ${set.lvl}</b>
      <div>${complete}/${quests.length} missões concluídas · ${count}/5 peças equipadas</div>
      <div class="${count >= 3 ? 'ok' : 'dim'}">${esc(bonus)}</div>
      <div class="dim">Bônus com 5 peças · ${esc(bonusText(set.hp * 2, set.mp * 2))}</div>
      <div class="dim">NPC · ${esc(RV.NPCS[quests[0].npc].name)}</div>${stages}</section>`;
  }).join('');
  panel.prepend(details);
}
// 1.74: no computador os atributos aparecem numa caixa à parte, fora da lista. Antes o texto ficava dentro da
// mochila: mudava de altura a cada item e empurrava tudo debaixo do mouse. No celular segue o toque de sempre.
function itemTip(el, it, hint = '') {
  if (IS_MOBILE) { el.title = itemDesc(it) + (hint ? '\n' + hint : ''); return; }
  el.removeAttribute('title'); el.setAttribute('aria-label', itemDesc(it)); el._tip = { it, hint };
}
const TIP = { el: null, x: 0, y: 0 };
function tipHtml({ it, hint }) {
  const d = RV.ITEMS[it.k]; if (!d) return ''; const r = it.r | 0, eq = d.slot && S.inv && S.inv.eq[d.slot], slot = (SLOTS.find(([s]) => s === d.slot) || [])[1];
  const line = (t) => `<div class="dim">${esc(t)}</div>`;
  return itemHtml(it) + [slot ? `${slot}${r ? ' · ' + RV.rarityOf(it).name : ''}` : '', it.n > 1 ? `Quantidade: ${it.n}` : '', eq && eq !== it && d.slot !== 'ammo' ? `Comparado com o equipado: ${RV.itemName(eq)}` : '', d.sell ? `Venda: ${d.sell} moedas` : ''].filter(Boolean).map(line).join('') + (hint ? `<div class="tipHint">${esc(hint)}</div>` : '');
}
function showTip(el) {
  const box = $('itemTip'); TIP.el = el; if (!el) { box.classList.remove('on'); return; }
  box.innerHTML = tipHtml(el._tip); box.classList.add('on');
  // fica do lado de fora da janela do item; sem espaço, encosta no próprio item. Nunca sai da tela
  const p = (el.closest('.win, .modal, #right') || el).getBoundingClientRect(), i = el.getBoundingClientRect(), w = box.offsetWidth, h = box.offsetHeight;
  const fits = (x) => x >= 4 && x + w <= innerWidth - 4, x = [p.left - w - 8, p.right + 8, i.left - w - 8, i.right + 8].find(fits);
  if (x !== undefined) { box.style.left = x + 'px'; box.style.top = Math.max(4, Math.min(innerHeight - h - 4, i.top + i.height / 2 - h / 2)) + 'px'; return; }
  // tela estreita: em cima ou embaixo do item, sem tapá-lo
  box.style.left = Math.max(4, Math.min(innerWidth - w - 4, i.left + i.width / 2 - w / 2)) + 'px'; box.style.top = (i.top - h - 8 >= 4 ? i.top - h - 8 : Math.min(innerHeight - h - 4, i.bottom + 8)) + 'px';
}
const tipAt = (t) => { while (t && t !== document.body) { if (t._tip) return t; t = t.parentElement; } return null; };
document.addEventListener('mousemove', (ev) => { TIP.x = ev.clientX; TIP.y = ev.clientY; const el = ev.buttons ? null : tipAt(ev.target); if (el !== TIP.el) showTip(el); });
document.addEventListener('mousedown', () => showTip(null)); document.addEventListener('dragstart', () => showTip(null)); document.documentElement.addEventListener('mouseleave', () => showTip(null));
// a lista rolou ou foi redesenhada com o mouse parado: mostra o item que está agora debaixo dele
const tipRefresh = () => { if (IS_MOBILE && TIP.el) return showTip(null); if (TIP.el) showTip(tipAt(document.elementFromPoint(TIP.x, TIP.y))); };
document.addEventListener('scroll', tipRefresh, true); setInterval(() => { if (TIP.el && !TIP.el.isConnected) tipRefresh(); }, 150);
function itemReq(it) {
  const d = RV.ITEMS[it.k];
  const requirements = [];
  if (d.lvl) requirements.push('Requer nível ' + d.lvl);
  if (d.voc) requirements.push((canUseItem(it.k) ? 'Para ' : 'Só para ') + d.voc.map((v) => RV.VOCATIONS[v].name).join(' e '));
  const set = RV.QUEST_SETS[d.set];
  if (set) {
    const bonus = [set.hp && '+' + set.hp + ' vida', set.mp && '+' + set.mp + ' mana'].filter(Boolean).join(' e ');
    requirements.push(set.name + ' · 3 peças: ' + bonus + ' · 5 peças: dobro do bônus');
  }
  return requirements;
}
function itemDesc(it) { const rr = RV.rarityOf(it); const p = itemStats(it).map(([l, v, df]) => `${l} ${v}${df ? ` (${df > 0 ? '▲ +' : '▼ '}${df})` : ''}`).concat(itemReq(it)); return `${it.n > 1 ? it.n + 'x ' : ''}${RV.itemName(it)}${(it.r | 0) ? ' [' + rr.name + ']' : ''}${!canUseItem(it.k) ? ' — não serve para sua vocação' : ''}${p.length ? '\n' + p.join(' · ') : ''}`; }
function itemHtml(it) { const rows = itemStats(it).map(([l, v, df]) => `<div><span class="dim">${esc(l)}</span> <b>${esc(String(v))}</b>${df ? ` <span style="color:${df > 0 ? '#60e060' : '#ff6060'}">${df > 0 ? '▲ +' + df : '▼ ' + df}</span>` : ''}</div>`).join('');
  const req = itemReq(it).map((t) => `<div style="color:${/^Só/.test(t) ? '#ff6060' : '#b0a890'}">${esc(t)}</div>`).join(''); const r = it.r | 0;
  return `<div class="iInfo"><b style="color:${(RV.ITEMS[it.k] || {}).divino ? '#ffe27a' : r ? RV.RARITY[RV.rarIdx(r)].c : '#f0e0b0'}">${esc(RV.itemName(it))}</b>${(RV.ITEMS[it.k] || {}).divino ? '<div class="divino">Conjunto divino · só o Fenrir entrega</div>' : ''}${rows}${req}${!canUseItem(it.k) ? '<div style="color:#ff6060">Não serve para sua vocação (só vender ou trocar).</div>' : ''}</div>`; }
function updateStats(old) {
  const s = S.st; if (!s) return; renderPartyChip(); if (S.map) { const z = RV.mapZ(S.mapIdx); const nt = z === 0 && RV.isNight(Date.now() + (S.timeOff || 0)); const txt = S.map.name + (z ? ` · andar ${z}` : nt ? ' · ☾ noite (+15% XP)' : ''); if ($('mapName').textContent !== txt) $('mapName').textContent = txt; } { const lb = S.voc === 'ritualista' ? 'Cura' : 'Magia'; if ($('mHeal').textContent !== lb) { $('mHeal').textContent = lb; $('mHeal').title = S.voc === 'ritualista' ? 'Cura (atalho F1)' : 'Controle/lentidão (atalho F4)'; } }
  $('hpBar').firstChild.style.width = (100 * s.hp / s.mhp) + '%'; $('hpBar').lastChild.textContent = `${s.hp} / ${s.mhp}`;
  $('mpBar').firstChild.style.width = (100 * s.mp / s.mmp) + '%'; $('mpBar').lastChild.textContent = `${s.mp} / ${s.mmp}`;
  $('mHp').style.width = (100 * s.hp / s.mhp) + '%'; $('mHpT').textContent = `${s.hp}/${s.mhp}`; $('mMp').style.width = (100 * s.mp / s.mmp) + '%'; $('mMpT').textContent = `${s.mp}/${s.mmp}`; { const xp = Math.max(0, Math.min(100, 100 * (s.xp - s.xpA) / (s.xpB - s.xpA))); $('mXp').style.width = xp + '%'; $('mXpT').textContent = `Nv ${s.lv} · ${xp.toFixed(1)}%`; }
  $('xpBar').firstChild.style.width = Math.max(0, Math.min(100, 100 * (s.xp - s.xpA) / (s.xpB - s.xpA))) + '%';
  $('lvLine').textContent = 'Nível ' + s.lv; $('lvLine').title = s.className || ''; $('goldLine').textContent = 'Ouro: ' + s.gold;
  const ic = $('icons'); const want = []; if (s.skull) want.push('skull' + s.skull); if (s.inPZ) want.push('pz'); if (s.pz) want.push('pzlock'); if (s.poison) want.push('poison'); if (s.rooted) want.push('rooted'); if (s.slow) want.push('slow'); if (s.haste) want.push('haste'); if (s.fed) want.push('fed'); if (s.light) want.push('light'); if (s.blessed) want.push('blessed'); if (s.xb) want.push('xp'); for (const k of s.bf || []) want.push('bf_' + k);
  const key = want.join(',') + (s.xb ? ':' + s.xb : ''); if (ic.dataset.k !== key) { ic.dataset.k = key; ic.innerHTML = ''; const TT = { skull1: 'Marca Branca', skull2: 'Marca Rubra', pz: 'Zona de proteção', pzlock: 'Em combate PvP (não pode entrar em zona de proteção nem sair do jogo)', poison: 'Envenenado', rooted: 'Movimento bloqueado', slow: 'Lentidão', haste: 'Acelerado', fed: 'Alimentado (regenera mais rápido)', light: 'Luz da Brasa', blessed: 'Bênçãos: ' + s.blessed + '/5', xp: `Pergaminho da Caça: +50% de experiência (${s.xb} min)` }; for (const k in RV.BUFFS) TT['bf_' + k] = RV.BUFFS[k]; want.forEach((w) => { const c = document.createElement('canvas'); c.width = 12; c.height = 12; c.title = TT[w]; const ctx = c.getContext('2d'); if (w === 'rooted' || w === 'slow') { ctx.fillStyle = w === 'rooted' ? '#ffdc76' : '#83d6ff'; ctx.fillRect(3, 3, 6, 6); } else ctx.drawImage(SP.icon(w), 0, 0); ic.appendChild(c); }); }
  document.querySelectorAll('#combat [data-mode]').forEach((b) => b.classList.toggle('on', +b.dataset.mode === s.mode)); $('chaseBtn').classList.toggle('on', !!s.chase); $('huntBtn').classList.toggle('on', !!s.ah); $('montaBtn').classList.toggle('on', s.mt === 2); { const mb = document.getElementById('mHunt'); if (mb) mb.classList.toggle('on', !!s.ah); } $('secureBtn').classList.toggle('on', !!s.secure); $('secureBtn').textContent = s.secure ? 'Seguro' : 'PvP!';
  if (!old || old.lv !== s.lv || old.promotion !== s.promotion || old.ml !== s.ml || old.sk.join() !== s.sk.join() || old.q.main !== s.q.main || JSON.stringify(old.q.task) !== JSON.stringify(s.q.task) || old.q.frags.length !== s.q.frags.length ) renderSide();
  if (old && JSON.stringify(old.side) !== JSON.stringify(s.side)) { renderSide(); if (Object.keys(s.side || {}).some((k) => s.side[k] && (s.side[k].step | 0) > ((old.side || {})[k] || {}).step)) SFX.play('quest'); }
  if (old && s.lv > old.lv) SFX.play('level');
  if (old && s.lv > old.lv) showCenter('Você avançou para o nível ' + s.lv + '!', s.ap ? '' : `+${(s.lv - old.lv) * RV.POINTS_PER_LEVEL} pontos de atributo em Habilidades`);
  const sb = document.querySelector('#btnRow [data-w=skills]'); const lab = s.pts ? `Habilidades (${s.pts})` : 'Habilidades'; if (sb.textContent !== lab) { sb.textContent = lab; sb.classList.toggle('glow', !!s.pts); }
}
// janelas flutuantes: abrem por cima do jogo, podem ser arrastadas pela barra de título e lembram a posição
const WIN_ORDER = ['cont', 'trade', 'bp', 'skills', 'quest', 'spells', 'party', 'battle', 'atlas', 'best', 'forge', 'market', 'guild', 'ach', 'friends', 'mail', 'events', 'guias', 'bolsa0', 'bolsa1', 'bolsa2', 'bolsa3'];
function soloWin(id) { if (!document.body.classList.contains('mobile')) return; for (const k of WIN_ORDER) if (k !== id && k !== 'cont') S.wins[k] = 0; }
const WIDE_WINS = ['friends', 'mail'];
function winPos(id, w) {
  S.winPos = S.winPos || store.get('winPos', {}); const mob = document.body.classList.contains('mobile');
  if (S.winPos[id]) return S.winPos[id];
  if (mob) { const w = id === 'atlas' ? Math.min(innerWidth * 0.94, 360) : Math.min(innerWidth * 0.92, 330); return [Math.max(4, (innerWidth - w) / 2), 48]; }
  const r = document.getElementById('right').getBoundingClientRect(); const k = Math.max(0, WIN_ORDER.indexOf(id));
  const wd = WIDE_WINS.includes(id) ? 290 : 212; return [Math.max(8, r.left - wd - 10 - (k % 3) * 18), 40 + (k % 9) * 46];
}
function floatingPanel(id) { return !!S.floatingWins?.[id]; }
function positionPanel(w, x, y) {
  // no celular a janela fica inteira dentro da tela (depois de girar, a posição antiga pode não caber)
  const whole = IS_MOBILE && w.isConnected, keepW = whole ? w.offsetWidth : 60, keepH = whole ? w.offsetHeight : 30;
  const pos = [Math.max(0, Math.min(innerWidth - keepW, x)), Math.max(0, Math.min(innerHeight - keepH, y))];
  w.style.left = pos[0] + 'px'; w.style.top = pos[1] + 'px';
  return pos;
}
// No celular nenhuma janela cobre o analógico nem os botões de ação: ela sobe; se não couber acima, vai para o meio dos dois.
function clearOfControls(w) {
  const p = w.getBoundingClientRect(), pad = $('dpad').getBoundingClientRect(), act = $('mAct').getBoundingClientRect();
  const hits = (c) => c.width && p.left < c.right && p.right > c.left && p.top < c.bottom && p.bottom > c.top;
  if (!hits(pad) && !hits(act)) return;
  const above = Math.min(hits(pad) ? pad.top : Infinity, hits(act) ? act.top : Infinity) - p.height - 4;
  if (above >= 0) { w.style.left = p.left + 'px'; w.style.top = above + 'px'; const q = w.getBoundingClientRect(); if (q.right <= act.left || q.bottom <= act.top) return; }
  const room = act.left - pad.right - 8; if (room < 180) return;
  if (p.width > room) w.style.width = room + 'px';
  w.style.left = Math.max(pad.right + 4, Math.min(act.left - 4 - w.offsetWidth, p.left)) + 'px';
  w.style.top = Math.max(0, Math.min(Math.max(pad.bottom, act.bottom) - w.offsetHeight, p.top)) + 'px'; // e deixa a barra de atalhos à vista
}
function win(id, title, bodyFn) {
  const w = document.createElement('div'); w.className = 'win tw'; w.dataset.id = id;
  w.innerHTML = `<div class="tb">${esc(title)}<span><button data-a="dock" title="Fixar no menu" ${floatingPanel(id) ? '' : 'hidden'}>↙</button><button data-a="min">–</button><button data-a="x">×</button></span></div><div class="body"></div>`;
  if (floatingPanel(id)) positionPanel(w, ...winPos(id));
  if (S.topWin === id) w.classList.add('top');
  w.addEventListener('pointerdown', () => { S.topWin = id; document.querySelectorAll('#floatWins .win').forEach((o) => o.classList.toggle('top', o === w)); });
  const tb = w.querySelector('.tb');
  tb.addEventListener('pointerdown', (ev) => {
    if (ev.target.closest('button') || ev.button !== 0 || S.dragPanel) return;
    ev.preventDefault();
    const rect = w.getBoundingClientRect(), startX = ev.clientX, startY = ev.clientY;
    const px = ev.pointerId;
    let moved = false;
    S.dragPanel = id;
    const move = (e) => {
      if (e.pointerId !== px || (!moved && Math.hypot(e.clientX - startX, e.clientY - startY) < 6)) return;
      if (!moved) {
        moved = true;
        $('floatWins').append(w);
        S.floatingWins[id] = true;
        if (IS_MOBILE) $('right').classList.remove('open');
      }
      S.winPos[id] = positionPanel(w, rect.left + e.clientX - startX, rect.top + e.clientY - startY);
    };
    const stop = (e) => {
      if (e.pointerId !== px) return;
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', stop);
      window.removeEventListener('pointercancel', stop);
      S.dragPanel = null;
      if (moved) { store.set('floatingWins', S.floatingWins); store.set('winPos', S.winPos); }
      renderSide();
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', stop);
    window.addEventListener('pointercancel', stop);
  });
  w.querySelector('[data-a=dock]').onclick = () => {
    delete S.floatingWins[id]; store.set('floatingWins', S.floatingWins);
    if (IS_MOBILE) $('right').classList.add('open');
    renderSide();
  };
  w.querySelector('[data-a=x]').onclick = () => { if (id === 'cont') { S.cont = null; S.net.send({ t: 'closeCont' }); } else S.wins[id] = 0; store.set('wins', S.wins); renderSide(); };
  w.querySelector('[data-a=min]').onclick = () => { const body = w.querySelector('.body'); if (!w.classList.contains('min')) body.dataset.savedY = body.scrollTop; w.classList.toggle('min'); if (!w.classList.contains('min')) body.scrollTop = Number(body.dataset.savedY || 0); }; bodyFn(w.querySelector('.body')); return w;
}
// 1.75: baú grande, com busca, tipos e páginas
const DEPOT_TIPOS = [['', 'Tudo'], ['arma', 'Armas'], ['arm', 'Armaduras'], ['joia', 'Joias'], ['uso', 'Consumíveis'], ['mat', 'Materiais']];
const tipoDe = (k) => { const d = RV.ITEMS[k] || {}; return d.slot === 'rhand' || d.slot === 'ammo' ? 'arma' : ['ring', 'neck'].includes(d.slot) ? 'joia' : d.slot ? 'arm' : d.use ? 'uso' : 'mat'; };
function renderDepot(b) {
  const D = (S.depotUI ||= { q: '', tipo: '', pag: 0 }), POR = 40, norm = (x) => RV.tr(x).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const all = S.cont.items.map((x, i) => [x, i]).filter(([[k, , r]]) => (!D.tipo || tipoDe(k) === D.tipo) && (!D.q || norm(RV.itemName({ k, r })).includes(norm(D.q))));
  const pags = Math.max(1, Math.ceil(all.length / POR)); D.pag = Math.max(0, Math.min(D.pag, pags - 1));
  b.innerHTML = `<input id="dpQ" placeholder="Procurar no baú..." value="${esc(D.q)}" style="width:100%;box-sizing:border-box;margin-bottom:4px"><select id="dpT" style="width:100%;margin-bottom:4px">${DEPOT_TIPOS.map(([k, n]) => `<option value="${k}" ${D.tipo === k ? 'selected' : ''}>${n}</option>`).join('')}</select><div class="grid4 grid5"></div><div class="dpPag"><button data-p="-1" ${D.pag ? '' : 'disabled'}>◀</button><span>${D.pag + 1} / ${pags}</span><button data-p="1" ${D.pag < pags - 1 ? '' : 'disabled'}>▶</button></div><button id="dpSame" title="Guarda da mochila tudo o que já tem um igual no baú">Guardar repetidos</button>`;
  const g = b.querySelector('.grid4'), page = all.slice(D.pag * POR, (D.pag + 1) * POR), again = () => { const y = b.scrollTop; renderDepot(b); b.scrollTop = y; };
  page.forEach(([[k, n, r], i]) => { const d = document.createElement('div'); d.className = 'slot inset'; itemTip(d, { k, n, r }, 'Clique: pegar.'); d.appendChild(itemEl(k, n, false, r)); d.onclick = () => S.net.send({ t: 'take', i }); d.draggable = true; d.ondragstart = (ev) => ev.dataTransfer.setData('text', 'ct:' + i); g.appendChild(d); });
  for (let i = page.length; i < 8; i++) { const d = document.createElement('div'); d.className = 'slot inset'; g.appendChild(d); }
  b.ondragover = (ev) => ev.preventDefault(); b.ondrop = (ev) => { const v = ev.dataTransfer.getData('text'); if (v.startsWith('bp:')) moveBackpackItem('store', +v.slice(3)); };
  const q = b.querySelector('#dpQ'); q.oninput = () => { D.q = q.value; D.pag = 0; const at = q.selectionStart; renderDepot(b); const n = b.querySelector('#dpQ'); n.focus(); n.setSelectionRange(at, at); };
  b.querySelector('#dpT').onchange = (ev) => { D.tipo = ev.target.value; D.pag = 0; renderDepot(b); };
  b.querySelectorAll('[data-p]').forEach((x) => (x.onclick = () => { D.pag += +x.dataset.p; again(); })); b.querySelector('#dpSame').onclick = () => S.net.send({ t: 'storeSame' });
}
function renderSide() {
  const sw = $('floatWins'), dock = $('sideWins'); if (!S.st || S.dragPanel) return;
  S.winPos ||= store.get('winPos', {});
  S.floatingWins ||= store.get('floatingWins', {});
  S.panelScroll ||= new Map();
  for (const panel of [...sw.children, ...dock.children]) {
    const body = panel.querySelector('.body');
    S.panelScroll.set(panel.dataset.id, { y: panel.classList.contains('min') ? Number(body.dataset.savedY || 0) : body.scrollTop, x: body.scrollLeft, min: panel.classList.contains('min') });
  }
  sw.replaceChildren(); dock.replaceChildren();
  if (S.cont && S.cont.kind === 'depot') sw.appendChild(win('cont', `Baú (${S.cont.items.length}/${S.cont.cap || 400})`, (b) => { b.style.maxHeight = '62vh'; renderDepot(b); }));
  else if (S.cont) sw.appendChild(win('cont', S.cont.title, (b) => { const g = document.createElement('div'); g.className = 'grid4'; S.cont.items.forEach(([k, n, r], i) => { const d = document.createElement('div'); d.className = 'slot inset'; itemTip(d, { k, n, r }, 'Clique: pegar.'); d.appendChild(itemEl(k, n, false, r)); d.onclick = () => S.net.send({ t: 'take', i }); d.draggable = true; d.ondragstart = (ev) => ev.dataTransfer.setData('text', 'ct:' + i); g.appendChild(d); });
    for (let i = S.cont.items.length; i < 4; i++) { const d = document.createElement('div'); d.className = 'slot inset'; g.appendChild(d); }
    g.ondragover = (ev) => ev.preventDefault(); g.ondrop = (ev) => { const v = ev.dataTransfer.getData('text'); }; b.appendChild(g); const btn = document.createElement('button'); btn.textContent = 'Pegar tudo'; btn.style.marginTop = '4px'; btn.onclick = () => { const n = S.cont.items.length; for (let i = n - 1; i >= 0; i--) S.net.send({ t: 'take', i }); }; if (S.cont.items.length) b.appendChild(btn); }));
  if (S.wins.trade && S.trade) sw.appendChild(win('trade', 'Negociação com ' + S.trade.with, (b) => renderTrade(b)));
  if (S.wins.forge) sw.appendChild(win('forge', 'Forja', (b) => { b.style.maxHeight = '60vh'; renderForge(b); }));
  if (S.wins.market) sw.appendChild(win('market', 'Mercado', (b) => { b.style.maxHeight = '62vh'; renderMarket(b); }));
  if (S.wins.guild) sw.appendChild(win('guild', 'Guilda', (b) => { b.style.maxHeight = '62vh'; renderGuild(b); }));
  if (S.wins.ach) sw.appendChild(win('ach', 'Conquistas', (b) => { b.style.maxHeight = '62vh'; renderAch(b); }));
  if (S.wins.friends) sw.appendChild(win('friends', 'Amigos', (b) => { b.style.maxHeight = '60vh'; renderFriends(b); }));
  if (S.wins.mail) sw.appendChild(win('mail', 'Correio', (b) => { b.style.maxHeight = '64vh'; renderMail(b); }));
  if (S.wins.events) sw.appendChild(win('events', 'Eventos', (b) => { b.style.maxHeight = '64vh'; renderEvents(b); }));
  if (S.wins.guias) sw.appendChild(win('guias', 'Guias', (b) => { b.style.maxHeight = '64vh'; renderGuias(b); }));
  if (S.wins.best) sw.appendChild(win('best', 'Bestiário', (b) => { b.style.maxHeight = '60vh'; renderBestiary(b); }));
  if (S.wins.atlas) sw.appendChild(win('atlas', 'Atlas de Runavar', (b) => { b.style.maxHeight = '60vh'; renderAtlas(b); }));
  if (S.wins.party) sw.appendChild(win('party', 'Grupo', (b) => { b.id = 'partyBody'; S._ptKey = null; renderParty(); }));
  if (S.wins.battle) sw.appendChild(win('battle', 'Batalha', (b) => { b.id = 'battleBody'; }));
  if (S.wins.bp) sw.appendChild(win('bp', `Mochila (${S.inv.bp.length}/${S.inv.cap || 40})`, (b) => { b.style.maxHeight = '60vh'; filtroMochila(b); chipsBolsas(b); const g = document.createElement('div'); g.className = 'grid4 grid5';
    for (let i = 0; i < (S.inv.cap || 40); i++) { const it = S.inv.bp[i]; const d = document.createElement('div'); d.className = 'slot inset'; if (it) { d.appendChild(itemEl(it.k, it.n, false, it.r)); if (RV.ITEMS[it.k] && RV.ITEMS[it.k].slot && !canUseItem(it.k)) d.classList.add('nouse'); if (S.bpFiltro && tipoItem(it.k) !== S.bpFiltro) d.classList.add('apagado'); itemTip(d, it, 'Clique: usar/equipar. Botão direito: mais opções.');
        d.onclick = () => { if (IS_MOBILE && S._bpPick !== i) { S._bpPick = i; d._tip = { it, hint: 'Toque de novo para usar/equipar.' }; showTip(d); return; } S._bpPick = -1; if (RV.ITEMS[it.k]?.runa) return usaRunaCli(it.k); S.net.send({ t: 'useInv', i }); };
        d.oncontextmenu = (ev) => { ev.preventDefault(); const o = [['Usar / Equipar', () => S.net.send({ t: 'useInv', i })], ['Olhar', () => S.net.send({ t: 'lookInv', i })], ['Largar no chão', () => moveBackpackItem('drop', i)]]; if (S.cont && S.cont.kind === 'depot') o.push(['Guardar no depósito', () => moveBackpackItem('store', i)]); const d2 = RV.ITEMS[it.k]; if (d2.runa && d2.runa.tipo !== 'cura') o.unshift(['Mirar…', () => comecaMira(it.k)]); (S.inv.bolsas || []).forEach((bg, j) => o.push([`Guardar: ${RV.tr(RV.ITEMS[bg[0]].name)} ${j + 1}`, () => S.net.send({ t: 'bolsa', a: 'guardar', b: j, i })])); if (d2.use || d2.slot) o.push(['Atalho de teclado…', () => pickHotkeyFor({ item: it.k })]); ctxMenu(ev, o); };
        d.draggable = true; d.ondragstart = (ev) => ev.dataTransfer.setData('text', 'bp:' + i); }
      g.appendChild(d); }
    g.ondragover = (ev) => ev.preventDefault(); g.ondrop = (ev) => { const v = ev.dataTransfer.getData('text'); if (v.startsWith('eq:')) S.net.send({ t: 'useEq', slot: v.slice(3) }); if (v.startsWith('ct:')) S.net.send({ t: 'take', i: +v.slice(3) }); if (v.startsWith('bg:')) { const [, x, y] = v.split(':'); S.net.send({ t: 'bolsa', a: 'tirar', b: +x, i: +y }); } };
    b.appendChild(g); const ab = document.createElement('label'); ab.className = 'dim'; ab.style.cssText = 'display:block;margin-top:4px;font-size:10px'; ab.innerHTML = `<input type="checkbox" ${S.inv.autoBau ? 'checked' : ''}> Mochila cheia: mandar direto ao baú`; ab.querySelector('input').onchange = (ev) => S.net.send({ t: 'autoBau', v: ev.target.checked ? 1 : 0 }); b.appendChild(ab); }));
  (S.inv.bolsas || []).forEach((bg, j) => { if (S.wins['bolsa' + j]) sw.appendChild(win('bolsa' + j, `${RV.tr(RV.ITEMS[bg[0]].name)} ${j + 1} (${bg[2].length}/${RV.ITEMS[bg[0]].esp})`, (b) => janelaBolsa(b, bg, j))); });
  if (S.wins.skills) sw.appendChild(win('skills', 'Habilidades', (b) => { b.id = 'skillsBody'; renderSkills(); }));
  if (S.wins.quest) sw.appendChild(win('quest', 'Diário de Missões', (b) => { const q = S.st.q; let h = '<div class="q"><b>A Coroa Partida</b><br>';
    h += q.main === 0 ? '<span class="no">Ainda não começou.</span>' : q.main === 1 ? RV.FRAGMENTS.map((f) => `<span class="${q.frags.includes(f) ? 'ok' : 'no'}">${q.frags.includes(f) ? '✔' : '○'} ${esc(RV.ITEMS[f].name)}</span>`).join('<br>') : q.main === 2 ? 'Coroa restaurada!' : '<span class="ok">Concluída: o Devorador foi selado.</span>';
    { const sd = S.st.side || {}; const act = RV.SIDEQUESTS.filter((x) => sd[x.id] && sd[x.id].s === 1); const done = RV.SIDEQUESTS.filter((x) => sd[x.id] && sd[x.id].s === 2).length;
      h += `<br><br><b>Missões extras</b> <span class="dim">(${done}/${RV.SIDEQUESTS.length} feitas)</span><br>` + (act.length ? act.map((x) => { const pr = x.type === 'steps' ? (() => { const c = x.steps[sd[x.id].step | 0] || {}; return `etapa ${(sd[x.id].step | 0) + 1}/${x.steps.length}: ${c.d || ''}${c.t === 'kill' ? ` (${sd[x.id].p | 0}/${c.n})` : ''}`; })() : x.type === 'kill' ? `${sd[x.id].p || 0}/${x.n} ${RV.MONSTERS[x.m].name}` : `${Math.min(countItem(x.k), x.n)}/${x.n} ${RV.ITEMS[x.k].name}`; return `<div class="no">○ ${esc(x.name)}: ${esc(pr)} · ${esc(RV.NPCS[x.npc].name)} ${extraGoal(x, sd[x.id]) ? '<button data-extra-route="' + esc(x.id) + '">Ir até lá</button>' : ''}</div>`; }).join('<br>') : '<span class="dim">Nenhuma ativa. Procure o botão Missões extras nos NPCs.</span>'); }
    h += '<br><br><b>Objetivos</b> <span class="dim">(clique para seguir)</span></div>'; b.innerHTML = h;
    if (S.st.lv >= 30 && RV.PROMOTIONS[S.voc]) {
      const box = document.createElement('div');
      box.className = 'q';
      const path = RV.PROMOTIONS[S.voc], active = S.st.promotion === 'active';
      const supplies = path.items.map(([key, n]) => `${Math.min(n, countItem(key))}/${n} ${esc(RV.ITEMS[key].name)}`).join(' · ');
      box.innerHTML = `<b>Evolução de classe · ${esc(path.title)}</b><br>${S.st.promotion === 'done' ? 'Concluída' : supplies}`;
      if (S.st.promotion !== 'done') {
        const g = document.createElement('button'); g.textContent = 'Passo a passo'; g.onclick = () => openGuia('classe'); box.append(document.createElement('br'), g);
        const choices = active ? [['finish', 'Entregar na Vila de Brasa'], ['cancel', 'Cancelar']] : [['start', 'Iniciar missão']];
        for (const [action, label] of choices) {
          const btn = document.createElement('button'); btn.textContent = label;
          btn.onclick = () => promo(action); box.append(btn);
        }
      }
      b.prepend(box);
    }
    renderQuestSets(b);
    b.querySelectorAll('[data-extra-route]').forEach((el) => { el.onclick = () => goToExtra(el.dataset.extraRoute); });
    for (const quest of RV.SIDEQUESTS.filter((entry) => S.st.side?.[entry.id]?.s === 1)) {
      const btn = document.createElement('button'); btn.textContent = 'Cancelar ' + quest.name;
      btn.onclick = () => S.net.send({ t: 'sideCancel', id: quest.id }); b.append(btn);
    }
    for (const o of objectives()) { const d = document.createElement('div'); d.className = 'spl'; const r = routeMaps(S.mapIdx, o.map); const cur = S._obj && S._obj.id === o.id && S._obj.title === o.title;
      d.innerHTML = `<span><b style="color:${cur ? '#ffd040' : '#fff'}">${cur ? '◆ ' : ''}${esc(o.title)}</b><br><span class="dim">${esc(RV.MAPS[o.map].name)}${r && r.length > 1 ? ' · ' + (r.length - 1) + ' mapa(s) de distância' : ' · você está aqui'}</span></span>`;
      d.onclick = () => { setTrack(o.id); S.opts.tracker = 1; store.set('opts', S.opts); renderSide(); }; b.appendChild(d); }
    const tg = document.createElement('div'); tg.style.marginTop = '4px'; tg.innerHTML = `<button>${S.travel ? 'Parar viagem' : 'Viajar até o objetivo'}</button>`; tg.firstChild.onclick = () => { S.opts.tracker = 1; toggleTravel(); renderSide(); }; b.appendChild(tg); }));
  if (S.wins.spells) sw.appendChild(win('spells', 'Grimório', (b) => { for (const w in RV.SPELLS) { const sp = RV.SPELLS[w]; if (sp.voc && !sp.voc.includes(S.voc)) continue; const d = document.createElement('div'); d.className = 'spl' + (S.st.lv < sp.lvl ? ' no' : ''); const what = { heal: 'cura você ou o aliado do grupo selecionado', healparty: 'cura todo o grupo por perto', healarea: 'cura quem estiver em volta', strike: 'golpe no alvo', wave: 'onda para o lado com mais inimigos', aoe: sp.melee ? 'área em volta de você' : 'área no grupo de inimigos mais cheio', ball: 'área no grupo de inimigos mais cheio', haste: 'mais velocidade', light: 'luz' }[sp.kind] || RV.spellInfo(sp);
        const ctl = sp.stun ? ' · atordoa ' + (sp.stun / 1000) + 's' : sp.slow ? ' · deixa lento ' + (sp.slow / 1000) + 's' : '';
        d.innerHTML = `<span><b>${esc(sp.name)}</b><br><span class="dim">"${esc(w)}" · ${esc(what)}${ctl}</span></span><span style="text-align:right">Nv ${sp.lvl}<br>${RV.spellMana(S.voc, sp)} mana</span>`; d.prepend(spellIcon(sp)); d.draggable = true;
        d.ondragstart = (ev) => ev.dataTransfer.setData('text', 'spell:' + w);
        d.title = 'Clique para lançar ou arraste para a barra.'; d.onclick = () => castWords(w); d.oncontextmenu = (ev) => { ev.preventDefault(); pickHotkeyFor({ spell: w }); }; b.appendChild(d); } grimorioRunas(b); }));
  for (const panel of [...sw.children]) if (!floatingPanel(panel.dataset.id)) dock.append(panel);
  renderBattle(); renderParty(); renderSkills();
  for (const panel of [...sw.children, ...dock.children]) {
    const saved = S.panelScroll.get(panel.dataset.id);
    if (!saved) continue;
    const body = panel.querySelector('.body');
    body.dataset.savedY = saved.y; body.scrollTop = saved.y; body.scrollLeft = saved.x;
    panel.classList.toggle('min', saved.min);
  }
  if (IS_MOBILE) for (const panel of sw.children) {
    if (floatingPanel(panel.dataset.id)) positionPanel(panel, ...winPos(panel.dataset.id)); // de novo, já com o tamanho real
    clearOfControls(panel);
  }
}
const tudoInv = () => (S.inv ? [...S.inv.bp, ...(S.inv.bolsas || []).flatMap((b) => b[2])] : []);
function countItem(k) { return S.inv ? tudoInv().filter((x) => x.k === k).reduce((a, x) => a + x.n, 0) : 0; }
function toggleHunt() { const on = !(S.st && S.st.ah); if (on && S.travel) toggleTravel(false); S.net.send({ t: 'autohunt', v: on }); }
function renderSkills() { const b = document.getElementById('skillsBody'); if (!b || !S.st) return; const s = S.st; const rows = [['Nível', s.lv], ['Experiência', s.xp], ['Próximo nível', Math.max(0, s.xpB - s.xp)], ['Vida', `${s.hp}/${s.mhp}`], ['Mana', `${s.mp}/${s.mmp}`], ['Nível Mágico', s.ml], ['Combate', s.sk[0]], ['Distância', s.sk[1]], ['Escudo', s.sk[2]], ['Bênçãos', (s.blessed || 0) + '/5'], ['Velocidade', s.speed], ['Vocação', s.className || RV.VOCATIONS[S.voc].name], ['Marca', ['Limpa', 'Branca', 'Rubra'][s.skull]]];
  let h = rows.map(([a, v]) => `<div class="sk"><span>${a}</span><b>${esc(v)}</b></div>`).join('');
  if (s.vg != null) { const m = RV.vigorMult(s.vg), V = RV.VIGOR; h += `<div class="sk" style="margin-top:5px;border-top:1px solid #555;padding-top:4px"><span>Fôlego</span><b>${Math.floor(s.vg / 60)} h ${String(s.vg % 60).padStart(2, '0')} min</b></div><div class="evbar"><i style="width:${(100 * s.vg) / V.max}%;background:${m > 1 ? '#70c060' : m === 1 ? '#c0a040' : '#c05030'}"></i></div><div class="dim" style="font-size:9px">${m > 1 ? 'Descansado: +20% de experiência na caça.' : m === 1 ? 'Experiência normal na caça.' : 'Exausto: a caça rende metade da experiência.'} <span>Recupera fora do jogo ou parado numa cidade.</span></div>`; }
  h += `<div class="sk" style="margin-top:4px"><span>Treinar longe do jogo</span><select data-treino>${[['', 'Nada'], ['melee', 'Combate'], ['dist', 'Distância'], ['shield', 'Escudo'], ['magia', 'Nível Mágico']].map(([k, n]) => `<option value="${k}" ${s.tr === k ? 'selected' : ''}>${n}</option>`).join('')}</select></div>`;
  h += `<div class="sk" style="margin-top:5px;border-top:1px solid #555;padding-top:4px"><span><b style="color:${s.pts ? '#ffd040' : '#ddd'}">Pontos de atributo</b></span><b style="color:${s.pts ? '#ffd040' : '#fff'}">${s.pts}</b></div>`;
  for (const k in RV.ATTRS) h += `<div class="sk" title="${esc(RV.ATTRS[k].desc)} por ponto"><span>${RV.ATTRS[k].name} <span class="dim">(${esc(RV.ATTRS[k].desc)})</span></span><span><b>${s.at[k]}</b> <button data-attr="${k}" ${s.pts ? '' : 'disabled'} style="padding:0 5px">+</button></span></div>`;
  { const lb = RV.lowLevelXp(s.lv); if (lb > 1) h += `<div class="sk" style="color:#e0c060">Bônus de iniciante: ${lb}× experiência dos monstros (até o nível ${RV.LOW_LEVEL_XP.find(([mx]) => s.lv < mx)[0] - 1})</div>`; }
  h += `<div class="sk" style="margin-top:4px"><label style="cursor:pointer"><input type="checkbox" data-autopts ${s.ap ? 'checked' : ''}> Distribuir pontos automaticamente</label></div><div class="dim" style="font-size:9px">${esc({ guardiao: 'Guardião: 2 Vigor : 1 Força', batedor: 'Batedor: 2 Destreza : 1 Vigor', arcanista: 'Arcanista: 2 Foco : 1 Espírito', ritualista: 'Ritualista: Espírito, Foco e Vigor' }[S.voc] || '')}</div>`;
  if (!s.pts && Object.values(s.at).some(Boolean)) h += '<div class="dim" style="font-size:9px;margin-top:2px">Para redistribuir, fale "redistribuir" com Yara das Runas.</div>';
  if (b.dataset.h !== h) { b.dataset.h = h; b.innerHTML = h; } if (!b.onchange) b.onchange = (ev) => { if (ev.target.dataset && 'treino' in ev.target.dataset) S.net.send({ t: 'treino', v: ev.target.value }); }; if (!b.onclick) b.onclick = (ev) => { const k = ev.target.dataset && ev.target.dataset.attr; if (k) S.net.send({ t: 'attr', k }); if (ev.target.dataset && 'autopts' in ev.target.dataset) S.net.send({ t: 'autopts', v: ev.target.checked }); }; }
const VOC_SHORT = { guardiao: 'Gua', batedor: 'Bat', arcanista: 'Arc', ritualista: 'Rit' };
// 1.83: runas no fim do grimório. Arcanista e Ritualista gravam; todos usam.
function grimorioRunas(b) {
  const grava = RV.RUNA_VOCS.includes(S.voc), h = document.createElement('div'); h.className = 'evc'; h.innerHTML = `<b>Runas</b><br><span class="dim">${grava ? 'Gravar gasta uma Runa em Branco (Yara vende) e mana.' : 'Compre com Yara das Runas. Arcanistas e Ritualistas sabem gravar.'}</span> <span class="dim">Use pela mochila ou pela barra de atalhos.</span>${grava ? `<br><span>Runas em branco:</span> <b>${countItem('runa_branca')}</b>` : ''}<br><label><input type="checkbox" ${S.opts.mirar ? 'checked' : ''}> Sempre escolher onde a runa cai</label>`; h.querySelector('input').onchange = (ev) => { S.opts.mirar = ev.target.checked ? 1 : 0; store.set('opts', S.opts); }; b.appendChild(h);
  const o = { alvo: 'golpe no alvo', area: 'área em volta do alvo', campo: 'deixa o chão ferindo', cura: 'cura você ou o aliado selecionado' };
  for (const k of RV.RUNAS) { const it = RV.ITEMS[k], r = it.runa, d = document.createElement('div'); d.className = 'spl' + (S.st.lv < it.lvl ? ' no' : ''); d.innerHTML = `<span><b>${esc(it.name)}</b> <span class="dim">× ${countItem(k)}</span><br><span class="dim">${o[r.tipo]}${r.slow ? ' · deixa lento ' + r.slow / 1000 + 's' : ''}</span></span><span style="text-align:right">Nv ${it.lvl}${grava ? `<br>${r.mana} mana<br><button data-gr ${S.st.lv < it.lvl || S.st.mp < r.mana || !countItem('runa_branca') ? 'disabled' : ''}>Gravar ${r.n}</button>` : ''}</span>`; d.prepend(itemEl(k, 1, false)); itemTip(d, { k, n: 1 }, 'Clique: usar.');
    d.onclick = (ev) => { if (ev.target.dataset && 'gr' in ev.target.dataset) { S.net.send({ t: 'runaFaz', k }); return; } usaRunaCli(k); }; d.oncontextmenu = (ev) => { ev.preventDefault(); pickHotkeyFor({ item: k }); }; b.appendChild(d); }
}
// ---------------------------------------------------------------- jogador por perto: botões de grupo e negociação
const NEAR_R = 3;
function updateNear() {
  const box = $('nearBox'); if (!S.st || !S.myId) { box.classList.remove('on'); return; }
  { const nb = $('npcBox'); box.style.bottom = nb.classList.contains('on') && !document.body.classList.contains('mobile') ? nb.offsetHeight + 16 + 'px' : ''; }
  let best = null, bd = 99; for (const e of S.ents.values()) { if (e.kind !== 0 || e.id === S.myId) continue; const d = Math.max(Math.abs(e.x - S.me.x), Math.abs(e.y - S.me.y)); if (d <= NEAR_R && d < bd) { bd = d; best = e; } }
  if (!best) { box.classList.remove('on'); box.dataset.k = ''; return; }
  const pt = S.st.pt; const inMine = pt && pt.m.some((x) => x[0] === best.id); const lead = !pt || pt.l === S.myId;
  const key = [best.id, inMine ? 1 : 0, lead ? 1 : 0, S.trade ? 1 : 0].join(':'); if (box.dataset.k === key) return; box.dataset.k = key;
  box.innerHTML = `<b>${esc(best.name)}</b><span class="dim">nível ${best.lvl || "?"}</span>${inMine ? '<span class="dim">no seu grupo</span>' : lead ? '<button data-n="party">Convidar para grupo</button>' : ''}${S.trade ? '' : '<button data-n="trade">Negociar</button>'}<button data-n="pm">Mensagem</button><button data-n="mute">${isMuted(best.name) ? 'Tirar silêncio' : 'Silenciar'}</button><button data-n="rep">Denunciar</button>`; S.near = box;
  const q = (k) => box.querySelector(`[data-n=${k}]`);
  if (q('party')) q('party').onclick = () => S.net.send({ t: 'pinvite', id: best.id });
  if (q('trade')) q('trade').onclick = () => S.net.send({ t: 'treq', id: best.id });
  q('pm').onclick = () => chatMode(true, `*${best.name}* `); q('mute').onclick = () => toggleMute(best.name); q('rep').onclick = () => reportPlayer(best.name);
  box.classList.add('on');
}
function renderTrade(b) {
  const t = S.trade; const cell = ([k, n, r], i, mine) => `<div class="slot inset" data-${mine ? 'rem' : 'x'}="${i}"></div>`;
  b.innerHTML = `<div class="trade2"><div><h4>Você oferece</h4><div class="grid4" data-g="mine">${t.mine.map((x, i) => cell(x, i, 1)).join('')}</div><label style="font-size:10px">Ouro: <input id="tGold" type="number" min="0" max="${S.st.gold}" value="${t.mg}" style="width:70px"></label>${t.okMe ? '<div class="ok">✔ Você aceitou</div>' : ''}</div>
    <div><h4>${esc(t.with)} oferece</h4><div class="grid4" data-g="theirs">${t.theirs.map((x, i) => cell(x, i, 0)).join('')}</div><div style="font-size:10px">Ouro: <b>${t.tg}</b></div>${t.okThem ? '<div class="ok">✔ Aceitou</div>' : '<div class="dim" style="font-size:10px">Ainda não aceitou</div>'}</div></div>
    <div style="margin:6px 0 3px;font-size:10px" class="dim">Sua mochila: toque num item para oferecer; toque na oferta para tirar.</div><div class="grid4" data-g="bp"></div>
    <div style="display:flex;gap:4px;margin-top:6px"><button id="tOk" ${t.okMe ? 'disabled' : ''}>Aceitar troca</button><button id="tCancel">Cancelar</button></div>`;
  b.querySelectorAll('[data-g=mine] .slot').forEach((d, i) => { const [k, n, r] = t.mine[i]; d.appendChild(itemEl(k, n, false, r)); itemTip(d, { k, n, r }, 'Clique: tirar da oferta.'); d.onclick = () => S.net.send({ t: 'toffer', rem: i }); });
  b.querySelectorAll('[data-g=theirs] .slot').forEach((d, i) => { const [k, n, r] = t.theirs[i]; d.appendChild(itemEl(k, n, false, r)); itemTip(d, { k, n, r }); });
  const g = b.querySelector('[data-g=bp]'); (S.inv ? S.inv.bp : []).forEach((it, i) => { if (t.bp.includes(i)) return; const d = document.createElement('div'); d.className = 'slot inset'; itemTip(d, it, 'Clique: oferecer.'); d.appendChild(itemEl(it.k, it.n, false, it.r)); d.onclick = () => S.net.send({ t: 'toffer', add: i }); g.appendChild(d); });
  const q = (sel) => b.querySelector(sel); q('#tGold').onchange = (ev) => S.net.send({ t: 'toffer', gold: +ev.target.value }); q('#tOk').onclick = () => S.net.send({ t: 'tok' }); q('#tCancel').onclick = () => S.net.send({ t: 'tcancel' });
}
// botão sempre à vista para sair do grupo
function renderPartyChip() { const c = $('ptChip'); if (!c) return; const pt = S.st && S.st.pt; const key = pt ? pt.m.length + ':' + (pt.l === S.myId) : ''; if (c.dataset.k === key) return; c.dataset.k = key;
  if (!pt) { c.style.display = 'none'; c.innerHTML = ''; return; } c.style.display = '';
  c.innerHTML = `<span>Grupo · ${pt.m.length} ${pt.m.length === 1 ? 'membro' : 'membros'}${pt.l === S.myId ? ' (líder)' : ''}</span><button id="ptChipOpen">Ver</button><button id="ptChipLeave">Sair do grupo</button>`;
  $('ptChipLeave').onclick = () => S.net.send({ t: 'pleave' }); $('ptChipOpen').onclick = () => { S.wins.party = 1; S.topWin = 'party'; if (IS_MOBILE) soloWin('party'); renderSide(); }; }
function renderParty() {
  const b = $('partyBody'); if (!b) return; const pt = S.st && S.st.pt; // A posição muda a cada passo. Ela interessa ao mapa, não à lista de membros.
  const key = pt ? JSON.stringify([pt.id, pt.l, pt.m.map((member) => member.slice(0, 9))]) : '';
  if (key === S._ptKey) return; S._ptKey = key;
  if (!pt) { b.innerHTML = '<div class="dim" style="font-size:10px;line-height:1.4">Você não está em um grupo.<br>Para convidar: botão direito no jogador → <b>Convidar para o grupo</b>, ou digite <i>/convidar Nome</i>.</div>'; return; }
  const scroll = b.scrollTop;
  b.innerHTML = pt.m.map(([id, name, lvl, voc, hp, mp, here, on, map]) => `<div class="pm" style="opacity:${on ? 1 : 0.5}"><div class="nm">${id === pt.l ? '<span style="color:#e0b850">♛</span> ' : ''}${esc(name)} <span class="dim">${lvl} ${VOC_SHORT[voc] || ''}${on ? '' : ' · offline'}</span></div>
    ${on && RV.MAPS[map] ? `<button data-party-map="${map}">${id === S.myId ? 'Meu mapa' : here ? 'Mesmo mapa' : 'Ver mapa'}: ${esc(RV.MAPS[map].name)}</button>` : ''}
    <div class="hb"><div style="width:${hp}%;background:${HPCOL(hp)}"></div></div><div class="hb mb"><div style="width:${mp}%;background:#3060e0"></div></div></div>`).join('')
    + `<div style="display:flex;gap:3px;margin-top:4px"><button id="ptChat">Chat do grupo</button><button id="ptLeave">Sair do grupo</button></div>`;
  b.scrollTop = scroll;
  b.querySelectorAll('[data-party-map]').forEach((el) => { el.onclick = () => showMapView(Number(el.dataset.partyMap)); });
  $('ptLeave').onclick = () => S.net.send({ t: 'pleave' }); $('ptChat').onclick = () => { S.tab = 'party'; renderTabs(); renderLog(); chatMode(true); };
}
function renderBattle() {
  const b = document.getElementById('battleBody'); if (!b) return; const list = [...S.ents.values(), ...vizinhos1()].filter((e) => e.id !== S.myId && e.kind !== 2).sort((a, c) => Math.max(Math.abs(a.x - S.me.x), Math.abs(a.y - S.me.y)) - Math.max(Math.abs(c.x - S.me.x), Math.abs(c.y - S.me.y)));
  const key = list.map((e) => e.id + ':' + e.hp + ':' + (e.id === S.target)).join('|'); if (b.dataset.k === key) return; b.dataset.k = key; const scroll = b.scrollTop; b.innerHTML = '';
  if (!list.length) b.innerHTML = '<div class="dim" style="padding:2px">Nenhuma criatura à vista.</div>';
  for (const e of list) { const d = document.createElement('div'); d.className = 'bl' + (e.id === S.target ? ' tg' : ''); const c = document.createElement('canvas'); const im = SP.creature(e.look, 2, 0); c.width = im.width; c.height = im.height; c.getContext('2d').drawImage(im, 0, 0); d.appendChild(c);
    const r = document.createElement('div'); r.style.flex = '1'; r.innerHTML = `<div class="nm" style="color:${e.kind === 0 ? '#9ad0ff' : '#ddd'}">${esc(e.name)}${e.kind === 0 ? ' [' + e.lvl + ']' : ''}${e.skull ? (e.skull === 2 ? ' ☠' : ' ☐') : ''}</div><div class="hb"><div style="width:${e.hp}%;background:${HPCOL(e.hp)}"></div></div>`; d.appendChild(r);
    d.onclick = () => attack(e.id); d.oncontextmenu = (ev) => { ev.preventDefault(); entMenu(ev, e); }; b.appendChild(d); }
  b.scrollTop = scroll;
}
function healTarget(id) { return S.voc === 'ritualista' && S.st?.pt?.m.some(([member]) => member === id); }
function attack(id) { if (S.target === id) { S.target = 0; S.net.send({ t: 'attack', id: 0 }); return; } S.target = id; S.net.send({ t: 'attack', id }); }
// Clique que também vale com outro dedo na tela (polegar no analógico): nesse caso o navegador não gera "click".
const fingers = new Set();
for (const [event, on] of [['pointerdown', 1], ['pointerup', 0], ['pointercancel', 0]]) window.addEventListener(event, (ev) => { if (ev.pointerType === 'touch') { if (on) fingers.add(ev.pointerId); else setTimeout(() => fingers.delete(ev.pointerId)); } }, true);
function onTap(el, fn) {
  let tap = null, done = 0;
  el.onclick = (ev) => { if (performance.now() - done > 500) fn(ev); }; // não repete se o toque já foi atendido
  el.addEventListener('pointerdown', (ev) => { tap = ev.pointerType === 'touch' ? { id: ev.pointerId, x: ev.clientX, y: ev.clientY, multi: fingers.size > 1 } : null; });
  el.addEventListener('pointercancel', () => { tap = null; });
  el.addEventListener('contextmenu', () => { tap = null; });
  el.addEventListener('pointerup', (ev) => {
    if (!tap || tap.id !== ev.pointerId) return;
    const { x, y, multi } = tap; tap = null;
    if ((multi || fingers.size > 1) && Math.hypot(ev.clientX - x, ev.clientY - y) < 14) { done = performance.now(); fn(ev); }
  });
}
function castWords(w) { S.net.send({ t: 'say', ch: 'local', text: w }); }

// ------------------------------------------------------------------ atalhos (F1–F12)
function defaultHot() {
  const P = [{ item: 'pocao_vida' }, { item: 'pocao_mana' }, { spell: 'vento ash' }, { spell: 'lux' }, { item: 'pao' }];
  const L = { guardiao: ['kor ash', 'kor vor', 'terra kor', 'kor orbis', 'sana', null, null], batedor: ['sagitta', 'sagitta vor', 'sagitta tardus', 'sagitta laqueus', 'sagitta ignis', 'sagitta orbis', 'sana'],
    arcanista: ['ignis', 'ignis vor', 'fulgor tardus', 'fulgor nexus', 'ignis orbis', 'fulgor vor', 'cinis vor'], ritualista: ['sana', 'gelu', 'gelu vor', 'sana grex', 'terra orbis', 'gelu orbis', 'sana vel'] }[S.voc] || [];
  const sp = (w) => (w ? { spell: w } : {}); return [sp(L[0]), sp(L[1]), sp(L[2]), sp(L[3]), ...P, sp(L[4]), sp(L[5]), sp(L[6])]; }
function saveHotbar() {
  store.set('hot2_' + S.voc, S.hot);
  updateHotbar(true);
}
function initHotbar() {
  const saved = store.get('hot2_' + S.voc, null);
  const defaults = defaultHot();
  S.hot = defaults.map((h, i) => saved?.[i] ?? h);
  const hb = $('hotbar');
  hb.innerHTML = '';
  S.hot.forEach((_, i) => {
    const d = document.createElement('div');
    d.className = 'hk inset';
    d.dataset.slot = i;
    onTap(d, (ev) => { if (!d.suppressClick && !ev.target.closest('.hkMove')) useHot(i); });
    d.oncontextmenu = (ev) => { ev.preventDefault(); pickHotkey(i); };
    d.onpointerdown = (ev) => {
      d.suppressClick = false;
      if (!ev.target.closest('.hkMove') || ev.button !== 0) return;
      ev.preventDefault(); d.dragging = true;
      d.setPointerCapture(ev.pointerId);
      d.classList.add('moving');
    };
    d.onlostpointercapture = () => { d.classList.remove('moving'); d.dragging = false; };
    d.onpointerup = (ev) => {
      // no toque o navegador captura o dedo sozinho: só a alça de mover (dragging) conta como arrastar
      if (!d.dragging || !d.hasPointerCapture(ev.pointerId)) return;
      d.dragging = false; d.suppressClick = true;
      const slot = document.elementFromPoint(ev.clientX, ev.clientY)?.closest('.hk');
      if (ev.target === d && document.elementFromPoint(ev.clientX, ev.clientY)?.closest('.hkMove') === d.querySelector('.hkMove')) {
        pickHotkey(i);
        return;
      }
      if (!slot || slot === d) return;
      const j = Number(slot.dataset.slot);
      [S.hot[i], S.hot[j]] = [S.hot[j], S.hot[i]];
      saveHotbar();
    };
    d.ondragover = (ev) => ev.preventDefault();
    d.ondrop = (ev) => {
      ev.preventDefault();
      const value = ev.dataTransfer.getData('text');
      const spell = value.startsWith('spell:') && value.slice(6);
      const item = value.startsWith('bp:') && S.inv.bp[Number(value.slice(3))]?.k;
      if (spell && Object.hasOwn(RV.SPELLS, spell)) S.hot[i] = { spell };
      else if (item && RV.ITEMS[item]?.use) S.hot[i] = { item };
      else return;
      saveHotbar();
    };
    hb.appendChild(d);
  });
  updateHotbar(true);
}
function spellIcon(sp) {
  const effect = sp.kind.startsWith('heal') ? 'heal' : sp.kind === 'haste' ? 'wind' :
    sp.melee ? 'hit' : sp.dist ? 'hit' : ({ phys: 'hit', earth: 'poison' }[sp.el] || sp.el || 'holy');
  const icon = document.createElement('canvas');
  icon.className = 'spellIcon';
  icon.width = icon.height = 32;
  const ctx = icon.getContext('2d');
  // efeitos por tempo e saltos têm símbolo próprio (1.75)
  if (sp.buff || sp.kind === 'dash') { ctx.imageSmoothingEnabled = false; ctx.drawImage(SP.icon(sp.buff ? 'bf_' + sp.buff : 'haste'), 4, 4, 24, 24); return icon; }
  ctx.drawImage(SP.fx(effect, 2), 0, 0, 32, 32);
  if (sp.melee || sp.dist) ctx.drawImage(SP.item(sp.dist ? 'flecha' : 'espada_curta'), 6, 6, 20, 20);
  return icon;
}
function updateHotbar(force) {
  if (!S.hot) return;
  const els = $('hotbar').children;
  const now = performance.now();
  S.hot.forEach((h, i) => {
    const d = els[i];
    if (!d) return;
    const sp = h.spell && RV.SPELLS[h.spell];
    const cnt = h.item ? have(h.item) : '';
    const key = JSON.stringify(h) + cnt;
    if (force || d.dataset.k !== key) {
      d.dataset.k = key;
      d.innerHTML = `<b>F${i + 1}</b><button type="button" class="hkMove" title="Arraste para mover. Clique para configurar." aria-label="Configurar F${i + 1}">⋮⋮</button><output class="hkTime"></output>`;
      d.querySelector('.hkMove').onclick = () => pickHotkey(i);
      if (h.item && RV.ITEMS[h.item]) {
        d.appendChild(itemEl(h.item));
        const count = document.createElement('i');
        count.textContent = cnt;
        d.appendChild(count);
        itemTip(d, { k: h.item, n: cnt || 1 });
      } else if (sp) {
        d.appendChild(spellIcon(sp));
        const label = document.createElement('span');
        label.textContent = sp.name;
        d.appendChild(label);
        d.title = sp.name + ' · ' + RV.spellMana(S.voc, sp) + ' mana · nível ' + sp.lvl;
      } else d.title = 'Configurar atalho';
    }
    const ready = sp ? S.cooldowns?.[h.spell] || 0 : h.item ? S.itemReady?.[RV.ITEMS[h.item]?.use] || 0 : 0;
    const time = d.querySelector('.hkTime');
    time.textContent = ready > now ? ((ready - now) / 1000).toFixed(1) + ' s' : '';
    time.hidden = ready <= now;
    d.classList.toggle('cd', ready > now || !!(sp && S.st && (S.st.lv < sp.lvl || S.st.mp < RV.spellMana(S.voc, sp) || (sp.voc && !sp.voc.includes(S.voc)))));
  });
}
function useHot(i) { const h = S.hot[i]; if (!h) return; if (h.spell) castWords(h.spell); else if (h.item && RV.ITEMS[h.item]?.runa) usaRunaCli(h.item); else if (h.item) S.net.send({ t: 'hotkeyItem', k: h.item }); }
function pickHotkey(i) {
  const opts = Object.keys(RV.SPELLS).filter((w) => !RV.SPELLS[w].voc || RV.SPELLS[w].voc.includes(S.voc)).map((w) => `<div class="spl" data-s="${esc(w)}"><span>${esc(RV.SPELLS[w].name)} <span class="dim">"${esc(w)}"</span></span><span>Nv ${RV.SPELLS[w].lvl}</span></div>`).join('') +
    Object.keys(RV.ITEMS).filter((k) => ['heal', 'mana', 'food', 'runa'].includes(RV.ITEMS[k].use)).map((k) => `<div class="spl" data-i="${k}"><span>${esc(RV.ITEMS[k].name)}</span><span>item</span></div>`).join('') + '<div class="spl" data-c="1"><span>(limpar)</span></div>';
  showModal(`Configurar F${i + 1}`, opts, [['Fechar', closeModal]]);
  $('mBody').querySelectorAll('[data-s]').forEach((el) => el.prepend(spellIcon(RV.SPELLS[el.dataset.s])));
  $('mBody').querySelectorAll('.spl').forEach((el) => (el.onclick = () => { S.hot[i] = el.dataset.s ? { spell: el.dataset.s } : el.dataset.i ? { item: el.dataset.i } : {}; store.set('hot2_' + S.voc, S.hot); closeModal(); updateHotbar(true); }));
}
function pickHotkeyFor(h) { const body = S.hot.map((x, i) => `<button data-i="${i}" style="margin:2px">F${i + 1}</button>`).join(''); showModal('Escolha a tecla', body, [['Cancelar', closeModal]]); $('mBody').querySelectorAll('button').forEach((b) => (b.onclick = () => { S.hot[+b.dataset.i] = h; store.set('hot2_' + S.voc, S.hot); closeModal(); updateHotbar(true); })); }

// ------------------------------------------------------------------ loja
function openShop(m) {
  S.shop = m; S.lojaMsg = null;
  let tab = 'buy', sel = null, mine = false, renderedTab = tab, modalRevision;
  const positions = { buy: 0, sell: 0 }, amounts = { buy: 1, sell: 1 };
  const draw = () => {
    if (S.shop !== m || !$('modalBg').classList.contains('on') || S.modalRevision !== modalRevision) return;
    if ($('sl')) { positions[renderedTab] = $('sl').scrollTop; amounts[renderedTab] = $('sq').value; }
    renderedTab = tab;
    // vender: tudo o que está na mochila e tem preço (qualquer mercador compra); comprar: itens da sua vocação primeiro
    const sellList = () => { const seen = new Set(), out = []; for (const x of (S.inv ? S.inv.bp : [])) { const it = RV.ITEMS[x.k]; if (!it || !it.sell || it.quest || seen.has(x.k)) continue; seen.add(x.k); out.push([x.k, it.sell]); } return out; };
    const buyList = () => { const mineFirst = m.buy.slice().sort((a, b) => (canUseItem(b[0]) ? 1 : 0) - (canUseItem(a[0]) ? 1 : 0)); return mine ? mineFirst.filter(([k]) => canUseItem(k)) : mineFirst; };
    const list = tab === 'buy' ? buyList() : sellList(); const have = (k) => S.inv.bp.filter((x) => x.k === k).reduce((a, x) => a + x.n, 0);
    $('mBody').innerHTML = `<div style="display:flex;gap:4px;margin-bottom:6px"><button id="sb" class="${tab === 'buy' ? 'on' : ''}">Comprar</button><button id="ss" class="${tab === 'sell' ? 'on' : ''}">Vender</button>${tab === 'buy' ? `<button id="smine" class="${mine ? 'on' : ''}" title="Mostrar só o que sua vocação usa">Só minha vocação</button>` : ''}<span style="flex:1"></span><span>Ouro: <b style="color:#e0c040">${S.inv.gold}</b></span></div><div id="sl" class="inset" style="max-height:300px;overflow-y:auto;padding:2px">${!list.length ? `<div class="dim" style="padding:8px">${tab === 'sell' ? 'Nada na mochila para vender.' : 'Nenhum item.'}</div>` : ''}</div><div style="display:flex;gap:6px;align-items:center;margin-top:6px">Quantidade <input id="sq" type="number" min="1" max="100" value="1" style="width:60px">${[10, 50, 100].map((n) => `<button data-sq="${n}">${n}</button>`).join('')}</div><div id="st" class="dim" style="margin-top:4px"></div><div id="sMsg" style="margin-top:4px;min-height:1.3em;color:${(S.lojaMsg || {}).ok === 1 ? '#70e070' : '#ff9070'}">${esc((S.lojaMsg || {}).x || '')}</div><div id="sInfo" style="margin-top:6px">${sel ? itemHtml({ k: sel, n: 1 }) : ''}</div>`;
    const sl = $('sl'); list.forEach(([k, pr]) => { const d = document.createElement('div'); d.className = 'shopRow' + (sel === k ? ' sel' : ''); const c = document.createElement('canvas'); c.width = 64; c.height = 64; c.style.width = '32px'; c.style.height = '32px'; (SP.drawIcon ? SP.drawIcon(c.getContext('2d'), k) : c.getContext('2d').drawImage(SP.item(k), 0, 0)); d.appendChild(c); const it = RV.ITEMS[k];
      const row = tab === 'buy' && m.raro ? m.buy.find((x) => x[0] === k) : null, inst = { k, n: 1, r: row ? row[2] : 0 }; const sum = itemStats(inst).slice(0, 3).map(([l, v, df]) => `${l} ${v}${df ? (df > 0 ? ' ▲' : ' ▼') : ''}`).join(' · '); if (it.slot && !canUseItem(k)) d.classList.add('nouse');
      d.insertAdjacentHTML('beforeend', `<span class="nm"${row && row[2] ? ` style="color:${RV.rarityOf(inst).c}"` : ''}>${esc(row ? RV.itemName(inst) : it.name)}${row && row[3] > 1 ? ` <span class="dim">× ${row[3]}</span>` : ''}${it.lvl ? ' <span class="dim">(nv ' + it.lvl + ')</span>' : ''}${tab === 'sell' ? ' <span class="dim">× ' + have(k) + '</span>' : ''}${sum ? `<br><small class="dim">${esc(sum)}</small>` : ''}</span><span class="pr">${pr}</span>`); itemTip(d, inst); d.onclick = () => { sel = k; draw(); }; sl.appendChild(d); });
    if ($('smine')) $('smine').onclick = () => { mine = !mine; draw(); };
    $('sb').onclick = () => { tab = 'buy'; sel = null; draw(); }; $('ss').onclick = () => { tab = 'sell'; sel = null; draw(); };
    const upd = () => { const p = (list.find((x) => x[0] === sel) || [0, 0])[1]; const n = Math.max(1, Math.min(100, +$('sq').value || 1)), kg = S.inv.kg, u = sel ? RV.peso(sel) : 0; $('st').textContent = sel ? `Total: ${p * n} moedas` + (tab === 'buy' && kg ? ` · peso ${Math.ceil(u * n)} kg (livre: ${Math.max(0, kg[1] - kg[0])} kg)` : '') : 'Selecione um item'; }; document.querySelectorAll('[data-sq]').forEach((b) => (b.onclick = () => { $('sq').value = b.dataset.sq; upd(); })); $('sq').value = amounts[tab]; $('sq').oninput = upd; upd(); sl.scrollTop = positions[tab];
  };
  showModal('Comércio com ' + m.npc, '', [['Confirmar', () => { if (!sel) { S.lojaMsg = { ok: 0, x: 'Toque num item da lista primeiro.' }; return draw(); } S.lojaMsg = null; S.net.send({ t: tab, k: sel, n: +$('sq').value || 1 }); setTimeout(draw, 150); }], ['Fechar', closeModal]]); modalRevision = S.modalRevision; draw();
  S._shopRedraw = draw;
}

// ------------------------------------------------------------------ modais e menus
function showModal(title, html, btns) { S.modalRevision = (S.modalRevision || 0) + 1; const same = $('modalBg').classList.contains('on') && $('mTitle').textContent === title;
  const scroll = same ? $('mBody').scrollTop : 0; $('mTitle').textContent = title; $('mBody').innerHTML = html; $('mBody').scrollTop = scroll; const f = $('mFoot'); f.innerHTML = ''; (btns || []).forEach(([t, fn]) => { const b = document.createElement('button'); b.textContent = t; b.onclick = fn; f.appendChild(b); }); $('modalBg').classList.add('on'); }
function closeModal() { $('modalBg').classList.remove('on'); S.shop = null; S._shopRedraw = null; }
function ctxMenu(ev, items) { const m = $('ctx'); m.innerHTML = ''; items.forEach(([t, fn]) => { const d = document.createElement('div'); d.textContent = t; d.onclick = () => { m.style.display = 'none'; fn(); }; m.appendChild(d); }); m.style.display = 'block'; m.style.left = Math.min(ev.clientX, innerWidth - 180) + 'px'; m.style.top = Math.min(ev.clientY, innerHeight - items.length * 22 - 10) + 'px'; }
document.addEventListener('click', (ev) => { if (!$('ctx').contains(ev.target)) $('ctx').style.display = 'none'; });
function showLore() { showModal('Crônica de Runavar', RV.INTRO.map((l) => `<p>${esc(l)}</p>`).join('') + '<p class="dim">Dica: no templo, clique no Ancião Teodric e escolha Missão. Os Campos de Aurora (oeste) são uma zona segura para os primeiros níveis.</p>', [['Começar', () => (guideSeen() || S.tut || !S.st || S.st.lv <= 5 ? closeModal() : showGuide(0))]]); }
// conversa com NPC por botões
function npcTalk(word) { S.net.send({ t: 'say', ch: 'local', text: word }); }
function showNpc(m) {
  const box = $('npcBox'); if (m.close) { box.classList.remove('on'); S.npcTalk = 0; return; }
  const scroll = S.npcTalk === m.id ? box.querySelector('.tx')?.scrollTop || 0 : 0;
  S.npcTalk = m.id; const e = S.ents.get(m.id); box.innerHTML = `<div class="hd"><canvas width="32" height="32"></canvas><b>${esc(m.name)}</b><button class="x" title="Encerrar conversa">✕</button></div><div class="tx">${esc(m.text)}</div><div class="op"></div>`;
  if (e) { const cv = box.querySelector('canvas'), im = SP.creature(e.look, 2, 0); cv.width = im.width; cv.height = im.height; cv.getContext('2d').drawImage(im, 0, 0); }
  const op = box.querySelector('.op'); for (const [label, word] of m.opts || []) { const b = document.createElement('button'); b.textContent = label; b.onclick = () => { if (word.startsWith('route-side:')) goToExtra(word.slice(11), true); else npcTalk(word); }; op.appendChild(b); }
  box.querySelector('.x').onclick = () => { npcTalk('tchau'); box.classList.remove('on'); };
  box.classList.add('on'); box.querySelector('.tx').scrollTop = scroll;
}
// o tutorial fica marcado no personagem (servidor). Antes da 1.79 também ficava no aparelho, e uma conta nova criada no mesmo celular não o via
// tutorial jogável: passos curtos que avançam sozinhos quando o jogador faz a ação
const TUT = [
  { t: 'Ande pelo mundo', d: () => IS_MOBILE ? 'Toque no mapa onde quer ir (ou use o direcional).' : 'Use W A S D ou as setas. Também dá para clicar no chão.', ok: (s) => s.moved >= 4 },
  { t: 'Fale com o Ancião Teodric', d: () => 'Ele está no templo. ' + (IS_MOBILE ? 'Toque nele.' : 'Clique nele') + ' e escolha Missão.', ok: (s) => s.talked || !!(S.st && S.st.q && S.st.q.main > 0) },
  { t: 'Abra a mochila', d: () => IS_MOBILE ? 'Toque em Menu e em Mochila. Toque num item para ver o que ele dá.' : 'Aperte o botão Mochila. Passe o mouse num item para ver o que ele dá.', ok: () => !!S.wins.bp },
  { t: 'Vá aos Campos de Aurora', d: () => 'Saia da vila pelo oeste. A seta dourada do guia mostra o caminho; o botão Viajar até lá anda sozinho.', ok: () => S.map && S.map.id === 'campos_aurora' },
  { t: 'Derrote uma criatura', d: () => 'Chegue perto de um rato ou lobo: o ataque começa sozinho. Clique nele para escolher o alvo.', ok: (s) => s.kills >= 1 },
  { t: 'Ligue a caça automática', d: () => 'Aperte Caça auto' + (IS_MOBILE ? ' (botão Auto)' : '') + ': o herói procura monstros, cura e usa poções por você.', ok: () => !!(S.st && S.st.ah) },
];
// o passo do tutorial fica guardado por personagem: ao entrar de novo, continua de onde parou
const tutKey = () => 'tut_' + String(S.name || '').toLowerCase();
function startTutorial() { const i = Math.min(TUT.length - 1, Math.max(0, Number(store.get(tutKey(), 0)) || 0)); S.tut = { i, moved: 0, talked: 0, kills: 0, x: S.me.x, y: S.me.y, xp: S.st ? S.st.xp : 0 }; renderTut(); }
function renderTut() { let el = $('tutBox'); const T0 = S.tut; if (!T0) { if (el) el.remove(); return; }
  if (!el) { el = document.createElement('div'); el.id = 'tutBox'; el.className = 'tw'; $('viewWrap').appendChild(el); }
  const st = TUT[T0.i]; el.innerHTML = `<div class="dim" style="font-size:10px">Tutorial · passo ${T0.i + 1} de ${TUT.length}</div><b>${esc(st.t)}</b><div style="font-size:11px">${esc(st.d())}</div><div style="text-align:right;margin-top:3px"><button id="tutSkip">Pular tutorial</button></div>`;
  $('tutSkip').onclick = endTutorial; }
function endTutorial(done) { S.tut = null; renderTut(); guideDone(); if (S.net) S.net.send({ t: 'flag', k: 'tut' }); if (done) { showCenter('Tutorial concluído!', 'Abra o Guia quando quiser rever as dicas.'); SFX.play('quest'); } }
function tickTutorial() { const T0 = S.tut; if (!T0 || !S.st) return; if (S.me.x !== T0.x || S.me.y !== T0.y) { T0.moved++; T0.x = S.me.x; T0.y = S.me.y; } if (S.st.xp > T0.xp && S.map && S.map.def.kind !== 'town') T0.kills++; T0.xp = S.st.xp;
  if (TUT[T0.i].ok(T0)) { T0.i++; store.set(tutKey(), T0.i); SFX.play('loot'); if (T0.i >= TUT.length) return endTutorial(true); renderTut(); } }
setInterval(tickTutorial, 400);
function guideSeen() { return !!(S.st && S.st.fl && (S.st.fl.guia || S.st.fl.tut)); }
function guideDone() { if (S.net && S.myId) S.net.send({ t: 'flag', k: 'guia' }); }
function showGuide(i = 0) {
  const g = RV.GUIDE, n = g.length; i = Math.max(0, Math.min(n - 1, i)); const it = g[i];
  const dots = g.map((_, k) => `<span style="color:${k === i ? '#e0b850' : '#5a4a3a'}">●</span>`).join(' ');
  const btns = []; if (i > 0) btns.push(['Voltar', () => showGuide(i - 1)]);
  btns.push(i < n - 1 ? ['Próximo', () => showGuide(i + 1)] : ['Vamos jogar!', () => { guideDone(); closeModal(); }]);
  if (i < n - 1) btns.push(['Pular guia', () => { guideDone(); closeModal(); }]);
  showModal(`Guia rápido (${i + 1}/${n})`, `<h3 style="margin:0 0 8px;color:#e0b850">${esc(it.t)}</h3><p style="line-height:1.5">${esc(it.d)}</p><p style="text-align:center">${dots}</p><p class="dim">Você pode abrir este guia de novo pelo botão "Guia", ao lado do chat.</p>`, btns);
}
function showHelp() { showModal('Controles', `<div class="q">
<b>Movimento</b>: W A S D ou setas (diagonais Q E Z C ou 7/9/1/3 do teclado numérico). Ctrl+tecla vira sem andar. Clique no chão ou no minimapa para caminhar. Funciona também com teclado USB ou Bluetooth no celular e tablet.<br><b>Conversar</b>: aperte Enter (ou o botão Falar), digite e Enter de novo para enviar; Esc fecha sem enviar. Fora do chat, as letras não vão para a conversa.<br><b>Atalhos</b>: F1–F12 ou as teclas 1–0.<br>
<b>Atacar</b>: clique na criatura (ou na lista de Batalha). Tab alterna alvos. Esc cancela.<br>
<b>Usar / abrir</b>: botão direito em corpos, baús, depósitos, escadas, placas e no altar. Shift+clique para olhar.<br>
<b>Itens</b>: clique na mochila para usar/equipar; arraste entre mochila, equipamento, corpo e depósito.<br>
<b>Magias</b>: atalhos F1–F12 / 1–0, ou Enter, as palavras (ex.: <i>sana</i>) e Enter. Botão direito num atalho para trocar.<br>
<b>NPCs</b>: clique no NPC; a conversa abre com botões.<br>
<b>Mensagem privada</b>: <i>*Nome* texto</i>. Comandos: /online, /frags, /ajuda.<br>
<b>PvP</b>: desligue o modo Seguro para atacar Marcados inocentes. Isso dá Marca Branca; 3 mortes injustas em 24h dão Marca Rubra (perde tudo ao morrer). Zona protegida (verde) bloqueia combate.</div>`, [['Ok', closeModal]]); }
// atlas: todos os mapas, com prévia, nível exigido, PvP e bônus de experiência
// ---------------------------------------------------------------- 1.18: forja, mercado, guilda e conquistas
const pertoDaBigorna = () => { if (!S.map) return false; for (let y = -1; y <= 1; y++) for (let x = -1; x <= 1; x++) { const a = S.me.x + x, b = S.me.y + y; if (S.map.inb(a, b) && RV.OBJECTS[S.map.o(a, b)]?.k === 'anvil') return true; } return false; };
const iname = (k, r) => esc(RV.itemName({ k, r: r | 0 }));
const have = (k) => tudoInv().filter((x) => x.k === k).reduce((a, x) => a + x.n, 0);
function forgeLocation() {
  const map = nearestMap(mapsWith((def) => def.kind === 'town').filter((i) => gmap(i).anvil));
  if (map == null) return null;
  const [x, y] = gmap(map).anvil;
  return { id: 'forge', map, x, y, near: 1, title: 'Forja de ' + RV.MAPS[map].name, desc: 'Aproxime-se da bigorna para forjar ou aprimorar.' };
}
function forgeFilter(key) {
  const vocations = RV.ITEMS[key]?.voc;
  const filter = S.forgeVoc || 'own';
  if (filter === 'all') return true;
  if (filter === 'own') return !vocations || vocations.includes(S.voc);
  if (filter === 'common') return !vocations;
  return !!vocations?.includes(filter);
}
// 1.90: encantar armas e armaduras
function renderEncanta(b, tabs) {
  const L = []; for (const [sl, it] of Object.entries(S.inv.eq || {})) if (it && RV.canRarity(it.k)) L.push(['eq', sl, it]); S.inv.bp.forEach((it, i) => { if (RV.canRarity(it.k)) L.push(['bp', i, it]); }); const l = L.filter(([, , it]) => Object.values(RV.ENC).some((e) => e.slot === RV.ITEMS[it.k].slot) && canUseItem(it.k)), chave = ([w, s, it]) => `${w}:${s}:${it.k}`, sel = l.find((x) => chave(x) === S.encSel) || l[0], g = S.encG || 1;
  if (!sel) { b.innerHTML = tabs + '<p>Nenhuma peça para encantar.</p>'; forgeTabs(b); return; } const [w, sl, it] = sel, atual = RV.encDe(it), D = (e, v) => RV.tr(e.d).replace('{}', String(v).replace('.', ','));
  b.innerHTML = tabs + `<div class="dim">Um encantamento por peça. Ele nunca falha, não se perde e troca o anterior.</div><label>Peça <select data-enc-p>${l.map((x) => `<option value="${esc(chave(x))}" ${x === sel ? 'selected' : ''}>${x[0] === 'eq' ? '● ' : ''}${esc(RV.itemName(x[2]))}</option>`).join('')}</select></label><div class="filtros" style="margin-top:4px">${[1, 2, 3].map((q) => `<button data-enc-g="${q}" class="${g === q ? 'on' : ''}">Grau ${['I', 'II', 'III'][q - 1]} · nv ${RV.ENC_GRAU[q - 1].lvl}</button>`).join('')}</div>` + Object.entries(RV.ENC).filter(([, e]) => e.slot === RV.ITEMS[it.k].slot).map(([id, e]) => { const c = RV.encCusto(id, g), tem = atual && atual.id === id && atual.g === g, cor = (ok) => (ok ? '#80e080' : '#ff8070'), ok = have(c.k) >= c.n && (!c.ess || have('essencia') >= c.ess) && S.inv.gold >= c.gold && S.st.lv >= c.lvl;
    return `<div class="evc"><b style="color:#c8a0ff">✦ ${esc(RV.tr(e.nome))} ${['I', 'II', 'III'][g - 1]}</b>${tem ? ' <span class="ok">ativo</span>' : ''}<br><span>${esc(D(e, e.v[g - 1]))}</span><br><small><span style="color:${cor(have(c.k) >= c.n)}">${c.n}× ${iname(c.k)} (${have(c.k)})</span>${c.ess ? `, <span style="color:${cor(have('essencia') >= c.ess)}">${c.ess}× ${iname('essencia')} (${have('essencia')})</span>` : ''} + <span style="color:${cor(S.inv.gold >= c.gold)}">${c.gold.toLocaleString('pt-BR')} ${esc(RV.tr('moedas'))}</span></small><br>${tem ? '' : `<button data-enc="${id}" ${ok && pertoDaBigorna() ? '' : 'disabled'}>Encantar</button>`}</div>`; }).join('');
  b.querySelector('[data-enc-p]').onchange = (ev) => { S.encSel = ev.target.value; renderForge(b); }; b.querySelectorAll('[data-enc-g]').forEach((x) => (x.onclick = () => { S.encG = +x.dataset.encG; renderForge(b); })); b.querySelectorAll('[data-enc]').forEach((x) => (x.onclick = () => S.net.send({ t: 'encanta', w, s: sl, k: it.k, r: it.r | 0, id: x.dataset.enc, g }))); forgeTabs(b);
}
function renderForge(b) {
  const lv = ((S.st && S.st.craft && S.st.craft.forge) || {}).lv || 1; const tab = S.fgTab || 'make';
  const location = forgeLocation();
  const filters = [['own', 'Compatíveis com ' + RV.VOCATIONS[S.voc].name], ...Object.entries(RV.VOCATIONS)
    .map(([key, voc]) => [key, voc.name]), ['common', 'Todas as vocações'], ['all', 'Todos os itens']];
  const tabs = `${pertoDaBigorna() ? '<div class="ok" style="color:#70e070">Você está na bigorna.</div>' : '<div style="color:#ff9070">Você está longe da bigorna: dá para consultar, mas não para forjar.</div>'}<button data-forge-guia style="width:100%;margin:3px 0">Onde achar pedras e minerais</button><div class="forgeLocation">${location ? `<span>${esc(location.title)} · perto da praça</span> <button data-forge-go>Ir à bigorna</button>` : 'Nenhuma bigorna acessível.'}</div>
    <label>Vocação <select data-forge-voc>${filters.map(([key, label]) => `<option value="${key}" ${key === (S.forgeVoc || 'own') ? 'selected' : ''}>${esc(label)}</option>`).join('')}</select></label>
    <div class="parts" style="margin-bottom:4px"><button data-ft="make" class="${tab === 'make' ? 'on' : ''}">Forjar</button><button data-ft="up" class="${tab === 'up' ? 'on' : ''}">Aprimorar</button><button data-ft="enc" class="${tab === 'enc' ? 'on' : ''}">Encantar</button></div>`;
  if (tab === 'up') { renderUpgrade(b, tabs); return; } if (tab === 'enc') { renderEncanta(b, tabs); return; }
  const longe = !pertoDaBigorna(), cx = ((S.st && S.st.craft && S.st.craft.forge) || {}).xp || 0, ini = RV.craftXpDe(lv), fim = RV.craftXpDe(lv + 1), ouro = S.inv ? S.inv.gold : 0;
  const lista = RV.RECIPES.filter((r) => forgeFilter(r.k)).map((r) => ({ r, abre: lv >= r.lvl, vezes: Math.min(50, ...r.need.map(([k, n]) => Math.floor(have(k) / n)), r.gold ? Math.floor(ouro / r.gold) : 50) })).sort((a, b) => b.abre - a.abre || (a.abre ? 0 : a.r.lvl - b.r.lvl));
  const prox = RV.RECIPES.filter((r) => r.lvl > lv && forgeFilter(r.k)).sort((a, b) => a.lvl - b.lvl)[0], barra = Math.max(0, Math.min(100, ((cx - ini) / (fim - ini)) * 100));
  b.innerHTML = tabs + `<div class="evc"><b>Forja nível ${lv}</b> <span class="dim">${Math.max(0, cx - ini)}/${fim - ini} de experiência</span><div style="height:8px;background:#0008;margin:4px 0"><div style="height:8px;width:${barra}%;background:#e0a030"></div></div><span class="dim">Forjar, aprimorar e encantar dão experiência. Materiais mais raros dão mais.</span>${prox ? `<br><span class="dim">Próxima receita: <b>${iname(prox.k)}</b>, no nível ${prox.lvl}.</span>` : ''}</div><div class="dim" style="margin-bottom:4px">Fique ao lado da bigorna. Materiais vêm da mineração (Picareta em pedras de cavernas) e da pesca (Vara de Pesca na água).</div>` + lista.map(({ r, abre, vezes }) => {
    const ok = abre && vezes > 0, porque = !abre ? `Abre na Forja nível ${r.lvl}` : ok ? '' : r.need.some(([k, n]) => have(k) < n) ? 'Falta material' : 'Faltam moedas';
    return `<div class="charRow inset" style="cursor:default"><canvas data-i="${r.k}" width="64" height="64" style="width:32px;height:32px"></canvas><div style="flex:1"><b>${r.n > 1 ? r.n + '× ' : ''}${iname(r.k)}</b> <span class="dim" style="font-size:10px">+${RV.forjaXp(r)} exp.</span><br><span class="dim" style="font-size:10px">${r.need.map(([k, n]) => `<span style="color:${have(k) >= n ? '#80e080' : '#ff8070'}">${n}× ${iname(k)} (${have(k)})</span>`).join(', ')}${r.gold ? ` + ${r.gold} moedas` : ''}</span>${porque ? `<br><span style="color:#ff9070;font-size:11px">${porque}</span>` : ''}</div><div style="display:flex;flex-direction:column;gap:3px"><button data-c="${r.k}" data-n="1" ${ok && !longe ? '' : 'disabled'}>Forjar</button>${ok && vezes > 1 ? `<button data-c="${r.k}" data-n="${vezes}" ${longe ? 'disabled' : ''}>Forjar ${vezes}×</button>` : ''}</div></div>`; }).join('');
  if (!b.querySelector('[data-c]')) b.insertAdjacentHTML('beforeend', '<p>Nenhuma receita nesta categoria.</p>');
  b.querySelectorAll('[data-i]').forEach((c) => SP.drawIcon(c.getContext('2d'), c.dataset.i)); b.querySelectorAll('[data-c]').forEach((x) => (x.onclick = () => S.net.send({ t: 'craft', k: x.dataset.c, n: +x.dataset.n }))); forgeTabs(b);
}
function forgeTabs(b) {
  b.querySelector('[data-forge-voc]').onchange = (ev) => { S.forgeVoc = ev.target.value; renderSide(); };
  b.querySelector('[data-forge-guia]').onclick = () => openGuia('pedras');
  const go = b.querySelector('[data-forge-go]');
  if (go) go.onclick = () => {
    S.forgeGoal = forgeLocation();
    if (!S.forgeGoal) return;
    setTrack('forge');
    toggleTravel(true);
  };
  b.querySelectorAll('[data-ft]').forEach((x) => (x.onclick = () => { S.fgTab = x.dataset.ft; renderSide(); })); }
const UP_SHOW = [['atk', 'Ataque'], ['dmg', 'Dano'], ['def', 'Defesa'], ['arm', 'Armadura']];
// aprimorar: itens equipados e da mochila, com custo, chance e ganho
function renderUpgrade(b, tabs) {
  const list = []; if (S.inv) { for (const [sl, it] of Object.entries(S.inv.eq || {})) if (it && it.k && RV.canRarity(it.k)) list.push(['eq', sl, it]); S.inv.bp.forEach((it, i) => { if (RV.canRarity(it.k)) list.push(['bp', i, it]); }); }
  const items = list.filter(([, , it]) => forgeFilter(it.k));
  const fr = have('fragmento_abissal'), gold = S.inv ? S.inv.gold : 0;
  b.innerHTML = tabs + `<div class="dim" style="margin-bottom:4px">Fique ao lado da bigorna. Cada nível (+1 até +${RV.UP_MAX}) aumenta ataque, defesa e armadura do item em 6%. Até +5 nunca falha; depois a chance cai, e uma falha só gasta o material. Anéis e focos sem esses atributos ganham 8 de vida e de mana por nível. Você tem <b style="color:#60ffc0">${fr}</b> Fragmentos Abissais.</div>` +
    (items.length ? items.map(([w, s, it]) => { const u = RV.upOf(it), c = RV.upCost(it), max = u >= RV.UP_MAX, ok = !max && fr >= c.frag && gold >= c.gold && pertoDaBigorna(), next = max ? null : { ...it, r: (it.r | 0) + 10 };
      const ganho = max ? '' : UP_SHOW.filter(([f]) => RV.ITEMS[it.k][f]).map(([f, n]) => { const a = RV.itemStat(it, f), z = RV.itemStat(next, f); return `${n} ${[a].flat().join('–')} → ${[z].flat().join('–')}`; }).concat(RV.upBonus(next) ? [`Vida e mana +${RV.upBonus(it)} → +${RV.upBonus(next)}`] : []).join(' · ');
      return `<div class="charRow inset" style="cursor:default"><canvas data-i="${esc(it.k)}" width="64" height="64" style="width:32px;height:32px"></canvas><div style="flex:1"><b style="color:${RV.RARITY[RV.rarIdx(it.r)].c}">${iname(it.k, it.r)}</b>${w === 'eq' ? ' <span class="dim">(equipado)</span>' : ''}<br><span class="dim" style="font-size:10px">${max ? 'No máximo.' : `<span style="color:${fr >= c.frag ? '#80e080' : '#ff8070'}">${c.frag} fragmento${c.frag > 1 ? 's' : ''}</span> · <span style="color:${gold >= c.gold ? '#80e080' : '#ff8070'}">${c.gold} moedas</span> · chance ${Math.round(c.chance * 100)}%<br>${ganho}`}</span>${max || (fr >= c.frag && gold >= c.gold) ? '' : `<br><span style="color:#ff9070;font-size:11px">${fr < c.frag ? 'Faltam Fragmentos Abissais (só esta pedra aprimora)' : 'Faltam moedas'}</span>`}</div><button data-uw="${w}" data-us="${esc(String(s))}" ${ok ? '' : 'disabled'}>+${u + 1}</button></div>`; }).join('') : '<div class="dim">Nenhum equipamento para aprimorar.</div>');
  b.querySelectorAll('[data-i]').forEach((c) => SP.drawIcon(c.getContext('2d'), c.dataset.i));
  b.querySelectorAll('[data-uw]').forEach((x) => (x.onclick = () => { const eq = x.dataset.uw === 'eq', s = eq ? x.dataset.us : +x.dataset.us, it = eq ? S.inv.eq[s] : S.inv.bp[s]; if (it) S.net.send({ t: 'upgrade', w: x.dataset.uw, s, k: it.k, r: it.r | 0 }); })); forgeTabs(b);
}
// ------------------------------------------------------------------ amigos e correio
function mailBadge() { const b = $('mailBtn'); if (b) b.textContent = S.mailUnread ? `Correio (${S.mailUnread})` : 'Correio'; }
function renderFriends(b) {
  const L = S.friends || [];
  const invites = (S.friendInvites || []).map((name) => `<div class="charRow"><b>${esc(name)}</b> <button data-answer="yes" data-from="${esc(name)}">Sim</button><button data-answer="no" data-from="${esc(name)}">Não</button></div>`).join('');
  b.innerHTML = `<div style="display:flex;gap:4px;margin-bottom:6px"><input id="frName" maxlength="18" placeholder="Nome do personagem" style="flex:1"><button id="frAdd">Adicionar</button></div>` +
    (invites ? '<b>Convites de amizade</b>' + invites : '') + (L.length ? L.map((f) => `<div class="charRow inset" style="cursor:default;align-items:center"><span style="width:9px;height:9px;border-radius:50%;background:${f.on ? '#50e050' : '#555'};flex:none"></span><div style="flex:1"><b>${esc(f.name)}</b><br><span class="dim" style="font-size:10px">${f.on ? `nível ${f.lv} · ${esc(RV.VOCATIONS[f.voc] ? RV.VOCATIONS[f.voc].name : f.voc)} · ${esc(f.map)}` : 'offline'}</span></div>${f.on ? `<button data-pm="${esc(f.name)}">Mensagem</button>` : ''}<button data-ml="${esc(f.name)}">Carta</button><button data-rm="${esc(f.name)}" title="Remover">✕</button></div>`).join('')
      : '<div class="dim">Nenhum amigo ainda. Escreva o nome de um personagem e toque em Adicionar. Você recebe um aviso quando ele entrar no jogo.</div>');
  b.querySelectorAll('[data-answer]').forEach((el) => { el.onclick = () => S.net.send({ t: 'fAnswer', name: el.dataset.from, accept: el.dataset.answer === 'yes' }); });
  const add = () => { const n = b.querySelector('#frName').value.trim(); if (n) S.net.send({ t: 'fAdd', name: n }); };
  b.querySelector('#frAdd').onclick = add; b.querySelector('#frName').onkeydown = (e) => { e.stopPropagation(); if (e.key === 'Enter') add(); };
  b.querySelectorAll('[data-pm]').forEach((x) => (x.onclick = () => chatMode(true, `*${x.dataset.pm}* `)));
  b.querySelectorAll('[data-ml]').forEach((x) => (x.onclick = () => { S.mailTab = 'new'; S.mailTo = x.dataset.ml; S.mailSel = []; S.wins.mail = 1; S.topWin = 'mail'; soloWin('mail'); S.net.send({ t: 'mailList' }); renderSide(); }));
  b.querySelectorAll('[data-rm]').forEach((x) => (x.onclick = () => S.net.send({ t: 'fDel', name: x.dataset.rm })));
}
function renderMail(b) {
  if (!S.mailBox && !S._mlReq) { S._mlReq = 1; S.net.send({ t: 'mailList' }); }
  const tab = S.mailTab || 'box'; S.mailSel = S.mailSel || [];
  let h = `<div class="parts" style="margin-bottom:4px"><button data-mt="box" class="${tab === 'box' ? 'on' : ''}">Caixa${S.mailUnread ? ` (${S.mailUnread})` : ''}</button><button data-mt="new" class="${tab === 'new' ? 'on' : ''}">Escrever</button></div>`;
  if (tab === 'box') {
    const box = S.mailBox || [];
    h += box.length ? box.map((c) => `<div class="inset" style="padding:6px;margin-bottom:4px;${c.read ? 'opacity:.8' : 'border-color:#e0b850'}"><div style="display:flex;justify-content:space-between"><b>${c.read ? '' : '● '}${esc(c.from)}</b><span class="dim" style="font-size:10px">${new Date(c.at).toLocaleString()}</span></div>${c.txt ? `<div data-notr style="white-space:pre-wrap;margin:4px 0">${esc(c.txt)}</div>` : ''}${c.items.length || c.gold ? `<div style="display:flex;gap:3px;align-items:center;flex-wrap:wrap">${c.items.map((it) => `<canvas data-i="${esc(it.k)}" width="64" height="64" style="width:32px;height:32px" title="${esc(RV.itemName(it))}${it.n > 1 ? ' ×' + it.n : ''}"></canvas>`).join('')}${c.gold ? `<span style="color:#ffd040">${c.gold} moedas</span>` : ''}</div>` : ''}
      <div style="display:flex;gap:4px;margin-top:4px">${c.items.length || c.gold ? `<button data-tk="${c.id}">Pegar</button>` : c.read ? '' : `<button data-tk="${c.id}">Marcar como lida</button>`}<button data-rp="${esc(c.from)}">Responder</button>${c.items.length || c.gold ? '' : `<button data-dl="${c.id}">Apagar</button>`}</div></div>`).join('') : '<div class="dim">Sua caixa está vazia.</div>';
  } else {
    const bp = S.inv ? S.inv.bp : []; const fee = 10 + 5 * S.mailSel.length;
    h += `<div class="dim" style="font-size:10px;margin-bottom:4px">Funciona dentro das cidades. A carta chega mesmo se a pessoa estiver fora do jogo. Custo: 10 moedas + 5 por item (até ${RV.MAIL_ITEMS || 5} itens).</div>
      <label>Para <input id="mlTo" maxlength="18" value="${esc(S.mailTo || '')}"></label><textarea id="mlTxt" maxlength="500" rows="3" style="width:100%;margin:4px 0" placeholder="Mensagem">${esc(S.mailTxt || '')}</textarea>
      <label>Moedas <input id="mlGold" type="number" min="0" value="${S.mailGold || 0}" style="width:90px"></label>
      <div class="dim" style="margin:4px 0">Anexar: toque nos itens da mochila (${S.mailSel.length}/${RV.MAIL_ITEMS || 5})</div><div class="grid4 grid5" id="mlBp"></div>
      <button id="mlGo" style="margin-top:6px">Enviar (custo ${fee} moedas)</button>`;
    b.innerHTML = h;
    const g = b.querySelector('#mlBp'); bp.forEach((it, i) => { const d = document.createElement('div'); d.className = 'slot inset' + (S.mailSel.includes(i) ? ' sel' : ''); d.appendChild(itemEl(it.k, it.n, false, it.r)); itemTip(d, it, 'Clique: anexar ou tirar.'); d.onclick = () => { keep(); const j = S.mailSel.indexOf(i); if (j >= 0) S.mailSel.splice(j, 1); else if (S.mailSel.length < (RV.MAIL_ITEMS || 5)) S.mailSel.push(i); renderSide(); }; g.appendChild(d); });
    const keep = () => { S.mailTo = b.querySelector('#mlTo').value; S.mailTxt = b.querySelector('#mlTxt').value; S.mailGold = +b.querySelector('#mlGold').value || 0; };
    ['mlTo', 'mlTxt', 'mlGold'].forEach((id) => { const el = b.querySelector('#' + id); el.onkeydown = (e) => e.stopPropagation(); el.oninput = keep; });
    b.querySelector('#mlGo').onclick = () => { keep(); S.net.send({ t: 'mailSend', to: S.mailTo, txt: S.mailTxt, gold: S.mailGold, items: S.mailSel }); S.mailSel = []; S.mailTxt = ''; S.mailGold = 0; setTimeout(() => { S.mailTab = 'box'; renderSide(); }, 400); };
  }
  if (tab === 'box') b.innerHTML = h;
  b.querySelectorAll('[data-mt]').forEach((x) => (x.onclick = () => { S.mailTab = x.dataset.mt; renderSide(); }));
  b.querySelectorAll('[data-i]').forEach((c) => SP.drawIcon(c.getContext('2d'), c.dataset.i));
  b.querySelectorAll('[data-tk]').forEach((x) => (x.onclick = () => S.net.send({ t: 'mailTake', id: +x.dataset.tk })));
  b.querySelectorAll('[data-dl]').forEach((x) => (x.onclick = () => S.net.send({ t: 'mailDel', id: +x.dataset.dl })));
  b.querySelectorAll('[data-rp]').forEach((x) => (x.onclick = () => { S.mailTab = 'new'; S.mailTo = x.dataset.rp; renderSide(); }));
}
function renderMarket(b) {
  const M = S.market || { offers: [] }; const tab = S.mkTab || 'buy'; const q = (S.mkQ || '').toLowerCase();
  let h = `<div class="parts" style="margin-bottom:4px"><button data-t="buy" class="${tab === 'buy' ? 'on' : ''}">Comprar</button><button data-t="sell" class="${tab === 'sell' ? 'on' : ''}">Vender</button><button data-t="mine" class="${tab === 'mine' ? 'on' : ''}">Minhas ofertas</button></div><div class="dim" style="font-size:10px;margin-bottom:4px">Funciona dentro das cidades. Anunciar custa 2% do preço. Se você estiver fora quando venderem, o ouro chega quando você entrar.</div>`;
  if (tab === 'sell') {
    h += `<div class="dim">Escolha um item da mochila e o preço de cada lote:</div><div class="grid4 grid5" id="mkBp" style="margin:4px 0"></div><div class="row" style="display:flex;gap:4px;align-items:center"><span id="mkSel" class="dim">Nenhum item escolhido</span></div><div style="display:flex;gap:4px;margin-top:4px"><input id="mkN" type="number" min="1" value="1" style="width:60px" title="Quantidade"><input id="mkP" type="number" min="1" placeholder="Preço total" style="width:110px"><button id="mkGo">Anunciar</button></div>`;
  } else {
    const list = M.offers.filter((o) => (tab === 'mine' ? o.seller === M.mine : true) && (!q || RV.itemName(o.item).toLowerCase().includes(q))).sort((a, c) => (tab === 'mine' ? c.at - a.at : a.price / a.item.n - c.price / c.item.n));
    h += `<input id="mkQ" placeholder="Procurar item..." value="${esc(S.mkQ || '')}" style="width:100%;margin-bottom:4px">` + (list.length ? list.slice(0, 150).map((o) => `<div class="charRow inset" style="cursor:default"><canvas data-i="${o.item.k}" width="64" height="64" style="width:32px;height:32px"></canvas><div style="flex:1"><b>${o.item.n > 1 ? o.item.n + '× ' : ''}${iname(o.item.k, o.item.r)}</b><br><span class="dim" style="font-size:10px">${esc(o.seller)} · ${o.price} moedas</span></div><button data-b="${o.id}">${o.seller === M.mine ? 'Retirar' : 'Comprar'}</button></div>`).join('') : '<div class="dim">Nenhuma oferta.</div>');
  }
  b.innerHTML = h; b.querySelectorAll('[data-t]').forEach((x) => (x.onclick = () => { S.mkTab = x.dataset.t; renderMarket(b); }));
  b.querySelectorAll('[data-i]').forEach((c) => SP.drawIcon(c.getContext('2d'), c.dataset.i));
  b.querySelectorAll('[data-b]').forEach((x) => { const o = M.offers.find((y) => y.id === +x.dataset.b); if (o) itemTip(x.closest('.charRow'), o.item); });
  b.querySelectorAll('[data-b]').forEach((x) => (x.onclick = () => { const o = (S.market.offers || []).find((y) => y.id === +x.dataset.b); if (o && o.seller === S.market.mine) return S.net.send({ t: 'mkCancel', id: o.id }); showModal('Comprar', `<p>Comprar ${o.item.n > 1 ? o.item.n + '× ' : ''}<b>${iname(o.item.k, o.item.r)}</b> de ${esc(o.seller)} por <b>${o.price}</b> moedas?</p>${itemHtml(o.item)}`, [['Comprar', () => { closeModal(); S.net.send({ t: 'mkBuy', id: o.id }); }], ['Cancelar', closeModal]]); }));
  const qi = b.querySelector('#mkQ'); if (qi) qi.oninput = () => { S.mkQ = qi.value; const pos = qi.selectionStart; renderMarket(b); const n = b.querySelector('#mkQ'); n.focus(); n.setSelectionRange(pos, pos); };
  const g = b.querySelector('#mkBp'); if (g) { (S.inv ? S.inv.bp : []).forEach((it, i) => { const d = document.createElement('div'); d.className = 'slot inset' + (S.mkPick === i ? ' sel' : ''); d.appendChild(itemEl(it.k, it.n, false, it.r)); itemTip(d, it, 'Clique: escolher.'); d.onclick = () => { S.mkPick = i; renderMarket(b); }; g.appendChild(d); });
    const it = S.inv && S.inv.bp[S.mkPick]; if (it) { b.querySelector('#mkSel').innerHTML = `Vendendo: <b>${iname(it.k, it.r)}</b> (tem ${it.n})`; b.querySelector('#mkN').max = it.n; b.querySelector('#mkN').value = it.n; }
    b.querySelector('#mkGo').onclick = () => { const i = S.mkPick; if (i == null || !S.inv.bp[i]) return status('Escolha um item.'); S.net.send({ t: 'mkSell', i, n: +b.querySelector('#mkN').value, price: +b.querySelector('#mkP').value }); S.mkPick = null; S.mkTab = 'mine'; }; }
}
function renderGuild(b) {
  const g = S.guild; if (!g) { b.innerHTML = `<div class="dim">Você não está numa guilda. Fundar uma custa 10.000 moedas; para entrar numa, peça um convite ao líder.</div><div style="display:flex;gap:4px;margin-top:6px"><input id="gN" placeholder="Nome da guilda" style="flex:1"><input id="gT" placeholder="Sigla" maxlength="4" style="width:60px"><button id="gC">Fundar</button></div>`;
    b.querySelector('#gC').onclick = () => S.net.send({ t: 'gCreate', name: b.querySelector('#gN').value, tag: b.querySelector('#gT').value }); return; }
  const R = ['Membro', 'Vice-líder', 'Líder']; const lead = g.rank === 2, mgr = g.rank >= 1;
  b.innerHTML = `<div><b>${esc(g.name)}</b> [${esc(g.tag)}] · você é ${R[g.rank]}</div><div class="dim" style="font-size:10px">Fale com a guilda na aba Guilda do chat.</div>
    <div style="margin-top:6px"><b>Membros</b></div>${g.members.sort((a, c) => c.r - a.r).map((m) => `<div style="display:flex;gap:4px;align-items:center;font-size:11px"><span style="flex:1;color:${m.on ? '#80e080' : '#a09080'}">${esc(m.n)} · ${R[m.r]}</span>${lead && m.n !== S.name ? `<button data-pr="${esc(m.n)}" data-r="${m.r === 1 ? 0 : 1}">${m.r === 1 ? 'Rebaixar' : 'Promover'}</button>` : ''}${mgr && m.r < g.rank ? `<button data-k="${esc(m.n)}">Remover</button>` : ''}</div>`).join('')}
    ${mgr ? `<div style="display:flex;gap:4px;margin-top:6px"><input id="gI" placeholder="Nome do jogador online" style="flex:1"><button id="gIb">Convidar</button></div>` : ''}
    <div style="margin-top:8px"><b>Guerras</b> <span class="dim" style="font-size:10px">(durante a guerra, as duas guildas lutam sem ganhar marca)</span></div>${(g.wars || []).map((w) => `<div style="font-size:11px">${esc(w.vs)}: ${w.on ? `<b>${w.us} × ${w.them}</b> · termina ${new Date(w.ends).toLocaleString()}` : w.pending ? `convite recebido ${lead ? `<button data-wa="${w.id}">Aceitar guerra</button>` : ''}` : 'aguardando resposta'}</div>`).join('') || '<div class="dim">Nenhuma.</div>'}
    ${lead ? `<div style="display:flex;gap:4px;margin-top:4px"><input id="gW" placeholder="Sigla da guilda rival" maxlength="4" style="width:150px"><button id="gWb">Declarar guerra</button></div>` : ''}
    <div style="margin-top:8px"><button id="gL">Sair da guilda</button></div>`;
  const q = (s) => b.querySelector(s); if (q('#gIb')) q('#gIb').onclick = () => S.net.send({ t: 'gInvite', name: q('#gI').value }); if (q('#gWb')) q('#gWb').onclick = () => S.net.send({ t: 'gWar', tag: q('#gW').value });
  q('#gL').onclick = () => showModal('Sair da guilda', '<p>Tem certeza?</p>', [['Sair', () => { closeModal(); S.net.send({ t: 'gLeave' }); }], ['Cancelar', closeModal]]);
  b.querySelectorAll('[data-k]').forEach((x) => (x.onclick = () => S.net.send({ t: 'gKick', name: x.dataset.k }))); b.querySelectorAll('[data-pr]').forEach((x) => (x.onclick = () => S.net.send({ t: 'gRank', name: x.dataset.pr, rank: +x.dataset.r })));
  b.querySelectorAll('[data-wa]').forEach((x) => (x.onclick = () => S.net.send({ t: 'gWarAccept', id: +x.dataset.wa })));
}
function renderAch(b) {
  const A = S.ach || { got: {}, mounts: [], craft: {} }; const got = A.got || {}; const tab = S.achTab === 'of' ? 'of' : 'ach';
  let h = `<div class="parts" style="margin-bottom:4px"><button data-t="ach" class="${tab === 'ach' ? 'on' : ''}">Conquistas</button><button data-t="of" class="${tab === 'of' ? 'on' : ''}">Ofícios</button></div>`;
  if (tab === 'ach') { const n = Object.keys(got).length; h += `<div class="dim" style="margin-bottom:4px">${n} de ${RV.ACHIEVEMENTS.length} conquistas. Título: <select id="tSel"><option value="">(nenhum)</option>${RV.ACHIEVEMENTS.filter((a) => got[a.id]).map((a) => `<option ${A.title === a.titulo ? 'selected' : ''}>${esc(a.titulo)}</option>`).join('')}</select></div>`
    + RV.ACHIEVEMENTS.map((a) => `<div style="font-size:11px;padding:2px 0;color:${got[a.id] ? '#e0d0a0' : '#7a6e5a'}">${got[a.id] ? '★' : '☆'} <b>${esc(a.nome)}</b> · ${esc(a.desc)} <span class="dim">(título: ${esc(a.titulo)})</span></div>`).join(''); }
  else { const C = A.craft || {}; h += [['mine', 'Mineração', 'Picareta em pedras, estalagmites e cristais fora das cidades.'], ['fish', 'Pesca', 'Vara de Pesca na água (lagos, rios e mar).'], ['forge', 'Forja', 'Na bigorna perto da praça de cada cidade.']].map(([k, n, d]) => `<div style="margin:4px 0"><b>${n}</b>: nível ${(C[k] || {}).lv || 1} <span class="dim">(${(C[k] || {}).xp || 0} de experiência)</span><br><span class="dim" style="font-size:10px">${d}</span></div>`).join(''); }
  b.innerHTML = h; b.querySelectorAll('[data-t]').forEach((x) => (x.onclick = () => { S.achTab = x.dataset.t; renderAch(b); }));
  const sel = b.querySelector('#tSel'); if (sel) sel.onchange = () => { S.net.send({ t: 'title', v: sel.value }); setTimeout(() => S.net.send({ t: 'achList' }), 300); };
}
// Bestiário: criaturas derrotadas, com família, nível e características
function renderBestiary(b) {
  const all = Object.keys(RV.MONSTERS); const got = S.bestiary || {}; const seen = all.filter((k) => got[k]);
  const q = (S.bestQ || '').toLowerCase(), aba = S.bestAba || 'lista', total = RV.pontosDeEstudo(got), livres = total - RV.marcasPagas(S.marcasOk), prontas = seen.filter((k) => RV.estudo(k, got[k]) === 3);
  const L0 = `<div class="filtros"><button data-ba="lista" class="${aba === 'lista' ? 'on' : ''}">Criaturas</button><button data-ba="marcas" class="${aba === 'marcas' ? 'on' : ''}">Marcas de Caçador</button></div><div class="dim" style="margin-bottom:4px"><span>${seen.length} de ${all.length} criaturas registradas.</span> <span>Estudos completos:</span> ${prontas.length} · <span>Pontos de estudo livres:</span> <b style="color:#ffd860">${livres}</b></div>`;
  const abas = () => b.querySelectorAll('[data-ba]').forEach((x) => (x.onclick = () => { S.bestAba = x.dataset.ba; renderBestiary(b); }));
  if (aba === 'marcas') {
    const comuns = prontas.filter((k) => !RV.MONSTERS[k].boss).sort((x, y) => RV.tr(RV.MONSTERS[x].name).localeCompare(RV.tr(RV.MONSTERS[y].name)));
    b.innerHTML = L0 + '<div class="dim" style="margin-bottom:4px">Complete o estudo de uma criatura (500 derrotas, ou 15 se for chefe) para ganhar pontos. Cada marca aprendida age contra uma criatura comum já estudada.</div>' + Object.entries(RV.MARCAS).map(([id, m]) => {
      const tem = (S.marcasOk || []).includes(id), k = (S.marcas || {})[id];
      return `<div class="evc"><b style="color:${m.cor}">◆ ${esc(m.nome)}</b> <span class="dim">${tem ? '' : `${m.custo} pontos`}</span><br><span class="dim">${esc(m.d)}</span><br>${tem ? `<select data-mk="${id}"><option value="">Sem criatura</option>${comuns.map((c) => `<option value="${c}" ${c === k ? 'selected' : ''}>${esc(RV.tr(RV.MONSTERS[c].name))}</option>`).join('')}</select>` : `<button data-ap="${id}" ${livres < m.custo ? 'disabled' : ''}>Aprender</button>`}</div>`; }).join('');
    abas(); b.querySelectorAll('[data-ap]').forEach((x) => (x.onclick = () => S.net.send({ t: 'marca', id: x.dataset.ap }))); b.querySelectorAll('[data-mk]').forEach((x) => (x.onchange = () => S.net.send({ t: 'marca', id: x.dataset.mk, k: x.value }))); return;
  }
  b.innerHTML = L0 + `<input id="bestQ" placeholder="Procurar..." value="${esc(S.bestQ || '')}" style="width:100%;margin-bottom:4px"><div class="bestL"></div>`; abas();
  const L = b.querySelector('.bestL'); const list = seen.filter((k) => !q || RV.tr(RV.MONSTERS[k].name).toLowerCase().includes(q)).sort((x, y) => RV.nivelCriatura(x) - RV.nivelCriatura(y));
  if (!list.length) L.innerHTML = '<div class="dim">Nenhuma ainda. Derrote criaturas para registrá-las aqui.</div>';
  for (const k of list.slice(0, 120)) { const md = RV.MONSTERS[k], n = got[k], e = RV.estudo(k, n), al = RV.ESTUDO[md.boss ? 'chefe' : 'comum'], fim = al[Math.min(2, e)]; const d = document.createElement('div'); d.className = 'charRow inset'; d.style.cursor = 'default';
    const im = SP.creature('m:' + k, 2, 0), marca = Object.entries(S.marcas || {}).find(([, c]) => c === k);
    const saque = e >= 1 ? (md.loot || []).filter((x) => x[0] !== '$' && RV.ITEMS[x[0]]).map((x) => RV.tr(RV.ITEMS[x[0]].name)).join(', ') : '', fraco = e >= 2 ? Object.entries(md.res || {}).map(([el, v]) => `${RV.tr({ fire: 'fogo', ice: 'gelo', energy: 'energia', earth: 'terra', holy: 'sagrado', death: 'morte', poison: 'veneno', phys: 'golpes' }[el] || el)} ${v > 0 ? '−' : '+'}${Math.round(Math.abs(v) * 100)}%`).join(', ') : '';
    d.innerHTML = `<canvas width="${im.width}" height="${im.height}"></canvas><div style="flex:1"><b>${esc(RV.tr(md.name))}</b>${md.boss ? ' <span style="color:#ff8040">chefe</span>' : ''} <span class="dim">nível ${RV.nivelCriatura(k)}</span> <span style="color:#ffd860">${'★'.repeat(e)}</span><span class="dim">${'☆'.repeat(3 - e)}</span>${marca ? ` <span style="color:${RV.MARCAS[marca[0]].cor}">◆</span>` : ''}<div class="evbar"><i style="width:${Math.min(100, (100 * n) / fim)}%"></i></div><small class="dim">${n}/${fim}${e < 3 ? ` · <span>estudo completo:</span> +${RV.estudoPontos(k)}` : ''}</small><br><span class="dim" style="font-size:10px">${esc(md.desc || `Vida ${md.hp} · experiência ${md.xp}`)}</span>${saque ? `<br><small><span class="dim">Deixa:</span> ${esc(saque)}</small>` : ''}${fraco ? `<br><small><span class="dim">Dano que recebe:</span> ${esc(fraco)}</small>` : ''}</div>`; d.querySelector('canvas').getContext('2d').drawImage(im, 0, 0); L.appendChild(d); }
  const inp = b.querySelector('#bestQ'); inp.oninput = () => { S.bestQ = inp.value; const pos = inp.selectionStart; renderBestiary(b); const ni = b.querySelector('#bestQ'); ni.focus(); ni.setSelectionRange(pos, pos); };
}
const ATLAS_KIND = { town: 'Cidade', outdoor: 'Região', cave: 'Caverna', dungeon: 'Masmorra', arena: 'Arena', throne: 'Covil final' };
const PVP_TXT = { safe: '<span style="color:#60e060">Segura</span>', normal: '<span style="color:#e0c060">PvP com Marcas</span>', open: '<span style="color:#ff6040">PvP aberto</span>', arena: '<span style="color:#80a0ff">Arena</span>' };
function mapThumb(i) {
  const d = RV.MAPS[i];
  const m = S.maps[i] || gmap(i);
  if (S.st?.explored?.[d.id]) return m._mini ||= miniOf(m);
  if (m._exp) return m._exp;
  S.mapFog ||= {};
  const key = S.name + '_' + d.id;
  if (S.mapFog[key]) return S.mapFog[key];
  const canvas = S.mapFog[key] = SP.mkCanvas(m.w, m.h);
  const saved = store.get('exp_' + key, null) || store.get('exp_' + d.id, null);
  if (saved) {
    const img = new Image();
    img.onload = () => {
      canvas.getContext('2d').drawImage(img, 0, 0);
      if ($('mapBig')) { delete $('mapBig').dataset.pins; drawMapOverview(); }
      if (S.wins.atlas && !$('mapBig')) renderSide();
    };
    img.src = saved;
  }
  return canvas;
}
// ------------------------------------------------------------------ guias (1.76): mudança de classe e pedras
const pct = (v) => (v >= 1 ? 'sempre' : (v * 100 >= 10 ? Math.round(v * 100) : (v * 100).toFixed(1).replace('.', ',')) + '%');
function openGuia(tab) { S.guia = tab; S.wins.guias = 1; S.topWin = 'guias'; soloWin('guias'); renderSide(); if (IS_MOBILE && !floatingPanel('guias')) { $('right').classList.add('open'); setTimeout(() => document.querySelector('.win[data-id="guias"]')?.scrollIntoView({ block: 'start' }), 60); } }
function goMap(i) { S.dest = i; S.opts.tracker = 1; store.set('opts', S.opts); setTrack('dest'); toggleTravel(true); if (IS_MOBILE) $('right').classList.remove('open'); }
const goBtn = (map, label = 'Ir') => (map === S.mapIdx ? '<span class="ok">Você está aqui</span>' : `<button data-goto="${map}">${label}</button>`);
// de onde vem um material: até três criaturas que o herói já pode caçar
function fontesHtml(k, max = 3) {
  const lv = S.st.lv, best = RV.bestSource(k, lv); if (!best) return ''; const vistos = new Set(), all = RV.sourcesOf(k).filter((s) => !s.boss && s.lvl <= lv).sort((a, b) => b.ch * b.n - a.ch * a.n);
  return [best, ...all].filter((s) => !vistos.has(s.m) && vistos.add(s.m)).slice(0, max).map((s) => `<div class="evl"><span>${esc(RV.tr(s.name))} <span class="dim">${pct(s.ch)}${s.n > 1 ? `, até ${s.n}` : ''} · ${esc(RV.tr(RV.MAPS[s.map].name))} (nível ${s.lvl}+)</span></span>${goBtn(s.map, 'Ir caçar')}</div>`).join('');
}
function renderGuias(b) {
  if (!S.st || !S.inv) return; const tab = S.guia || 'classe';
  b.innerHTML = `<div class="parts"><button data-gt="classe" class="${tab === 'classe' ? 'on' : ''}">Mudança de classe</button><button data-gt="pedras" class="${tab === 'pedras' ? 'on' : ''}">Pedras e minerais</button></div>` + (tab === 'classe' ? guiaClasse() : guiaPedras());
  b.querySelectorAll('[data-gt]').forEach((x) => (x.onclick = () => { S.guia = x.dataset.gt; renderSide(); }));
  b.querySelectorAll('[data-goto]').forEach((x) => (x.onclick = () => goMap(+x.dataset.goto)));
  b.querySelectorAll('[data-pa]').forEach((x) => (x.onclick = () => promo(x.dataset.pa)));
  b.querySelectorAll('[data-fg]').forEach((x) => (x.onclick = () => { S.fgTab = 'up'; S.net.send({ t: 'forgeOpen' }); }));
  b.querySelectorAll('[data-i]').forEach((x) => SP.drawIcon(x.getContext('2d'), x.dataset.i));
}
// a forja e o guia dependem de onde o herói está: redesenha quando ele chega ou sai
setInterval(() => { if (!S.st || !S.map || !(S.wins.forge || S.wins.guias)) return; const k = [pertoDaBigorna(), S.map.isPZ(S.me.x, S.me.y), S.mapIdx, S.st.promotion, S.st.lv].join(); if (S._ondeForja !== undefined && S._ondeForja !== k) renderSide(); S._ondeForja = k; }, 500);
function promo(action) { S.net.send({ t: 'promotion', action }); if (action === 'start') { S.opts.tracker = 1; store.set('opts', S.opts); setTrack('promo'); } }
const icone = (k) => `<canvas data-i="${esc(k)}" width="64" height="64" style="width:28px;height:28px;flex:none"></canvas>`;
function guiaClasse() {
  const path = RV.PROMOTIONS[S.voc]; if (!path) return ''; const lv = S.st.lv, est = S.st.promotion, feito = est === 'done', ativo = est === 'active', vila = RV.MAP_INDEX.vila_brasa, tem = path.items.every(([k, n]) => countItem(k) >= n), naVila = S.mapIdx === vila && S.map.isPZ(S.me.x, S.me.y);
  const passo = (ok, n, t, corpo = '') => `<div class="evq ${ok ? 'ok' : ''}"><b>${ok ? '✔' : n + '.'} ${t}</b>${corpo ? `<div>${corpo}</div>` : ''}</div>`;
  return `<div class="evc"><b>${esc(RV.VOCATIONS[S.voc].name)}</b> → <b style="color:#ffd36a">${esc(path.title)}</b><br><span class="dim">Você ganha +5 de ${esc(RV.ATTRS[path.attr].name)} e o título aparece sobre o seu nome. Nível, itens e magias continuam os mesmos.</span></div>`
    + (feito ? '<div class="evc"><span class="ok">Você já concluiu a mudança de classe.</span></div>' : '')
    + `<div class="evc">` + passo(feito || lv >= 30, 1, 'Chegue ao nível 30', feito || lv >= 30 ? '' : `<span class="dim">Seu nível: ${lv}</span>`)
    + passo(feito || ativo, 2, 'Aceite a missão', feito || ativo ? '' : lv >= 30 ? '<button data-pa="start" class="go">Aceitar agora</button>' : '<span class="dim">O botão aparece aqui no nível 30.</span>')
    + passo(feito || tem, 3, 'Junte os materiais na mochila', feito ? '' : path.items.map(([k, n]) => `<div style="display:flex;gap:6px;align-items:center;margin-top:4px">${icone(k)}<span><b class="${countItem(k) >= n ? 'ok' : ''}">${Math.min(n, countItem(k))}/${n}</b> <span>${esc(RV.tr(RV.ITEMS[k].name))}</span></span></div>${countItem(k) >= n ? '' : fontesHtml(k)}`).join('') + '<span class="dim">O que está no baú não conta: pegue antes de entregar.</span>')
    + passo(feito || (ativo && tem && naVila), 4, 'Volte à praça da Vila de Brasa', feito || naVila ? '' : goBtn(vila, 'Ir para a Vila'))
    + passo(feito, 5, 'Entregue os materiais', feito ? '' : `<button data-pa="finish" class="go" ${ativo && tem && naVila ? '' : 'disabled'}>Entregar e mudar de classe</button>${ativo ? ' <button data-pa="cancel">Cancelar missão</button>' : ''}`) + '</div>';
}
function guiaPedras() {
  const lv = S.st.lv, mine = ((S.st.craft || {}).mine || {}).lv || 1, nome = (id) => esc(RV.tr(RV.MAPS[RV.MAP_INDEX[id]].name));
  const linha = (k, corpo) => `<div class="evq" style="display:flex;gap:6px">${icone(k)}<div style="flex:1"><b>${esc(RV.tr(RV.ITEMS[k].name))}</b> <span class="dim">você tem ${countItem(k)}</span>${corpo}</div></div>`;
  let h = `<div class="evc"><b>Pedra de aprimorar</b><br><span class="dim">É a única pedra que melhora equipamento na bigorna, de +1 a +${RV.UP_MAX}.</span>` + linha('fragmento_abissal', `${lv >= 50 ? fontesHtml('fragmento_abissal') : '<div class="dim">Começa a cair em regiões de nível 50 ou mais.</div>'}<div class="dim">Criaturas de regiões de nível 50 ou mais soltam pouco: de 0,3% a 1%. Do andar 20 do Abismo (nível ${RV.MAP_LEVEL.abismo_20}) em diante, de 2% a 8%.</div><div class="dim">Chefes: metade das vezes antes do andar 20; dali em diante, sempre.</div><div class="dim">A partir do nível 80, também em: missões do dia, Fenda das Cinzas (do 3º andar em diante) e missões em grupo do Pacto.</div><div class="dim">Mercador das Brumas: 10 por visita, a cada 2 horas.</div>`) + '</div>';
  let soma = 0; const eq = S.inv.eq.rhand, base = { k: eq && RV.canRarity(eq.k) ? eq.k : 'espada_curta', r: 0 };
  h += `<div class="evc"><b>Custo de cada nível</b> <span class="dim">moedas para: ${esc(RV.itemName(base))}</span><table class="gtab"><tr><th>Nível</th><th>Pedras</th><th>Total</th><th>Moedas</th><th>Chance</th></tr>${[...Array(RV.UP_MAX)].map((_, u) => { const x = RV.upCost({ k: base.k, r: u * 10 }); soma += x.frag; return `<tr><td>+${u + 1}</td><td>${x.frag}</td><td>${soma}</td><td>${x.gold.toLocaleString('pt-BR')}</td><td>${Math.round(x.chance * 100)}%</td></tr>`; }).join('')}</table><span class="dim">Falhar gasta o material, mas o item nunca quebra nem perde nível.</span><br><button data-fg="1">Abrir a forja</button></div>`;
  h += `<div class="evc"><b>Minérios</b> <span class="dim">sua Mineração: ${mine}</span><br><span class="dim">Leve uma Picareta na mochila e toque em pedras, estalagmites e cristais. Três minérios iguais viram uma barra na bigorna.</span>` + RV.ORES.map((o) => { const need = Math.max(1, Math.ceil(o.need / 3)), ok = mine >= need, usos = RV.RECIPES.filter((x) => x.need.some(([k]) => k === 'barra_' + (o.k === 'minerio' ? 'ferro' : o.k.slice(8)))).length;
    return linha(o.k, `<div class="${ok ? 'ok' : 'dim'}">${ok ? 'Sai em qualquer pedra fora das cidades.' : `Com Mineração ${need}, sai em qualquer pedra. Antes disso, só nestas regiões:`}</div>` + RV.ORE_MAPS[o.k].map((id) => `<div class="evl"><span class="dim">${nome(id)} (nível ${RV.MAP_LEVEL[id]}+)</span>${lv >= RV.MAP_LEVEL[id] ? goBtn(RV.MAP_INDEX[id]) : ''}</div>`).join('') + (o.k === 'minerio' ? fontesHtml(o.k, 2) : '') + `<div class="dim">Usado em ${usos} receitas da forja.</div>`); }).join('') + '</div>';
  h += `<div class="evc"><b>Pérola</b>` + linha('perola', `${fontesHtml('perola', 2)}<div class="dim">Também vem da pesca, com Pesca 16 ou mais. Usada em varinhas, cetros e mantos.</div>`) + '</div>';
  return h;
}

// ------------------------------------------------------------------ eventos (1.72)
const relogio = (s) => (s >= 3600 ? `${Math.floor(s / 3600)} h ${String(Math.floor((s % 3600) / 60)).padStart(2, '0')} min` : `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`);
let bannerQ = [], bannerT = 0;
function eventBanner(m) { // o anúncio da administração passa à frente e nunca é descartado
  if (m.adm) { let i = Math.min(1, bannerQ.length); while (bannerQ[i] && bannerQ[i].adm) i++; bannerQ.splice(i, 0, m); } else bannerQ.push(m);
  if (bannerQ.length > 4) { const i = bannerQ.findIndex((x, n) => n > 0 && !x.adm); if (i > 0) bannerQ.splice(i, 1); } if (!bannerT) nextBanner();
}
function nextBanner() {
  const m = bannerQ[0], el = $('evBanner'); if (!m) { bannerT = 0; el.classList.remove('on'); return; }
  el.innerHTML = `<b>${esc(RV.tr(m.title))}</b><span>${esc(RV.tr(m.text))}</span>`; el.classList.toggle('adm', !!m.adm); el.classList.add('on'); const ir = !m.adm && /Fenda|grupo|diária/.test(m.title); el.onclick = () => { clearTimeout(bannerT); bannerQ.shift(); nextBanner(); if (ir && !S.wins.events && !RV.MAPS[S.mapIdx]?.evento) $('evBtn').click(); };
  bannerT = setTimeout(() => { bannerQ.shift(); nextBanner(); }, Math.max(3500, 1500 + m.text.length * 55));
}
function eventHud(m) { const el = $('evHud'); if (!m.title) { el.classList.remove('on'); document.body.classList.remove('emEvento'); return; } el.innerHTML = `<b>${esc(RV.tr(m.title))}</b> <span>${esc(RV.tr(m.sub || ''))}</span> <i>${relogio(m.left)}</i>`; el.classList.add('on'); document.body.classList.add('emEvento'); }
// 1.80: o conjunto divino da vocação, com o que já é seu
function showDivino() {
  const ks = RV.DIVINOS[S.voc], set = RV.QUEST_SETS['divino_' + S.voc], meu = new Set([...S.inv.bp, ...Object.values(S.inv.eq)].filter(Boolean).map((i) => i.k));
  showModal(set.name, ks.map((k) => `<div class="charRow inset" style="cursor:default"><canvas data-i="${k}" width="64" height="64" style="width:40px;height:40px"></canvas><div style="flex:1"><b class="divino">${esc(RV.tr(RV.ITEMS[k].name))}</b>${meu.has(k) ? ' <span class="ok">com você</span>' : ''}<br><span class="dim">${itemStats({ k, n: 1 }).map(([l, v]) => `${RV.tr(l)} ${v}`).join(' · ')}</span></div></div>`).join('')
    + `<p><span>Com 3 peças:</span> +${set.hp} <span>vida</span>, +${set.mp} <span>mana</span>. <span>Com 5 peças:</span> +${set.hp * 2} <span>vida</span>, +${set.mp * 2} <span>mana</span>.</p><p class="dim">A raridade depende da força do Fenrir vencido: Rara até o nível 139, Épica do 140 ao 199 e Lendária no 200. As peças são só suas: não caem na morte e não podem ser vendidas nem trocadas.</p>`, [['Fechar', closeModal]]);
  document.querySelectorAll('#mBody [data-i]').forEach((c) => SP.drawIcon(c.getContext('2d'), c.dataset.i));
}
function renderEvents(b) {
  const e = S.ev; if (!e) { b.innerHTML = '<span class="dim">Carregando...</span>'; return; }
  const gone = Math.floor((Date.now() - S.evAt) / 1000), t = (s) => `<span data-t="${s}">${relogio(Math.max(0, s - gone))}</span>`; const tr = RV.tr, f = e.fenda, g = e.pacto, lv = S.st ? S.st.lv : 1;
  const premio = (r) => [`${r.xp.toLocaleString('pt-BR')} XP`, `${r.gold.toLocaleString('pt-BR')} ${tr('moedas')}`, r.frag ? `${r.frag} ${tr('fragmento(s)')}` : ''].filter(Boolean).join(' · ');
  let h = e.aqui ? '<div class="evc"><b>Você está num evento</b><br><button data-ev="sair">Sair e voltar</button></div>' : '';
  h += `<div class="evc"><b>Presas do dia</b> <span class="dim">+50% de experiência e saque</span>` + RV.presasDoDia(Date.now() + (S.timeOff || 0)).map((k) => { const ms = RV.mapasDaCriatura(k), d = ms.find((x) => S.st && (S.st.explored || {})[x.id]) || ms[0]; return `<div class="evl"><canvas width="40" height="40" data-presa="${k}"></canvas><span style="flex:1"><b>${esc(tr(RV.MONSTERS[k].name))}</b> <span class="dim">nível ${RV.nivelCriatura(k)}</span><br><small class="dim">${esc(tr(d.name))}</small></span><button data-goto="${RV.MAP_INDEX[d.id]}">Ir até lá</button></div>`; }).join('') + '</div>';
  h += `<div class="evc"><b>Fenda das Cinzas</b> <span class="dim">${f.nome ? esc(tr(f.nome)) : `nível ${f.min}+`}</span><br><span class="dim">Cinco andares contra o tempo. Sozinho ou com amigos. Cair não custa nada.</span><br>${f.open ? `<span class="ok">Aberta! Fecha em ${t(f.open)}</span>` : `<span>Abre em</span> ${t(f.next)}`} · <span>Entradas hoje:</span> ${f.usos}/${f.max}<br>${!e.aqui && f.nome && (f.volta || f.open) ? `<button data-ev="fenda" class="go">${f.volta ? 'Voltar para a Fenda' : 'Entrar na Fenda'}</button>` : ''}</div>`;
  h += `<div class="evc"><b>Missões em grupo</b> <span class="dim">2 ou mais heróis</span><br><span class="dim">Três ondas, uma prova em dupla e um chefe.</span><br>${g.grupo ? `<span>Heróis no seu grupo:</span> ${g.grupo}` : '<span class="no">Você não está num grupo.</span>'} · <span>Entradas hoje:</span> ${g.usos}/${g.max}` + g.lista.map((q) => `<div class="evl"><span>${esc(tr(q.nome))} <span class="dim">nível ${q.min}+</span><br><small class="dim">${esc(tr(q.desc))}</small></span>${e.aqui ? '' : `<button data-ev="pacto" data-id="${q.id}" class="${q.aberta ? 'go' : ''}" ${lv < q.min || g.grupo < 2 || (!q.aberta && !g.lider) ? 'disabled' : ''}>${q.aberta ? 'Entrar' : 'Abrir'}</button>`}</div>`).join('') + (g.grupo >= 2 && !g.lider ? '<span class="dim">O líder do grupo abre a missão.</span>' : '') + '</div>';
  const w = e.fenrir; if (w) { const forte = lv >= w.solo, pode = w.aberta || (w.convites > 0 && (g.grupo >= 2 ? g.lider && lv >= w.min : forte));
    h += `<div class="evc fen"><canvas width="96" height="96" data-fen></canvas><b>O Covil de Fenrir</b> <span class="dim">sozinho ou em grupo</span><br><span class="dim">Único lugar que entrega o conjunto divino. Em grupo, todos com nível ${w.min}; sozinho, nível ${w.solo}.</span><br><span>Convites:</span> <span class="${w.convites ? 'ok' : 'no'}">${w.convites}</span> · <span>Peças divinas:</span> ${w.pecas}/5<br><span class="dim">${w.convites && !w.missao ? 'Convite pronto. A luta gasta um.' : w.missao === 1 ? 'Missão A Corrente Partida em andamento.' : w.missao === 2 ? 'Missão de hoje feita. Forje o convite na bigorna.' : 'Pegue a missão A Corrente Partida com Borin e forje o convite na bigorna.'}</span><br>${e.aqui ? '' : `<button data-ev="fenrir" class="${pode ? 'go' : ''}" ${pode ? '' : 'disabled'}>${w.aberta ? 'Entrar no covil' : 'Usar o convite'}</button>`} ${lv >= w.min && !w.missao ? goBtn(RV.MAP_INDEX.vila_brasa, 'Ir até Borin') : ''} <button data-divino>Ver o conjunto</button></div>`; }
  const m = e.merc; h += `<div class="evc"><b>Mercador das Brumas</b><br>${m.next !== undefined ? `<span>Volta em</span> ${t(m.next)}` : m.cidade ? `<span class="ok">Está em ${esc(tr(m.cidade))}</span> · <span>parte em</span> ${t(m.left)}` : `<span>Está fora das cidades.</span> <span>Parte em</span> ${t(m.left)}`}</div>`;
  h += `<div class="evc"><b>Missões do dia</b> <span class="dim">renovam às 0h (UTC); o prêmio chega sozinho</span>` + e.diarias.map((q) => `<div class="evq ${q.ok ? 'ok' : ''}"><b>${q.ok ? '✔ ' : ''}${esc(tr(q.nome))}</b> <span class="dim">${q.p}/${q.n}</span><div class="evbar"><i style="width:${Math.min(100, (100 * q.p) / q.n)}%"></i></div><span class="dim">${esc(tr(q.desc))}</span><br><small>${premio(q.r)}</small></div>`).join('') + `<span class="dim">${e.bonus ? 'Prêmio extra do dia recebido.' : 'Complete todas para um prêmio extra e a chance de uma relíquia.'}</span></div>`;
  b.innerHTML = h; b.querySelectorAll('[data-presa]').forEach((c) => SP.draw(c.getContext('2d'), SP.creature('m:' + c.dataset.presa, 2, 0), 0, 0, 40, 40)); const fc = b.querySelector('[data-fen]'); if (fc) SP.draw(fc.getContext('2d'), SP.creature('m:fenrir', 1, 0), 0, 0, 96, 96); const vd = b.querySelector('[data-divino]'); if (vd) vd.onclick = showDivino;
  b.querySelectorAll('[data-goto]').forEach((x) => (x.onclick = () => { S.dest = +x.dataset.goto; setTrack('dest'); toggleTravel(true); }));
  b.querySelectorAll('[data-ev]').forEach((x) => (x.onclick = () => { const k = x.dataset.ev; S.net.send(k === 'pacto' ? { t: 'evPacto', id: x.dataset.id } : { t: k === 'fenda' ? 'evFenda' : k === 'fenrir' ? 'evFenrir' : 'evSair' }); if (IS_MOBILE) { S.wins.events = 0; S.net.send({ t: 'evOff' }); renderSide(); $('right').classList.remove('open'); } else setTimeout(() => S.net.send({ t: 'ev' }), 400); }));
}
setInterval(() => { if (!S.wins.events || !S.ev) return; const gone = Math.floor((Date.now() - S.evAt) / 1000); let zero = false; document.querySelectorAll('.win[data-id="events"] [data-t]').forEach((x) => { const v = +x.dataset.t - gone; if (v < 0) zero = true; x.textContent = relogio(Math.max(0, v)); }); if (zero && S.net) { S.evAt = Date.now(); S.net.send({ t: 'ev' }); } }, 1000);
function renderAtlas(b) {
  const f = S.atlasF || 'all'; const lvl = S.st ? S.st.lv : 1;
  b.innerHTML = `<div class="parts" style="margin-bottom:4px">${[['all', 'Todos'], ['town', 'Cidades'], ['hunt', 'Caça'], ['abyss', 'Abismo']].map(([k, n]) => `<button data-af="${k}" class="${f === k ? 'on' : ''}">${n}</button>`).join('')}</div><div class="atl"></div>`;
  b.querySelectorAll('[data-af]').forEach((x) => (x.onclick = () => { S.atlasF = x.dataset.af; renderAtlas(b); }));
  const list = b.querySelector('.atl'); let q = [];
  RV.MAPS.forEach((d, i) => { if (d.evento || d.segredo || d.andar) return; const town = d.kind === 'town' || d.kind === 'arena'; if (f === 'town' && !town) return; if (f === 'hunt' && town) return; if ((f === 'abyss') !== !!d.abyss) return; if (d.abyss && d.abyss > ((S.st && S.st.depth) || 0) + 1) return;
    const need = RV.mapLevel(i), ok = lvl >= need; const bonus = Math.round((RV.mapXpBonus(i) - 1) * 100);
    const it = document.createElement('div'); it.className = 'atlas-it' + (i === S.mapIdx ? ' here' : '');
    it.innerHTML = `<canvas width="64" height="64"></canvas><div><b>${esc(d.name)}</b>${i === S.mapIdx ? ' <span class="dim">(você está aqui)</span>' : ''}<br><span class="dim">${ATLAS_KIND[d.kind]}</span> · ${S.st?.explored?.[d.id] ? 'Explorado · ' : ''} ${PVP_TXT[d.pvp] || ''}<br>${town ? '<span style="color:#60e060">Aberta a todos</span>' : `<span style="color:${ok ? '#60e060' : '#ff6060'}">${ok ? 'Caça liberada' : 'Bloqueado'} · nível ${need}+</span>${bonus ? ` · <span style="color:#e0c060">${bonus > 0 ? '+' : ''}${bonus}% XP</span>` : ''}`}
      <div style="margin-top:3px;display:flex;gap:3px"><button data-v>Ver mapa</button>${i !== S.mapIdx ? (canTp(i) ? `<button data-tp ${ok ? '' : 'disabled title="Nível insuficiente"'}>Teleportar</button>` : `<button data-g ${ok ? '' : 'disabled title="Nível insuficiente"'}>Ir até lá</button>`) : ''}</div></div>`;
    it.querySelector('[data-v]').onclick = () => showMapView(i); const g = it.querySelector('[data-g]'); if (g) g.onclick = () => { S.dest = i; setTrack('dest'); toggleTravel(true); }; const tp = it.querySelector('[data-tp]'); if (tp) tp.onclick = () => { S.dest = i; setTrack('dest'); toggleTravel(true); S.wins.atlas = 0; renderSide(); };
    list.appendChild(it); q.push([it.querySelector('canvas'), i]); });
  // prévias geradas aos poucos para não travar
  const step = () => { const n = q.shift(); if (!n) return; if (!document.body.contains(n[0])) return; const c = n[0].getContext('2d'); c.imageSmoothingEnabled = false; c.drawImage(mapThumb(n[1]), 0, 0, 64, 64); setTimeout(step, 15); }; setTimeout(step, 30);
}
function showMapView(i) {
  const d = RV.MAPS[i]; const mons = [...new Set(d.mons.map(([k]) => RV.MONSTERS[k].name))]; const need = RV.mapLevel(i);
  const links = RV.LINKS.filter((l) => l[0] === d.id || l[2] === d.id).map((l) => RV.MAPS[RV.MAP_INDEX[l[0] === d.id ? l[2] : l[0]]].name);
  showModal(d.name, `<canvas id="mapBig" width="256" height="256" class="map-overview"></canvas>
    <p class="dim">${esc(d.desc)}</p><p>${ATLAS_KIND[d.kind]} · ${PVP_TXT[d.pvp] || ''}${need ? ` · nível ${need}+` : ''}</p>${mons.length ? `<p><b>Monstros:</b> ${esc(mons.join(', '))}</p>` : ''}<p><b>Ligações:</b> ${esc(links.join(', '))}</p><p class="dim" style="font-size:10px">Amarelo: saídas · verde-escuro: árvores · cinza: paredes${i === S.mapIdx ? ' · branco: você' : ''} · azul-claro: membro do grupo</p>`,
    [['Fechar', closeModal]]);
  $('mapBig').dataset.map = i;
  drawMapOverview();
}
function drawMapOverview() {
  const canvas = $('mapBig');
  if (!canvas || !$('modalBg').classList.contains('on')) return;
  const i = Number(canvas.dataset.map);
  if (!RV.MAPS[i]) return;
  const pins = [];
  if (i === S.mapIdx) pins.push([S.me.x, S.me.y, '#fff']);
  for (const [id, , , , , , , online, map, x, y] of S.st?.pt?.m || [])
    if (online && id !== S.myId && map === i) pins.push([x, y, '#60dfff']);
  const key = JSON.stringify([!!S.st?.explored?.[RV.MAPS[i].id], pins]);
  if (canvas.dataset.pins === key) return;
  canvas.dataset.pins = key;
  const image = mapThumb(i), fit = 320 / Math.max(image.width, image.height);
  const width = Math.round(image.width * fit), height = Math.round(image.height * fit);
  if (canvas.width !== width || canvas.height !== height) {
    canvas.width = width; canvas.height = height;
  }
  const ctx = canvas.getContext('2d'); ctx.imageSmoothingEnabled = false;
  ctx.fillStyle = '#171719'; ctx.fillRect(0, 0, width, height);
  ctx.drawImage(image, 0, 0, width, height);
  for (const [x, y, color] of pins) {
    ctx.fillStyle = color;
    ctx.fillRect(x * width / image.width - 2, y * height / image.height - 2, 5, 5);
  }
}
function showWorld() { const rows = RV.MAPS.filter((m) => !m.evento && !m.segredo && !m.andar).map((m) => `<tr><td>${esc(m.name)}</td><td class="dim">${{ town: 'Cidade', outdoor: 'Região', cave: 'Caverna', dungeon: 'Masmorra', arena: 'Arena', throne: 'Covil final' }[m.kind]}</td><td>${{ safe: '<span style="color:#60e060">Segura</span>', normal: 'Normal', open: '<span style="color:#ff6060">Sem lei</span>', arena: 'Arena' }[m.pvp]}</td></tr>`).join('');
  showModal('Atlas de Runavar (' + RV.MAPS.length + ' mapas)', `<table style="width:100%;font-size:10px">${rows}</table>`, [['Ok', closeModal]]); }
// ---------------------------------------------------------------- casas (1.87)
const RUAS = ['Rua do Norte', 'Rua do Meio', 'Rua do Sul'], ruaDe = (y) => RUAS[y < 22 ? 0 : y < 40 ? 1 : 2];
function aplicaMoveis(m) { const mp = m.map === S.mapIdx ? S.map : null; if (!mp) return; for (const [x, y] of mp._mov || []) mp.setO(x, y, 0); mp._luz0 = mp._luz0 || mp.lights; mp.lights = mp._luz0.slice(); mp._mov = m.l; for (const [x, y, k] of m.l) { mp.setO(x, y, RV.O[k]); const od = RV.OBJECTS[RV.O[k]]; if (od && od.light) mp.lights.push([x, y, od.light, od.lc]); } mp._donos = Object.fromEntries(m.d); }
const casaCmd = (id, a, x) => S.net.send(Object.assign({ t: 'casa', id, a }, x));
function mostraCasa(c) {
  const n = (v) => v.toLocaleString('pt-BR'), dias = Math.ceil((c.ate - c.agora) / 864e5); let h = `<p><b>${esc(c.n)}</b> · ${c.area} <span>espaços</span></p>`; const bt = [['Fechar', closeModal]];
  if (!c.dono) { h += `<p>${c.guilda ? 'Casa de guilda à venda. Só o líder compra.' : 'Esta casa está à venda.'}</p><p><span>Preço:</span> <b>${n(c.preco)}</b> <span>moedas</span><br><span>Aluguel por semana:</span> <b>${n(c.aluguel)}</b> <span>moedas</span></p><p class="dim">As duas primeiras semanas já vêm pagas. Uma casa por conta, a partir do nível 20.</p>`; bt.push(['Comprar', () => { casaCmd(c.id, 'comprar'); closeModal(); }]); }
  else { h += `<p><span>${c.guilda ? 'Casa da guilda' : 'Dono:'}</span> <b>${esc(c.dono)}</b></p>`;
    if (c.entra) { h += `<p>${dias > 0 ? `<span>Aluguel pago por mais</span> <b>${dias}</b> <span>dia(s)</span>` : '<span class="no">Aluguel vencido. Pague para não perder a casa.</span>'}</p>`; bt.push([`Pagar semana (${n(c.aluguel)})`, () => casaCmd(c.id, 'pagar')]); }
    if (c.manda) { if (!c.guilda) h += `<div class="evc"><b>Convidados</b><br>${c.conv.map((x) => `<button data-tira="${esc(x)}">${esc(x)} ✕</button>`).join(' ') || '<span class="dim">Ninguém ainda.</span>'}<br><input id="casaConv" maxlength="18" placeholder="Nome do herói"> <button id="casaAdd">Convidar</button></div>`;
      h += `<div class="evc"><b>Móveis</b> ${c.moveis.length}/${c.max}<br>${c.moveis.map(([k, v]) => `<button data-rec="${k}">${esc(RV.tr(RV.ITEMS[v].name))} ✕</button>`).join(' ') || '<span class="dim">Baltazar vende móveis na praça. Dentro de casa, vire-se para um espaço livre e use o móvel.</span>'}</div><p class="dim">Itens largados no chão da sua casa ficam guardados.</p>`; bt.push(['Devolver casa', () => showModal('Devolver a casa?', `<p>Você recebe metade do preço de volta (${n(Math.floor(c.preco / 2))} moedas). Móveis e itens vão para o seu baú.</p>`, [['Cancelar', closeModal], ['Devolver', () => { casaCmd(c.id, 'sair'); closeModal(); }]])]); } }
  showModal('Bairro das Lareiras', h, bt); if ($('casaAdd')) $('casaAdd').onclick = () => casaCmd(c.id, 'convidar', { nome: $('casaConv').value });
  document.querySelectorAll('[data-tira]').forEach((b) => (b.onclick = () => casaCmd(c.id, 'tirar', { nome: b.dataset.tira }))); document.querySelectorAll('[data-rec]').forEach((b) => (b.onclick = () => casaCmd(c.id, 'recolher', { k: b.dataset.rec })));
}
function listaCasas(l) { showModal('Casas do bairro', `<div style="max-height:52vh;overflow:auto">${l.map(([id, n, area, g, preco, al, dono, , y]) => `<div class="evl"><span><b>${esc(n)}</b> <span class="dim">${ruaDe(y)} · ${area} espaços</span><br><small>${dono ? `<span class="no">${esc(dono)}</span>` : `<span class="ok">À venda</span> · ${preco.toLocaleString('pt-BR')} <span class="dim">moedas</span>`}</small></span>${dono ? '' : `<button data-vai="${id}">Ir até lá</button>`}</div>`).join('')}</div>`, [['Fechar', closeModal]]);
  document.querySelectorAll('[data-vai]').forEach((b) => (b.onclick = () => { const c = l.find((x) => x[0] === b.dataset.vai), v = S.map.casas && S.map.casas.find((x) => x.id === c[0]); closeModal(); if (v) walkTo(v.door[0], v.door[1] + (v.lado === 'n' ? -1 : 1)); })); }
// 1.86: o jogador escolhe as cores do próprio traje; o equipamento não muda o desenho
function abreTraje(v) { S.trAba = v === 2 ? 'mt' : 'tr'; S.net.send({ t: 'trajes', v }); }
const pedidoHtml = (l) => l.map(([t, k, tem, n]) => { const ok = tem >= n, sp = (x) => `<span>${esc(x)}</span>`, nome = t === 'nv' ? sp('Nível') : t === 'mata' ? sp('Derrote') + ' ' + k.split(', ').map(sp).join(', ') : t === 'fundo' ? sp('Andar do Abismo') : t === 'ach' ? sp('Conquista') + ' ' + sp(k) : t === 'ouro' ? sp('Moedas') : sp(RV.ITEMS[k].name); return `<div class="${ok ? 'ok' : 'no'}"><span>${ok ? '✓' : '•'}</span> ${nome}${t === 'ach' ? '' : `<span> ${Math.min(tem, n).toLocaleString('pt-BR')}/${n.toLocaleString('pt-BR')}</span>`}</div>`; }).join('');
function mostraTraje() {
  const self = S.ents.get(S.myId), D = S.trajes; if (!self || !D) return; const base = self.look.split(':'); let c = D.c || RV.coresDoTraje((base[3] || '').split('.').map(Number)), dir = 2, id = D.t1, a = D.a; const partes = ['Peito', 'Pernas', 'Pés'], aba = S.trAba || 'tr';
  const num = () => RV.TRAJES.findIndex((t) => t.id === id) + 1, look = () => [...base.slice(0, 3), c.join('.') + (num() ? `.${num()}.${a}` : '')].join(':'), bits = (k) => (D.tem || {})[k] | 0;
  const pinta = () => { const cv = $('trajePv'); if (!cv) return; const g = cv.getContext('2d'); g.clearRect(0, 0, 156, 150); g.imageSmoothingEnabled = false; const h = SP.creature(look(), dir, 0), m = S.trMt && SP.montado && SP.montado(h, S.trMt, dir, 0); if (m) g.drawImage(m, 0, 0); else g.drawImage(h, 0, 0, h.width, h.height, 9, 0, 138, 150);
    document.querySelectorAll('[data-tc]').forEach((b) => { const [p, i] = b.dataset.tc.split(':').map(Number); b.classList.toggle('on', c[p] === i); }); document.querySelectorAll('[data-tr]').forEach((b) => b.classList.toggle('on', b.dataset.tr === id)); document.querySelectorAll('[data-ta]').forEach((b) => { const [k, v] = b.dataset.ta.split(':'); b.classList.toggle('on', k === id && !!(a & +v)); }); };
  const NOME_AC = ['', 'Cabeça', 'Costas'];
  const corpo = aba === 'cor' ? partes.map((n, p) => `<div style="margin-top:6px"><b>${n}</b><div class="paleta">${RV.TRAJE_CORES.map((h, i) => `<button data-tc="${p}:${i}" aria-label="${n} ${i}" ${i ? `style="background:${h}"` : ''}>${i ? '' : '✕'}</button>`).join('')}</div></div>`).join('')
    : aba === 'mt' ? `<div class="dim">Montarias só deixam você mais rápido. Se outro jogador acertar você, o animal foge até a briga acabar.</div>` + D.mt.map(([k, tem, l]) => { const m = RV.MOUNTS[k]; return `<div class="trl"><canvas data-mi="${k}" width="64" height="64"></canvas><div><b>${esc(m.name)}</b> <span class="dim">+${m.speed}</span> <span class="dim">de velocidade</span><br><small class="dim">${esc(m.desc || '')}</small>${tem ? `<div><button data-mu="${k}" class="${D.mount === k ? 'on' : ''}">${D.mount === k ? 'Descer' : 'Montar'}</button></div>` : `<small>${pedidoHtml(l)}</small><button data-me="${k}" ${D.perto[1] && l.every((x) => x[2] >= x[3]) ? '' : 'disabled'}>Entregar</button>`}</div></div>`; }).join('')
    : `<div class="trl"><div style="flex:1"><button data-tr="">Roupa da vocação</button></div></div>` + D.tr.map(([k, b, i, l]) => { const t = RV.TRAJES.find((x) => x.id === k); return `<div class="trl"><canvas data-ti="${k}" width="120" height="130"></canvas><div><b>${esc(t.nome)}</b><br><small class="dim">${esc(t.desc)}</small>${b & 1 ? `<div><button data-tr="${k}">Vestir</button> ${[1, 2].map((q) => (b & (1 << q) ? `<button data-ta="${k}:${1 << q}">${NOME_AC[q]}</button>` : '')).join(' ')}</div>` : ''}${i >= 0 ? `<small><b style="display:block">${['Para ganhar', 'Para o acessório de cabeça', 'Para o acessório das costas'][i]}</b>${pedidoHtml(l)}</small><button data-te="${k}" ${D.perto[0] && l.every((x) => x[2] >= x[3]) ? '' : 'disabled'}>Entregar</button>` : ''}</div></div>`; }).join('');
  const onde = aba === 'tr' && !D.perto[0] ? 'Entregue os pedidos a Odila, a Alfaiate, em qualquer cidade.' : aba === 'mt' && !D.perto[1] ? 'Entregue os pedidos a Juvenal, o Estribeiro, em qualquer cidade.' : '';
  showModal('Traje', `<div style="text-align:center"><canvas id="trajePv" width="156" height="150" class="inset" style="width:156px;height:150px;image-rendering:pixelated;cursor:pointer" title="Toque para girar"></canvas><div class="dim">Toque no herói para girar.</div></div><div class="parts">${[['tr', 'Trajes'], ['cor', 'Cores'], ['mt', 'Montarias']].map(([k, n]) => `<button data-aba="${k}" class="${aba === k ? 'on' : ''}">${n}</button>`).join('')}</div>${onde ? `<div class="dim" style="margin:4px 0">${onde}</div>` : ''}<div id="trLista" style="max-height:40vh;overflow:auto">${corpo}</div>`,
    aba === 'mt' ? [['Fechar', closeModal]] : [['Original', () => { c = [0, 0, 0]; if (aba === 'tr') { id = ''; a = 0; } pinta(); }], ['Cancelar', closeModal], ['Usar', () => { S.net.send({ t: 'traje', c, id, a }); closeModal(); }]]);
  const cada = (sel, f) => document.querySelectorAll(sel).forEach((b) => (b.onclick = () => f(b)));
  $('trajePv').onclick = () => { dir = (dir + 3) % 4; pinta(); }; cada('[data-tc]', (b) => { const [p, i] = b.dataset.tc.split(':').map(Number); c[p] = i; pinta(); });
  cada('[data-aba]', (b) => { S.trAba = b.dataset.aba; S.trMt = ''; Object.assign(D, { t1: id, a, c }); mostraTraje(); });
  cada('[data-tr]', (b) => { if (id !== b.dataset.tr) { id = b.dataset.tr; a = bits(id) & 6; } pinta(); }); cada('[data-ta]', (b) => { const [k, v] = b.dataset.ta.split(':'); if (k !== id) { id = k; a = +v; } else a ^= +v; pinta(); });
  cada('[data-te]', (b) => S.net.send({ t: 'trajeEntrega', id: b.dataset.te })); cada('[data-me]', (b) => S.net.send({ t: 'montaEntrega', k: b.dataset.me }));
  cada('[data-mu]', (b) => { S.net.send({ t: 'monta', k: b.dataset.mu }); closeModal(); }); cada('[data-mi]', (b) => { S.trMt = S.trMt === b.dataset.mi ? '' : b.dataset.mi; pinta(); });
  cada('[data-ti]', (b) => { const antes = [id, a]; id = b.dataset.ti; a = 6; pinta(); [id, a] = antes; }); // só mostra no espelho, sem vestir
  document.querySelectorAll('[data-mi]').forEach((x) => { const im = SP.montariaIcone && SP.montariaIcone(x.dataset.mi); if (im) x.getContext('2d').drawImage(im, 0, 0); });
  document.querySelectorAll('[data-ti]').forEach((x) => { const n = RV.TRAJES.findIndex((t) => t.id === x.dataset.ti) + 1; x.getContext('2d').drawImage(SP.creature([...base.slice(0, 3), `0.0.0.${n}.6`].join(':'), 2, 0), 0, 0); }); pinta();
}
function setScreen(k, v) { S.opts.screen = Object.assign(screenOpts(), { [k]: v }); store.set('opts', S.opts); applyScreen(); }
function showScreen() {
  const o = screenOpts(); const mob = document.body.classList.contains('mobile');
  const row = (k, label, list) => `<div>${label}</div><div class="parts">${list.map(([v, n]) => `<button data-sk="${k}" data-sv="${v}" class="${String(o[k]) === String(v) ? 'on' : ''}">${n}</button>`).join('')}</div>`;
  showModal('Tela do jogo', `<div class="scr">
    ${row('view', 'Área visível', [['auto', 'Tela cheia'], ['normal', 'Normal 15×11'], ['ampla', 'Ampla 17×13'], ['maxima', 'Máxima 19×13'], ...(mob ? [] : [['retrato', 'Em pé 11×15']])])}${mob ? '<div></div><div class="dim">Vale com o celular de lado. Em pé, o mapa sempre ocupa a tela toda.</div>' : ''}
    <div>Gráficos</div><div class="parts"><button data-gfx="1" class="${SP.HD ? 'on' : ''}">Detalhados</button><button data-gfx="0" class="${SP.HD ? '' : 'on'}">Clássicos</button></div>
    ${row('q', 'Qualidade dos desenhos', [['auto', 'Automática'], ['1', 'Baixa'], ['2', 'Média'], ['3', 'Alta']])}
    ${row('int', 'Escala inteira', [['auto', 'Automática'], ['1', 'Sempre'], ['0', 'Desligada']])}
    ${row('chat', 'Chat', [['g', 'Grande'], ['m', 'Médio'], ['p', 'Pequeno'], ['o', 'Oculto']])}
    ${mob ? '' : row('side', 'Painel lateral', [[1, 'Visível'], [0, 'Recolhido']])}
    <div>Tela cheia</div><div><button id="fsBtn">${document.fullscreenElement ? 'Sair da tela cheia' : 'Entrar em tela cheia'}</button></div></div>
    <p class="dim" style="margin-top:8px">Qualidade atual: ${['', 'baixa (32 px)', 'média (64 px)', 'alta (96 px)'][S.Q || 1]} por quadrado${S.intScale ? `, escala inteira ×${S.intScale / (S.Q || 1)} (pixels nítidos)` : ''}. Na Automática, quanto maior a janela do jogo, mais detalhados ficam heróis, monstros, NPCs e cenário. A área Ampla e a Máxima mostram mais do mapa.</p>`, [['Fechar', closeModal]]);
  document.querySelectorAll('[data-sk]').forEach((b) => (b.onclick = () => { const v = b.dataset.sv; setScreen(b.dataset.sk, b.dataset.sk === 'side' ? +v : v); showScreen(); }));
  document.querySelectorAll('[data-gfx]').forEach((b) => (b.onclick = () => { if ((b.dataset.gfx === '1') !== SP.HD && SP.setGfx) SP.setGfx(b.dataset.gfx === '1'); else if (b.dataset.gfx === '1' && !SP.setGfx) { try { localStorage.setItem('rv_gfx', 'hd'); } catch (e) {} location.reload(); } }));
  $('fsBtn').onclick = () => { if (document.fullscreenElement) document.exitFullscreen(); else (document.documentElement.requestFullscreen || (() => {})).call(document.documentElement); setTimeout(() => { applyScreen(); closeModal(); }, 300); };
}
// notificações (Web Push): chefe de evento, guilda e vendas no Mercado chegam mesmo com o jogo fechado
const pushOk = () => !!(S.vapid && 'serviceWorker' in navigator && 'PushManager' in window && window.isSecureContext);
async function togglePush() {
  try {
    const reg = await navigator.serviceWorker.register('/sw.js', { scope: '/' }); await navigator.serviceWorker.ready; const cur = await reg.pushManager.getSubscription();
    if (cur && store.get('pushOn', 0)) { S.net.send({ t: 'push', off: 1, endpoint: cur.endpoint }); await cur.unsubscribe(); return; }
    if ((await Notification.requestPermission()) !== 'granted') { status('As notificações foram bloqueadas no navegador. Libere nas configurações do site.'); return; }
    const key = Uint8Array.from(atob(S.vapid.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
    const sub = cur || (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key }));
    S.net.send({ t: 'push', sub: sub.toJSON(), lang: RV.LANG });
  } catch (e) { status('Não foi possível ligar as notificações: ' + e.message); }
}
function confirmLang() { return true; } // trocar o idioma recarrega a página (o personagem volta pela sessão salva)
function recoveryEmailText() {
  const values = [];
  if (S.acctEmail?.verified) values.push('Confirmado · ' + S.acctEmail.email);
  if (S.acctEmail?.pending) values.push('A confirmar · ' + S.acctEmail.pending);
  if (!values.length) values.push('Nenhum e-mail cadastrado.');
  if (S.acctEmail?.mailOn === false) values.push('Envio por e-mail indisponível neste servidor.');
  return values.join(' · ');
}
function updateRecoveryEmail(m) {
  if (m.email != null) S.acctEmail = { email: m.email, verified: m.verified, pending: m.pending, mailOn: m.mailOn };
  for (const id of ['acEmCur', 'charsEmail']) if ($(id)) $(id).textContent = recoveryEmailText();
  if ($('acEmFeedback') && m.msg) $('acEmFeedback').textContent = m.msg;
  if ($('acEmResend')) $('acEmResend').disabled = !S.acctEmail?.pending || S.acctEmail.mailOn === false;
}
window.addEventListener('focus', () => {
  if ($('acEmCur') && $('modalBg').classList.contains('on')) S.net?.send({ t: 'emailStatus' });
});
function showOptions() { const o = S.opts; showModal('Opções', `<label><input type="checkbox" id="o1" ${o.names ? 'checked' : ''}> Mostrar nomes</label><br><label><input type="checkbox" id="o2" ${o.bars ? 'checked' : ''}> Mostrar barras de vida</label><br><label><input type="checkbox" id="o3" ${o.light ? 'checked' : ''}> Iluminação dinâmica</label><br><div class="hint">Nas zonas de caça o ataque e a coleta do saque são automáticos. Clique em outro monstro para trocar de alvo; aperte Esc para parar de atacar por alguns segundos.</div><label><input type="checkbox" id="o7" ${o.tracker !== 0 ? 'checked' : ''}> Mostrar guia de missões (seta dourada)</label><div style="margin:6px 0"><b>Som</b> (sintetizado pelo próprio jogo)<br><label>Efeitos <input type="range" id="aS" min="0" max="1" step="0.05" value="${SFX.opts.sfx}"></label> <label>Música <input type="range" id="aM" min="0" max="1" step="0.05" value="${SFX.opts.music}"></label></div><div class="cmdrow"><button id="c5">Tela do jogo</button><button id="c1">Quem está online</button><button id="c2">Minhas mortes injustas</button><button id="c3">Guia rápido</button> <button id="cTut">Refazer o tutorial</button><button id="c4">Controles</button></div><label data-notr>Idioma · Language <select id="oLang" data-notr>${RV.LANGS.map(([k, n]) => `<option value="${k}" ${RV.LANG === k ? 'selected' : ''}>${n}</option>`).join('')}</select></label> <button id="o4">Restaurar atalhos padrão</button> <button id="o5">Ver a Crônica</button>${pushOk() ? `<div style="margin-top:8px"><b>Notificações</b><div class="dim">Avisos quando o jogo está fechado: chefe de evento chegando, alguém da sua guilda entrou e vendas no Mercado.</div><button id="pushBtn">${store.get('pushOn', 0) ? 'Desligar notificações' : 'Ligar notificações'}</button></div>` : ''}${S.acctEmail != null ? `<div style="margin-top:8px"><b>E-mail para recuperar a senha</b><div class="dim" id="acEmCur">${esc(recoveryEmailText())}</div><div style="display:flex;gap:4px"><input id="acEm" type="email" maxlength="254" placeholder="seu@email.com" style="flex:1"><button id="acEmOk">Enviar confirmação</button></div><button id="acEmResend">Reenviar confirmação</button><div id="acEmFeedback" class="dim" role="status"></div></div>` : ''}`, [['Ok', () => { o.names = $('o1').checked; o.bars = $('o2').checked; o.light = $('o3').checked; o.tracker = $('o7').checked ? 1 : 0; store.set('opts', o); updateTracker(); closeModal(); }]]);
  $('c1').onclick = () => { S.net.send({ t: 'say', ch: 'local', text: '/online' }); closeModal(); S.tab = 'log'; renderTabs(); renderLog(); }; $('c2').onclick = () => { S.net.send({ t: 'say', ch: 'local', text: '/frags' }); closeModal(); S.tab = 'log'; renderTabs(); renderLog(); }; $('c3').onclick = () => showGuide(0); $('cTut').onclick = () => { closeModal(); store.set(tutKey(), 0); startTutorial(); if (IS_MOBILE) $('right').classList.remove('open'); }; $('c5').onclick = showScreen; $('c4').onclick = showHelp;
  $('aS').oninput = (ev) => { SFX.set('sfx', +ev.target.value); SFX.play('hit'); }; $('aM').oninput = (ev) => SFX.set('music', +ev.target.value);
  $('o4').onclick = () => { S.hot = defaultHot(); store.set('hot2_' + S.voc, S.hot); initHotbar(); }; $('o5').onclick = showLore; $('oLang').onchange = () => { if (confirmLang()) RV.setLang($('oLang').value); }; if ($('pushBtn')) $('pushBtn').onclick = togglePush;
  if ($('acEmOk')) {
    updateRecoveryEmail({});
    S.net.send({ t: 'emailStatus' });
    $('acEmOk').onclick = () => {
      const field = $('acEm');
      if (!field.value.trim()) return status('Informe o endereço de e-mail.');
      if (field.reportValidity()) S.net.send({ t: 'email', email: field.value });
    };
    $('acEmResend').onclick = () => S.net.send({ t: 'email', resend: true });
  }
}

// ------------------------------------------------------------------ entrada
function tileAt(ev) { const r = view.getBoundingClientRect(); const [cx, cy] = rpos(S.me, performance.now()); const nx = (ev.clientX - r.left) / scale, ny = (ev.clientY - r.top) / scale; return [Math.floor(nx / T + cx - HX), Math.floor(ny / T + cy - HY)]; }
view.addEventListener('mousemove', (ev) => {
  if (!S.myId || !S.map) return;
  const [x, y] = tileAt(ev); if (S.mira) S.mira.xy = [x, y];
  const entity = entAt(x, y);
  const object = S.map.inb(x, y) && RV.OBJECTS[S.map.o(x, y)];
  const mine = !entity && RV.isMineable(S.map, object);
  view.classList.toggle('atk', entity?.kind === 1);
  view.classList.toggle('mine', mine);
  view.title = mine ? (RV.LANG === 'en' ? 'Mine' : 'Minerar') : '';
});
const vizinhos1 = () => [...S.viz.values()].filter((e) => e.nv === 1); // gente e criaturas da região ao lado (2.2: dá para lutar com elas)
function entAt(x, y) { for (const e of vizinhos1()) if (e.x === x && e.y === y && e.kind !== 2) return e; for (const e of S.ents.values()) if (e.x === x && e.y === y && e.id !== S.myId) return e; return null; }
function useAt(x, y) { walkTo(x, y, 1, () => S.net.send({ t: 'use', x, y })); }
function entMenu(ev, e) { const o = [['Olhar', () => S.net.send({ t: 'look', x: e.x, y: e.y })]]; if (e.kind === 2) o.push(['Conversar', () => walkTo(e.x, e.y, 1, () => S.net.send({ t: 'say', ch: 'local', text: 'oi' }))]); else o.push([healTarget(e.id) ? (S.target === e.id ? 'Tirar seleção' : 'Selecionar para cura') : (S.target === e.id ? 'Parar ataque' : 'Atacar'), () => attack(e.id)]); if (e.kind === 0 && e.id !== S.myId) { const pt = S.st && S.st.pt; const inMine = pt && pt.m.some((x) => x[0] === e.id); const lead = pt && pt.l === S.myId;
    if (inMine && lead) { o.push(['Passar liderança', () => S.net.send({ t: 'plead', id: e.id })]); o.push(['Expulsar do grupo', () => S.net.send({ t: 'pkick', id: e.id })]); } }
  if (e.id !== S.myId && Math.max(Math.abs(e.x - S.me.x), Math.abs(e.y - S.me.y)) <= 1) o.push(['Empurrar', () => S.net.send({ t: 'empurra', id: e.id })]);
  if (e.id === S.myId && S.st && S.st.pt) o.push(['Sair do grupo', () => S.net.send({ t: 'pleave' })]);
  if (e.kind === 0 && e.id !== S.myId) { o.push(['Mensagem privada', () => { const k = 'pm:' + e.name; if (!S.tabs[k]) S.tabs[k] = { name: e.name, lines: [], unread: 0 }; S.tab = k; renderTabs(); renderLog(); chatMode(true); }]); o.push([isMuted(e.name) ? 'Tirar silêncio' : 'Silenciar', () => toggleMute(e.name)], ['Denunciar', () => reportPlayer(e.name)]); } ctxMenu(ev, o); }
// arrastar (1.89): com o mouse, puxe o que está numa casa vizinha para outra casa ou para a mochila; criaturas e heróis vizinhos são empurrados
document.addEventListener('mousemove', (ev) => { const d = S.arr; if (!d) return; if (!d.on && Math.hypot(ev.clientX - d.cx, ev.clientY - d.cy) > 9) { d.on = 1; document.body.classList.add('arrastando'); } });
document.addEventListener('mouseup', (ev) => { const d = S.arr; if (!d || ev.button !== 0) return; S.arr = null; document.body.classList.remove('arrastando'); if (!d.on) return clicaMapa(d.x, d.y); const el = document.elementFromPoint(ev.clientX, ev.clientY);
  if (el === view) { const [x2, y2] = tileAt(ev); if (x2 === d.x && y2 === d.y) return clicaMapa(d.x, d.y); S.net.send(d.id ? { t: 'empurra', id: d.id, x: x2, y: y2 } : { t: 'arrasta', x: d.x, y: d.y, x2, y2 }); } else if (!d.id && el && el.closest('#right,#floatWins')) S.net.send({ t: 'arrasta', x: d.x, y: d.y, bolsa: 1 }); });
view.addEventListener('mousedown', (ev) => { if (ev.button !== 0) return; ev.preventDefault(); const [x, y] = tileAt(ev);
  if (S.mira) { const k = S.mira.k; paraMira(); return S.net.send({ t: 'mira', k, x, y }); }
  if (ev.shiftKey) return S.net.send({ t: 'look', x, y });
  if (ev.ctrlKey) return useAt(x, y);
  if (Math.max(Math.abs(x - S.me.x), Math.abs(y - S.me.y)) <= 1) { const v = entAt(x, y); if (v || S.ground.some((g) => g[0] === x && g[1] === y)) { S.arr = { x, y, id: v ? v.id : 0, cx: ev.clientX, cy: ev.clientY }; return; } }
  clicaMapa(x, y); });
function clicaMapa(x, y) {
  const e = entAt(x, y); if (e) { if (e.kind === 2) walkTo(e.x, e.y, 1, () => S.net.send({ t: 'say', ch: 'local', text: 'oi' })); else attack(e.id); return; }
  if (S.ground.some((g) => g[0] === x && g[1] === y)) return useAt(x, y);
  const m = S.map; const ob = m.inb(x, y) && m.o(x, y); if (ob && (RV.isMineable(m, RV.OBJECTS[ob]) || (RV.OBJECTS[ob].use && !RV.OBJECTS[ob].exit) || (m.casas && RV.OBJECTS[ob].k === 'door' && ((m._donos || {})[(m.casas.find((c) => c.door[0] === x && c.door[1] === y) || {}).id] !== S.name)))) return useAt(x, y);
  walkTo(x, y); }
view.addEventListener('contextmenu', (ev) => { ev.preventDefault(); const [x, y] = tileAt(ev); const e = entAt(x, y); if (e) return entMenu(ev, e); const has = S.ground.some((g) => g[0] === x && g[1] === y); const ob = S.map.inb(x, y) && S.map.o(x, y);
  const o = [['Olhar', () => S.net.send({ t: 'look', x, y })]]; if (has) o.unshift(['Abrir', () => useAt(x, y)]); else if (RV.isMineable(S.map, RV.OBJECTS[ob])) o.unshift([RV.LANG === 'en' ? 'Mine' : 'Minerar', () => useAt(x, y)]); else if (ob && (RV.OBJECTS[ob].use || RV.OBJECTS[ob].exit)) o.unshift(['Usar', () => useAt(x, y)]); o.push(['Andar até aqui', () => walkTo(x, y)]);
  if (has || (ob && RV.OBJECTS[ob].use)) { useAt(x, y); return; } ctxMenu(ev, o); });
view.addEventListener('dragover', (ev) => ev.preventDefault());
view.addEventListener('drop', (ev) => { ev.preventDefault(); const v = ev.dataTransfer.getData('text'); if (v.startsWith('bp:')) { const [x, y] = tileAt(ev); S.net.send({ t: 'joga', i: +v.slice(3), x, y }); } });
document.addEventListener('keydown', (ev) => {
  if (!S.myId) return; const inModal = $('modalBg').classList.contains('on');
  if (ev.key === 'Escape' && document.activeElement === $('chatInput')) { ev.preventDefault(); chatMode(false); return; }
  if (ev.key === 'Escape' && S.mira) { paraMira(); return; }
  if (ev.key === 'Escape' && !inModal) { // Esc fecha a última janela aberta antes de soltar o alvo
    const open = WIN_ORDER.filter((k) => k !== 'cont' && S.wins[k]).pop();
    if (S.cont) { S.cont = null; S.net.send({ t: 'closeCont' }); renderSide(); $('ctx').style.display = 'none'; return; }
    if (open) { S.wins[open] = 0; store.set('wins', S.wins); renderSide(); $('ctx').style.display = 'none'; return; }
  }
  if (ev.key === 'Escape') { if (S.travel) toggleTravel(false); if (inModal) { closeModal(); if (S.shop) S.shop = null; } else { S.target = 0; S.net.send({ t: 'attack', id: 0 }); S.path = null; } $('ctx').style.display = 'none'; return; }
  if (inModal && ev.target.tagName === 'INPUT') return;
  // modo conversa: as teclas vão para o chat; Enter envia e volta ao modo de jogo; Esc só fecha
  if (document.activeElement === $('chatInput')) { if (ev.key === 'Enter') { ev.preventDefault(); sendChat(); chatMode(false); } return; }
  if (ev.target.tagName === 'INPUT' || ev.target.tagName === 'TEXTAREA') return;
  if (ev.key === 'Enter' && !inModal) { ev.preventDefault(); chatMode(true); return; }
  if (/^F([1-9]|1[0-2])$/.test(ev.key)) { ev.preventDefault(); useHot(+ev.key.slice(1) - 1); return; }
  if (!inModal && /^Digit[0-9]$/.test(ev.code) && !ev.ctrlKey && !ev.metaKey && !ev.altKey) { ev.preventDefault(); useHot((+ev.code.slice(5) + 9) % 10); return; }
  if (KEYDIR[ev.code] != null || KEYDIR[ev.key] != null) { ev.preventDefault(); const k = KEYDIR[ev.code] != null ? ev.code : ev.key; if (ev.ctrlKey) { S.net.send({ t: 'turn', d: KEYDIR[k] & 3 }); S.me.dir = KEYDIR[k] & 3; return; } S.keys[k] = true; return; }
  if (ev.key === 'Tab') { ev.preventDefault(); const list = [...S.ents.values(), ...vizinhos1()].filter((e) => e.kind === 1 && e.id !== S.myId).sort((a, b) => Math.max(Math.abs(a.x - S.me.x), Math.abs(a.y - S.me.y)) - Math.max(Math.abs(b.x - S.me.x), Math.abs(b.y - S.me.y))); if (list.length) { const i = list.findIndex((e) => e.id === S.target); attack(list[(i + 1) % list.length].id); } return; }
});
document.addEventListener('keyup', (ev) => { delete S.keys[ev.code]; delete S.keys[ev.key]; });
window.addEventListener('blur', () => (S.keys = {}));

// ------------------------------------------------------------------ entrar no jogo
function enterGame() {
  $('login').style.display = 'none'; $('game').classList.add('on'); initTabs(); S.wins = !IS_MOBILE && innerHeight >= 860 ? { battle: 1 } : {}; S.campos = []; applyScreen(); initHotbar(); renderInv();
  document.querySelectorAll('#combat [data-mode]').forEach((b) => (b.onclick = () => S.net.send({ t: 'mode', v: +b.dataset.mode })));
  $('chaseBtn').onclick = () => S.net.send({ t: 'chase', v: !S.st.chase }); $('huntBtn').onclick = toggleHunt; $('trajeBtn').onclick = () => abreTraje(1); $('montaBtn').onclick = () => (S.st.mt ? S.net.send({ t: 'monta' }) : abreTraje(2)); $('secureBtn').onclick = () => { if (!S.st.secure) return S.net.send({ t: 'secure', v: true }); showModal('Desligar o modo seguro?', '<p>Sem o modo seguro você pode atacar Marcados inocentes. Isso mancha sua Marca de branco e, após três mortes injustas em 24h, de vermelho.</p>', [['Desligar', () => { S.net.send({ t: 'secure', v: false }); closeModal(); }], ['Cancelar', closeModal]]); };
  document.querySelectorAll('#btnRow [data-w]').forEach((b) => (b.onclick = () => { const w = b.dataset.w; S.wins[w] = S.wins[w] ? 0 : 1; if (S.wins[w]) { S.topWin = w; soloWin(w); } store.set('wins', S.wins); renderSide(); if (IS_MOBILE) $('right').classList.toggle('open', !floatingPanel(w)); }));
  $('optBtn').onclick = showOptions; $('screenBtn').onclick = showScreen; $('sideShow').onclick = () => setScreen('side', 1); $('loreBtn').onclick = showLore; $('ajudaBtn').onclick = () => showAjuda(); const openW = (id, msg) => { S.wins[id] = S.wins[id] ? 0 : 1; if (S.wins[id]) { S.topWin = id; soloWin(id); if (msg) S.net.send(msg); } renderSide(); if (IS_MOBILE) $('right').classList.toggle('open', !floatingPanel(id)); };
  $('forgeBtn').onclick = () => S.net.send({ t: 'forgeOpen' });
  $('mkBtn').onclick = () => openW('market', { t: 'mkList' }); $('frBtn').onclick = () => openW('friends', { t: 'fList' }); $('mailBtn').onclick = () => openW('mail', { t: 'mailList' }); $('gBtn').onclick = () => openW('guild', { t: 'gInfo' }); $('achBtn').onclick = () => openW('ach', { t: 'achList' });
  $('evBtn').onclick = () => { S.wins.events = S.wins.events ? 0 : 1; if (S.wins.events) { S.topWin = 'events'; soloWin('events'); S.net.send({ t: 'ev' }); } else S.net.send({ t: 'evOff' }); renderSide(); if (IS_MOBILE) { $('right').classList.toggle('open', !floatingPanel('events')); if (S.wins.events) setTimeout(() => document.querySelector('.win[data-id="events"]')?.scrollIntoView({ block: 'start' }), 60); } };
  $('guiasBtn').onclick = () => (S.wins.guias ? openW('guias') : openGuia(S.guia || 'classe'));
  $('bestBtn').onclick = () => { S.wins.best = S.wins.best ? 0 : 1; if (S.wins.best) { S.topWin = 'best'; soloWin('best'); S.net.send({ t: 'bestiary' }); } renderSide(); if (IS_MOBILE) $('right').classList.toggle('open', !floatingPanel('best')); }; $('worldBtn').onclick = () => { S.wins.atlas = S.wins.atlas ? 0 : 1; if (S.wins.atlas) { S.topWin = 'atlas'; soloWin('atlas'); } renderSide(); if (IS_MOBILE) $('right').classList.toggle('open', !floatingPanel('atlas')); }; $('helpBtn').onclick = showHelp; $('guideBtn').onclick = () => showGuide(0); $('chatBtn').onclick = () => chatMode(!S.chatOn); $('chatInput').addEventListener('pointerdown', () => { if (!S.chatOn) chatMode(true); }); $('chatInput').addEventListener('blur', () => { if (S.chatOn) setTimeout(() => { if (document.activeElement !== $('chatInput') && S.chatOn) chatMode(false); }, 150); }); $('logoutBtn').onclick = () => S.net.send({ t: 'logout' });
  S.trackId = store.get('track_' + S.name, null);
  chatMode(false); addLine('default', 'Bem-vindo a Runavar! Ande com WASD ou as setas. Para falar, aperte Enter ou o botão Falar.', '#ffffff');
  requestAnimationFrame(loop); setTimeout(resize, 50);
}

// ------------------------------------------------------------------ tela de login
function loginScreen() {
  // fundo: a própria Vila de Brasa renderizada (redesenhado quando a arte termina de carregar)
  SP.setMap('vila_brasa'); const loginBg = () => {try { const m = RV.generateMap(0), bg = $('loginBg'); bg.width = 30 * T; bg.height = 18 * T; const ctx = bg.getContext('2d'); const ox = (m.temple[0] - 12) * T, oy = (m.temple[1] - 6) * T;
    for (let y = 0; y < 19; y++) for (let x = 0; x < 31; x++) { const tx = x + ox / T, ty = y + oy / T; if (!m.inb(tx, ty)) continue; SP.draw(ctx, SP.ground(m.g(tx, ty), tx, ty, 0), x * T, y * T); }
    for (let y = 0; y < 20; y++) for (let x = 0; x < 32; x++) { const tx = x + ox / T, ty = y + oy / T; if (!m.inb(tx, ty)) continue; const ob = m.o(tx, ty); if (ob) { const k = RV.OBJECTS[ob].k; const [dx, dy] = SP.objOffset(k); SP.draw(ctx, SP.obj(k, tx, ty), x * T + dx, y * T + dy); } } } catch (e) { console.error(e); } }; loginBg(); S._loginBg = loginBg;
  if (SP.aqueceEfeitos) SP.aqueceEfeitos();
  $('verLine').textContent = `v${RV.VERSION} · ${RV.MAPS.length} mapas · ${Object.keys(RV.MONSTERS).length} criaturas · ${Object.keys(RV.ITEMS).length} itens`;
  const online = !!globalThis.RV_ONLINE; let mode = 'login', voc = 'guardiao', outfit = { head: '#7a4a1a', body: '#2a5a9a', legs: '#4a3a2a', feet: '#3a2a1a', sex: 'm' };
  const ss = { get(k) { try { return JSON.parse(sessionStorage.getItem('rv_' + k)); } catch (e) { return null; } }, set(k, v) { try { if (v == null) sessionStorage.removeItem('rv_' + k); else sessionStorage.setItem('rv_' + k, JSON.stringify(v)); } catch (e) {} } };
  // lista de personagens da conta (vem do servidor depois de entrar na conta)
  S.onChars = (m) => { updateRecoveryEmail(m); S.acct = { acc: m.acc, max: m.max, list: m.list }; if (m.token) ss.set('sess', { acc: m.acc, token: m.token }); store.set('lastAcc', m.acc); mode = m.list.length ? 'chars' : 'create'; draw(); };
  S.onAcct = (m) => { if (m.token) ss.set('sess', { acc: m.acc, token: m.token }); updateRecoveryEmail(m); if (m.vapid) S.vapid = m.vapid; };
  S.onLoginErr = (m) => { if (m.expired) { ss.set('sess', null); mode = 'login'; draw(); } };
  if (online && !S.worlds) fetch('/api/mundos').then((r) => r.json()).then((w) => { S.worlds = w; if (w.mundos.length > 1 && mode === 'login' && !$('lWorld')) { const n = $('lName') && $('lName').value, pw = $('lPass') && $('lPass').value; draw(); if ($('lName')) { $('lName').value = n || ''; $('lPass').value = pw || ''; } } }).catch(() => {});
  const portrait = (c, dir = 2, frame = 0) => {
    const look = RV.lookOf(c.voc, c.outfit || {});
    return SP.creature(look, dir, frame);
  };
  const paintPortrait = (canvas, img) => {
    canvas.width = img.width;
    canvas.height = img.height;
    canvas.getContext('2d').drawImage(img, 0, 0);
  };
  const redrawCharacters = () => {
    for (const row of document.querySelectorAll('#loginBody .charRow')) {
      const c = S.acct.list.find((entry) => entry.name === row.dataset.n);
      if (c) paintPortrait(row.querySelector('canvas'), portrait(c));
    }
  };
  S.redrawCharacters = redrawCharacters;
  const charCard = (c) => { const im = portrait(c); return `<div class="charRow inset" data-n="${esc(c.name)}" tabindex="0"><canvas width="${im.width}" height="${im.height}" data-voc="${esc(c.voc)}"></canvas><div><b>${esc(c.name)}</b>${c.online ? ' <span class="dim">(ainda no jogo)</span>' : ''}<br><span class="dim">${esc((RV.VOCATIONS[c.voc] || {}).name || c.voc)} · nível ${c.level} · ${esc((RV.MAPS[c.map] || {}).name || '')}</span></div></div>`; };
  const draw = () => {
    const b = $('loginBody'), f = $('loginFoot'); const keepN = $('lName') ? $('lName').value : store.get('lastAcc', store.get('lastName', '')), keepP = $('lPass') ? $('lPass').value : '';
    $('loginTitle').textContent = { login: 'Entrar na Conta', newacc: 'Criar Conta', chars: 'Escolha o Personagem', create: 'Criar Personagem' }[mode];
    let h = `<div id="loginErr"></div>`;
    if (mode === 'login' || mode === 'newacc') {
      h += `<label data-notr>Idioma · Language <select id="lLang" data-notr>${RV.LANGS.map(([k, n]) => `<option value="${k}" ${RV.LANG === k ? 'selected' : ''}>${n}</option>`).join('')}</select></label>`;
      if (!online) h += `<div class="dim" style="margin-bottom:4px">Modo offline (demonstração): o mundo roda neste navegador, com Marcados controlados pelo computador. Para jogar online com amigos, rode o servidor (veja LEIA-ME).</div>`;
      else if (S.worlds && S.worlds.mundos.length > 1) { const cur = S.worlds.mundos.find((w) => w.url.replace(/^https?:\/\//, '') === location.host) || S.worlds.mundos.find((w) => w.name === S.worlds.atual); h += `<label>Mundo <select id="lWorld">${S.worlds.mundos.map((w) => `<option value="${esc(w.url)}" ${w === cur ? 'selected' : ''}>${esc(w.name)}</option>`).join('')}</select></label><div class="dim" style="margin-bottom:4px">Cada mundo tem suas próprias contas e personagens.</div>`; }
      else h += `<div class="dim" style="margin-bottom:4px">Servidor online: ${esc(location.host)}</div>`;
      h += `<label>Conta <input id="lName" maxlength="18" autocomplete="username" value="${esc(keepN)}"></label><label>Senha <input id="lPass" type="password" maxlength="64" autocomplete="${mode === 'newacc' ? 'new-password' : 'current-password'}" value="${esc(keepP)}"></label>`;
      if (mode === 'newacc') h += `<label>Repita a senha <input id="lPass2" type="password" maxlength="64" autocomplete="new-password"></label>${online ? '<label>E-mail de recuperação <input id="lEmail" type="email" maxlength="254" autocomplete="email" required></label>' : ''}<div class="dim">Uma conta guarda até 5 personagens. Quem já tinha personagem: entre com o nome e a senha dele, que ele vira a sua conta.</div>`;
      else h += `<div class="dim">Na conta você escolhe ou cria personagens. Personagens antigos: use o nome do personagem como conta.</div>${online ? `<div style="margin-top:4px"><a href="/recuperar" target="_blank" rel="noopener" style="color:#e0b850">Esqueci a senha</a></div>` : ''}`;
    } else if (mode === 'chars') {
      const L = S.acct.list; h += `<div class="dim" style="margin-bottom:4px">Conta <b>${esc(S.acct.acc)}</b> · ${L.length} de ${S.acct.max} personagens. Clique num personagem para jogar.</div><div class="charList">${L.map(charCard).join('')}</div>`;
    } else {
      h += `<label>Nome do personagem <input id="lChar" maxlength="18" value="${esc($('lChar') ? $('lChar').value : '')}"></label>`;
      h += `<div style="margin-top:4px"><b>Vocação</b></div><div class="vocs">${Object.keys(RV.VOCATIONS).map((v) => `<div class="voc inset ${v === voc ? 'sel' : ''}" data-v="${v}"><canvas width="32" height="32"></canvas>${RV.VOCATIONS[v].name}</div>`).join('')}</div><div class="dim" id="vdesc">${esc(RV.VOCATIONS[voc].desc)}</div>
      <div style="margin-top:4px"><b>Personagem</b> <span class="parts"><button data-sx="m" class="${outfit.sex !== 'f' ? 'on' : ''}">Masculino</button><button data-sx="f" class="${outfit.sex === 'f' ? 'on' : ''}">Feminino</button></span></div>
      <canvas id="prev" width="120" height="108" style="width:96px;height:86px;object-fit:contain;image-rendering:pixelated" class="inset" aria-label="Prévia do personagem"></canvas>`; }
    if (online && (mode === 'chars' || mode === 'create')) {
      h += `<div class="dim" id="charsEmail">${esc(recoveryEmailText())}</div>`;
    }
    b.innerHTML = h; f.innerHTML = ''; if ($('lWorld')) $('lWorld').onchange = () => { location.href = $('lWorld').value + '/jogar'; }; if ($('lLang')) $('lLang').onchange = () => RV.setLang($('lLang').value);
    const btn = (t, fn) => { const x = document.createElement('button'); x.textContent = t; x.onclick = fn; f.appendChild(x); };
    if (mode === 'login') { btn('Criar conta', () => { mode = 'newacc'; draw(); }); btn('Entrar', () => go()); }
    else if (mode === 'newacc') { btn('Voltar', () => { mode = 'login'; draw(); }); btn('Criar conta', () => go(true)); }
    else if (mode === 'chars') { btn('Sair da conta', logoutAcc); if (S.acct.list.length < S.acct.max) btn('Novo personagem', () => { mode = 'create'; draw(); }); }
    else { btn(S.acct && S.acct.list.length ? 'Voltar' : 'Sair da conta', () => { if (S.acct && S.acct.list.length) { mode = 'chars'; draw(); } else logoutAcc(); }); btn('Criar e entrar', createChar); }
    redrawCharacters();
    b.querySelectorAll('.charRow').forEach((el) => { el.onclick = () => play(el.dataset.n); el.onkeydown = (ev) => { if (ev.key === 'Enter') play(el.dataset.n); }; });
    b.querySelectorAll('.voc').forEach((el) => { { const cv = el.querySelector('canvas'), im = SP.creature(RV.lookOf(el.dataset.v, outfit), 2, 0); cv.width = im.width; cv.height = im.height; cv.getContext('2d').drawImage(im, 0, 0); } el.onclick = () => { voc = el.dataset.v; draw(); }; });
    b.querySelectorAll('[data-sx]').forEach((el) => { el.onclick = () => { outfit.sex = el.dataset.sx; draw(); }; });
    const pv = $('prev');
    if (pv) {
      let dir = 2;
      const rotate = () => {
        if (!document.body.contains(pv)) return;
        paintPortrait(pv, portrait({ voc, outfit }, dir));
        dir = (dir + 1) % 4;
        setTimeout(rotate, 700);
      };
      rotate();
    }
    b.querySelectorAll('input').forEach((i) => i.addEventListener('keydown', (ev) => { if (ev.key !== 'Enter') return; if (mode === 'create') createChar(); else go(mode === 'newacc'); }));
  };
  const err = (t) => { $('loginErr').textContent = t; };
  const connect = async () => { if (!S.net) { S.net = online ? new WSNet((location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/ws') : new LocalNet(); await S.net.open(); S.online = online; } };
  const go = async (newAcc) => {
    const acc = $('lName').value.trim().replace(/\s+/g, ' '), pass = $('lPass').value; if (!/^[A-Za-zÀ-ÿ][A-Za-zÀ-ÿ' ]{2,17}$/.test(acc)) return err('Nome de conta inválido (3 a 18 letras).');
    if (online && newAcc && pass.length < 6) return err('A senha precisa de pelo menos 6 caracteres.'); if (online && !pass) return err('Digite a senha.');
    if (newAcc && $('lPass2') && $('lPass2').value !== pass) return err('As duas senhas são diferentes.');
    const email = newAcc ? $('lEmail') : null;
    if (online && email && !email.reportValidity()) return;
    store.set('lastAcc', acc);
    try { await connect(); S.net.send({ t: 'login', acc, pass, newAcc: newAcc ? 1 : 0, ...(email ? { email: email.value.trim() } : {}) }); } catch (e) { err(e.message); S.net = null; }
  };
  const play = async (name) => { store.set('lastName', name); try { await connect(); S.net.send({ t: 'play', name }); } catch (e) { err(e.message); S.net = null; } };
  const createChar = async () => {
    const name = ($('lChar').value || '').trim().replace(/\s+/g, ' '); if (!/^[A-Za-zÀ-ÿ][A-Za-zÀ-ÿ' ]{2,17}$/.test(name)) return err('Nome inválido (3 a 18 letras).');
    store.set('lastName', name); try { await connect(); S.net.send({ t: 'newchar', name, voc, outfit }); } catch (e) { err(e.message); S.net = null; }
  };
  const logoutAcc = () => { ss.set('sess', null); S.acct = null; if (S.net && S.net.ws) try { S.net.ws.close(); } catch (e) {} S.net = null; mode = 'login'; draw(); };
  draw();
  // voltando de "Sair" no jogo: reabre a lista de personagens sem pedir a senha de novo (ficha de 30 min nesta aba)
  S.semPasse = () => { const sess = ss.get('sess'); if (sess && sess.acc && sess.token) connect().then(() => S.net.send({ t: 'login', acc: sess.acc, token: sess.token })).catch(() => { S.net = null; }); };
  // a página foi recarregada (por nós ou pelo aparelho) com o herói ainda no jogo: volta direto para ele
  const v = ss.get('volta'); if (online && v && v.k) { veu(1); setTimeout(() => veu(0), 12000); S.passe = v.k; S.boot = v.b; S.cacava = v.ah; connect().then(() => S.net.send({ t: 'volta', k: v.k })).catch(() => { S.net = null; }); } else S.semPasse();
}
const stone = (() => { try { const b = new SP.Buf(64, 64); RV.rng(7); for (let i = 0; i < b.d.length; i++) { const v = 52 + Math.floor(Math.random() * 14); b.d[i] = (255 << 24) | (v << 16) | (v << 8) | v; } return b.canvas().toDataURL(); } catch (e) { return ''; } })();
document.documentElement.style.setProperty('--stone', `url(${stone})`);
RV._S = S; RV._ui = { redrawIcons: () => { try { if (S.st) { renderInv(); renderSide(); } else { S._loginBg?.(); S.redrawCharacters?.(); } } catch (e) {} }, openShop: (m) => openShop(m), setTrack: (id) => setTrack(id), travel: (on) => toggleTravel(on), objectives: () => objectives().map((o) => o.id), walkTo: (x, y) => walkTo(x, y, true), report: (n) => reportPlayer(n), options: () => showOptions(), win: (id) => { S.wins[id] = 1; S.topWin = id; soloWin(id); renderSide(); } }; // ganchos para testes automáticos
// ---------------------------------------------------------------- celular: controles de toque
const IS_MOBILE = (window.matchMedia && matchMedia('(pointer: coarse)').matches) || innerWidth < 820 || /[?&]mobile=1/.test(location.search);
if (IS_MOBILE) { document.body.classList.add('mobile'); if (innerWidth < 600 || innerHeight < 520) document.body.classList.add('chatOff'); }
(function touchControls() {
  const pad = $('dpad'), thumb = $('stickThumb');
  let pointer = null;
  const release = () => { pointer = null; S.touchDir = -1; thumb.style.transform = ''; };
  const aim = (ev) => {
    if (ev.pointerId !== pointer) return;
    const r = pad.getBoundingClientRect(), x = ev.clientX - r.left - r.width / 2, y = ev.clientY - r.top - r.height / 2;
    const length = Math.hypot(x, y), factor = Math.min(1, r.width * 0.27 / Math.max(1, length));
    thumb.style.transform = `translate(${x * factor}px,${y * factor}px)`;
    S.touchDir = length < r.width * 0.12 ? -1 : [1, 5, 2, 6, 3, 7, 0, 4][((Math.round(Math.atan2(y, x) / (Math.PI / 4)) % 8) + 8) % 8];
  };
  pad.onpointerdown = (ev) => { if (pointer != null) return; ev.preventDefault(); pointer = ev.pointerId; pad.setPointerCapture(pointer); aim(ev); };
  pad.onpointermove = aim;
  for (const event of ['pointerup', 'pointercancel', 'lostpointercapture']) pad.addEventListener(event, (ev) => { if (ev.pointerId === pointer) release(); });
  window.addEventListener('blur', release); S.releaseStick = release;
  $('mMap').onclick = () => { if (S.map) showMapView(S.mapIdx); };
  const nearestMon = () => { let best = null, bd = 99; for (const e of [...S.ents.values(), ...vizinhos1()]) { if (e.kind !== 1 || e.hp <= 0) continue; const d = Math.max(Math.abs(e.x - S.me.x), Math.abs(e.y - S.me.y)); if (d < bd) { bd = d; best = e; } } return best; };
  $('mAtk').onclick = () => { const e = nearestMon(); if (e) S.net.send({ t: 'attack', id: e.id }); else status('Nenhum monstro à vista.'); };
  $('mArea').onclick = () => useHot(S.voc === 'ritualista' ? 2 : 1); $('mHeal').onclick = () => useHot(S.voc === 'ritualista' ? 0 : 3); $('mPot').onclick = () => useHot(4);
  $('mHunt').onclick = toggleHunt; $('mMenu').onclick = () => $('right').classList.toggle('open'); $('mClose').onclick = () => $('right').classList.remove('open');
  $('mChat').onclick = () => { if (S.chatOn) { chatMode(false); document.body.classList.add('chatOff'); setTimeout(resize, 50); } else chatMode(true); };
  for (const b of document.querySelectorAll('#mAct button')) onTap(b, b.onclick);
  $('viewWrap').addEventListener('pointerdown', () => { if (IS_MOBILE) $('right').classList.remove('open'); });
})();
document.body.classList.toggle('detailedGfx', SP.HD);
if (SP.HD) {
  const toolbarIcons = {
    skills: 'xp', battle: 'swords', quest: 'xp', spells: 'light', party: 'dove',
    evBtn: 'xp', ajudaBtn: 'xp', bestBtn: 'skull1', achBtn: 'blessed', frBtn: 'dove', mailBtn: 'xp',
  };
  for (const button of document.querySelectorAll('#btnRow button')) {
    const icon = toolbarIcons[button.dataset.w || button.id];
    if (icon) button.style.setProperty('--toolbar-icon', `url("${SP.icon(icon).toDataURL()}")`);
  }
}
loginScreen(); SP.loadArt(() => { groundCache.map = null; S._ptKey = null; if (S.myId) { groundCache.map = null; renderSide(); SP.setMap(RV.MAPS[S.mapIdx].id); } else if (S._loginBg) S._loginBg(); });
})();
