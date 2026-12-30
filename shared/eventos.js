// RUNAVAR — eventos da 1.72 (carregado por último; os dados estão em shared/eventos-dados.js)
// ------------------------------------------------------------------------------------------------
// 1. Aviso global a cada N minutos (config: noticeEveryMin, noticeText, noticeUntil).
// 2. Missões diárias por herói, com recompensa automática.
// 3. Fenda das Cinzas: cinco andares de criaturas contra o relógio, uma arena por faixa de nível.
// 4. Pacto: missões que só um grupo (2 ou mais) consegue abrir e terminar.
// 5. Mercador das Brumas: a cada 2 h num mapa diferente, com relíquias raras; alerta mundial nas cidades.
(function () {
const RV = (globalThis.RV = globalThis.RV || {});
const W = RV.World && RV.World.prototype;
RV.CONFIG = Object.assign({
  noticeEveryMin: 20, noticeUntil: '2027-01-31',
  noticeText: 'Runavar mudou: chefes têm mais vida, a experiência da caça foi reequilibrada e os duelos ficaram mais longos. Ninguém perdeu nível nem itens.',
  fendaEveryMin: 60, fendaEntryMin: 5, fendaRunMin: 12, fendaDaily: 3,
  pactoRunMin: 15, pactoDaily: 3, eventLives: 3,
  mercEveryMin: 120, mercStayMin: 30, relicBoss: 0.015,
}, RV.CONFIG);
if (!W) return;
const C = () => RV.CONFIG, MIN = 60e3, rnd = (a, b) => a + Math.floor(Math.random() * (b - a + 1)), pick = (a) => a[Math.floor(Math.random() * a.length)];
const cheb = (a, b) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));
const touch = (w) => { w.metaDirty = 1; };
const meta = (w) => { const m = (w.meta = w.meta || {}); return (m.ev172 = m.ev172 || {}); };
const span = (lv) => RV.expForLevel(lv + 1) - RV.expForLevel(lv);
const diaDe = (now) => new Date(now).toISOString().slice(0, 10);
const eventoDe = (p) => { const d = RV.MAPS[p.map]; return d && d.evento ? d : null; };
const mins = (ms) => Math.max(1, Math.round(ms / MIN));

// aviso que aparece no meio da tela e também no canal Mundo
W.alerta = function (text, title = 'Aviso', to) {
  const say = (p) => { this.sendTo(p, { t: 'msg', ch: 'world', text: `[${title}] ${text}`, sys: 1 }); this.sendTo(p, { t: 'banner', title, text }); };
  if (to) to.forEach(say); else for (const p of this.players.values()) say(p);
};

// ---------------------------------------------------------------- 1. aviso global
W.noticeTick = function (now) {
  const every = C().noticeEveryMin * MIN; if (!every || !C().noticeText) return;
  if (C().noticeUntil && now > Date.parse(C().noticeUntil + 'T23:59:59Z')) return;
  if (!this.nextNotice) { this.nextNotice = now + every; return; }
  if (now >= this.nextNotice) { this.nextNotice = now + every; this.alerta(C().noticeText, 'Balanceamento'); }
};

// ---------------------------------------------------------------- 1b. anúncio mundial da administração (1.81)
// Só o painel /admin chama estas funções: nenhuma mensagem de jogador chega aqui.
// horas > 0: quem entrar nesse prazo também recebe · repete > 0: volta para todos a cada N minutos · chave: um novo com a mesma chave troca o anterior
const mandaAnuncio = (w, p, a) => { const title = 'Administração · ' + RV.ANUNCIOS[a.tipo]; w.sendTo(p, { t: 'msg', ch: 'world', text: `[${RV.ANUNCIOS[a.tipo]}] ${a.text}`, sys: 1, adm: 1 }); w.sendTo(p, { t: 'banner', title, text: a.text, adm: 1 }); };
const anuncios = (w) => { const M = (w.meta = w.meta || {}); return (M.anuncios = M.anuncios || []); };
W.anuncio = function ({ text, tipo = 'aviso', horas = 0, repete = 0, chave = '' }) {
  text = RV.semDisfarce(text).replace(/\s+/g, ' ').trim().slice(0, 300); if (text.length < 3 || !RV.own(RV.ANUNCIOS, tipo)) return null;
  horas = Math.max(0, Math.min(720, +horas || 0)); repete = repete > 0 ? Math.max(5, Math.min(1440, Math.round(+repete) || 0)) : 0; if (repete && !horas) horas = 24;
  const M = (this.meta = this.meta || {}), l = anuncios(this), a = { id: (M.anuncioN = (M.anuncioN | 0) + 1), at: this.now, tipo, text, ate: horas ? this.now + horas * 60 * MIN : 0, repete, prox: this.now + repete * MIN, chave };
  if (chave) M.anuncios = l.filter((x) => x.chave !== chave); if (a.ate) { M.anuncios.push(a); M.anuncios = M.anuncios.slice(-10); }
  for (const p of this.players.values()) { (p._anVistos = p._anVistos || {})[a.id] = 1; mandaAnuncio(this, p, a); }
  touch(this); return a;
};
W.anuncioParar = function (id) { const l = anuncios(this), n = l.length; this.meta.anuncios = l.filter((a) => a.id !== id); if (this.meta.anuncios.length === n) return false; touch(this); return true; };
W.anuncioTick = function (now) {
  const l = anuncios(this); if (!l.length) return; if (l.some((a) => a.ate <= now)) { this.meta.anuncios = l.filter((a) => a.ate > now); touch(this); }
  for (const a of this.meta.anuncios) {
    const volta = a.repete && now >= a.prox; if (volta) a.prox = now + a.repete * MIN;
    for (const p of this.players.values()) { p._anT = p._anT || now; const v = (p._anVistos = p._anVistos || {}); if (volta || (!v[a.id] && now - p._anT >= 6000)) { v[a.id] = 1; mandaAnuncio(this, p, a); } }
  }
};

// ---------------------------------------------------------------- 2. missões diárias
const hash = (s) => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };
const premio = (p, xp, ouro, frag) => ({ xp: Math.floor(span(p.lvl) * xp), gold: Math.round(p.lvl * ouro), frag: p.lvl >= 80 ? frag : 0 });
// a lista do dia sai do nome, da data e do nível que o herói tinha na primeira vez que entrou naquele dia
RV.diarias = (d, nome) => {
  const h = hash(nome + d.d), L = d.lvl, out = [];
  const n = [300, 400, 500][h % 3];
  out.push({ id: 'caca', nome: 'Caçada do dia', desc: `Derrote ${n} criaturas em regiões de caça do seu nível.`, n, r: premio(d, 0.15, 60, 1) });
  let base = 1; while (RV.MAP_LEVEL['abismo_' + (base + 3)] <= L && base < 38) base++;
  if (L >= 15) out.push({ id: 'escalada', nome: 'Escalada do Abismo', desc: `Limpe três andares seguidos do Abismo das Eras: 60 criaturas no andar ${base}, depois no ${base + 1} e no ${base + 2}.`, base, n: 180, r: premio(d, 0.2, 90, 2) });
  if (L >= 15) out.push({ id: 'fenda', nome: 'Fundo da Fenda', desc: 'Limpe 3 andares numa mesma Fenda das Cinzas.', n: 3, r: premio(d, 0.2, 80, 2) });
  out.push({ id: 'chefe', nome: 'Cabeça a prêmio', desc: 'Ajude a derrotar 2 chefes.', n: 2, r: premio(d, 0.15, 80, 1) });
  if (L >= 15) out.push({ id: 'pacto', nome: 'Juramento em grupo', desc: 'Termine uma missão do Pacto com o seu grupo.', n: 1, r: premio(d, 0.25, 100, 3) });
  return out;
};
W.dailyOf = function (p) {
  const day = diaDe(this.now); let d = p.quests.daily;
  if (!d || d.d !== day) d = p.quests.daily = { d: day, lvl: p.level, p: {}, done: {}, ent: { fenda: 0, pacto: 0 }, bonus: 0 };
  return d;
};
W.pay = function (p, r, why) {
  if (r.gold) { p.gold += r.gold; p.dirty.inv = 1; } if (r.frag) this.addItem(p, 'fragmento_abissal', r.frag, true);
  this.msg(p, 'log', `${why}: ${[r.xp ? `${r.xp} de experiência` : '', r.gold ? `${r.gold} moedas` : '', r.frag ? `${r.frag} Fragmento(s) Abissal(is)` : ''].filter(Boolean).join(', ')}.`);
  if (r.xp) this.gainExp(p, r.xp);
};
W.giveRelic = function (p, luck, why) {
  const pool = RV.reliquiasPara(p.voc, p.level); if (!pool.length) return null;
  const k = pick(pool), r = RV.rollRarity(luck); this.addItem(p, k, 1, true, r); const nome = RV.itemName({ k, r });
  this.msg(p, 'log', `${why}: ${nome}!`); this.sendTo(p, { t: 'banner', title: 'Relíquia', text: nome }); this.broadcast({ t: 'msg', ch: 'world', text: `${p.name} encontrou uma relíquia: ${nome}.`, sys: 1 }); return k;
};
W.dailyAdd = function (p, id, n = 1, set) {
  const d = this.dailyOf(p), q = RV.diarias(d, p.name).find((x) => x.id === id); if (!q || d.done[id]) return;
  const antes = d.p[id] | 0, v = Math.min(q.n, set ? Math.max(antes, n) : antes + n); if (v === antes) return;
  d.p[id] = v; p.evDirty = 1; if (v < q.n) return;
  d.done[id] = 1; this.pay(p, q.r, `Missão diária concluída, ${q.nome}`); this.sendTo(p, { t: 'banner', title: 'Missão diária concluída', text: q.nome }); this.fx(p.map, p.x, p.y, 'holy');
  if (!d.bonus && RV.diarias(d, p.name).every((x) => d.done[x.id])) {
    d.bonus = 1; this.pay(p, premio(d, 0.2, 150, 3), 'Todas as missões do dia'); if (Math.random() < 0.2) this.giveRelic(p, 2, 'Prêmio do dia');
  }
};
// chamado por engine.die para cada criatura derrubada; `credited` são os heróis que ganharam experiência
W.onMonsterKill = function (t, credited) {
  const md = RV.MONSTERS[t.key], def = RV.MAPS[t.map];
  for (const p of credited) {
    if (t.semPremio) continue;
    if (md.boss) { this.dailyAdd(p, 'chefe'); if (RV.mapLevel(t.map) >= p.level - 40 && Math.random() < Math.min(1, C().relicBoss * RV.ADM.raro)) this.giveRelic(p, 2, `Relíquia de ${md.name}`); continue; }
    if (def.kind === 'pacto' || !this.isFarmZone(t.map) || t.splitChild) continue;
    if (RV.mapLevel(t.map) >= Math.min(p.level * 0.5, 150) - 5) this.dailyAdd(p, 'caca');
    if (def.abyss) { const d = this.dailyOf(p), q = RV.diarias(d, p.name).find((x) => x.id === 'escalada'); if (q && def.abyss === q.base + Math.floor((d.p.escalada | 0) / 60)) this.dailyAdd(p, 'escalada'); }
  }
};

// ---------------------------------------------------------------- entrada e saída das arenas
W.evIn = function (id) { const mi = RV.MAP_INDEX[id]; return [...this.players.values()].filter((p) => p.map === mi); };
W.evClear = function (id) { const mi = RV.MAP_INDEX[id]; for (const e of [...this.ents.values()]) if (e.kind === 'mon' && e.map === mi) this.removeEnt(e); this.ground[mi].clear(); if (this.blasts) this.blasts = this.blasts.filter((b) => b.map !== mi); };
W.evMobs = function (id) { const mi = RV.MAP_INDEX[id]; let n = 0; for (const e of this.ents.values()) if (e.kind === 'mon' && e.map === mi && !e.dead) n++; return n; };
W.evEnter = function (p, id) {
  const mi = RV.MAP_INDEX[id]; if (!eventoDe(p)) p.evRet = [p.map, p.x, p.y];
  const m = this.maps[mi]; this.tradeClose(p, 'saiu para um evento e cancelou'); this.setTravel(p, { v: 0 }); this.changeMap(p, mi, ...this.findFree(mi, ...m.temple)); p.evFalls = p.evFalls || {}; p.evDirty = 1;
};
W.evLeave = function (p) {
  if (!eventoDe(p)) return; const r = p.evRet; p.evRet = null; let mi = r && this.maps[r[0]] ? r[0] : this.maps[p.home] ? p.home : RV.MAP_INDEX.vila_brasa;
  const at = r && r[0] === mi ? [r[1], r[2]] : this.maps[mi].temple; this.changeMap(p, mi, ...this.findFree(mi, ...at)); this.sendTo(p, { t: 'evh' }); p.evDirty = 1;
};
W.evBlocked = function (p) {
  const k = RV.MAPS[p.map].kind;
  if (p.pzLock > this.now) return 'Você acabou de lutar contra um Marcado. Espere o bloqueio de combate acabar.';
  if (k === 'arena' || k === 'throne') return 'Saia desta região antes de entrar num evento.';
  return '';
};
// cair num evento não custa nada; na terceira queda o herói é levado de volta
W.eventDeath = function (p) {
  p.hp = p.maxHp; p.mp = p.maxMp; p.dmgBy.clear(); p.target = 0; p.cond = {}; this.setTravel(p, { v: 0 });
  const run = this.runOf(p), n = run ? (run.falls[p.name] = (run.falls[p.name] | 0) + 1) : 9;
  if (n >= C().eventLives) { this.sendTo(p, { t: 'death', arena: 1, text: `Você caiu ${C().eventLives} vezes e foi levado para fora. Nenhuma perda.` }); this.evLeave(p); return; }
  const mi = p.map, [x, y] = this.findFree(mi, ...this.maps[mi].temple); this.place(p, mi, x, y); this.resetView(p);
  this.sendTo(p, { t: 'death', arena: 1, text: `Você caiu, sem perder nada. Quedas: ${n} de ${C().eventLives}.` }); this.sendTo(p, { t: 'map', map: mi, x, y });
};
W.runOf = function (p) { const id = RV.MAPS[p.map].id; return (this.runs || {})[id] || null; };
const spawnAt = (w, mi, key, spot, mult = 1) => { const [sx, sy] = spot; const e = w.spawnMonster(mi, { m: key, x: sx + rnd(-3, 3), y: sy + rnd(-2, 2), summon: 1 }); e.summoned = 1; if (mult !== 1) e.hp = e.maxHp = Math.round(e.maxHp * mult); return e; };
// criaturas comuns do Bestiário com nível perto do pedido
const porNivel = {};
const criaturas = (L) => (porNivel[L] ||= (() => { const all = RV.BESTIARIO.filter((k) => !RV.MONSTERS[k].boss); for (let d = 5; ; d += 5) { const o = all.filter((k) => Math.abs(RV.MONSTERS[k].lvl - L) <= d); if (o.length >= 6) return o; } })());
// quem está parado procura o herói mais perto: a arena não deixa criatura esquecida num canto
W.evAggro = function (id) {
  const mi = RV.MAP_INDEX[id], ps = this.evIn(id).filter((p) => !p.dead); if (!ps.length) return;
  for (const e of this.ents.values()) if (e.kind === 'mon' && e.map === mi && !e.target && !e.dead) { const p = ps.reduce((a, b) => (cheb(b, e) < cheb(a, e) ? b : a)); if (cheb(p, e) <= 12) e.target = p.id; else { const dx = Math.sign(p.x - e.x), dy = Math.sign(p.y - e.y); const [x, y] = [e.x + dx, e.y + dy]; if (this.free(mi, x, y)) this.moveEnt(e, dx && dy ? (dy < 0 ? (dx > 0 ? 4 : 7) : dx > 0 ? 5 : 6) : dx ? (dx > 0 ? 1 : 3) : dy < 0 ? 0 : 2); } }
};
W.evHud = function (id, title, sub, ends) { const o = { t: 'evh', title, sub, left: Math.max(0, Math.ceil((ends - this.now) / 1000)) }; for (const p of this.evIn(id)) this.sendTo(p, o); };

// ---------------------------------------------------------------- 3. Fenda das Cinzas
RV.fendaPara = (lv) => RV.FENDAS.find((f) => lv >= f.min && lv <= f.max) || null;
W.fendaOpen = function (now) {
  const M = meta(this); M.fendaOpen = now + C().fendaEntryMin * MIN; M.fendaNext = now + C().fendaEveryMin * MIN; touch(this);
  this.alerta(`A Fenda das Cinzas se abriu! Entre pelo botão Eventos nos próximos ${C().fendaEntryMin} minutos (nível ${RV.FENDAS[0].min}+).`, 'Fenda das Cinzas');
  for (const p of this.players.values()) p.evDirty = 1;
};
W.fendaJoin = function (p) {
  const no = (t) => { this.msg(p, 'log', t); this.sendTo(p, { t: 'evErr', text: t }); return false; };
  const f = RV.fendaPara(p.level), M = meta(this), d = this.dailyOf(p); if (!f) return no(`A Fenda das Cinzas pede nível ${RV.FENDAS[0].min}.`);
  if (eventoDe(p)) return no('Você já está num evento.');
  const b = this.evBlocked(p); if (b) return no(b);
  this.runs = this.runs || {}; let run = this.runs[f.id];
  const volta = run && !run.fim && run.nomes.has(p.name) && (run.falls[p.name] | 0) < C().eventLives; // saiu ou caiu a conexão: pode voltar
  if (run && !run.fim && (run.falls[p.name] | 0) >= C().eventLives) return no('Você já caiu vezes demais nesta Fenda. Espere a próxima.');
  if (!volta) {
    if (!(M.fendaOpen > this.now)) return no(`A Fenda está fechada. Ela abre em ${mins((M.fendaNext || this.now) - this.now)} min.`);
    if (d.ent.fenda >= C().fendaDaily) return no(`Você já entrou ${C().fendaDaily} vezes hoje. Volte amanhã.`);
    if (run && run.fim) return no('Esta Fenda acabou de ser limpa. Espere a próxima.');
    if (run && run.andar > 1) return no('Este grupo já passou do primeiro andar. Espere a próxima Fenda.');
    if (!run) { this.evClear(f.id); run = this.runs[f.id] = { id: f.id, tipo: 'fenda', f, andar: 0, nomes: new Set(), falls: {}, ends: this.now + C().fendaRunMin * MIN + 20e3, prox: this.now + 20e3 }; }
    d.ent.fenda++; run.nomes.add(p.name);
  }
  this.evEnter(p, f.id); this.msg(p, 'log', `${f.nome}: limpe os cinco andares antes do tempo acabar. Cair aqui não custa nada.`); return true;
};
W.fendaFloor = function (run) {
  const f = run.f, mi = RV.MAP_INDEX[f.id], dentro = this.evIn(f.id), n = Math.max(1, dentro.length), a = ++run.andar;
  // a força acompanha a média de nível de quem está no primeiro andar (1.73): o começo da faixa não sofre mais que o fim
  if (a === 1) run.nivel = Math.min(500, dentro.reduce((s, p) => s + p.level, 0) / n);
  const L = Math.round(run.nivel * f.degraus[a - 1]), pool = criaturas(L);
  const qt = Math.min(48, Math.round((14 + a * 4) * (1 + 0.5 * (n - 1)))), spots = this.maps[mi].spots.filter(([, y]) => y < 20);
  const tipos = [pick(pool), pick(pool), pick(pool)]; for (let i = 0; i < qt; i++) spawnAt(this, mi, tipos[i % 3], spots[i % spots.length], 1 + 0.1 * (n - 1));
  if (a === 5) { const md = RV.MONSTERS[f.chefe], b = spawnAt(this, mi, f.chefe, spots[0], (0.75 + 0.25 * n) * RV.vidaDeChefe(L) / md.hp); b.forca = L / md.lvl; }
  run.prox = 0; this.alerta(a === 5 ? `Andar 5: ${RV.MONSTERS[f.chefe].name} despertou!` : `Andar ${a} de 5: ${qt} criaturas.`, f.nome, this.evIn(f.id));
};
W.fendaTick = function (now) {
  const M = meta(this), every = C().fendaEveryMin * MIN; if (!every) return;
  if (!M.fendaNext || M.fendaNext > now + every) { M.fendaNext = now + every; touch(this); }
  if (!(M.fendaWarn > now) && now >= M.fendaNext - 5 * MIN && now < M.fendaNext) { M.fendaWarn = M.fendaNext + 1; this.alerta(`A Fenda das Cinzas abre em ${mins(M.fendaNext - now)} minutos.`, 'Fenda das Cinzas'); }
  if (now >= M.fendaNext) this.fendaOpen(now);
  for (const run of Object.values(this.runs || {})) if (run.tipo === 'fenda') this.fendaRun(run, now);
};
W.fendaRun = function (run, now) {
  const f = run.f, ps = this.evIn(f.id);
  if (run.fim) { if (now >= run.fim || !ps.length) { ps.forEach((p) => this.evLeave(p)); this.evClear(f.id); if (now >= run.fim) delete this.runs[f.id]; } return; }
  if (!ps.length) { run.vazio = run.vazio || now; if (now - run.vazio > 90e3 || now >= run.ends) { this.evClear(f.id); delete this.runs[f.id]; } return; } run.vazio = 0;
  if (now >= run.ends) { this.alerta(`O tempo acabou no andar ${Math.max(1, run.andar)}.`, f.nome, ps); run.fim = now + 8e3; this.evClear(f.id); return; }
  if (run.prox && now >= run.prox) this.fendaFloor(run);
  const left = this.evMobs(f.id); if (!run.prox && !left) {
    const a = run.andar, r = (p) => ({ xp: Math.floor(span(p.level) * (a === 5 ? 0.08 : 0.02)), gold: Math.round(p.level * 12 * a), frag: p.level >= 80 && a >= 3 ? 1 : 0 });
    ps.forEach((p) => { this.pay(p, r(p), `Andar ${a} limpo`); this.dailyAdd(p, 'fenda', a, true); });
    if (a >= 5) { run.fim = now + 25e3; ps.forEach((p) => { (p.stats = p.stats || {}).fendas = (p.stats.fendas | 0) + 1; if (Math.random() < 0.15) this.giveRelic(p, 3, 'Tesouro da Fenda'); }); this.alerta(`${ps.map((p) => p.name).join(', ')} limpou a ${f.nome}!`, 'Fenda das Cinzas'); }
    else { run.prox = now + 5e3; this.alerta(`Andar ${a} limpo! O próximo se abre em 5 segundos.`, f.nome, ps); }
  }
  this.evAggro(f.id);
  this.evHud(f.id, run.fim ? 'Fenda limpa!' : `Andar ${Math.max(1, run.andar)} de 5`, run.fim ? 'Você sai em instantes' : run.prox ? 'Prepare-se' : `Restam ${left}`, run.fim || run.ends);
};

// ---------------------------------------------------------------- 4. Pacto (só para grupos)
W.pactoOpen = function (p, id) {
  const no = (t) => { this.msg(p, 'log', t); this.sendTo(p, { t: 'evErr', text: t }); return false; };
  const q = RV.PACTOS.find((x) => x.id === id); if (!q) return false; const pt = this.partyOf(p);
  this.runs = this.runs || {};
  if (!pt || pt.members.size < 2) return no('Esta missão só abre para grupos: convide pelo menos mais um herói.');
  if (eventoDe(p)) return no('Você já está num evento.'); const b = this.evBlocked(p); if (b) return no(b);
  if (p.level < q.min) return no(`${q.nome} pede nível ${q.min}.`);
  const d = this.dailyOf(p); let run = Object.values(this.runs).find((r) => r.tipo === 'pacto' && r.party === p.party && !r.fim);
  if (run && run.q !== q) return no(`Seu grupo já abriu ${run.q.nome}.`);
  if (!(run && run.nomes.has(p.name)) && d.ent.pacto >= C().pactoDaily) return no(`Você já fez ${C().pactoDaily} missões do Pacto hoje. Volte amanhã.`);
  if (run && !run.nomes.has(p.name) && run.fase !== 'espera') return no('Seu grupo já começou esta missão.');
  if (run && (run.falls[p.name] | 0) >= C().eventLives) return no('Você já caiu vezes demais nesta missão.');
  if (!run) {
    if (pt.leader !== p.id) return no('Só o líder do grupo abre a missão. Depois os outros entram.');
    const map = ['a', 'b'].map((s) => q.id + s).find((m) => !this.runs[m]); if (!map) return no('Outros grupos ocupam esta missão agora. Tente em alguns minutos.');
    this.evClear(map); run = this.runs[map] = { id: map, tipo: 'pacto', q, party: p.party, fase: 'espera', onda: 0, nomes: new Set(), falls: {}, ends: this.now + 5 * MIN, prox: 0, selo: 0 };
    const outros = [...pt.members].map((i) => this.ents.get(i)).filter((x) => x && x !== p); this.alerta(`${p.name} abriu ${q.nome}. Toque em Eventos para entrar.`, 'Missão em grupo', outros); outros.forEach((x) => { x.evDirty = 1; this.sendTo(x, { t: 'evAsk', id: q.id, nome: q.nome, de: p.name }); });
  }
  if (!run.nomes.has(p.name)) { run.nomes.add(p.name); d.ent.pacto++; }
  this.evEnter(p, run.id); this.msg(p, 'log', `${q.nome}: a missão começa quando dois ou mais do grupo estiverem aqui dentro.`); return true;
};
const PACTO_ONDAS = 3, SELO_MS = 4000;
// provas entre as ondas e o chefe: devolvem [passou?, texto do painel]. Todas exigem dois heróis de pé.
const perto = (ps, [x, y], d = 1) => ps.filter((p) => Math.abs(p.x - x) <= d && Math.abs(p.y - y) <= d);
const RUNAS = [[0, 3], [1, 2], [0, 1]], CHAMA_MS = 10e3, ALTAR_MS = 30e3, CERCO_MS = 75e3;
const doisSelos = (w, run, ps, now, ids, ms) => {
  const mi = RV.MAP_INDEX[run.id], pts = ids.map((i) => w.maps[mi].selos[i]), em = pts.map((s) => perto(ps, s)[0]), ok = em[0] && em[1] && em[0] !== em[1];
  pts.forEach(([x, y], i) => w.fx(mi, x, y, em[i] ? 'holy' : 'teleport')); run.selo = ok ? run.selo || now : 0;
  return [ok && now - run.selo >= ms, em.filter(Boolean).length, ok];
};
const PROVAS = {
  selos(w, run, ps, now) { const [ok, n, seg] = doisSelos(w, run, ps, now, [0, 1], SELO_MS); return [ok, `Selos: ${n} de 2` + (seg ? ' · segurem!' : '')]; },
  chamas(w, run, ps, now) {
    const mi = RV.MAP_INDEX[run.id]; run.fogo = run.fogo || [0, 0, 0, 0]; run.quem = run.quem || [];
    w.maps[mi].selos.forEach((s, i) => { const [p] = perto(ps, s); if (p) { run.fogo[i] = now + CHAMA_MS; run.quem[i] = p.id; } w.fx(mi, s[0], s[1], run.fogo[i] > now ? 'fire' : 'teleport'); });
    const n = run.fogo.filter((t) => t > now).length; return [n === 4 && new Set(run.quem).size >= 2, `Chamas acesas: ${n} de 4`];
  },
  altar(w, run, ps, now) {
    const mi = RV.MAP_INDEX[run.id], [x, y] = w.maps[mi].selos[0], n = perto(ps, [x, y], 2).length; if (n >= 2) run.feito = (run.feito | 0) + Math.min(2000, now - run.antes);
    w.fx(mi, x, y, n >= 2 ? 'holy' : 'teleport'); return [(run.feito | 0) >= ALTAR_MS, `Altar: ${n} de 2 heróis · ${Math.min(30, Math.floor((run.feito | 0) / 1000))} de 30 s`];
  },
  irmaos() { return [true, '']; },
  runas(w, run, ps, now) { run.volta = run.volta | 0; const [ok, n] = doisSelos(w, run, ps, now, RUNAS[run.volta], 3000); if (ok) { run.volta++; run.selo = 0; if (run.volta < RUNAS.length) w.alerta('As runas mudaram de lugar!', run.q.nome, ps); } return [run.volta >= RUNAS.length, `Runas: ${n} de 2 · volta ${Math.min(3, run.volta + 1)} de 3`]; },
  cerco(w, run, ps, now) { if (ps.length >= 2) run.feito = (run.feito | 0) + Math.min(2000, now - run.antes); return [(run.feito | 0) >= CERCO_MS, `Resistam: ${Math.max(0, Math.ceil((CERCO_MS - (run.feito | 0)) / 1000))} s`]; },
};
W.pactoWave = function (run, extra) {
  const mi = RV.MAP_INDEX[run.id], n = Math.max(2, this.evIn(run.id).length), pool = criaturas(run.q.nivel + run.onda * 2), spots = this.maps[mi].spots.filter(([, y]) => y < 20);
  const qt = extra ? n * 2 : Math.min(30, 6 + n * 3 + run.onda * 2), tipos = [pick(pool), pick(pool)]; for (let i = 0; i < qt; i++) spawnAt(this, mi, tipos[i % 2], spots[i % spots.length], 1.3);
};
W.pactoTick = function (now) { for (const run of Object.values(this.runs || {})) if (run.tipo === 'pacto') this.pactoRun(run, now); else if (run.tipo === 'fenrir') this.fenrirRun(run, now); };
W.pactoRun = function (run, now) {
  const id = run.id, mi = RV.MAP_INDEX[id], q = run.q, end = (t) => { this.evIn(id).forEach((p) => { if (t) this.msg(p, 'log', t); this.evLeave(p); }); this.evClear(id); delete this.runs[id]; };
  for (const p of this.evIn(id)) if (!run.fim && p.party !== run.party) { this.msg(p, 'log', 'Você saiu do grupo e da missão.'); this.evLeave(p); }
  const ps = this.evIn(id); if (run.fim) { if (now >= run.fim || !ps.length) end(''); else this.evHud(id, 'Pacto cumprido!', 'Você sai em instantes', run.fim); return; }
  if (!ps.length) { run.vazio = run.vazio || now; if (now - run.vazio > 60e3) end(''); return; } run.vazio = 0;
  if (now >= run.ends) return end('O tempo do Pacto acabou.');
  const left = this.evMobs(id); let sub = '';
  if (run.fase === 'espera') {
    sub = 'Esperando o grupo: ' + ps.length + ' de 2'; if (ps.length >= 2) { run.prox = run.prox || now + 15e3; sub = 'Começa em instantes'; if (now >= run.prox) { run.fase = 'ondas'; run.prox = 0; run.ends = now + C().pactoRunMin * MIN; run.onda = 1; this.pactoWave(run); this.alerta('Primeira onda!', q.nome, ps); } } else run.prox = 0;
  } else if (run.fase === 'ondas') {
    sub = `Onda ${run.onda} de ${PACTO_ONDAS} · restam ${left}`;
    if (!left) { if (run.onda < PACTO_ONDAS) { run.onda++; this.pactoWave(run); this.alerta(`Onda ${run.onda} de ${PACTO_ONDAS}!`, q.nome, ps); }
      else { run.fase = 'selos'; run.prox = now + 12e3; run.antes = now; ps.forEach((p) => { p.autoHunt = false; p.dirty.stats = 1; }); this.alerta(q.prova ? q.desc : 'Dois heróis precisam ficar ao mesmo tempo sobre os dois selos de luz, à esquerda e à direita.', q.nome, ps); } }
  } else if (run.fase === 'selos') {
    const r = PROVAS[q.prova || 'selos'](this, run, ps, now); sub = r[1]; run.antes = now;
    const cerco = q.prova === 'cerco'; if (now >= run.prox && left < (cerco ? 40 : 8) && q.prova !== 'irmaos') { run.prox = now + (cerco ? 10e3 : 20e3); this.pactoWave(run, true); }
    if (r[0]) { run.fase = 'chefe'; const s0 = this.maps[mi].spots; [q.chefe, q.chefe2].filter(Boolean).forEach((k, i) => { spawnAt(this, mi, k, q.chefe2 ? s0[1 + i] : s0[0], 0.5 + 0.25 * ps.length).pactoBoss = 1; });
      this.alerta(q.chefe2 ? `${RV.MONSTERS[q.chefe].name} e ${RV.MONSTERS[q.chefe2].name} despertaram!` : `${RV.MONSTERS[q.chefe].name} despertou!`, q.nome, ps); }
  } else if (run.fase === 'chefe') {
    const vivos = [...this.ents.values()].filter((e) => e.map === mi && e.pactoBoss && !e.dead); sub = 'Derrotem o chefe';
    if (q.chefe2 && vivos.length === 2) { run.cai = 0; sub = 'Derrotem os dois irmãos juntos'; }
    if (q.chefe2 && vivos.length === 1) { // o irmão caído volta com metade da vida e sem prêmio
      run.cai = run.cai || now; const falta = Math.ceil((run.cai + 20e3 - now) / 1000); sub = `Derrubem o outro em ${Math.max(0, falta)} s`;
      if (falta <= 0) { const k = vivos[0].key === q.chefe ? q.chefe2 : q.chefe, e = spawnAt(this, mi, k, this.maps[mi].spots[0], 0.25 + 0.125 * ps.length); e.pactoBoss = e.semPremio = e.splitChild = 1; run.cai = 0; this.alerta(`${RV.MONSTERS[k].name} voltou! Derrubem os dois quase juntos.`, q.nome, ps); }
    }
    if (!vivos.length) { run.fim = now + 25e3; this.evClear(id);
      ps.forEach((p) => { const L = Math.min(p.level, q.nivel + 45); /* missão fácil demais paga como missão fácil */ this.pay(p, { xp: Math.floor(span(L) * 0.2), gold: L * 90, frag: L >= 80 ? 2 : 0 }, `${q.nome} cumprido`); (p.stats = p.stats || {}).pactos = (p.stats.pactos | 0) + 1; this.dailyAdd(p, 'pacto'); if (Math.random() < 0.25) this.giveRelic(p, 3, 'Tesouro do Pacto'); });
      this.alerta(`${ps.map((p) => p.name).join(', ')} cumpriram ${q.nome}!`, 'Missão em grupo'); }
  }
  this.evAggro(id); if (!run.fim) this.evHud(id, q.nome, sub, run.ends);
};

// ---------------------------------------------------------------- 4b. O Covil de Fenrir (1.80)
// Abre com um convite, forjado na bigorna. Sozinho o Fenrir tem força de nível 200; em grupo, a da média do grupo
// (de 80 a 200). Todo herói de pé no covil quando ele cai recebe peças divinas da sua vocação que ainda não tem.
RV.fenrirForca = (niveis, solo) => (solo ? RV.FENRIR.solo : Math.max(RV.FENRIR.min, Math.min(RV.FENRIR.solo, Math.round(niveis.reduce((a, b) => a + b, 0) / niveis.length))));
RV.fenrirVida = (L, n) => Math.round(5 * Math.pow(L, 1.15) * (FEN_BASE + L * FEN_NIVEL) * (n <= 1 ? 1 : 0.5 + 0.42 * n));
RV.divinoRaridade = (L) => (L >= 200 ? 4 : L >= 140 ? 3 : 2);
const FEN_BASE = 200, FEN_NIVEL = 0.6, FEN_GOLPE = 4, FEN_MIN = 15; // medido com robôs na 1.80: sozinho no 200, 3 a 7 min e 30 a 60 poções
// maior raridade que o herói já tem de uma peça (mochila, corpo, baú ou esperando espaço); -1 = não tem
const temPeca = (p, k) => [...p.bp, ...(p.bolsas || []).flatMap((b) => b.itens), ...(p.depot || []), ...(p.overflow || []), ...Object.values(p.eq)].reduce((m, i) => (i && i.k === k ? Math.max(m, RV.rarIdx(i.r)) : m), -1);
RV.divinosQueTem = (p) => (RV.DIVINOS[p.voc] || []).filter((k) => temPeca(p, k) >= 0).length;
W.divinoPremio = function (p, L) {
  const r = RV.divinoRaridade(L), falta = RV.DIVINOS[p.voc].map((k) => [k, temPeca(p, k)]).filter(([, t]) => t < r), novas = [];
  for (let i = 0; i < RV.ADM.pecas && falta.length; i++) { // primeiro o que ele não tem; depois, versões melhores
    const zero = falta.filter(([, t]) => t < 0), alvo = pick(zero.length ? zero : falta); falta.splice(falta.indexOf(alvo), 1); this.addItem(p, alvo[0], 1, true, r); novas.push(RV.itemName({ k: alvo[0], r }));
  }
  p.dirty.inv = 1; if (novas.length) { this.msg(p, 'log', `Conjunto divino: ${novas.join(', ')}!`); this.sendTo(p, { t: 'banner', title: 'Conjunto divino', text: novas.join(', ') }); }
  else { this.pay(p, { gold: L * 400, frag: 5 }, 'Você já tem todas as peças divinas desta força'); }
  return novas;
};
W.fenrirOpen = function (p) {
  const F = RV.FENRIR, no = (t) => { this.msg(p, 'log', t); this.sendTo(p, { t: 'evErr', text: t }); return false; };
  if (eventoDe(p)) return no('Você já está num evento.'); const b = this.evBlocked(p); if (b) return no(b);
  const pt = this.partyOf(p), grupo = !!(pt && pt.members.size >= 2); this.runs = this.runs || {};
  if (p.level < F.min) return no(`${F.nome} pede nível ${F.min} em grupo ou ${F.solo} sozinho.`);
  let run = Object.values(this.runs).find((r) => r.tipo === 'fenrir' && !r.fim && (r.nomes.has(p.name) || (grupo && r.party === p.party)));
  if (run) { if (!run.nomes.has(p.name) && run.fase !== 'espera') return no('Seu grupo já começou esta luta.'); if ((run.falls[p.name] | 0) >= C().eventLives) return no('Você já caiu vezes demais nesta luta.'); }
  else {
    if (grupo && pt.leader !== p.id) return no('Só o líder do grupo abre o covil. Depois os outros entram.');
    if (!grupo && p.level < F.solo) return no(`Sozinho, só a partir do nível ${F.solo}. Em grupo, basta que todos tenham nível ${F.min}.`);
    if (this.count(p, 'convite_fenrir') < 1) return no('Você precisa do Convite da Lua Devorada. Borin, na Vila de Brasa, ensina a fazer.');
    const map = F.mapas.find((m) => !this.runs[m]); if (!map) return no('Todos os covis estão ocupados. Tente em alguns minutos.');
    this.evClear(map); run = this.runs[map] = { id: map, tipo: 'fenrir', party: grupo ? p.party : 0, dono: p.name, fase: 'espera', nomes: new Set(), falls: {}, ends: this.now + 4 * MIN, prox: 0, uivos: 0 };
    if (grupo) [...pt.members].map((i) => this.ents.get(i)).filter((x) => x && x !== p).forEach((x) => { x.evDirty = 1; this.alerta(`${p.name} abriu ${F.nome}. Toque em Eventos para entrar.`, 'Missão em grupo', [x]); this.sendTo(x, { t: 'evAsk', id: 'fenrir', nome: F.nome, de: p.name }); });
  }
  run.nomes.add(p.name); this.evEnter(p, run.id); this.msg(p, 'log', run.party ? 'O convite só é gasto quando a luta começar, com dois ou mais heróis aqui dentro.' : 'O convite só é gasto quando a luta começar.'); return true;
};
W.fenrirRun = function (run, now) {
  const F = RV.FENRIR, id = run.id, mi = RV.MAP_INDEX[id], end = (t) => { this.evIn(id).forEach((p) => { if (t) this.msg(p, 'log', t); this.evLeave(p); }); this.evClear(id); delete this.runs[id]; };
  for (const p of this.evIn(id)) if (run.party && !run.fim && p.party !== run.party) { this.msg(p, 'log', 'Você saiu do grupo e da missão.'); this.evLeave(p); }
  const ps = this.evIn(id); if (run.fim) { if (now >= run.fim || !ps.length) end(''); else this.evHud(id, 'Fenrir caiu!', 'Você sai em instantes', run.fim); return; }
  if (!ps.length) { run.vazio = run.vazio || now; if (now - run.vazio > 60e3) end(''); return; } run.vazio = 0;
  if (now >= run.ends) return end(run.fase === 'espera' ? 'O grupo não chegou a tempo. O convite continua com você.' : 'Fenrir se cansou de esperar e sumiu na neve.');
  let sub = '';
  if (run.fase === 'espera') {
    const pt = run.party && this.parties.get(run.party), ok = !run.party || ps.length >= 2;
    sub = ok ? 'Começa em instantes' : 'Esperando o grupo: ' + ps.length + ' de 2';
    if (!ok) run.prox = 0; else { if (!run.prox) run.prox = now + (run.party ? 20e3 : 10e3); if (pt && ps.length >= pt.members.size) run.prox = Math.min(run.prox, now + 6e3); }
    if (ok && now >= run.prox) {
      const dono = ps.find((p) => p.name === run.dono); if (!dono || this.count(dono, 'convite_fenrir') < 1) return end('Quem abriu o covil precisa estar aqui com o convite.');
      this.removeItem(dono, 'convite_fenrir', 1); dono.dirty.inv = 1;
      run.L = RV.fenrirForca(ps.map((p) => p.level), !run.party); run.n = ps.length; run.fase = 'luta'; run.ends = now + FEN_MIN * MIN;
      const e = spawnAt(this, mi, 'fenrir', this.maps[mi].spots[0]); e.hp = e.maxHp = RV.fenrirVida(run.L, run.n); run.golpe = run.party ? FEN_GOLPE : 3.2; e.base = e.forca = run.golpe * (0.45 * run.L + 10) / (0.45 * 200 + 10); e.fenrir = 1; run.chefe = e.id;
      this.alerta(`${RV.MONSTERS.fenrir.name} despertou, com força de nível ${run.L}!`, F.nome, ps);
    }
  } else {
    const e = this.ents.get(run.chefe), vivo = e && !e.dead; sub = vivo ? `Fenrir: ${Math.ceil((100 * e.hp) / e.maxHp)}% · força ${run.L}` : '';
    if (vivo) {
      const f = e.hp / e.maxHp; // uiva em 75%, 50% e 25%: chama crias; no último quarto fica mais forte
      if (run.uivos < 3 && f <= 0.75 - 0.25 * run.uivos) { run.uivos++; const n = 1 + run.n; for (let i = 0; i < Math.min(8, n); i++) { const c = spawnAt(this, mi, 'cria_fenrir', [e.x, e.y]); c.hp = c.maxHp = Math.round(5 * Math.pow(run.L, 1.15) * 2.2); c.forca = e.base / run.golpe; c.semPremio = c.splitChild = 1; }
        if (run.uivos === 3) e.forca = e.base * 1.2; this.fx(mi, e.x, e.y, 'ice'); this.alerta(run.uivos === 3 ? 'Fenrir uiva em fúria! Ele está mais forte.' : 'Fenrir uiva e chama suas crias!', F.nome, ps); }
    } else {
      run.fim = now + 30e3; this.evClear(id);
      ps.forEach((p) => { this.divinoPremio(p, run.L); this.pay(p, { xp: Math.floor(span(Math.min(p.level, run.L + 45)) * 0.35), gold: run.L * 200, frag: 3 }, 'Fenrir derrotado'); (p.stats = p.stats || {}).fenrir = (p.stats.fenrir | 0) + 1; });
      this.broadcast({ t: 'msg', ch: 'world', text: `[${F.nome}] ${ps.map((p) => p.name).join(', ')} ${ps.length > 1 ? 'derrotaram' : 'derrotou'} Fenrir!`, sys: 1 });
    }
  }
  this.evAggro(id); if (!run.fim) this.evHud(id, F.nome, sub, run.ends);
};

// ---------------------------------------------------------------- 4c. ajustes do administrador (/admin)
const faixa = (v, a, b) => (Number.isFinite(+v) ? Math.max(a, Math.min(b, Math.round(+v * 100) / 100)) : null);
W.admLoad = function () { const m = (this.meta = this.meta || {}); RV.ADM = Object.assign(RV.ADM_PADRAO(), m.adm || {}); this.broadcast({ t: 'adm', adm: RV.ADM }); };
W.admSet = function (o) { // aceita só valores válidos; 1 = normal
  const m = (this.meta = this.meta || {}), a = Object.assign(RV.ADM_PADRAO(), JSON.parse(JSON.stringify(m.adm || {})));
  if (o.maps) { const x = faixa(o.mult, 0.1, 20); if (x == null || !Array.isArray(o.maps)) return false; for (const id of o.maps) if (RV.own(RV.MAP_INDEX, id) != null && !RV.MAPS[RV.MAP_INDEX[id]].evento) { if (x === 1) delete a.xp[id]; else a.xp[id] = x; } }
  if (o.item) { const x = faixa(o.mult, 0, 100); if (x == null || !RV.own(RV.ITEMS, o.item)) return false; if (x === 1) delete a.itens[o.item]; else a.itens[o.item] = Math.max(0.01, x); }
  for (const [k, lo, hi] of [['raro', 0.1, 50], ['sorte', 0.1, 50], ['pecas', 1, 5]]) if (o[k] != null) { const x = faixa(o[k], lo, hi); if (x == null) return false; a[k] = k === 'pecas' ? Math.round(x) : x; }
  m.adm = a; touch(this); this.admLoad(); return true;
};

// ---------------------------------------------------------------- 5. Mercador das Brumas
const MERC_CIDADES = () => RV.MAPS.map((d, i) => i).filter((i) => RV.MAPS[i].kind === 'town');
const MERC_FORA = () => ['campos_aurora', 'bosque_sussurrante', 'costa_naufragios', 'vale_ventos', 'deserto_kahrsun', 'picos_gelo', 'selva_ixtal', 'ermos_cinza', 'floresta_lunar'].map((k) => RV.MAP_INDEX[k]).filter((i) => i != null);
const PRECO_R = [1, 1.6, 2.6, 4.5, 8];
RV.mercStock = () => {
  const out = []; for (const voc of Object.keys(RV.VOCATIONS)) { const pool = RV.RELIQUIAS.filter((k) => RV.ITEMS[k].voc.includes(voc)); for (let i = 0; i < 3 && pool.length; i++) { const k = pool.splice(Math.floor(Math.random() * pool.length), 1)[0], x = Math.random(), r = x < 0.05 ? 4 : x < 0.2 ? 3 : x < 0.55 ? 2 : 1; out.push({ k, r, price: Math.round(RV.ITEMS[k].lvl ** 2 * 22 * PRECO_R[r] / 100) * 100, left: 1 }); } }
  out.push({ k: 'fragmento_abissal', r: 0, price: 15000, left: 10 }, { k: 'pergaminho_mestre', r: 0, price: 6000, left: 10 }); return out;
};
W.mercGo = function () { if (!this.merc) return; const e = this.ents.get(this.merc.id); if (e) { for (const p of this.players.values()) if (p.talk === e.id) { p.talk = null; p.open = null; this.sendTo(p, { t: 'npc', close: 1 }); this.sendTo(p, { t: 'shop', close: 1 }); } this.fx(e.map, e.x, e.y, 'teleport'); this.removeEnt(e); } this.merc = null; for (const p of this.players.values()) p.evDirty = 1; };
W.mercCome = function (now, mapId) {
  this.mercGo(); const M = meta(this), cidade = mapId ? RV.MAPS[RV.MAP_INDEX[mapId]].kind === 'town' : !M.mercCidade; M.mercCidade = cidade ? 1 : 0; // uma vez na cidade, uma vez fora
  const list = (cidade ? MERC_CIDADES() : MERC_FORA()).filter((i) => RV.MAPS[i].id !== M.mercLast), mi = mapId ? RV.MAP_INDEX[mapId] : pick(list); M.mercLast = RV.MAPS[mi].id; M.mercNext = now + C().mercEveryMin * MIN; touch(this);
  const m = this.maps[mi], d = RV.NPCS.mercador; const at = cidade ? m.temple : m.exits.length ? [m.exits[0].x, m.exits[0].y] : m.temple; let spot = null;
  // longe dos outros NPCs: colado num deles, era o vizinho quem respondia ao jogador (1.79)
  const outros = [...this.ents.values()].filter((e) => e.kind === 'npc' && e.map === mi), longe = (x, y) => outros.every((e) => cheb(e, { x, y }) >= 4);
  for (let r = 3; r < 13 && !spot; r++) for (let i = 0; i < 24 && !spot; i++) { const x = at[0] + rnd(-r, r), y = at[1] + rnd(-r, r); if (m.inb(x, y) && Math.max(Math.abs(x - at[0]), Math.abs(y - at[1])) >= 2 && longe(x, y) && this.free(mi, x, y) && !m.exitAt(x, y) && [[1, 0], [-1, 0], [0, 1], [0, -1]].every(([a, b]) => m.walkable(x + a, y + b))) spot = [x, y]; }
  const [x, y] = spot || this.findFree(mi, at[0] + 1, at[1] + 1); const e = this.addEnt({ kind: 'npc', key: 'mercador', name: d.name, map: mi, x, y, dir: 2, hp: 100, maxHp: 100, speed: 0, home: [x, y], stock: RV.mercStock() });
  this.merc = { id: e.id, map: mi, until: now + C().mercStayMin * MIN, cidade }; this.fx(mi, x, y, 'teleport'); for (const p of this.players.values()) p.evDirty = 1;
  if (cidade) this.alerta(`${d.name}, chegou a ${m.name} com relíquias raras. Ele parte em ${C().mercStayMin} minutos.`, 'Mercador raro na cidade');
  else this.broadcast({ t: 'msg', ch: 'world', text: 'Viram o Mercador das Brumas longe das cidades. Quem o encontrar primeiro escolhe primeiro.', sys: 1 });
  return e;
};
W.mercTick = function (now) {
  const M = meta(this), every = C().mercEveryMin * MIN; if (!every) return;
  if (!M.mercNext || M.mercNext > now + every) { M.mercNext = now + Math.min(every, 10 * MIN); touch(this); }
  if (this.merc) { if (now >= this.merc.until) { const c = this.merc.cidade, nome = RV.MAPS[this.merc.map].name; this.mercGo(); if (c) this.broadcast({ t: 'msg', ch: 'world', text: `O Mercador das Brumas deixou ${nome}.`, sys: 1 }); } else if (this.merc.cidade && !this.merc.fim && this.merc.until - now <= 5 * MIN) { this.merc.fim = 1; this.alerta(`O Mercador das Brumas parte de ${RV.MAPS[this.merc.map].name} em 5 minutos.`, 'Mercador raro na cidade'); } }
  if (!this.merc && now >= M.mercNext) this.mercCome(now);
};
// loja com estoque próprio: peças únicas, com raridade e preço do dia
const openShop0 = W.openShop, buy0 = W.buy;
W.openShop = function (p, npc) {
  if (!npc.stock) return openShop0.call(this, p, npc);
  p.open = { type: 'npc', npc: npc.id }; this.sendTo(p, { t: 'shop', npc: npc.name, raro: 1, buy: npc.stock.filter((s) => s.left > 0).map((s) => [s.k, s.price, s.r, s.left]), sell: [] });
};
W.buy = function (p, k, n) {
  const npc = p.talk && this.ents.get(p.talk); if (!npc || !npc.stock) return buy0.call(this, p, k, n); if (!this.shopNpc(p)) return;
  const s = npc.stock.find((x) => x.k === k), it = RV.ITEMS[k]; if (!s || s.left <= 0) { this.npcSay(npc, p, 'Essa peça já tem outro dono.'); return this.openShop(p, npc); }
  n = Math.min(n, s.left); const cost = s.price * n; if (p.gold < cost) return this.npcSay(npc, p, 'Você não tem moedas suficientes.');
  if (!this.canAdd(p, k, n, s.r)) return this.msg(p, 'log', 'Sua mochila está cheia.');
  p.gold -= cost; s.left -= n; p.dirty.inv = 1; this.addItem(p, k, n, false, s.r); this.msg(p, 'log', `Comprou ${n}x ${RV.itemName({ k, r: s.r })} por ${cost} moedas.`);
  if (it.relic) this.broadcast({ t: 'msg', ch: 'world', text: `${p.name} comprou ${RV.itemName({ k, r: s.r })} do Mercador das Brumas.`, sys: 1 });
  for (const o of this.players.values()) if (o.talk === npc.id && o.open && o.open.npc === npc.id) this.openShop(o, npc); // quem está olhando vê o estoque mudar
};

// comando de teste (só com testCommands): /evento fenda | aviso | mercador [mapa] | andar
W.evTest = function (arg) {
  const [q, a] = String(arg || '').split(' ');
  if (q === 'fenda') this.fendaOpen(this.now); else if (q === 'aviso') this.nextNotice = this.now; else if (q === 'mercador') this.mercCome(this.now, RV.MAP_INDEX[a] != null ? a : undefined);
  else if (q === 'andar') for (const r of Object.values(this.runs || {})) this.evClear(r.id);
};

// ---------------------------------------------------------------- painel de eventos do jogador
W.evView = function (p) {
  const M = meta(this), now = this.now, d = this.dailyOf(p), f = RV.fendaPara(p.level), run = f && (this.runs || {})[f.id], pt = this.partyOf(p), s = (t) => Math.max(0, Math.ceil((t - now) / 1000));
  const meu = Object.values(this.runs || {}).find((r) => r.tipo === 'pacto' && p.party && r.party === p.party && !r.fim);
  return { t: 'ev', aqui: eventoDe(p) ? 1 : 0,
    fenda: { nome: f ? f.nome : '', min: RV.FENDAS[0].min, open: M.fendaOpen > now ? s(M.fendaOpen) : 0, next: s(M.fendaNext || now), usos: d.ent.fenda, max: C().fendaDaily, volta: run && !run.fim && run.nomes.has(p.name) ? 1 : 0 },
    pacto: { grupo: pt ? pt.members.size : 0, lider: pt && pt.leader === p.id ? 1 : 0, usos: d.ent.pacto, max: C().pactoDaily, lista: RV.PACTOS.slice().sort((a, b) => a.min - b.min).map((q) => ({ id: q.id, nome: q.nome, min: q.min, desc: q.desc, aberta: meu && meu.q === q ? 1 : 0 })) },
    fenrir: { min: RV.FENRIR.min, solo: RV.FENRIR.solo, convites: this.count(p, 'convite_fenrir'), pecas: RV.divinosQueTem(p), missao: ((this.sideState(p).corrente_partida || {}).s) | 0,
      aberta: Object.values(this.runs || {}).some((r) => r.tipo === 'fenrir' && !r.fim && (r.nomes.has(p.name) || (p.party && r.party === p.party && r.fase === 'espera'))) ? 1 : 0 },
    merc: this.merc ? { cidade: this.merc.cidade ? RV.MAPS[this.merc.map].name : '', left: s(this.merc.until) } : { next: s(M.mercNext || now) },
    diarias: RV.diarias(d, p.name).map((q) => ({ id: q.id, nome: q.nome, desc: q.desc, n: q.n, p: d.p[q.id] | 0, ok: d.done[q.id] ? 1 : 0, r: q.r })), bonus: d.bonus };
};
const sys0 = W.handleSys;
W.handleSys = function (p, m) {
  switch (m.t) {
    case 'ev': p.evWatch = this.now + 10 * MIN; return this.sendTo(p, this.evView(p));
    case 'evOff': p.evWatch = 0; return;
    case 'evFenda': return void this.fendaJoin(p);
    case 'evPacto': return void this.pactoOpen(p, String(m.id || ''));
    case 'evFenrir': return void this.fenrirOpen(p);
    case 'evSair': return this.evLeave(p);
  }
  return sys0.call(this, p, m);
};
const tick0 = W.sysTick;
W.sysTick = function (now) {
  tick0.call(this, now); if (now < (this.nextEv || 0)) return; this.nextEv = now + 1000;
  this.noticeTick(now); this.anuncioTick(now); this.fendaTick(now); this.pactoTick(now); this.mercTick(now);
  // 1.75: quem já tinha nível para as magias novas é avisado uma vez
  for (const p of this.players.values()) if (p.level >= 50 && !(p.flags || {}).magias175) { (p.flags ||= {}).magias175 = 1; const n = Object.values(RV.SPELLS).filter((s) => s.voc && s.voc.includes(p.voc) && s.lvl >= 50 && s.lvl <= p.level).length; this.msg(p, 'log', `Você já domina ${n} magia(s) nova(s). Abra Magias para usar ou pôr na barra.`); this.sendTo(p, { t: 'banner', title: 'Magias novas', text: `Você já domina ${n} magia(s) nova(s). Abra Magias para usar ou pôr na barra.` }); }
  for (const p of this.players.values()) if (p.evDirty && p.evWatch > now) { p.evDirty = 0; this.sendTo(p, this.evView(p)); }
};
if (RV.ACHIEVEMENTS) RV.ACHIEVEMENTS.push(
  { id: 'fundo_fenda', nome: 'Fundo da Fenda', desc: 'Limpe os cinco andares da Fenda das Cinzas 10 vezes.', titulo: 'Andarilho da Fenda', ok: (p) => ((p.stats || {}).fendas | 0) >= 10 },
  { id: 'pacto_cumprido', nome: 'Palavra Dada', desc: 'Cumpra 10 missões do Pacto em grupo.', titulo: 'Guardião do Pacto', ok: (p) => ((p.stats || {}).pactos | 0) >= 10 },
  { id: 'fenrir', nome: 'A Corrente Refeita', desc: 'Derrote Fenrir.', titulo: 'Domador de Fenrir', ok: (p) => ((p.stats || {}).fenrir | 0) >= 1 });
})();
