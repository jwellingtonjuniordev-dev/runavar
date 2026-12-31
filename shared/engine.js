// Motor autoritativo do mundo de Runavar (roda no servidor; também roda no navegador no modo offline)
(function () {
const RV = (globalThis.RV = globalThis.RV || {});

RV.CONFIG = {
  tickMs: 100,
  pvpMinLevel: 8,            // "Marca dormente": abaixo deste nível ninguém ataca nem é atacado por Marcados
  whiteSkullMs: 3 * 60e3,    // Marca Branca após agredir um inocente
  redSkullMs: 30 * 60e3,     // Marca Rubra
  fragsForRed: 3, fragWindowMs: 24 * 3600e3,
  pzLockMs: 60e3,            // bloqueio de zona de proteção após combate PvP
  logoutBlockMs: 60e3,
  respawnMs: 60e3, bossRespawnMs: 3 * 60e3,
  lootLockMs: 10e3, corpseMs: 3 * 60e3, playerCorpseMs: 10 * 60e3, // corpo de herói morto por monstro: 10 min, reservado ao dono
  expRate: 1, lootRate: 1,
  nearRange: 3, // distância para pedir grupo ou negociação (botão ao se aproximar)
  partyMax: 8, partyInviteMs: 60e3, partyRange: 20, partyLootRange: 12, // grupo: membros, validade do convite, distância para dividir XP
  partyVocBonus: 0.1,        // +10% de XP por vocação diferente no grupo (além da primeira)
  attackMs: 2000,
  pvpSpellMs: 1000,          // intervalo entre magias de ataque que atingem outro jogador
  farmXp: 0.4,               // multiplicador da experiência dos monstros (caça); era 3 até a 1.63 e 1 até a 1.71
  huntBonus: { guardiao: 1.35, ritualista: 1.25 }, // dano extra só contra monstros: as duas vocações caçavam mais devagar (1.72 e 1.73)
  // 1.72: um golpe de outro jogador tira no máximo esta parte da vida total de quem apanha (por vocação)
  // Um valor para cada nível de pvpCapLevels; entre eles, muda em linha reta (1.73)
  // 1.90: acerto fino por dupla de vocações. Positivo: a primeira da dupla bate mais forte na segunda (e apanha menos dela). Medido com robôs até perto de 50% de vitórias.
  pvpParLevels: [30, 40, 50, 65, 72, 80, 90, 95, 100, 110, 120, 150, 200],
  pvpPar: { 'guardiao>batedor': [0.07, 0.07, 0.056, 0.042, 0.056, 0.056, 0.056, 0.07, 0.021, 0, 0, 0.021, 0], 'guardiao>ritualista': [-0.028, -0.127, -0.098, -0.105, -0.091, -0.07, -0.028, -0.007, -0.056, -0.049, -0.021, -0.014, 0.007], 'guardiao>arcanista': [0, 0, 0.021, -0.014, -0.042, 0.014, 0.042, 0.056, 0.021, 0.014, 0.014, 0, -0.007], 'batedor>arcanista': [0.056, 0.049, 0.042, -0.028, -0.07, 0, 0, 0, 0, 0, 0, -0.021, -0.007], 'batedor>ritualista': [-0.007, -0.07, 0, 0, -0.007, 0.021, 0.035, 0.035, 0.021, 0.014, 0, 0, 0], 'arcanista>ritualista': [0.098, 0.098, 0.098, 0.113, 0.098, 0.014, 0.028, 0.028, 0.028, 0.014, 0, 0.014, 0] },
  pvpCapLevels: [30, 50, 80, 100, 120, 150, 200],
  pvpHitCap: { guardiao: [0.115, 0.13, 0.116, 0.13, 0.13, 0.128, 0.122], batedor: [0.2, 0.162, 0.13, 0.127, 0.13, 0.125, 0.125], arcanista: [0.13, 0.15, 0.165, 0.165, 0.17, 0.17, 0.165], ritualista: [0.124, 0.162, 0.2, 0.2, 0.21, 0.23, 0.23] }, // refeito na 1.75, com as magias novas
  reflectCap: 0.03,          // 1.73: criatura Espelhada devolve no máximo esta parte da vida do herói, uma vez por segundo
  pvpHealCap: 0.05, pvpHealMs: 10e3, // 1.72: até 10 s depois do último golpe de um jogador, cada poção ou magia de cura devolve no máximo 5% da vida
  abyssXp: 0.75,
  huntMinLevel: 8,           // a caça automática só se libera a partir deste nível             // o Abismo rende 3/4: vale pelo saque e pelos fragmentos, não como atalho de nível
  farmRespawnMs: 6e3,        // tempo médio para um monstro comum renascer (sorteado entre 70% e 130%); era 25 s até a 1.68
  respawnClear: 3,           // não renasce com um jogador a menos de tantas casas do ponto; era 8 até a 1.68
  respawnRetryMs: 2e3,       // com jogador perto demais, tenta de novo depois deste tempo
  autoAttack: true,          // nas zonas de caça o personagem escolhe sozinho o monstro mais próximo
  autoAttackRange: 5,
  forceAutoloot: true,       // o saque vai sempre direto para a mochila
};

// teto por golpe entre jogadores, pelo nível e pela vocação de quem apanha
RV.pvpPar = (a, t) => {
  const P = RV.CONFIG.pvpPar, k = a.voc + '>' + t.voc, inv = P[t.voc + '>' + a.voc], v = P[k] || inv; if (!v) return 1; const at = RV.CONFIG.pvpParLevels, L = Math.min(200, (a.level + t.level) / 2); let f;
  if (!Array.isArray(v)) f = v; else if (L <= at[0]) f = v[0]; else { const i = Math.max(1, at.findIndex((q) => L <= q)), u = (L - at[i - 1]) / (at[i] - at[i - 1]); f = v[i - 1] + (v[i] - v[i - 1]) * u; } return 1 + (P[k] ? f : -f);
};
RV.pvpCap = (t) => {
  const c = RV.CONFIG.pvpHitCap[t.voc], at = RV.CONFIG.pvpCapLevels, L = t.level; if (c === undefined) return 0.2; if (!Array.isArray(c)) return c;
  const i = at.findIndex((x) => L < x); if (i === 0) return c[0]; if (i < 0) return c[c.length - 1];
  return c[i - 1] + (c[i] - c[i - 1]) * (L - at[i - 1]) / (at[i] - at[i - 1]);
};

const DX = [0, 1, 0, -1, 1, 1, -1, -1], DY = [-1, 0, 1, 0, -1, 1, 1, -1];
const FACE = [0, 1, 2, 3, 1, 1, 3, 3];
RV.DX = DX; RV.DY = DY; RV.FACE = FACE;
RV.stepTime = (groundSpeed, speed, diag) => Math.max(80, Math.floor(((1000 * groundSpeed) / Math.max(40, speed)) * (diag ? 1.5 : 1)));
const own = (o, k) => (Object.prototype.hasOwnProperty.call(o, k) ? o[k] : undefined); RV.own = own;
const rnd = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
const cheb = (a, b) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));
const ELFX = { phys: 'blood', fire: 'fire', ice: 'ice', energy: 'energy', earth: 'terra', poison: 'poison', death: 'death', holy: 'holy' };
const ELCOL = { phys: '#e02020', fire: '#ff8a20', ice: '#7ad8ff', energy: '#c070ff', earth: '#40d040', poison: '#40d040', death: '#9a3030', holy: '#ffe070' };
const PROJ_BY_EL = { fire: 'fire', ice: 'ice', energy: 'energy', earth: 'poison', death: 'death', holy: 'holy', phys: 'arrow' };
const CHEST_LOOT = { minas_ferro: [['escudo_ferro', 1], ['pocao_vida', 10]], tumbas_sal: [['amuleto_brasa', 1], ['pocao_vida_forte', 5]], fortaleza_glacial: [['botas_vento', 1]],
  catacumbas: [['manto_cinza', 1], ['pocao_mana_forte', 5]], templo_esmeralda: [['cetro_raiz', 1], ['esmeralda', 3]], caldeirao: [['armadura_placas', 1]],
  abismo_cristal: [['anel_mana', 1], ['ametista', 4]], covil_morvena: [['anel_vigor', 1], ['pocao_mana', 10]] };

RV.ATTRS = {
  vig: { name: 'Vigor', desc: '+8 de vida máxima' },
  esp: { name: 'Espírito', desc: '+6 de mana máxima' },
  forca: { name: 'Força', desc: '+3% de dano corpo a corpo' },
  des: { name: 'Destreza', desc: '+3% de dano à distância e +0,5% de acerto' },
  foco: { name: 'Foco', desc: '+3% de dano mágico, varinhas e curas' },
};
RV.POINTS_PER_LEVEL = 2;
const newAttrs = () => ({ vig: 0, esp: 0, forca: 0, des: 0, foco: 0 });
function newSkills() { return { melee: { lv: 10, t: 0 }, dist: { lv: 10, t: 0 }, shield: { lv: 10, t: 0 } }; }

RV.newCharacter = function (name, voc, outfit) {
  const v = own(RV.VOCATIONS, voc) ? voc : 'guardiao';
  const eq = { head: { k: 'elmo_couro', n: 1 }, body: { k: 'armadura_couro', n: 1 }, legs: { k: 'calca_couro', n: 1 }, feet: { k: 'botas_couro', n: 1 }, back: { k: 'mochila', n: 1 } };
  const bp = [{ k: 'pocao_vida', n: 5 }, { k: 'pao', n: 5 }];
  if (v === 'guardiao') { eq.rhand = { k: 'espada_curta', n: 1 }; eq.lhand = { k: 'escudo_madeira', n: 1 }; }
  if (v === 'batedor') { eq.rhand = { k: 'arco', n: 1 }; eq.ammo = { k: 'flecha', n: 100 }; bp.push({ k: 'lanca', n: 1 }); }
  if (v === 'arcanista') { eq.rhand = { k: 'varinha_brasa', n: 1 }; bp.push({ k: 'pocao_mana', n: 5 }); }
  if (v === 'ritualista') { eq.rhand = { k: 'cetro_gelo', n: 1 }; bp.push({ k: 'pocao_mana', n: 5 }); }
  const start = RV.MAP_INDEX.vila_brasa;
  return { name, voc: v, level: 1, exp: 0, hp: 150, mp: 50, ml: 0, manaSpent: 0, skills: newSkills(), outfit: outfit || { head: '#7a4a1a', body: '#2a5a9a', legs: '#4a3a2a', feet: '#3a2a1a' },
    eq, bp, depot: [], gold: 100, points: 0, attrs: newAttrs(), autoloot: true, map: start, x: -1, y: -1, home: start, quests: { main: 0, frags: {}, task: null, chests: {} },
    frags: [], whiteUntil: 0, redUntil: 0, blessed: false, kills: 0, deaths: 0, pvpKills: 0, created: Date.now() };
};

// fila de prioridade (heap) para a busca de caminho
const heapPush = (h, v) => { let i = h.length; h.push(v); while (i) { const p = (i - 1) >> 1; if (h[p][0] <= v[0]) break; h[i] = h[p]; i = p; } h[i] = v; };
const heapPop = (h) => { const top = h[0], v = h.pop(), n = h.length; if (n) { let i = 0; for (;;) { let c = 2 * i + 1; if (c >= n) break; if (c + 1 < n && h[c + 1][0] < h[c][0]) c++; if (h[c][0] >= v[0]) break; h[i] = h[c]; i = c; } h[i] = v; } return top; };
const remainingTo = (ax, ay, bx, by) => Math.max(Math.abs(ax - bx), Math.abs(ay - by));
class World {
  constructor(opts = {}) {
    this.maps = RV.generateWorld();
    this.ents = new Map(); this.nextId = 1; this.players = new Map(); this.parties = new Map(); this.nextParty = 1;
    this.ground = this.maps.map(() => new Map());
    this.occ = this.maps.map((m) => new Int32Array(m.w * m.h));
    this.onSave = opts.onSave || (() => {}); this.onLog = opts.onLog || (() => {});
    this.respawnQ = []; this.now = Date.now();
    this.maps.forEach((m) => {
      m.spawns.forEach((s) => this.spawnMonster(m.idx, s));
      (m.npcs || []).forEach((n) => { const d = RV.NPCS[n.key]; const e = this.addEnt({ kind: 'npc', key: n.key, name: d.name, map: m.idx, x: n.x, y: n.y, dir: 2, hp: 100, maxHp: 100, speed: 0, home: [n.x, n.y] }); });
      if (this.poeMoradores) this.poeMoradores(m);
    });
  }
  // andares do Abismo sem fim são gerados na primeira visita
  ensureMap(mi) {
    if (this.maps[mi] || !(RV.garanteMapa && RV.garanteMapa(mi))) return !!this.maps[mi];
    const m = RV.generateMap(mi); this.maps[mi] = m; this.ground[mi] = new Map(); this.occ[mi] = new Int32Array(m.w * m.h);
    m.spawns.forEach((s) => this.spawnMonster(mi, s)); return true;
  }
  // ------------------------------------------------------------ entidades
  addEnt(e) { this._byMap = null; e.id = this.nextId++; e.dir = e.dir ?? 2; e.nextMove = 0; e.nextAttack = 0; e.lastStep = 400; e.cond = {}; this.ents.set(e.id, e); this.occ[e.map][this.maps[e.map].i(e.x, e.y)] = e.id; return e; }
  removeEnt(e) { this._byMap = null; const m = this.maps[e.map]; const i = m.i(e.x, e.y); if (this.occ[e.map][i] === e.id) this.occ[e.map][i] = 0; this.ents.delete(e.id); }
  at(mi, x, y) { const m = this.maps[mi]; if (!m.inb(x, y)) return null; const id = this.occ[mi][m.i(x, y)]; return id ? this.ents.get(id) : null; }
  free(mi, x, y, hero) { return this.maps[mi].walkable(x, y, hero) && !this.at(mi, x, y); }
  findFree(mi, x, y) { if (this.free(mi, x, y)) return [x, y]; for (let r = 1; r < 6; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) if (this.free(mi, x + dx, y + dy) && !this.maps[mi].exitAt(x + dx, y + dy)) return [x + dx, y + dy]; return [x, y]; }
  place(e, mi, x, y) {
    if (e.map !== mi) {
      this._byMap = this._pBy = null;
      // Os eventos ainda na fila usam coordenadas do mapa de origem.
      if (e.kind === 'player') e.outbox.length = 0;
    }
    const om = this.maps[e.map]; const oi = om.i(e.x, e.y); if (this.occ[e.map][oi] === e.id) this.occ[e.map][oi] = 0; e.map = mi; e.x = x; e.y = y; this.occ[mi][this.maps[mi].i(x, y)] = e.id; }
  spawnMonster(mi, s) {
    const d = RV.MONSTERS[s.m]; const [x, y] = this.findFree(mi, s.x, s.y);
    return this.addEnt({ kind: 'mon', key: s.m, name: s.guarda ? 'Guardião da Chave' : d.name, map: mi, x, y, hp: d.hp * (s.hpx || 1), maxHp: d.hp * (s.hpx || 1), speed: d.speed, spawn: s, dmgBy: new Map(), summoned: s.summon });
  }
  // ------------------------------------------------------------ jogadores
  addPlayer(save, send) {
    if (save.depth > RV.ABISMO.max - 1 && RV.abismoAte) RV.abismoAte(Math.min(save.depth, 100000));
    const at = RV.mapaDoSave ? RV.mapaDoSave(save) : save.map; if (at != null) this.ensureMap(at);
    const m = at != null && this.maps[at] ? at : this.maps[save.home] ? save.home : RV.MAP_INDEX.vila_brasa;
    let x = m === at ? save.x : -1, y = save.y; const mp = this.maps[m];
    if (x < 0 || !mp.walkable(x, y, true)) { [x, y] = this.maps[save.home ?? m].temple; }
    [x, y] = this.findFree(m, x, y);
    const p = this.addEnt(Object.assign({}, save, { kind: 'player', key: 'p', map: m, x, y, send, outbox: [], dirty: { inv: 1, stats: 1 }, aggr: new Map(), dmgBy: new Map(),
      pzLock: 0, seq: 0, secure: true, mode: 1, chase: false, target: 0, spellCd: {}, autoCd: 0, pvpCd: 0, itemCd: {}, lightUntil: 0, hasteUntil: 0, food: 0, talk: null, open: null, lastSnap: '' }));
    if (!p.attrs) { p.attrs = newAttrs(); p.points = (p.level - 1) * RV.POINTS_PER_LEVEL; } if (p.autoloot === undefined || RV.CONFIG.forceAutoloot) p.autoloot = true; if (p.autoPts === undefined) p.autoPts = true; p.points = p.points || 0;
    p.skills = p.skills || newSkills(); p.quests = p.quests || { main: 0, frags: {}, task: null, chests: {} }; p.mount = ''; p.depot = p.depot || []; p.frags = p.frags || [];
    p.bp = RV.compactBackpack(p.bp); if (p.depot.some((it) => it && RV.ALIAS[it.k])) p.depot = RV.compactBackpack(p.depot);
    // equipamento de outra vocação (de antes da 1.14) volta para a mochila, ou para o depósito se ela estiver cheia
    const moved = []; for (const sl of Object.keys(p.eq || {})) { const it = p.eq[sl]; if (!it || RV.canUse(p.voc, it.k)) continue; delete p.eq[sl]; if (this.canAdd(p, it.k, it.n, it.r)) this.addItem(p, it.k, it.n, false, it.r); else p.depot.push(it); moved.push(RV.itemName(it)); }
    this.recalc(p); p.hp = Math.min(p.hp || p.maxHp, p.maxHp); p.mp = Math.min(p.mp ?? p.maxMp, p.maxMp);
    this.players.set(p.id, p);
    this.sendTo(p, { t: 'welcome', id: p.id, map: p.map, x: p.x, y: p.y, z: RV.mapZ(p.map), now: Date.now(), name: p.name, voc: p.voc, season: RV.temporada ? (RV.temporada() || {}).id || '' : '', cfg: { pvpMinLevel: RV.CONFIG.pvpMinLevel }, adm: RV.ADM });
    this.msg(p, 'log', `Bem-vindo a Runavar, ${p.name}. Você está em ${this.maps[p.map].name}.`);
    this.msg(p, 'log', this.maps[p.map].def.desc);
    if (this.sendFriends) this.sendFriends(p);
    if (moved.length) this.msg(p, 'log', `Itens de outra vocação foram guardados: ${moved.join(', ')}.`);
    if (this.trajesEntra) this.trajesEntra(p); if (this.classicoEntra) this.classicoEntra(p); if (this.casaRecebe) { this.casaRecebe(p); this.casaEntrou(p); } if (this.tilesManda) this.tilesManda(p);
    if (this.payCredits) this.payCredits(p); p.loginAt = Date.now(); if (this.metric) this.metric('login', p);
    if ((p.overflow || []).length) this.sendTo(p, { t: 'bpFull', items: p.overflow.map((o) => ({ k: o.k, n: o.n, r: o.r | 0 })) });
    this.broadcast({ t: 'msg', ch: 'world', from: '', text: `${p.name} despertou em Runavar.`, sys: 1 });
    return p;
  }
  resetView(p) { p.sentE = new Map(); p.sentV = new Map(); p.sentVG = ''; p.sentG = null; p.sentF = '[]'; p.sentM = null; p.sentWarnings = null; }
  reattach(p, send) { p.send = send; p.logoutAt = 0; this.setTravel(p, { v: 0 }); this.resetView(p); p.dirty.inv = 1; this.sendTo(p, { t: 'welcome', id: p.id, map: p.map, x: p.x, y: p.y, z: RV.mapZ(p.map), now: Date.now(), volta: 1, name: p.name, voc: p.voc, adm: RV.ADM }); if (this.sendFriends) this.sendFriends(p); if (this.casaEntrou) this.casaEntrou(p); if (this.tilesManda) this.tilesManda(p); return p; }
  findOnline(name) { for (const p of this.players.values()) if (p.name.toLowerCase() === name.toLowerCase()) return p; return null; }
  removePlayer(p, force) {
    if (!this.ents.has(p.id)) return;
    if (!force && p.pzLock > this.now) { p.send = null; p.logoutAt = p.pzLock; return; } // bloqueio de logout em combate
    if (this.metric) this.metric('logout', p, Date.now() - (p.loginAt || Date.now()));
    this.partyLeave(p, true); this.tradeClose(p, 'saiu do jogo e cancelou'); this.onSave(this.serialize(p)); this.removeEnt(p); this.players.delete(p.id);
  }
  serialize(p) {
    const keys = ['name', 'voc', 'level', 'exp', 'hp', 'mp', 'ml', 'manaSpent', 'skills', 'points', 'attrs', 'autoloot', 'outfit', 'eq', 'bp', 'depot', 'gold', 'map', 'x', 'y', 'home', 'quests', 'frags', 'whiteUntil', 'redUntil', 'blessed', 'xpBoostUntil', 'autoPts', 'flags', 'kills', 'deaths', 'pvpKills', 'created', 'pass', 'salt', 'acc', 'opts', 'overflow', 'bestiary', 'depth', 'craft', 'mounts', 'ultMount', 'trajes', 'mount', 'ach', 'title', 'stats', 'guild', 'faction', 'mutedUntil', 'friends', 'explored', 'scouting', 'vigor', 'treino', 'marcas', 'marcasOk', 'bencaos', 'bolsas', 'arcoGuardado'];
    const o = {}; keys.forEach((k) => (o[k] = p[k])); o.saiu = this.now || Date.now(); o.z = RV.mapZ(p.map); o.mapId = RV.MAPS[p.map].id; return JSON.parse(JSON.stringify(o)); // posição completa: mapa + X, Y, Z (andar)
  }
  recalc(p) {
    const v = RV.VOCATIONS[p.voc];
    const at = p.attrs || newAttrs(); p.maxHp = 150 + (p.level - 1) * v.hpLv + at.vig * 8; p.maxMp = 50 + (p.level - 1) * v.mpLv + at.esp * 6;
    let arm = 0, def = 0, speed = 0, mlv = 0, hpR = 0, mpR = 0; const res = {}, enc = {};
    let rHp = 0, rMp = 0; for (const s in p.eq) { const inst = p.eq[s], it = inst && RV.ITEMS[inst.k]; if (!it) continue; arm += RV.itemStat(inst, 'arm') || 0; if (s === 'lhand') def += RV.itemStat(inst, 'def') || 0; const rr = RV.rarityOf(inst); rHp += rr.hp + RV.upBonus(inst); rMp += rr.mp + RV.upBonus(inst); speed += it.speed || 0; mlv += it.mlv || 0; hpR += it.hpRegen || 0; mpR += it.mpRegen || 0; if (it.resist) for (const k in it.resist) res[k] = (res[k] || 0) + it.resist[k];
      const ec = RV.encDe && RV.encDe(inst); if (ec) { const v = ec.v; if (ec.e.res) res[ec.e.res] = (res[ec.e.res] || 0) + v / 100; else if (ec.id === 'passo') speed += v; else if (ec.id === 'mente') mlv += v; else if (ec.id === 'muralha') enc.muralha = v; else enc[ec.id] = v; } }
    for (const [id, count] of RV.equippedQuestSets(p.voc, p.level, p.eq)) {
      const set = RV.QUEST_SETS[id];
      if (count < 3) continue;
      const multiplier = count === 5 ? 2 : 1;
      rHp += set.hp * multiplier;
      rMp += set.mp * multiplier;
    }
    p.maxHp += rHp; p.maxMp += rMp; p.arm = arm; p.def = def; p.bonusMl = mlv; p.hpR = hpR; p.mpR = mpR; p.res = res; p.enc = enc;
    p.speed = Math.floor((260 + 2 * (p.level - 1) + speed + (p.mount && RV.MOUNTS && RV.MOUNTS[p.mount] ? RV.MOUNTS[p.mount].speed : 0)) * (p.hasteUntil > this.now ? 1.35 : 1));
  }
  // ------------------------------------------------------------ comunicação
  sendTo(p, o) { if (p.send) p.send(o); }
  msg(p, ch, text, from) { this.sendTo(p, { t: 'msg', ch, text, from: from || '' }); }
  broadcast(o) { for (const p of this.players.values()) this.sendTo(p, o); }
  fx(mi, x, y, type, role) { this.event(mi, x, y, role ? ['fx', x, y, type, role] : ['fx', x, y, type]); }
  text(mi, x, y, txt, col) { this.event(mi, x, y, ['tx', x, y, String(txt), col]); }
  proj(mi, a, b, type) { this.event(mi, a.x, a.y, ['pr', a.x, a.y, b.x, b.y, type]); }
  event(mi, x, y, ev) { for (const p of this.playersOn(mi)) if (p.map === mi && Math.abs(p.x - x) <= RV.VISTA[0] + 1 && Math.abs(p.y - y) <= RV.VISTA[1] + 1) p.outbox.push(ev); }
  // jogadores por mapa (1.82): montado a cada tick e refeito quando alguém entra, sai ou troca de mapa
  playersOn(mi) { if (!this._inTick) return this.players.values(); if (!this._pBy) { this._pBy = new Map(); for (const p of this.players.values()) { const a = this._pBy.get(p.map); if (a) a.push(p); else this._pBy.set(p.map, [p]); } } return this._pBy.get(mi) || []; }
  say(e, text, color) { for (const p of this.players.values()) if (p.map === e.map && Math.abs(p.x - e.x) <= 8 && Math.abs(p.y - e.y) <= 6) this.sendTo(p, { t: 'msg', ch: e.kind === 'npc' ? 'npc' : 'local', from: e.name, text, x: e.x, y: e.y, lvl: e.level, npc: e.kind === 'npc' ? 1 : 0 }); }

  // ------------------------------------------------------------ entrada do cliente
  handle(p, m) {
    if (!p || !this.ents.has(p.id) || p.dead) return;
    const now = this.now;
    switch (m.t) {
      case 'move': p.manualUntil = now + 1200; if (p.traveling) p.travelAt = now; this.tryMove(p, m.d | 0, m.s | 0); break;
      case 'turn': p.dir = (m.d | 0) & 3; break;
      case 'attack': if (!(m.id | 0)) p.autoOffUntil = now + 4000; p.autoT = 0; this.setTarget(p, m.id | 0); break;
      case 'say': this.onSay(p, String(m.text || '').slice(0, 200), m.ch, m.to); break;
      case 'useInv': this.useInv(p, m.i | 0); break;
      case 'useEq': this.unequip(p, String(m.slot)); break;
      case 'drop': this.dropInv(p, m.i | 0, m.n); break;
      case 'use': this.useTile(p, m.x | 0, m.y | 0); break;
      case 'look': this.look(p, m.x | 0, m.y | 0); break;
      case 'lookInv': { const it = p.bp[m.i | 0]; if (it) this.msg(p, 'log', this.describeItem(it)); break; }
      case 'take': this.takeFromOpen(p, m.i | 0); break;
      case 'storeSame': return this.storeSame(p);
      case 'store': this.storeDepot(p, m.i | 0, m.n); break;
      case 'closeCont': p.open = null; break;
      case 'buy': this.buy(p, String(m.k), Math.max(1, Math.min(100, m.n | 0))); break;
      case 'sell': this.sell(p, String(m.k), Math.max(1, Math.min(100, m.n | 0))); break;
      case 'secure': p.secure = !!m.v; break;
      case 'attr': { const k = String(m.k); if (!own(RV.ATTRS, k) || p.points <= 0) break; p.attrs[k]++; p.points--; this.recalc(p); p.dirty.stats = 1; this.msg(p, 'log', `${RV.ATTRS[k].name} aumentou para ${p.attrs[k]}. Pontos restantes: ${p.points}.`); break; }
      case 'autoloot': p.autoloot = RV.CONFIG.forceAutoloot ? true : !!m.v; this.msg(p, 'log', p.autoloot ? 'Coleta automática ligada: o saque dos monstros que você derrotar vai direto para a mochila.' : 'Coleta automática desligada: abra os corpos para pegar os itens.'); break;
      case 'mode': p.mode = [0, 1, 2].includes(m.v) ? m.v : 1; break;
      case 'chase': p.chase = !!m.v; break;
      case 'bpFull': this.overflowAnswer(p, m); break;
      case 'tp': this.teleport(p, m.map | 0); break;
      case 'bestiary': this.sendTo(p, this.bestiarioMsg ? this.bestiarioMsg(p) : { t: 'bestiary', b: p.bestiary || {} }); break;
      case 'casa': if (this.casaAcao) this.casaAcao(p, m); break;
      default: if (this.handleTrajes && this.handleTrajes(p, m)) break; if (this.handleBolsas && this.handleBolsas(p, m)) break; if (this.handleClassico && this.handleClassico(p, m)) break; if (this.handleSys) this.handleSys(p, m); break;
      case 'autoBau': p.opts = p.opts || {}; p.opts.autoBau = m.v ? 1 : 0; p.dirty.inv = 1; break;
      case 'travel': this.setTravel(p, m); break;
      case 'autohunt': this.setHunt(p, !!m.v); break;
      case 'promotion': this.promote(p, m.action); break;
      case 'sideCancel': {
        const quests = this.sideState(p);
        if (typeof m.id === 'string' && own(quests, m.id)?.s === 1) { delete quests[m.id]; p.dirty.stats = 1; }
        break;
      }
      case 'flag': if (['guia', 'tut'].includes(m.k)) { p.flags = p.flags || {}; p.flags[m.k] = 1; p.dirty.stats = 1; } break;
      case 'autopts': p.autoPts = !!m.v; this.autoPoints(p); p.dirty.stats = 1; break;
      case 'pinvite': this.partyInvite(p, m.id ? this.ents.get(m.id | 0) : this.findOnline(String(m.name || ''))); break;
      case 'paccept': this.partyAccept(p, m.id | 0); break;
      case 'pdecline': this.partyDecline(p, m.id | 0); break;
      case 'pleave': this.partyLeave(p); break;
      case 'treq': this.tradeRequest(p, this.ents.get(m.id | 0)); break;
      case 'tacc': this.tradeAccept(p, m.id | 0); break;
      case 'tdec': { const a = this.ents.get(m.id | 0); if (a && a.tradeAsk === p.id) { a.tradeAsk = 0; this.msg(a, 'log', `${p.name} recusou a negociação.`); } break; }
      case 'toffer': this.tradeOffer(p, m); break;
      case 'tok': this.tradeConfirm(p); break;
      case 'tcancel': this.tradeClose(p, 'cancelou'); break;
      case 'pkick': this.partyKick(p, this.ents.get(m.id | 0)); break;
      case 'plead': this.partyLead(p, this.ents.get(m.id | 0)); break;
      case 'logout': if (p.pzLock > this.now) { this.msg(p, 'log', 'Você não pode sair logo após lutar contra um Marcado. Aguarde o bloqueio de combate acabar.'); break; } this.sendTo(p, { t: 'bye' }); this.removePlayer(p, true); break;
      case 'hotkeyItem': { const i = this.achaItem ? this.achaItem(p, m.k) : p.bp.findIndex((it) => it.k === m.k); if (i >= 0) this.useInv(p, i); else this.msg(p, 'log', 'Você não tem esse item.'); break; }
    }
  }
  missionActive(p) {
    // missões extras e a mudança de classe não contam aqui: duram muito e travavam o ataque automático aos monstros próximos
    return p.quests.routeMap === p.map || !!p.quests.task;
  }
  setHunt(p, on) {
    if (on && p.level < (RV.CONFIG.huntMinLevel || 1)) { p.autoHunt = false; this.msg(p, 'log', `A caça automática se libera no nível ${RV.CONFIG.huntMinLevel}. Até lá, aprenda a lutar no comando.`); return; }
    if (on && !this.isFarmZone(p.map)) {
      p.autoHunt = false;
      this.msg(p, 'log', 'Caça automática disponível apenas em áreas de caça.');
      return;
    }
    if (on && p.traveling) {
      this.setTravel(p, { v: 0 });
      this.sendTo(p, { t: 'travelOff' });
    }
    p.autoHunt = on;
    p.dirty.stats = 1;
    if (on && !p.huntTip) { p.huntTip = 1; this.msg(p, 'log', 'Caça automática ligada: XP, saque, tarefas de caça, abates de missões extras e fragmentos de chefes contam. Itens de missão comuns e o chefe final só contam com você no comando.'); }
  }
  setTravel(p, message) {
    if (message.v) {
      p.traveling = true;
      p.travelAt = this.now;
      p.travelGoal = Number.isInteger(message.map) ? message.map : -1;
      p.travelHunt = message.purpose === 'farm' && this.isFarmZone(p.travelGoal);
      p.travelQuest = message.purpose === 'quest';
      p.autoHunt = false;
      p.target = 0;
      p.autoT = 0;
      this.sendTo(p, { t: 'target', id: 0 });
      return;
    }
    const arrived = p.traveling && message.arrived && p.travelGoal === p.map;
    const hunt = arrived && p.travelHunt;
    if (arrived && p.travelQuest) p.quests.routeMap = p.map;
    if (hunt) p.quests.routeMap = null;
    p.traveling = false;
    p.travelHunt = false;
    p.travelQuest = false;
    p.travelGoal = -1;
    if (hunt) this.setHunt(p, true);
  }
  explore(p) {
    const m = this.maps[p.map];
    if (!m || p.explored?.[m.id]) return;
    const scouting = (p.scouting ||= {});
    const sectors = (scouting[m.id] ||= []);
    const sector = Math.floor(p.x / 8) + ':' + Math.floor(p.y / 8);
    if (!sectors.includes(sector)) sectors.push(sector);
    if (sectors.length < 3) return;
    (p.explored ||= {})[m.id] = true;
    delete scouting[m.id];
    p.dirty.stats = 1;
    this.msg(p, 'log', 'Região explorada: ' + m.name + '. Veja o mapa completo no Atlas.');
  }
  promote(p, action) {
    const path = RV.PROMOTIONS[p.voc];
    if (p.level < 30 || !path || p.quests.promotion === 'done') return;
    if (action === 'later' || action === 'cancel') p.quests.promotion = 'later';
    if (action === 'start') {
      p.quests.promotion = 'active';
      this.setHunt(p, false);
    }
    if (action === 'finish' && p.quests.promotion === 'active') {
      if (p.map !== RV.MAP_INDEX.vila_brasa || !this.maps[p.map].isPZ(p.x, p.y)) {
        this.msg(p, 'log', 'Entregue os materiais na zona protegida da Vila de Brasa.'); return;
      }
      if (path.items.some(([key, n]) => this.count(p, key) < n)) {
        this.msg(p, 'log', 'Faltam na mochila: ' + path.items.filter(([key, n]) => this.count(p, key) < n).map(([key, n]) => `${n - this.count(p, key)}× ${RV.ITEMS[key].name}`).join(', ') + '. O que está no baú não conta.'); return;
      }
      for (const [key, n] of path.items) this.removeItem(p, key, n);
      p.quests.promotion = 'done';
      p.attrs[path.attr] += 5;
      this.recalc(p);
      p.dirty.inv = 1;
      this.fx(p.map, p.x, p.y, 'levelup');
      this.msg(p, 'log', 'Evolução concluída: ' + path.title + '.'); this.sendTo(p, { t: 'banner', title: 'Evolução concluída', text: path.title });
    }
    p.dirty.stats = 1;
  }
  // ------------------------------------------------------------ movimento
  stepMs(e, d) { const m = this.maps[e.map]; const nx = e.x + DX[d], ny = e.y + DY[d]; const gs = m.inb(nx, ny) ? m.groundSpeed(nx, ny) : 150; return Math.floor(RV.stepTime(gs, e.speed, d >= 4) * (e.kind === 'player' && e.slowUntil > this.now ? 1.6 : 1)); }
  tryMove(p, d, seq) {
    if (d < 0 || d > 7) return; p.seq = Math.max(p.seq, seq);
    if (this.now < p.nextMove - 90) return;
    if (p.cond.paralyze > this.now) return;
    const m = this.maps[p.map], nx = p.x + DX[d], ny = p.y + DY[d];
    p.dir = FACE[d];
    if (!m.walkable(nx, ny, true)) return;
    if (this.casaBarra && this.casaBarra(p, nx, ny)) return; if (this.portaBarra && this.portaBarra(p, nx, ny)) return;
    const other = this.at(p.map, nx, ny);
    // viajando pelo guia: o herói passa pelo monstro trocando de lugar com ele (chefes não saem do caminho)
    if (other && p.traveling && other.kind === 'mon' && !RV.MONSTERS[other.key].boss && !m.isPZ(p.x, p.y) && m.walkable(p.x, p.y) && !m.exitAt(p.x, p.y)) { this.place(other, p.map, p.x, p.y); other.nextMove = this.now + 600; } // o place do herói logo abaixo não apaga a casa, que agora é do monstro
    else if (other) return;
    if (m.isPZ(nx, ny) && !m.isPZ(p.x, p.y) && p.pzLock > this.now) { this.msg(p, 'log', 'Você não pode entrar numa zona de proteção depois de lutar contra um Marcado.'); return; }
    const ms = this.stepMs(p, d);
    this.place(p, p.map, nx, ny); this.explore(p); p.lastStep = ms; p.nextMove = Math.max(this.now, p.nextMove) + ms; p.walkSince = this.now;
    if (p.open && p.open.type !== 'npc' && (Math.abs(p.open.x - p.x) > 1 || Math.abs(p.open.y - p.y) > 1)) { p.open = null; this.sendTo(p, { t: 'cont', close: 1 }); }
    const ex = m.exitAt(nx, ny); if (ex) this.useExit(p, ex); else if (this.pisaCova) this.pisaCova(p);
  }
  useExit(e, ex) {
    if (ex.sealed && e.kind === 'player' && (e.quests.main || 0) < 2) { this.msg(e, 'log', 'O Portal Selado queima sua pele. Só quem foi coroado com a Coroa de Cinza pode passar.'); this.fx(e.map, e.x, e.y, 'fire'); this.damage(null, e, 20, 'fire'); const [bx, by] = this.findFree(e.map, e.x, e.y + 2); this.place(e, e.map, bx, by); return; }
    if (e.kind !== 'player') return;
    if (!this.ensureMap(ex.to)) return; if (this.atravessa && this.atravessa(e, ex)) return; // 2.0: borda sem corte e andares de cima
    const need = RV.mapLevel(ex.to); if (e.level < need) { const [bx, by] = this.findFree(e.map, ...RV.arrivalTile(this.maps[e.map], ex.x, ex.y)); this.place(e, e.map, bx, by); e.nextMove = this.now + 300; this.sendTo(e, { t: 'map', map: e.map, x: bx, y: by }); this.msg(e, 'log', `${RV.MAPS[ex.to].name} exige nível ${need} para entrar e caçar. Você está no nível ${e.level}.`); this.sendTo(e, { t: 'gate', name: RV.MAPS[ex.to].name, need, lv: e.level }); return; }
    // 1.64: passagem de barco paga a partir do nível 20 (3 moedas por nível); novatos viajam de graça
    const fare = /^boat/.test(ex.side || '') ? RV.boatFare(e.level) : 0;
    if (fare && e.gold < fare) { const [bx, by] = this.findFree(e.map, ...RV.arrivalTile(this.maps[e.map], ex.x, ex.y)); this.place(e, e.map, bx, by); e.nextMove = this.now + 300; this.sendTo(e, { t: 'map', map: e.map, x: bx, y: by }); this.msg(e, 'log', `A passagem de barco custa ${fare} moedas.`); return; }
    if (fare) { e.gold -= fare; e.dirty.inv = 1; this.msg(e, 'log', `Passagem de barco paga: ${fare} moedas.`); }
    const tm = this.maps[ex.to]; const te = tm.exits.find((x) => x.side === ex.toSide) || tm.exits[0];
    let [ax, ay] = RV.arrivalTile(tm, te.x, te.y); [ax, ay] = this.findFree(ex.to, ax, ay);
    this.fx(e.map, e.x, e.y, 'teleport');
    this.changeMap(e, ex.to, ax, ay);
  }
  changeMap(p, mi, x, y, modo) { // modo: 1 = borda contínua, 2 = troca de andar
    this.ensureMap(mi);
    if (p.map !== mi) p.quests.routeMap = null;
    this.place(p, mi, x, y); this.explore(p); if (!this.isFarmZone(mi)) p.autoHunt = false; p.target = 0; p.open = null; p.nextMove = this.now + 200; this.resetView(p);
    const def = this.maps[mi].def; if (def.temple) p.home = mi;
    const ab = RV.MAPS[mi].abyss; if (ab && ab > (p.depth || 0)) { p.depth = ab; p.dirty.stats = 1; if (ab > 1) this.msg(p, 'log', `Novo recorde no Abismo das Eras: andar ${ab}. Você pode se teletransportar até ele pelo Atlas.`); }
    this.sendTo(p, { t: 'map', map: mi, x, y, z: RV.mapZ(mi), c: modo || 0 }); this.sendTo(p, { t: 'cont', close: 1 }); this.sideReach(p, mi);
    this.msg(p, 'log', `Você entrou em: ${def.name}. ${def.desc}`); if (RV.mapXpBonus(mi) > 1 && def.kind !== 'town') this.msg(p, 'log', `Bônus de experiência desta região: +${Math.round((RV.mapXpBonus(mi) - 1) * 100)}%.`);
    if (def.pvp === 'open') this.msg(p, 'log', 'ATENÇÃO: Terra sem Lei. Aqui matar Marcados não mancha a Marca.');
    if (def.pvp === 'safe' && !def.evento) this.msg(p, 'log', 'Zona protegida: combate entre Marcados é impossível aqui.');
    if (!modo) this.fx(mi, x, y, 'teleport'); if (this.casaEntrou) this.casaEntrou(p); if (this.tilesManda) this.tilesManda(p);
  }
  // ------------------------------------------------------------ PvP e combate
  skullOf(p) { if (p.kind !== 'player') return 0; if (p.redUntil > this.now) return 2; if (p.whiteUntil > this.now) return 1; return 0; }
  canAttack(a, t, quiet) {
    if (!t || t.map !== a.map || t.dead || t === a) return false;
    if (t.kind === 'npc') return false;
    const m = this.maps[a.map];
    if (m.isPZ(a.x, a.y) || m.isPZ(t.x, t.y)) { if (!quiet && a.kind === 'player') this.msg(a, 'log', 'Não é possível atacar numa zona de proteção.'); return false; }
    if (t.kind === 'player' && a.kind === 'player') {
      if (this.sameParty(a, t)) { if (!quiet) this.msg(a, 'log', 'Vocês estão no mesmo grupo.'); return false; }
      const pvp = m.def.pvp;
      if (pvp === 'safe') { if (!quiet) this.msg(a, 'log', 'Esta região é protegida. A Marca não permite combate aqui.'); return false; }
      if (pvp !== 'arena' && (a.level < RV.CONFIG.pvpMinLevel || t.level < RV.CONFIG.pvpMinLevel)) { if (!quiet) this.msg(a, 'log', `A Marca dorme até o nível ${RV.CONFIG.pvpMinLevel}: nenhum dos dois pode lutar contra Marcados.`); return false; }
      if (pvp === 'normal' && a.secure && !this.skullOf(t) && !this.wasAggressor(t, a)) { if (!quiet) this.msg(a, 'log', 'Modo seguro ativo: desligue-o (pomba) para atacar um Marcado inocente.'); return false; }
    }
    return true;
  }
  wasAggressor(x, y) { const t = x.aggr && x.aggr.get(y.id); return t && this.now - t < RV.CONFIG.whiteSkullMs; }
  onPvpAggression(a, t) {
    const m = this.maps[a.map]; if (m.def.pvp === 'arena') return;
    if (this.atWar && this.atWar(a, t)) { a.pzLock = Math.max(a.pzLock, this.now + RV.CONFIG.pzLockMs); return; } // guerra de guildas: sem marca
    a.pzLock = Math.max(a.pzLock, this.now + RV.CONFIG.pzLockMs);
    if (m.def.pvp === 'normal' && !this.skullOf(t) && !this.wasAggressor(t, a) && !this.skullOf(a)) { a.whiteUntil = this.now + RV.CONFIG.whiteSkullMs; this.msg(a, 'log', 'Sua Marca ficou BRANCA: você agrediu um Marcado inocente.'); }
    else if (this.skullOf(a) === 1) a.whiteUntil = Math.max(a.whiteUntil, this.now + RV.CONFIG.whiteSkullMs);
    a.aggr.set(t.id, this.now);
  }
  canHealAlly(p, t) { return p.voc === 'ritualista' && this.sameParty(p, t) && !t.dead && t.map === p.map && cheb(p, t) <= 7; }
  setTarget(p, id) {
    if (!id) { p.target = 0; return; }
    const t = this.ents.get(id);
    if (!t || (!this.canHealAlly(p, t) && !this.canAttack(p, t))) { p.target = 0; this.sendTo(p, { t: 'target', id: 0 }); return; }
    p.target = id;
  }
  los(mi, a, b) {
    const m = this.maps[mi]; let x0 = a.x, y0 = a.y; const x1 = b.x, y1 = b.y; const dx = Math.abs(x1 - x0), dy = Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1; let err = dx - dy;
    while (!(x0 === x1 && y0 === y1)) { const e2 = 2 * err; if (e2 > -dy) { err -= dy; x0 += sx; } if (e2 < dx) { err += dx; y0 += sy; } if (x0 === x1 && y0 === y1) break; if (m.blocksProjectile(x0, y0)) return false; }
    return true;
  }
  skillTry(p, sk) {
    const v = RV.VOCATIONS[p.voc], s = p.skills[sk]; const mul = sk === 'melee' ? v.meleeMul : sk === 'dist' ? v.distMul : 1.5; const base = sk === 'dist' ? 30 : sk === 'shield' ? 40 : 50;
    s.t++; const need = Math.floor(base * Math.pow(mul, s.lv - 10)); if (s.t >= need) { s.t = 0; s.lv++; this.msg(p, 'log', `Você avançou na habilidade ${sk === 'melee' ? 'Combate' : sk === 'dist' ? 'Distância' : 'Escudo'} para ${s.lv}.`); }
    p.dirty.stats = 1;
  }
  spendMana(p, n) {
    p.mp -= n; p.manaSpent += n; const v = RV.VOCATIONS[p.voc]; const need = Math.floor(400 * Math.pow(v.magicMul, p.ml));
    if (p.manaSpent >= need) { p.manaSpent = 0; p.ml++; this.msg(p, 'log', `Você avançou para o Nível Mágico ${p.ml}.`); }
    p.dirty.stats = 1;
  }
  // 2.3: munição. A pilha em uso acabou: puxa da mochila (e das bolsas) até 100, primeiro do mesmo tipo, depois a mais forte.
  podeUsar(p, it) { return !(it.lvl && p.level < it.lvl) && !(it.voc && !it.voc.includes(p.voc)); }
  temFlecha(p) { const am = p.eq.ammo, it = am && RV.ITEMS[am.k]; return !!(it && it.slot === 'ammo' && am.n > 0); }
  melhorGuardado(p, serve, antes) { // item guardado de maior ataque; `antes` tem preferência
    let best = null, ba = -1;
    for (const l of [p.bp, ...(p.bolsas || []).map((b) => b.itens)]) for (const s of l) {
      const it = RV.own(RV.ITEMS, s.k); if (!it || !serve(it) || !this.podeUsar(p, it)) continue;
      const a = antes && s.k === antes.k ? 1e9 : RV.itemStat(s, 'atk') || 0; if (a > ba) { ba = a; best = { l, s }; }
    }
    return best;
  }
  recarrega(p, antes) {
    const serve = (it) => it.slot === 'ammo'; let b = this.melhorGuardado(p, serve, antes); if (!b) return false;
    const { k, r } = b.s, novo = p.eq.ammo = { ...b.s, n: 0 };
    while (b && b.s.k === k && (b.s.r | 0) === (r | 0) && novo.n < 100) { const q = Math.min(100 - novo.n, b.s.n); novo.n += q; b.s.n -= q; if (!b.s.n) b.l.splice(b.l.indexOf(b.s), 1); b = this.melhorGuardado(p, serve, novo); }
    p.dirty.inv = 1; this.msg(p, 'log', `Recarregou: ${novo.n}x ${RV.itemName(novo)}.`); return true;
  }
  // acabaram todas: troca o arco pela lança mais forte guardada e avisa
  semFlechas(p) {
    const b = this.melhorGuardado(p, (it) => it.slot === 'rhand' && it.wk === 'dist' && !it.ammo);
    if (b) {
      const arco = p.eq.rhand, l = p.eq.rhand = { ...b.s, n: 1 }; if (arco) p.arcoGuardado = { k: arco.k, r: arco.r | 0 }; if (!--b.s.n) b.l.splice(b.l.indexOf(b.s), 1);
      if (arco) RV.mergeBackpackItem(p.bp, arco); this.recalc(p); p.dirty.inv = 1; p.dirty.stats = 1;
      this.avisaFlechas(p, `Você trocou para ${RV.itemName(l)}.`); return;
    }
    if (this.now < (p.semFlechaAt || 0)) return; p.semFlechaAt = this.now + 10000;
    this.avisaFlechas(p, 'Você não tem uma lança para usar no lugar.');
  }
  // 2.5: de volta às flechas. Só depois de uma troca automática, e com pelo menos 20 guardadas (o saque pinga de poucas em poucas)
  voltaArco(p) {
    const g = p.arcoGuardado, l = p.eq.rhand, it = l && RV.ITEMS[l.k]; if (!it || it.wk !== 'dist' || it.ammo) { p.arcoGuardado = null; return; } // o jogador escolheu outra arma
    const listas = [p.bp, ...(p.bolsas || []).map((b) => b.itens)]; let n = this.temFlecha(p) ? p.eq.ammo.n : 0;
    for (const q of listas) for (const s of q) { const f = RV.ITEMS[s.k]; if (f && f.slot === 'ammo' && this.podeUsar(p, f)) n += s.n; } if (n < 20) return;
    const q = listas.find((x) => RV.backpackStack(x, g.k, g.r)); if (!q) { p.arcoGuardado = null; return; } // vendeu ou guardou o arco
    const s = RV.backpackStack(q, g.k, g.r); p.eq.rhand = { ...s, n: 1 }; if (!--s.n) q.splice(q.indexOf(s), 1); RV.mergeBackpackItem(p.bp, l); p.arcoGuardado = null;
    if (!this.temFlecha(p)) this.recarrega(p); this.recalc(p); p.dirty.inv = 1; p.dirty.stats = 1; this.msg(p, 'log', `Você tem flechas de novo: voltou para ${RV.itemName(p.eq.rhand)}.`);
  }
  avisaFlechas(p, x) { this.msg(p, 'log', 'Suas flechas acabaram. ' + x); this.sendTo(p, { t: 'semFlechas', x }); }
  playerAttack(p, t) {
    const w = p.eq.rhand && RV.ITEMS[p.eq.rhand.k]; const wk = w ? w.wk : 'melee'; const d = cheb(p, t);
    const modeAtk = [1.2, 1, 0.6][p.mode];
    if (wk === 'melee' || !w) {
      if (d > 1) return false;
      const atk = w ? RV.itemStat(p.eq.rhand, 'atk') : 7; const sk = p.skills.melee.lv; const max = Math.floor((0.085 * atk * sk + p.level / 5) * modeAtk * (1 + p.attrs.forca * 0.03));
      this.skillTry(p, 'melee'); this.damage(p, t, rnd(0, max), 'phys'); return true;
    }
    if (wk === 'dist') {
      if (d > (w.range || 6) || !this.los(p.map, p, t)) return false;
      let atk = RV.itemStat(p.eq.rhand, 'atk'), el = 'phys', pr = 'arrow', acabou = 0;
      if (w.ammo) { if (!this.temFlecha(p) && !this.recarrega(p)) { this.semFlechas(p); return false; } const am = p.eq.ammo, ai = RV.ITEMS[am.k]; atk += ai.atk; if (ai.el) { el = ai.el; pr = 'firearrow'; } am.n--; if (am.n <= 0) { delete p.eq.ammo; if (!this.recarrega(p, am)) acabou = 1; } p.dirty.inv = 1; }
      else pr = 'spear';
      if (acabou) this.semFlechas(p); // a última flecha já saiu: o dano deste tiro usa o ataque calculado acima
      const sk = p.skills.dist.lv; const max = Math.floor((0.09 * atk * sk + p.level / 5) * modeAtk * (1 + p.attrs.des * 0.03));
      this.skillTry(p, 'dist'); this.proj(p.map, p, t, pr);
      if (Math.random() * 100 > Math.min(97, 70 + sk / 2 + p.attrs.des * 0.5)) { this.fx(t.map, t.x, t.y, 'puff'); return true; }
      this.damage(p, t, rnd(Math.floor(max * 0.2), max), el); return true;
    }
    if (wk === 'wand') {
      if (d > (w.range || 5) || !this.los(p.map, p, t)) return false;
      if (w.voc && !w.voc.includes(p.voc)) { this.msg(p, 'log', 'Sua vocação não sabe usar esta arma.'); return false; }
      if (p.mp < w.mana) { this.msg(p, 'log', 'Mana insuficiente para a varinha.'); return false; }
      this.spendMana(p, w.mana); this.proj(p.map, p, t, PROJ_BY_EL[w.el]); { const dm = RV.itemStat(p.eq.rhand, 'dmg'); this.damage(p, t, rnd(dm[0], dm[1]) * (1 + p.attrs.foco * 0.03), w.el); } return true;
    }
    return false;
  }
  damage(src, t, amount, el, opts = {}) {
    if (!t || t.dead || !this.ents.has(t.id)) return 0;
    if (t.kind === 'npc') return 0;
    if (src && src.forca) amount *= src.forca; // chefe da Fenda ajustado ao nível de quem entrou
    const bf = src && src.kind === 'player' && this.buffOf(src, 'might'); if (bf) amount *= 1 + bf.v;
    const en = src && src.kind === 'player' && !opts.marca && !opts.campo && src.enc; if (en && en.critico && Math.random() < 0.1) { amount *= 1 + en.critico / 100; opts = { ...opts, critico: 1 }; }
    let dmg = Math.max(0, Math.floor(amount));
    if (t.kind === 'player') {
      if (el === 'phys' && !opts.pierce) {
        const def = Math.floor((t.def || 0) * (t.skills.shield.lv / 25) * [0.8, 1, 1.8][t.mode]);
        if (def > 0) { const block = rnd(0, def); dmg -= block; this.skillTry(t, 'shield'); }
        dmg -= rnd(Math.floor(t.arm / 2), t.arm);
      }
      if (el !== 'phys' && t.arm) dmg -= rnd(0, Math.floor(t.arm / 3)); // 1.72: a armadura também amortece magia, um terço do que faz contra golpes
      if (t.enc && t.enc.muralha && el === 'phys') dmg = Math.floor(dmg * (1 - t.enc.muralha / 100));
      if (t.res && t.res[el]) dmg = Math.floor(dmg * (1 - t.res[el]));
      if (src && src.kind === 'player' && t.kind === 'player' && src !== t && this.apeia) { this.apeia(t, 'O golpe derrubou você da montaria.'); this.apeia(src, 'Sua montaria fugiu da briga.'); }
      if (src && src.kind === 'player' && t.kind === 'player') { const par = RV.pvpPar(src, t), cap = t.maxHp * RV.pvpCap(t) * par; dmg = Math.floor(dmg * 0.6 * par); if (dmg > cap) dmg = Math.ceil(cap * (0.6 + Math.random() * 0.4)); t.pvpHitAt = this.now; this.onPvpAggression(src, t); }
      // 1.75: efeitos de proteção; em duelo valem metade, porque o golpe já tem teto
      const half = src && src.kind === 'player' ? 0.5 : 1, guard = this.buffOf(t, 'guard'), ward = this.buffOf(t, 'ward');
      if (guard) dmg = Math.floor(dmg * (1 - guard.v * half));
      if (ward && dmg > 0) { const paid = Math.min(Math.floor(dmg * ward.v * half), Math.floor(t.mp / 2)); if (paid > 0) { dmg -= paid; t.mp -= paid * 2; } }
    } else {
      const md = RV.MONSTERS[t.key]; const hunt = src && RV.CONFIG.huntBonus[src.voc]; if (hunt) dmg = Math.floor(dmg * hunt); if (el === 'phys') dmg -= rnd(0, md.arm);
      if (md.res && md.res[el]) dmg = Math.floor(dmg * (1 - md.res[el]));
      if (md.reflect && src && src.kind === 'player' && el === 'phys' && dmg > 0 && !opts.reflected) { const back = Math.min(Math.floor(dmg * md.reflect), Math.ceil(src.maxHp * RV.CONFIG.reflectCap)); if (back > 0 && this.now >= (src.reflAt || 0)) { src.reflAt = this.now + 1000; this.damage(t, src, back, 'phys', { pierce: 1, reflected: 1 }); } }
    }
    if (dmg > 0 && !opts.marca && t.kind === 'player' && src && src.kind === 'mon' && this.marcaDefesa && this.marcaDefesa(src, t, dmg)) return 0;
    if (dmg <= 0) { this.fx(t.map, t.x, t.y, el === 'phys' ? 'block' : 'puff'); return 0; }
    if (t.kind === 'mon') t.revealUntil = this.now + 4000; if (src && src.kind === 'mon') src.revealUntil = this.now + 4000;
    t.hp -= dmg; this.fx(t.map, t.x, t.y, opts.fx || (el === 'phys' && t.kind === 'mon' && (RV.MONSTERS[t.key].spr.t === 'golem' || RV.MONSTERS[t.key].spr.t === 'skel' || RV.MONSTERS[t.key].ghost) ? 'hit' : ELFX[el] || 'blood'), 'impact');
    this.text(t.map, t.x, t.y, opts.critico ? dmg + '!' : dmg, opts.critico ? '#fff060' : ELCOL[el] || '#e02020');
    if (en && !opts.reflected) { const meio = t.kind === 'player' ? 0.5 : 1; if (en.sangue && src.hp < src.maxHp && !(src.pvpHitAt && this.now - src.pvpHitAt < RV.CONFIG.pvpHealMs)) { src.hp = Math.min(src.maxHp, src.hp + Math.ceil(dmg * meio * en.sangue / 100)); src.dirty.stats = 1; } if (en.manancial && src.mp < src.maxMp) { src.mp = Math.min(src.maxMp, src.mp + Math.ceil(dmg * meio * en.manancial / 100)); src.dirty.stats = 1; } }
    if (src) { const k = src.kind === 'player' ? src.id : -1; const prev = t.dmgBy.get(k) || { d: 0, t: 0, p: src.kind === 'player' }; prev.d += dmg; prev.t = this.now; t.dmgBy.set(k, prev); }
    if (t.kind === 'player') { t.dirty.stats = 1; if (src) t.hitAt = this.now; if (src) this.msg(t, 'log', `Você perdeu ${dmg} de vida por um ataque de ${src.kind === 'player' ? src.name : 'um(a) ' + src.name}.`); }
    if (t.kind === 'mon' && src && src.kind === 'player' && !t.target) t.target = src.id;
    if (t.hp <= 0) this.die(t, src, opts.manualSpell);
    else if (t.kind === 'mon' && src && src.kind === 'player' && !opts.marca && !opts.campo && this.marcaAtaque) this.marcaAtaque(src, t, dmg);
    return dmg;
  }
  // ------------------------------------------------------------ efeitos por tempo (1.75)
  buffOf(p, k) { const b = p.buffs && p.buffs[k]; return b && b.until > this.now ? b : null; }
  addBuff(p, k, v, dur) { const b = this.buffOf(p, k); if (b && b.v > v) return; (p.buffs ||= {})[k] = { v, until: this.now + dur, next: this.now + 1000 }; p.dirty.stats = 1; }
  buffTick(p, now) {
    if (!p.buffs) return;
    for (const k in p.buffs) { const b = p.buffs[k];
      if (k === 'regen' && now >= b.next && !p.dead) { b.next = now + 1000; if (p.hp < p.maxHp) this.heal(p, p.maxHp * b.v * (p.pvpHitAt && now - p.pvpHitAt < RV.CONFIG.pvpHealMs ? 0.4 : 1)); }
      if (b.until <= now) { delete p.buffs[k]; p.dirty.stats = 1; } }
  }
  // salto: a casa livre mais longe na direção pedida, sem atravessar parede nem passagem
  dash(p, sp) {
    const m = this.maps[p.map]; let foe = this.ents.get(p.target); if (!foe || foe.map !== p.map || foe.dead || cheb(p, foe) > 8) foe = this.entsOn(p.map).filter((e) => this.isFoe(p, e) && cheb(p, e) <= 6).sort((a, b) => cheb(p, a) - cheb(p, b))[0];
    const dirs = sp.back && foe ? [0, 1, 2, 3].sort((a, b) => (DX[b] * (p.x - foe.x) + DY[b] * (p.y - foe.y)) - (DX[a] * (p.x - foe.x) + DY[a] * (p.y - foe.y))).slice(0, 3) : sp.back ? [(p.dir + 2) % 4] : [p.dir];
    let best = null; for (const d of dirs) { for (let i = 1; i <= sp.range; i++) { const x = p.x + DX[d] * i, y = p.y + DY[d] * i; if (!m.inb(x, y) || !m.walkable(x, y, true) || m.exitAt(x, y) || (this.casaBarra && this.casaBarra(p, x, y)) || (this.portaBarra && this.portaBarra(p, x, y)) || (p.pzLock > this.now && m.isPZ(x, y))) break; if (this.free(p.map, x, y, true) && i > (best ? best.i : 0)) best = { x, y, i }; } if (best && best.i > 1) break; }
    if (!best) return false;
    this.fx(p.map, p.x, p.y, 'puff'); this.place(p, p.map, best.x, best.y); this.fx(p.map, p.x, p.y, 'wind'); p.nextMove = this.now + 150; this.setTravel(p, { v: 0 }); this.sendTo(p, { t: 'warp', x: p.x, y: p.y }); return true;
  }
  heal(t, n) { if (!t || t.dead) return; if (t.pvpHitAt && this.now - t.pvpHitAt < RV.CONFIG.pvpHealMs) n = Math.min(n, t.maxHp * RV.CONFIG.pvpHealCap); const before = t.hp; t.hp = Math.min(t.maxHp, t.hp + Math.floor(n)); const d = t.hp - before; if (d > 0) { this.text(t.map, t.x, t.y, '+' + d, '#60ff60'); } this.fx(t.map, t.x, t.y, 'heal', 'recovery'); if (t.kind === 'player') t.dirty.stats = 1; }
  gainExp(p, n, quiet) {
    n = Math.floor(n * RV.CONFIG.expRate); if (n <= 0) return; p.exp += n; if (!quiet) this.text(p.map, p.x, p.y, n, '#ffffff');
    while (p.exp >= RV.expForLevel(p.level + 1)) { p.level++; p.points = (p.points || 0) + RV.POINTS_PER_LEVEL; this.recalc(p); p.hp = p.maxHp; p.mp = p.maxMp; this.msg(p, 'log', `Você ganhou ${RV.POINTS_PER_LEVEL} pontos de atributo. Distribua na janela Habilidades.`); this.msg(p, 'log', `Você avançou do nível ${p.level - 1} para o nível ${p.level}.`); for (const w in RV.SPELLS) { const sp = RV.SPELLS[w]; if (sp.lvl === p.level && p.level > 1 && (!sp.voc || sp.voc.includes(p.voc))) { this.msg(p, 'log', `Nova magia: ${sp.name}. Abra Magias para usar ou pôr na barra.`); this.sendTo(p, { t: 'banner', title: 'Nova magia', text: sp.name }); } } this.fx(p.map, p.x, p.y, 'levelup');
      if (p.level === RV.CONFIG.pvpMinLevel) this.msg(p, 'log', 'Sua Marca despertou! A partir de agora outros Marcados podem te atacar fora das zonas protegidas.'); }
    this.autoPoints(p); p.dirty.stats = 1;
  }
  die(t, killer, manualSpell = false) {
    const m = this.maps[t.map];
    if (t.kind === 'mon') {
      const md = RV.MONSTERS[t.key]; t.dead = true; this.event(t.map, t.x, t.y, ['dd', t.x, t.y, 'm:' + t.key, t.dir | 0, t.id]);
      if (md.deathBlast) {
        const tiles = [], radius = md.deathBlast.r || 1;
        for (let dy = -radius; dy <= radius; dy++) for (let dx = -radius; dx <= radius; dx++) tiles.push([t.x + dx, t.y + dy]);
        const blast = { id: -t.id, map: t.map, start: this.now, at: this.now + 900, tiles,
          s: { d: md.deathBlast.d, el: md.el && md.el !== 'phys' ? md.el : 'fire' }, name: md.name };
        (this.blasts ||= []).push(blast);
        for (const [x, y] of tiles) if (m.inb(x, y)) this.event(t.map, x, y, ['wn', x, y, 900, blast.id, blast.s.el]);
        this.text(t.map, t.x, t.y, 'vai explodir!', '#ff4040');
      }
      if (md.split && !t.splitChild) for (let i = 0; i < md.split; i++) { const [x, y] = this.findFree(t.map, t.x + (i ? 1 : -1), t.y); const c = this.spawnMonster(t.map, { m: t.key, x, y, summon: 1 }); c.summoned = 1; c.splitChild = 1; c.maxHp = c.hp = Math.max(1, Math.floor(md.hp * 0.4)); this.fx(t.map, x, y, 'poison'); }
      const items = []; let gold = 0; const extra = this.saqueDaCaca ? this.saqueDaCaca(killer, t.key) : 1; // presa do dia e Marca da Fartura
      if (!t.semPremio) md.loot.forEach(([k, ch, max]) => { if (!RV.ITEMS[k]?.mount && (!RV.ITEMS[k]?.quest || !killer?.autoHunt || md.boss) && Math.random() < RV.admDrop(k, ch) * (RV.CONFIG.lootRate) * extra) { if (k === '$') gold += rnd(1, max); else { const o = { k, n: RV.ITEMS[k] && RV.ITEMS[k].stack ? rnd(1, max) : 1 }; if (RV.canRarity(k)) { const r = RV.rollRarity(md.boss ? 4 : 1); if (r) o.r = r; } items.push(o); } } });
      // XP dividida por dano
      let total = 0; t.dmgBy.forEach((v) => (total += v.d));
      let top = null, topD = -1;
      // quem participou: jogadores que causaram dano; membros de grupo próximos dividem a XP do grupo
      const xpOf = new Map(), credited = new Set();
      t.dmgBy.forEach((v, id) => { const p = this.ents.get(id); if (!p || p.kind !== 'player' || (this.distMundo ? this.distMundo(p, t) === Infinity : p.map !== t.map)) return; const xp = (t.semPremio ? 0 : md.xp) * (v.d / Math.max(1, total)); if (v.d > topD) { topD = v.d; top = p; }
        const pt = this.partyOf(p), near = pt ? this.partyNear(pt, p) : [p];
        const vocs = new Set(near.map((x) => x.voc)).size;
        const bonus = near.length > 1 ? 1 + RV.CONFIG.partyVocBonus * (vocs - 1) : 1; const each = (xp * bonus) / Math.max(1, near.length);
        near.forEach((x) => { xpOf.set(x, (xpOf.get(x) || 0) + each); credited.add(x); }); });
      const zone = RV.mapXpBonus(t.map); const night = RV.mapZ(t.map) === 0 && RV.isNight(Date.now()) ? (RV.CONFIG.nightXp ?? 1.15) : 1; xpOf.forEach((xp, p) => this.gainExp(p, xp * (this.xpDaCaca ? this.xpDaCaca(p, t.key) : 1) * night * (RV.CONFIG.farmXp || 1) * zone * (RV.CONFIG.lowLevelXp === false ? 1 : RV.lowLevelXp(p.level)) * (p.xpBoostUntil > this.now ? 1.5 : 1)));
      credited.forEach((p) => {
        this.sideKill(p, t.key, manualSpell && p === killer);
        // Contratos de caça também contam abates automáticos nas áreas de farm.
        const task = p.quests.task;
        if (task?.m === t.key && task.p < task.n && (!p.autoHunt || this.isFarmZone(t.map))) {
          task.p++;
          p.dirty.stats = 1;
          if (task.p === task.n) this.msg(p, 'log', `Tarefa concluída: ${task.n}x ${md.name}. Volte a quem te contratou.`);
        }
        p.kills++; if (p.target === t.id) { p.target = 0; p.autoT = 0; } });
      credited.forEach((x) => { x.bestiary = x.bestiary || {}; const first = !x.bestiary[t.key]; x.bestiary[t.key] = (x.bestiary[t.key] | 0) + 1; if (first) { x.dirty.stats = 1; if (RV.MONSTERS[t.key].desc) this.msg(x, 'log', `Bestiário: nova criatura registrada, ${md.name}.`); } });
      // chefes: quem é do grupo e está no mesmo mapa também conta a morte para as missões (mesmo longe da luta)
      if (md.boss) { const pts = new Set([...credited].map((x) => this.partyOf(x)).filter(Boolean)); pts.forEach((pt) => pt.members.forEach((id) => { const x = this.ents.get(id); if (x && x.map === t.map && !credited.has(x)) this.sideKill(x, t.key); })); }
      if (t.spawn && t.spawn.guarda && this.chaveCai) this.chaveCai(t, credited);
      if (this.eventReward) this.eventReward(t); if (this.onMonsterKill) this.onMonsterKill(t, credited);
      if (this.metric && killer && killer.kind === 'player') this.metric('kill', killer);
      if (md.boss) this.broadcast({ t: 'msg', ch: 'world', text: `${md.name} foi derrotado(a) por ${top ? top.name : 'alguém'}!`, sys: 1 });
      if (md.final && top) { t.dmgBy.forEach((v, id) => { const p = this.ents.get(id); if (p && p.kind === 'player' && !p.autoHunt) { p.quests.main = 3; this.msg(p, 'log', 'O Eclipse se desfaz. Você selou Nhal\'Zur. Runavar lembrará seu nome.'); } }); }
      if (top) {
        const txt = [...items.map((i) => `${i.n > 1 ? i.n + ' ' : ''}${RV.itemName(i)}`), gold ? gold + ' moedas' : ''].filter(Boolean).join(', ') || 'nada';
        if (top.autoloot) { if (gold) { const pt = this.partyOf(top); const near = pt ? this.partyNear(pt, t, RV.CONFIG.partyLootRange) : [top]; if (!near.includes(top)) near.push(top);
            const each = Math.floor(gold / near.length); near.forEach((x) => { const g = x === top ? gold - each * (near.length - 1) : each; if (g > 0) { x.gold += g; x.dirty.inv = 1; if (x !== top) this.msg(x, 'log', `Sua parte do ouro do grupo: ${g} moedas (${md.name}).`); } }); gold = 0; } for (let i = items.length - 1; i >= 0; i--) { const it = items[i]; if (this.canAdd(top, it.k, it.n, it.r)) { this.addItem(top, it.k, it.n, false, it.r); items.splice(i, 1); } } top.dirty.inv = 1; if (items.length) { this.overflow(top, items.splice(0)); }
          this.msg(top, 'log', `Saque de ${md.name}: ${txt}${(top.overflow || []).length ? ' (mochila cheia: escolha se o resto vai para o baú)' : ' (coletado)'}.`); }
        else this.msg(top, 'log', `Saque de ${md.name}: ${txt}.`);
      }
      this.addCorpse(t.map, t.x, t.y, { corpse: 'm:' + t.key, items, gold, owner: top ? top.id : 0, ownerUntil: this.now + RV.CONFIG.lootLockMs, big: md.spr.big });
      this.removeEnt(t);
      if (!t.summoned) this.respawnQ.push({ at: this.now + (md.boss ? RV.CONFIG.bossRespawnMs : Math.min(RV.CONFIG.respawnMs, RV.CONFIG.farmRespawnMs || RV.CONFIG.respawnMs) * (0.7 + Math.random() * 0.6)), map: t.casa ?? t.map, s: t.spawn });
      return;
    }
    if (t.kind === 'player') this.playerDeath(t, killer);
  }
  // corpo ainda reservado a quem matou (e ao grupo dele)
  lootLocked(p, c) { return !!(c.owner && c.owner !== p.id && this.now < c.ownerUntil && !this.sameParty(p, this.ents.get(c.owner) || {})); }
  playerDeath(p, killer) {
    p.buffs = null; p.open = null; // morreu: fecha depósito, corpo ou loja que estivesse aberto
    const m = this.maps[p.map], pvp = m.def.pvp, now = this.now;
    this.fx(p.map, p.x, p.y, 'death');
    const pkillers = []; p.dmgBy.forEach((v, id) => { const k = this.ents.get(id); if (k && k.kind === 'player' && now - v.t < 60e3) pkillers.push(k); });
    const pkillerNames = pkillers.map((k) => k.name);
    if (m.def.evento && this.eventDeath) return this.eventDeath(p); // Fenda e Pacto: sem perdas
    if (pvp === 'arena') {
      p.autoHunt = false; this.setTravel(p, { v: 0 });
      if (this.arenaResult) this.arenaResult(pkillers[0], p);
      this.broadcast({ t: 'msg', ch: 'world', text: `[Arena] ${p.name} foi derrotado(a) por ${pkillerNames.join(', ') || (killer ? killer.name : '?')}.`, sys: 1 });
      p.hp = p.maxHp; p.mp = p.maxMp; p.dmgBy.clear(); p.target = 0; p.cond = {};
      const [x, y] = this.findFree(p.map, m.temple[0], m.temple[1]); this.place(p, p.map, x, y);
      this.resetView(p); this.sendTo(p, { t: 'death', arena: 1, text: 'Você caiu na arena. Nenhuma perda.' }); this.sendTo(p, { t: 'map', map: p.map, x, y }); return;
    }
    if (this.warKill && pkillers[0] && this.atWar(pkillers[0], p)) this.warKill(pkillers[0], p);
    if (this.metric) this.metric('death', p);
    const red = this.skullOf(p) === 2, nb = red ? 0 : RV.bencaosDe ? RV.bencaosDe(p) : p.blessed ? 5 : 0, blessed = nb >= 5; // 1.87: cinco bênçãos, cada uma tira 1 ponto da perda e 20% da chance de perder itens
    const lossPct = p.level < 8 ? 0.03 : 0.1 - 0.01 * nb;
    // a morte nunca tira nível: perde-se só parte do progresso dentro do nível atual
    const floorXp = RV.expForLevel(p.level), span = Math.max(1, RV.expForLevel(p.level + 1) - floorXp);
    const lost = Math.max(0, Math.min(p.exp - floorXp, Math.floor(span * lossPct))); p.exp -= lost; const lvDown = false;
    // itens
    const dropped = [];
    if (red) { for (const s in p.eq) { dropped.push(p.eq[s]); } p.eq = {}; dropped.push(...p.bp); p.bp = []; for (const b of p.bolsas || []) dropped.push(...b.itens.splice(0)); }
    else if (!blessed && p.level >= 8 && Math.random() >= nb * 0.2) {
      // equipamento só cai em morte para outro jogador; da mochila caem 1 ou 2 itens (antes: 10% de chance de perder tudo)
      if (pkillers.length) for (const s of Object.keys(p.eq)) if (s !== 'back' && Math.random() < 0.05) { dropped.push(p.eq[s]); delete p.eq[s]; }
      const n = Math.min(p.bp.length, 1 + (Math.random() < 0.5 ? 1 : 0));
      for (let i = 0; i < n; i++) dropped.push(...p.bp.splice(Math.floor(Math.random() * p.bp.length), 1));
    }
    // itens presos ao herói (conjunto divino, convite) não caem: voltam para a mochila (1.80)
    for (let i = dropped.length - 1; i >= 0; i--) if (dropped[i] && (RV.ITEMS[dropped[i].k] || {}).preso) p.bp.push(...dropped.splice(i, 1));
    p.blessed = false; p.bencaos = [];
    const goldDrop = red ? p.gold : 0; p.gold -= goldDrop;
    const pvpDeath = !!(killer && killer.kind === 'player') || pkillers.length > 0;
    this.addCorpse(p.map, p.x, p.y, pvpDeath ? { corpse: 'player', items: dropped, gold: goldDrop, owner: killer && killer.kind === 'player' ? killer.id : pkillers[0].id, ownerUntil: now + RV.CONFIG.lootLockMs, name: p.name }
      : { corpse: 'player', items: dropped, gold: goldDrop, owner: p.id, ownerUntil: now + RV.CONFIG.playerCorpseMs, name: p.name, life: RV.CONFIG.playerCorpseMs });
    // frags injustificados / XP PvP
    if (pkillers.length) {
      const unjust = pvp === 'normal' && !this.skullOf(p);
      pkillers.forEach((k) => {
        const victimAttackedKiller = this.wasAggressor(p, k);
        if (unjust && !victimAttackedKiller && k.level - p.level >= 50) { k.redUntil = now + RV.CONFIG.redSkullMs; this.broadcast({ t: 'msg', ch: 'world', text: `${k.name} matou alguém 50 níveis abaixo: a Marca ficou RUBRA. Qualquer um pode caçá-lo(a).`, sys: 1 }); }
        if (unjust && !victimAttackedKiller) { k.frags.push(now); k.frags = k.frags.filter((f) => now - f < RV.CONFIG.fragWindowMs);
          this.msg(k, 'log', `Morte injustificada registrada (${k.frags.length}/${RV.CONFIG.fragsForRed} em 24h).`);
          if (k.frags.length >= RV.CONFIG.fragsForRed) { k.redUntil = now + RV.CONFIG.redSkullMs; this.broadcast({ t: 'msg', ch: 'world', text: `A Marca de ${k.name} ficou RUBRA. Qualquer um pode caçá-lo(a).`, sys: 1 }); } }
        k.pvpKills++; if (p.level >= k.level * 0.8) this.gainExp(k, Math.floor(lost * 0.3 / pkillers.length));
        if (k.target === p.id) k.target = 0;
      });
      this.broadcast({ t: 'msg', ch: 'world', text: `${p.name} (nível ${p.level}) foi morto(a) por ${pkillerNames.join(', ')} em ${m.name}.`, sys: 1 });
    }
    p.deaths++; this.recalc(p); p.hp = p.maxHp; p.mp = p.maxMp; p.dmgBy.clear(); p.aggr.clear(); p.target = 0; p.autoHunt = false; this.setTravel(p, { v: 0 }); p.cond = {}; p.pzLock = 0; p.whiteUntil = 0;
    const home = this.maps[p.home] ? p.home : RV.MAP_INDEX.vila_brasa; const [tx, ty] = this.findFree(home, ...this.maps[home].temple);
    this.place(p, home, tx, ty); p.dirty.inv = 1; p.dirty.stats = 1;
    const corpseInfo = dropped.length ? (pvpDeath ? ` ${dropped.length} item(ns) ficaram no corpo, em ${m.name} (${p.x}, ${p.y}).` : ` ${dropped.length} item(ns) ficaram no seu corpo em ${m.name} (${p.x}, ${p.y}), guardado só para você por ${Math.round(RV.CONFIG.playerCorpseMs / 60e3)} minutos.`) : ' Nenhum item foi perdido.';
    this.sendTo(p, { t: 'death', text: `Você morreu${killer ? ' para ' + (killer.name || '?') : ''}. Perdeu ${lost} de experiência${lvDown ? ' e caiu de nível' : ''}.${corpseInfo} ${blessed ? 'A bênção protegeu seus itens.' : ''}`, lost: dropped.length, map: m.id, x: p.x, y: p.y });
    this.resetView(p); this.sendTo(p, { t: 'map', map: home, x: tx, y: ty }); this.sendTo(p, { t: 'cont', close: 1 });
    this.onSave(this.serialize(p));
  }
  addCorpse(mi, x, y, c) { c.expire = this.now + (c.life || RV.CONFIG.corpseMs); c.id = this.nextId++; const key = x + ',' + y; const g = this.ground[mi]; const arr = g.get(key) || []; arr.push(c); if (arr.length > 8) arr.shift(); g.set(key, arr); }
  // ------------------------------------------------------------ magias
  castSpell(p, words, manual = false) {
    const sp = own(RV.SPELLS, words); if (!sp) return false;
    const now = this.now;
    if (sp.voc && !sp.voc.includes(p.voc)) { this.msg(p, 'log', 'Sua vocação não domina essa magia.'); this.fx(p.map, p.x, p.y, 'puff'); return true; }
    if (p.level < sp.lvl) { this.msg(p, 'log', `Você precisa do nível ${sp.lvl} para esta magia.`); this.fx(p.map, p.x, p.y, 'puff'); return true; }
    const cost = RV.spellMana(p.voc, sp);
    if (p.mp < cost) { this.msg(p, 'log', 'Mana insuficiente.'); this.fx(p.map, p.x, p.y, 'puff'); return true; }
    // cada magia só espera a própria recarga; as outras e os itens ficam livres (1.70)
    if (now < (p.spellCd[words] || 0)) { this.msg(p, 'log', 'Você está exausto.'); return true; }
    const ml = p.ml + (p.bonusMl || 0);
    const base = sp.melee ? p.skills.melee.lv : sp.dist ? p.skills.dist.lv : ml;
    const healing = String(sp.kind).startsWith('heal'), gear = healing ? 1 : RV.weaponPower(p);
    const roll = () => { const f = sp.f; const mn = p.level / 5 + base * f[0] + f[1], mx = p.level / 5 + base * f[2] + f[3]; const am = 1 + 0.03 * (sp.melee ? p.attrs.forca : sp.dist ? p.attrs.des : p.attrs.foco); return am * gear * rnd(Math.floor(mn), Math.floor(mx)); };
    const m = this.maps[p.map];
    const offensive = ['strike', 'wave', 'aoe', 'ball'].includes(sp.kind);
    if (offensive && m.isPZ(p.x, p.y)) { this.msg(p, 'log', 'Magias ofensivas não funcionam em zona de proteção.'); return true; }
    // 1.71: entre jogadores, uma magia de ataque por segundo; contra monstros a sequência é livre.
    // Mirando um jogador, a magia espera; numa área com os dois, só os monstros são atingidos enquanto isso.
    const pvpWait = offensive && now < p.pvpCd; let hitPlayer = false;
    if (pvpWait) { const t = this.ents.get(p.target); if (t?.kind === 'player' && this.canAttack(p, t, true)) { this.msg(p, 'log', 'Você está exausto.'); return true; } }
    const hitArea = (tiles, el, fxName) => {
      for (const [x, y] of tiles) {
        if (!(this.existe ? this.existe(p.map, x, y) : m.inb(x, y))) continue;
        const e = this.at(p.map, x, y);
        if (!e && !(this.andavel ? this.andavel(p.map, x, y) : m.walkable(x, y))) continue;
        if (e && e !== p && e.kind !== 'npc' && (e.kind === 'mon' || (!pvpWait && this.canAttack(p, e, true)))) {
          if (e.kind === 'player') hitPlayer = true;
          const hp = e.hp;
          const damage = this.damage(p, e, roll(), el, { manualSpell: manual, fx: fxName });
          if (damage > 0 && damage < hp) this.control(e, sp);
        } else {
          this.fx(p.map, x, y, fxName, 'area');
        }
      }
    };
    let castTarget;
    switch (sp.kind) {
      case 'heal': { // cura o aliado do grupo selecionado (ao alcance) ou a si mesmo
        const t = this.ents.get(p.target); const ally = this.canHealAlly(p, t) ? t : p; this.heal(ally, roll()); castTarget = ally; break; }
      case 'healparty': { const pt = this.partyOf(p); const list = pt ? [...pt.members].map((id) => this.ents.get(id)).filter((x) => x && !x.dead && x.map === p.map && cheb(x, p) <= sp.r) : [p]; if (!list.includes(p)) list.push(p); list.forEach((x) => this.heal(x, roll())); break; }
      case 'healarea':
        for (let dy = -sp.r; dy <= sp.r; dy++) for (let dx = -sp.r; dx <= sp.r; dx++) {
          const x = p.x + dx, y = p.y + dy;
          if (!m.inb(x, y) || dx * dx + dy * dy > sp.r * sp.r + 1) continue;
          const ally = this.at(p.map, x, y);
          if (ally?.kind === 'player' && !ally.dead) this.heal(ally, roll());
          else if (m.walkable(x, y)) this.fx(p.map, x, y, 'heal', 'area');
        }
        break;
      case 'taunt': {
        let n = 0; for (const e of this.entsOn(p.map)) if (e.kind === 'mon' && !e.dead && cheb(p, e) <= sp.r && this.isFoe(p, e) && this.los(p.map, p, e)) { e.target = p.id; n++; this.fx(p.map, e.x, e.y, 'hit'); }
        this.addBuff(p, sp.buff, sp.v, sp.dur); this.fx(p.map, p.x, p.y, 'holy'); if (n) this.msg(p, 'log', `${n} criatura(s) viraram para você.`); break; }
      case 'buff': {
        const pt = sp.party && this.partyOf(p), list = pt ? [...pt.members].map((id) => this.ents.get(id)).filter((x) => x && !x.dead && x.map === p.map && cheb(x, p) <= sp.r) : [p]; if (!list.includes(p)) list.push(p);
        list.forEach((x) => { this.addBuff(x, sp.buff, sp.v, sp.dur); this.fx(x.map, x.x, x.y, sp.buff === 'regen' ? 'heal' : sp.buff === 'might' ? 'wind' : 'holy'); }); break; }
      case 'dash':
        if (p.cond.paralyze > now) { this.msg(p, 'log', 'Você está preso e não consegue saltar.'); return true; }
        if (!this.dash(p, sp)) { this.msg(p, 'log', 'Não há espaço para saltar.'); return true; } break;
      case 'haste': p.hasteUntil = now + 22e3; this.recalc(p); this.fx(p.map, p.x, p.y, 'wind'); break;
      case 'light': p.lightUntil = now + 4 * 60e3; this.fx(p.map, p.x, p.y, 'holy'); break;
      case 'strike': {
        const t = this.ents.get(p.target);
        if (!t || t.map !== p.map || cheb(p, t) > sp.range || !this.los(p.map, p, t) || !this.canAttack(p, t)) { this.msg(p, 'log', 'Escolha um alvo ao alcance.'); return true; }
        castTarget = t; if (t.kind === 'player') hitPlayer = true;
        if (!sp.melee) this.proj(p.map, p, t, PROJ_BY_EL[sp.el]);
        this.damage(p, t, roll(), sp.el, { manualSpell: manual, fx: sp.fx }); break;
      }
      case 'wave': {
        // vira para o lado com mais inimigos
        const waveTiles = (d) => { const tiles = []; const fx = DX[d], fy = DY[d], sx = -fy, sy = fx; const widths = [0, 1, 1, 2, 2]; for (let dist = 1; dist <= 5; dist++) { const w = widths[dist - 1]; for (let k = -w; k <= w; k++) tiles.push([p.x + fx * dist + sx * k, p.y + fy * dist + sy * k]); } return tiles; };
        let bd = p.dir, bn = -1; for (const d of [p.dir, 0, 1, 2, 3]) { const n = this.countFoes(p, waveTiles(d)); if (n > bn) { bn = n; bd = d; } } p.dir = bd;
        hitArea(waveTiles(bd), sp.el, sp.fx || ELFX[sp.el]); break;
      }
      case 'aoe': { // golpes corpo a corpo giram em volta do herói; magias de área vão para o grupo de inimigos mais cheio por perto
        const c = sp.melee ? { x: p.x, y: p.y } : this.bestCenter(p, sp.r, sp.aim || 4, true) || { x: p.x, y: p.y };
        const tiles = []; for (let dy = -sp.r; dy <= sp.r; dy++) for (let dx = -sp.r; dx <= sp.r; dx++) if ((dx || dy || c.x !== p.x || c.y !== p.y) && dx * dx + dy * dy <= sp.r * sp.r + 1) tiles.push([c.x + dx, c.y + dy]);
        castTarget = c;
        if (c.x !== p.x || c.y !== p.y) this.proj(p.map, p, c, PROJ_BY_EL[sp.el] || 'arrow');
        hitArea(tiles, sp.el, sp.fx || (ELFX[sp.el] === 'blood' ? 'hit' : ELFX[sp.el])); break; }
      case 'ball': {
        const t = this.bestCenter(p, sp.r, sp.range, false); if (!t) { this.msg(p, 'log', 'Nenhum inimigo ao alcance.'); return true; }
        castTarget = t;
        this.proj(p.map, p, t, PROJ_BY_EL[sp.el] || 'arrow'); const tiles = []; for (let dy = -sp.r; dy <= sp.r; dy++) for (let dx = -sp.r; dx <= sp.r; dx++) if (dx * dx + dy * dy <= sp.r * sp.r + 1) tiles.push([t.x + dx, t.y + dy]); hitArea(tiles, sp.el, sp.fx || (sp.el === 'phys' ? 'hit' : ELFX[sp.el])); break;
      }
    }
    if (hitPlayer) p.pvpCd = now + RV.CONFIG.pvpSpellMs;
    this.spendMana(p, cost); p.autoCd = now + 1000; p.spellCd[words] = now + sp.cd;
    this.sendTo(p, { t: 'cooldown', spell: words, duration: sp.cd });
    const dx = (castTarget?.x ?? p.x) - p.x, dy = (castTarget?.y ?? p.y) - p.y;
    const facing = dx || dy ? (Math.abs(dx) >= Math.abs(dy) ? (dx > 0 ? 1 : 3) : (dy > 0 ? 2 : 0)) : p.dir;
    this.event(p.map, p.x, p.y, ['cs', p.id, sp.el || (sp.kind && sp.kind.startsWith('heal') ? 'heal' : 'holy'),
      facing, sp.melee ? 'melee' : sp.dist ? 'dist' : 'magic', words]);
    if (offensive && p.target) { const t = this.ents.get(p.target); if (t && t.kind === 'player' && this.canAttack(p, t, true)) p.pzLock = Math.max(p.pzLock, now + RV.CONFIG.pzLockMs); }
    return true;
  }
  // inimigo que uma magia de área deste herói pode acertar
  entsOn(mi) { if (!this._byMap) { if (!this._inTick) return [...this.ents.values()].filter((e) => e.map === mi); this.indexEnts(); } return this._byMap.get(mi) || []; }
  indexEnts() { this._byMap = new Map(); for (const e of this.ents.values()) { const a = this._byMap.get(e.map); if (a) a.push(e); else this._byMap.set(e.map, [e]); } }
  isFoe(p, e) { return !!(e && e !== p && !e.dead && e.map === p.map && (e.kind === 'mon' ? !this.maps[p.map].isPZ(e.x, e.y) : e.kind === 'player' && p.target === e.id && this.canAttack(p, e, true))); }
  countFoes(p, tiles) { let n = 0; for (const [x, y] of tiles) { const e = this.at(p.map, x, y); if (e && this.isFoe(p, e)) n++; } return n; }
  // centro com mais inimigos dentro do raio r, entre os inimigos a até 'range' casas e com linha de visão (o alvo atual desempata)
  bestCenter(p, r, range, allowSelf) {
    const foes = []; for (const e of this.entsOn(p.map)) if (this.isFoe(p, e) && cheb(p, e) <= range && this.los(p.map, p, e)) foes.push(e);
    let best = null, bn = 0; const near = (c) => foes.filter((e) => (e.x - c.x) ** 2 + (e.y - c.y) ** 2 <= r * r + 1).length;
    if (allowSelf) { const n = near(p); if (n > 0) { best = { x: p.x, y: p.y }; bn = n; } }
    for (const e of foes) { const n = near(e) + (e.id === p.target ? 0.5 : 0); if (n > bn) { bn = n; best = e; } }
    return best;
  }
  // controle: atordoa (não anda nem ataca) ou deixa lento
  control(e, sp) {
    if (!sp.stun && !sp.slow) return; const now = this.now; const boss = e.kind === 'mon' && RV.MONSTERS[e.key] && RV.MONSTERS[e.key].boss; const k = boss ? 0.4 : 1;
    if (e.kind === 'player') { if (sp.stun || sp.slow) e.cond.paralyze = Math.max(e.cond.paralyze || 0, now + Math.floor((sp.stun || sp.slow / 4) * 0.5)); return; }
    if (sp.stun) { e.stunUntil = Math.max(e.stunUntil || 0, now + Math.floor(sp.stun * k)); e.nextAttack = Math.max(e.nextAttack || 0, e.stunUntil); this.text(e.map, e.x, e.y, 'atordoado', '#ffe060'); }
    if (sp.slow) { e.slowUntil = Math.max(e.slowUntil || 0, now + Math.floor(sp.slow * k)); this.text(e.map, e.x, e.y, 'lento', '#80c0ff'); }
  }
  // ------------------------------------------------------------ fala, NPCs
  onSay(p, text, ch, to) {
    text = RV.limpaFala(text); if (!text) return;
    if (!['local', 'world', 'trade', 'guild', 'party', 'pm'].includes(ch)) ch = 'local'; // canal desconhecido vira local
    // anti-flood: no máximo 6 falas a cada 5 s (feitiços e comandos não contam)
    if (!text.startsWith('/') && !own(RV.SPELLS, text.toLowerCase())) { const fl = (p._flood = p._flood || []); while (fl.length && this.now - fl[0] > 5000) fl.shift(); if (fl.length >= 6) { this.msg(p, 'log', 'Calma! Você está mandando mensagens rápido demais.'); return; } fl.push(this.now); }
    const low = text.toLowerCase();
    if (low.startsWith('/')) return this.command(p, low);
    if (!own(RV.SPELLS, low)) {
      if (p.mutedUntil > this.now) { this.msg(p, 'log', `Você está silenciado por um administrador até ${new Date(p.mutedUntil).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}.`); return; }
      if (RV.CONFIG.chatFilter !== false && RV.filtraChat) text = RV.filtraChat(text);
      (p.chatLog = p.chatLog || []).push([this.now, ch || 'local', text.slice(0, 200)]); if (p.chatLog.length > 20) p.chatLog.shift();
    }
    if (ch === 'world' || ch === 'trade') { if (p.level < 2) { this.msg(p, 'log', 'Alcance o nível 2 para falar no canal Mundo.'); return; } this.broadcast({ t: 'msg', ch, from: p.name, text, lvl: p.level }); return; }
    if (ch === 'guild') { if (this.guildChat) this.guildChat(p, text); return; }
    if (ch === 'party') { const pt = this.partyOf(p); if (!pt) { this.msg(p, 'log', 'Você não está em um grupo. Convide alguém: botão direito no jogador → Convidar para o grupo.'); return; } this.partySend(pt, { t: 'msg', ch: 'party', from: p.name, text, lvl: p.level }); return; }
    if (ch === 'pm' && to) { const o = [...this.players.values()].find((x) => x.name.toLowerCase() === String(to).toLowerCase()); if (!o) { this.msg(p, 'log', 'Jogador não está online.'); return; } this.sendTo(o, { t: 'msg', ch: 'pm', from: p.name, text, peer: p.name }); this.sendTo(p, { t: 'msg', ch: 'pm', from: p.name, text, peer: o.name }); return; }
    if (own(RV.SPELLS, low)) { this.say(p, text, 'spell'); this.castSpell(p, low, true); return; }
    this.say(p, text);
    this.npcHear(p, low);
  }
  command(p, low) {
    { const [c0, ...a0] = low.split(/\s+/); const arg0 = a0.join(' ');
      if (c0 === '/convidar' || c0 === '/invite') { this.partyInvite(p, this.findOnline(arg0)); return; }
      if (c0 === '/aceitar' || c0 === '/accept') { this.partyAccept(p, p.pendingParty || 0); return; }
      if (c0 === '/recusar') { this.partyDecline(p, p.pendingParty || 0); return; }
      if (c0 === '/sair' || c0 === '/sairgrupo') { this.partyLeave(p); return; }
      if (c0 === '/expulsar') { this.partyKick(p, this.findOnline(arg0)); return; }
      if (c0 === '/lider') { this.partyLead(p, this.findOnline(arg0)); return; }
      if (c0 === '/grupo') { const pt = this.partyOf(p); this.msg(p, 'log', pt ? 'Grupo: ' + [...pt.members].map((id) => this.ents.get(id)).filter(Boolean).map((x) => x.name + (x.id === pt.leader ? ' (líder)' : '')).join(', ') : 'Você não está em um grupo.'); return; } }
    if (low === '/online') { this.msg(p, 'log', 'Online: ' + [...this.players.values()].map((x) => `${x.name} (${x.level})`).join(', ')); return; }
    if (low === '/frags') { const f = p.frags.filter((x) => this.now - x < RV.CONFIG.fragWindowMs).length; this.msg(p, 'log', `Mortes injustificadas nas últimas 24h: ${f}/${RV.CONFIG.fragsForRed}. Marca: ${['limpa', 'branca', 'rubra'][this.skullOf(p)]}.`); return; }
    if (RV.CONFIG.testCommands) {
      const [cmd, ...args] = low.split(/\s+/); let arg = args.join(' ');
      if (cmd === '/ir') { const xy = (arg || '').split(' '); const at = xy.length === 3 ? [xy[1] | 0, xy[2] | 0] : null; if (at) arg = xy[0]; const mi = !arg ? -1 : RV.MAPS.findIndex((m) => m.id === arg || m.name.toLowerCase() === arg || m.name.toLowerCase().startsWith(arg)); if (mi < 0) { this.msg(p, 'log', 'Mapas: ' + RV.MAPS.map((m) => m.id).join(', ')); return; } this.ensureMap(mi); const tm = this.maps[mi]; const [x, y] = this.findFree(mi, ...(at || tm.temple)); this.changeMap(p, mi, x, y); return; }
      if (cmd === '/nivel') { const n = Math.max(1, Math.min(200, parseInt(arg) || 1)); p.exp = RV.expForLevel(n); p.level = n; { const spent = Object.values(p.attrs).reduce((x, y) => x + y, 0); p.points = Math.max(0, (n - 1) * RV.POINTS_PER_LEVEL - spent); } p.ml = Math.max(p.ml, Math.floor(n / (p.voc === 'guardiao' ? 8 : p.voc === 'batedor' ? 4 : 2))); for (const k in p.skills) p.skills[k].lv = Math.max(p.skills[k].lv, 10 + Math.floor(n * (k === 'melee' && p.voc === 'guardiao' || k === 'dist' && p.voc === 'batedor' ? 1 : 0.3))); this.recalc(p); p.hp = p.maxHp; p.mp = p.maxMp; this.msg(p, 'log', `[teste] Nível ajustado para ${n}.`); p.dirty.stats = 1; return; }
      if (cmd === '/ouro') { p.gold += parseInt(arg) || 1000; p.dirty.inv = 1; return; }
      if (cmd === '/item') { const [k, n] = args; if (!own(RV.ITEMS, k)) { this.msg(p, 'log', 'Item desconhecido.'); return; } this.addItem(p, k, parseInt(n) || 1, true); return; }
      if (cmd === '/curar') { p.hp = p.maxHp; p.mp = p.maxMp; p.cond = {}; p.dirty.stats = 1; return; }
      if (cmd === '/limpar') { p.whiteUntil = 0; p.redUntil = 0; p.frags = []; p.pzLock = 0; this.msg(p, 'log', '[teste] Marca e bloqueios limpos.'); return; }
      if (cmd === '/evento' && this.evTest) return this.evTest(arg);
      if (cmd === '/fragmentos') { RV.FRAGMENTS.forEach((f) => this.addItem(p, f, 1, true)); if (!p.quests.main) p.quests.main = 1; return; }
    }
    if (low === '/ajuda' || low === '/help') { this.msg(p, 'log', 'Comandos: /online, /frags, /ajuda. Grupo: /convidar Nome, /aceitar, /recusar, /sair, /expulsar Nome, /lider Nome, /grupo.' + (RV.CONFIG.testCommands ? ' TESTE: /ir <mapa>, /nivel N, /ouro N, /item <chave> N, /curar, /limpar, /fragmentos.' : '') + ' Fale "oi" perto de NPCs. Magias: digite as palavras (ex.: sana).'); return; }
    this.msg(p, 'log', 'Comando desconhecido. Use /ajuda.');
  }
  npcHear(p, low) {
    const words = low.replace(/[!?.,]/g, ' ').split(/\s+/);
    const isHi = ['oi', 'olá', 'ola', 'hi', 'hello', 'saudações', 'salve'].some((w) => words.includes(w));
    let npc = p.talk && this.ents.get(p.talk);
    if (npc && (npc.map !== p.map || cheb(npc, p) > 4)) { p.talk = null; npc = null; this.sendTo(p, { t: 'npc', close: 1 }); }
    if (isHi) { let best = null, bd = 9; for (const e of this.ents.values()) if (e.kind === 'npc' && e.map === p.map && cheb(e, p) <= 4 && cheb(e, p) < bd) { bd = cheb(e, p); best = e; }
      if (!best) return; p.talk = best.id; const d = RV.NPCS[best.key]; best.dir = Math.abs(p.x - best.x) > Math.abs(p.y - best.y) ? (p.x > best.x ? 1 : 3) : (p.y > best.y ? 2 : 0);
      this.npcSay(best, p, (d.greetBy && d.greetBy[p.faction]) || d.greet); return; }
    if (!npc) return;
    const d = RV.NPCS[npc.key];
    if (['tchau', 'adeus', 'bye'].some((w) => words.includes(w))) { this.npcSay(npc, p, 'Que a Chama te guarde.'); p.talk = null; this.sendTo(p, { t: 'npc', close: 1 }); if (p.open && p.open.type === 'npc') { p.open = null; } this.sendTo(p, { t: 'shop', close: 1 }); return; }
    if ((low.includes('trocar') || low.includes('trade') || low.includes('comércio') || low.includes('comprar')) && d.shop) { this.openShop(p, npc); this.npcSay(npc, p, 'Dê uma olhada.'); return; }
    if ((low.includes('missão') || low.includes('missao') || low.includes('quest')) && d.quest === 'main') return this.mainQuest(p, npc);
    if ((low.includes('tarefa') || low.includes('task')) && d.task) return this.taskTalk(p, npc, low);
    if (/\b(extras?|aceitar|entregar)\b/.test(low) && RV.SIDEQUESTS.some((q) => q.npc === npc.key)) return this.sideTalk(p, npc, low);
    if ((low.includes('abençoar') || low.includes('abencoar')) && d.bless) {
      if (this.abencoa) return this.abencoa(p, npc);
      if (p.blessed) return this.npcSay(npc, p, 'Sua Marca já está abençoada.');
      if (p.gold < d.bless) return this.npcSay(npc, p, `A bênção custa ${d.bless} moedas. Você não tem o suficiente.`);
      p.gold -= d.bless; p.blessed = true; p.dirty.inv = 1; this.fx(p.map, p.x, p.y, 'holy'); return this.npcSay(npc, p, 'A Chama abraça sua Marca. Na próxima morte, ela te protegerá.');
    }
    if ((low.includes('redistribuir')) && npc.key === 'yara') {
      const cost = p.level * 100; const spent = Object.values(p.attrs).reduce((a, b) => a + b, 0);
      if (!spent) return this.npcSay(npc, p, 'Você ainda não gastou nenhum ponto de atributo.');
      if (p.gold < cost) return this.npcSay(npc, p, `Esquecer o caminho trilhado custa ${cost} moedas.`);
      p.gold -= cost; p.points += spent; p.attrs = newAttrs(); this.recalc(p); p.hp = Math.min(p.hp, p.maxHp); p.mp = Math.min(p.mp, p.maxMp); p.dirty.inv = 1; p.dirty.stats = 1; this.fx(p.map, p.x, p.y, 'holy');
      return this.npcSay(npc, p, `Feito. Seus ${spent} pontos voltaram para você. Distribua com sabedoria.`);
    }
    if ((npc.key === 'alfaiate' && low.includes('traje')) || (npc.key === 'estribeiro' && low.includes('montaria'))) { this.trajesManda(p, npc.key === 'alfaiate' ? 1 : 2); return this.npcSay(npc, p, npc.key === 'alfaiate' ? 'Aqui estão os moldes. O que falta aparece em vermelho.' : 'Esses são os bichos que eu conheço. O que falta aparece em vermelho.'); }
    if (npc.key === 'corretor' && low.includes('casa')) { this.casaLista(p); return this.npcSay(npc, p, 'Estas são as casas do bairro. Vá até a porta da que gostar.'); }
    if (d.keys) for (const k in d.keys) if (low.includes(k) || low.includes(k.normalize('NFD').replace(/[̀-ͯ]/g, ''))) return this.npcSay(npc, p, d.keys[k]);
    if (low.includes('nome')) return this.npcSay(npc, p, `Sou ${d.name}.`);
    this.npcSay(npc, p, 'Hm? Não entendi. Fale com mais clareza.');
  }
  npcSay(npc, p, text, extra) { const t = text.replace('{name}', p.name); this.sendTo(p, { t: 'msg', ch: 'npc', from: npc.name, text: t.replace(/[{}]/g, ''), x: npc.x, y: npc.y, npc: 1 }); if (p.talk === npc.id) this.sendTo(p, { t: 'npc', id: npc.id, name: npc.name, text: t.replace(/[{}]/g, ''), opts: this.npcOpts(npc, p, t, extra) }); }
  // botões de conversa: o que o NPC sabe fazer + palavras destacadas na fala
  npcOpts(npc, p, text, extra) {
    const d = RV.NPCS[npc.key]; const o = []; const first = (l) => l.toLowerCase().split(' ')[0]; const add = (label, say) => { if (!o.some((x) => x[1] === say || first(x[0]) === first(label))) o.push([label, say]); };
    (extra || []).forEach(([l, w]) => add(l, w));
    if (d.quest === 'main') add('Missão', 'missão');
    { const sq = RV.SIDEQUESTS.filter((q) => q.npc === npc.key); if (sq.length) { const st = (p.quests.side || {}); const ready = sq.some((q) => st[q.id] && st[q.id].s === 1 && this.sideDone(p, q)); add(ready ? 'Entregar missão extra' : 'Missões extras', 'extras'); } }
    if (d.task) { const tk = p.quests.task; add(tk && tk.p >= tk.n ? 'Entregar tarefa' : 'Tarefa', 'tarefa'); }
    if (d.shop) add('Comprar e vender', 'trocar');
    if (d.bless) add(RV.bencaosDe && RV.bencaosDe(p) >= 5 ? 'Bênção (ativa)' : `Bênção (${RV.bencaoPreco ? (npc.key === 'lucena' ? Math.round(RV.bencaoPreco(p.level) * 1.5 * (5 - RV.bencaosDe(p))) : RV.bencaoPreco(p.level)) : d.bless} moedas)`, 'abençoar');
    if (npc.key === 'corretor') add('Ver as casas', 'casas'); if (npc.key === 'alfaiate') add('Ver os trajes', 'trajes'); if (npc.key === 'estribeiro') add('Ver as montarias', 'montarias');
    if (npc.key === 'yara') add(`Redistribuir pontos (${p.level * 100} moedas)`, 'redistribuir');
    for (const m of text.matchAll(/\{([^}]+)\}/g)) { const w = m[1].toLowerCase(); if (['trocar', 'missão', 'tarefa', 'abençoar', 'redistribuir', 'tchau'].includes(w)) continue; add(w[0].toUpperCase() + w.slice(1), w); }
    if (d.keys) for (const k in d.keys) add(k[0].toUpperCase() + k.slice(1), k);
    add('Tchau', 'tchau'); return o.slice(0, 14);
  }
  openShop(p, npc) {
    const d = RV.NPCS[npc.key]; p.open = { type: 'npc', npc: npc.id };
    this.sendTo(p, { t: 'shop', npc: d.name, buy: d.shop.buy.map((k) => [k, RV.ITEMS[k].buy || 0]).filter((x) => x[1] > 0), sell: d.shop.sell.map((k) => [k, RV.ITEMS[k].sell || 0]).filter((x) => x[1] > 0) });
  }
  shopNpc(p) { const npc = p.talk && this.ents.get(p.talk); if (!npc || npc.map !== p.map || cheb(npc, p) > 4 || !RV.NPCS[npc.key].shop) { this.msg(p, 'log', 'Você precisa estar conversando com um mercador.'); return null; } return npc; }
  buy(p, k, n) {
    const npc = this.shopNpc(p); if (!npc) return; const d = RV.NPCS[npc.key], it = own(RV.ITEMS, k); if (!it || !d.shop.buy.includes(k) || !it.buy) return;
    if (!it.stack) n = Math.min(n, 10);
    // 2.2: leva o que couber, no ouro, no peso e no espaço, e diz por quê. Antes um lote de 100 era recusado inteiro, com o aviso escondido atrás da janela
    const quis = n, diz = (ok, x) => { this.msg(p, 'log', x); this.sendTo(p, { t: 'lojaMsg', ok, x }); }, ouro = Math.floor(p.gold / it.buy), peso = RV.cabemPeso ? RV.cabemPeso(p, k) : n;
    if (ouro < 1) return diz(0, `Faltam moedas: custa ${it.buy} cada.`); if (peso < 1) return diz(0, 'Você está no limite de peso. Venda ou guarde alguma coisa no baú.');
    n = Math.min(n, ouro, peso); if (!this.canAdd(p, k, n)) return diz(0, 'Sua mochila está cheia.');
    const cost = it.buy * n; p.gold -= cost; this.addItem(p, k, n); diz(n === quis ? 1 : 2, `Comprou ${n}x ${it.name} por ${cost} moedas.`); if (n < quis) diz(2, peso <= ouro ? `Só couberam ${n} no seu limite de peso.` : `Seu ouro só deu para ${n}.`);
  }
  sell(p, k, n) {
    const npc = this.shopNpc(p); if (!npc) return; const it = own(RV.ITEMS, k); if (!it || !it.sell || it.quest) { this.npcSay(npc, p, 'Isso eu não compro.'); return; } // todo mercador compra qualquer item que tenha preço de venda
    let have = this.count(p, k); n = Math.min(n, have); if (n <= 0) { this.npcSay(npc, p, 'Você não tem isso.'); return; }
    let total = 0, sold = 0; while (sold < n) { let bi = -1; p.bp.forEach((s2, j) => { if (s2.k === k && (bi < 0 || (s2.r | 0) < (p.bp[bi].r | 0))) bi = j; }); if (bi < 0) bi = this.achaItem(p, k); if (bi < 0) break; const s2 = p.bp[bi]; const q = Math.min(s2.n, n - sold);
      total += it.sell * RV.rarityOf(s2).sell * q; sold += q; s2.n -= q; if (s2.n <= 0) p.bp.splice(bi, 1); }
    p.gold += total; p.dirty.inv = 1; this.msg(p, 'log', `Vendeu ${sold}x ${it.name} por ${total} moedas.`);
  }
  mainQuest(p, npc) {
    const q = p.quests;
    if (!q.main) { this.setHunt(p, false); q.main = 1; this.npcSay(npc, p, 'Então ouça: sete criaturas guardam os sete fragmentos da Coroa. Grakk nas Minas, Morvena sob o Pântano, Akhet nas Tumbas de Sal, Hjalmor na Fortaleza Glacial, Ixquema no Templo Esmeralda, Vorrak no Caldeirão e Selenyth na Floresta Lunar. Traga os sete e eu os fundirei.'); this.msg(p, 'log', 'Missão iniciada: A Coroa Partida. Veja seu Diário de Missões.'); p.dirty.stats = 1; return; }
    if (q.main === 1) {
      const have = RV.FRAGMENTS.filter((f) => this.count(p, f) > 0);
      if (have.length < 7) { this.npcSay(npc, p, `Você carrega ${have.length} de 7 fragmentos. Faltam: ${RV.FRAGMENTS.filter((f) => !have.includes(f)).map((f) => RV.ITEMS[f].name.replace('Fragmento ', '')).join(', ')}. Cuidado: outros Marcados podem tomá-los de você.`); return; }
      RV.FRAGMENTS.forEach((f) => this.removeItem(p, f, 1)); q.main = 2; this.addItem(p, 'coroa_cinza', 1, true);
      this.fx(p.map, p.x, p.y, 'levelup'); this.npcSay(npc, p, 'A Coroa de Cinza vive de novo! Use-a e vá às Ruínas de Aldrath. O Portal Selado vai te reconhecer. Acabe com o Devorador.');
      this.broadcast({ t: 'msg', ch: 'world', text: `${p.name} restaurou a Coroa de Cinza!`, sys: 1 }); return;
    }
    if (q.main === 2) return this.npcSay(npc, p, 'O Portal Selado nas Ruínas de Aldrath te espera. Vá!');
    this.npcSay(npc, p, 'Você salvou Runavar, Marcado. Mas a Marca ainda tem fome... a arena e as ruínas te aguardam.');
  }
  taskTalk(p, npc, low = '') {
    const q = p.quests; const tk = q.task; const name = (k) => RV.MONSTERS[k].name;
    if (tk && tk.p >= tk.n) { const def = RV.TASKS.find((t) => t.m === tk.m) || { xp: 0, gold: 0 }; this.gainExp(p, def.xp); p.gold += def.gold; if (def.item) this.addItem(p, def.item, 1, true); q.task = null; p.dirty.inv = 1; p.dirty.stats = 1; this.npcSay(npc, p, `Excelente caçada! Aqui está sua recompensa: ${def.xp} de experiência e ${def.gold} moedas${def.item ? ' e ' + RV.ITEMS[def.item].name : ''}. Quer outra {tarefa}?`); return; }
    if (tk && /cancel|desist/.test(low)) { q.task = null; p.dirty.stats = 1; this.npcSay(npc, p, 'Tudo bem. Volte quando quiser outra {tarefa}.'); return; }
    if (tk) { this.npcSay(npc, p, `Você matou ${tk.p} de ${tk.n} ${name(tk.m)}. Continue. (Se preferir outra, posso {cancelar tarefa}.)`); return; }
    const opts = RV.TASKS.filter((t) => t.lvl <= p.level).reverse();
    const request = low.replace(/^(?:tarefa|task)\s*/, '').trim();
    const pick = opts.find((t) => request === t.m || request === t.m.replace(/_/g, ' ') || request === name(t.m).toLowerCase());
    if (!pick) { this.npcSay(npc, p, 'Escolha sua caçada: ' + opts.map((t) => `${t.n} ${name(t.m)} (${t.xp} XP, ${t.gold} moedas${t.item ? ', ' + RV.ITEMS[t.item].name : ''})`).join('; ') + '.', opts.map((t) => [`Caçar ${name(t.m)}`, 'tarefa ' + t.m.replace(/_/g, ' ')])); return; }
    this.setHunt(p, false); q.task = { m: pick.m, n: pick.n, p: 0 }; p.dirty.stats = 1; this.npcSay(npc, p, `Combinado: cace ${pick.n} ${name(pick.m)}. Recompensa: ${pick.xp} de experiência e ${pick.gold} moedas${pick.item ? ' e ' + RV.ITEMS[pick.item].name : ''}. Volte aqui quando terminar.`);
  }

  // ------------------------------------------------------------ inventário
  count(p, k) { let n = 0; p.bp.forEach((it) => { if (it.k === k) n += it.n; }); if (p.bolsas) for (const b of p.bolsas) for (const it of b.itens) if (it.k === k) n += it.n; return n; }
  canAdd(p, k, n, r, peso) { // peso === false: troca de equipamento, não conta a carga
    return !!RV.own(RV.ITEMS, k) && Number.isSafeInteger(n) && n > 0 &&
      (peso === false || !this.cabePeso || this.cabePeso(p, k, n)) && (p.bp.length < RV.bpCap(p) || !!RV.backpackStack(p.bp, k, r) || !!(p.bolsas && this.bolsaPara(p, k, r)));
  }
  addItem(p, k, n, dropIfFull, r, peso) {
    if (!RV.own(RV.ITEMS, k) || !Number.isSafeInteger(n) || n <= 0) return false;
    const item = r ? { k, n, r: r | 0 } : { k, n };
    if (!this.canAdd(p, k, n, r, peso)) {
      if (dropIfFull) this.overflow(p, [item]);
      return false;
    }
    const bolsa = p.bolsas && !RV.backpackStack(p.bp, k, r) && this.bolsaPara(p, k, r); RV.mergeBackpackItem(bolsa ? bolsa.itens : p.bp, item);
    p.dirty.inv = 1;
    if (r === 4 && RV.canRarity(k)) {
      this.broadcast({ t: 'msg', ch: 'world', text: `${p.name} encontrou ${RV.itemName(item)}!`, sys: 1 });
    }
    return true;
  }
  // teleporte: cidades (e andares do Abismo já alcançados) — fora de combate; o resto do caminho é a pé
  tpDest(p, mi) { const d = RV.MAPS[mi]; if (!d) return null; if (d.kind === 'town') return 'town'; if (d.kind === 'throne' || d.evento || d.segredo) return null; if (d.abyss && d.abyss <= (p.depth || 0)) return 'abyss'; if (this.isFarmZone(mi) && p.explored?.[d.id]) return 'farm'; return null; }
  teleport(p, mi) {
    if (!this.ensureMap(mi)) return;
    const kind = this.tpDest(p, mi), now = this.now; if (!kind) { this.msg(p, 'log', 'Explore a região antes de se teletransportar até ela.'); return; }
    if (p.dead) return; if (p.pzLock > now || p.hitAt > now - 6000) { this.sendTo(p, { t: 'tpFail', msg: 'Você está em combate. Espere alguns segundos sem levar dano.' }); return; }
    if (p.tpAt > now - 8000) { this.sendTo(p, { t: 'tpFail', msg: 'O teleporte está recarregando.' }); return; }
    const need = RV.mapLevel(mi); if (p.level < need) { this.sendTo(p, { t: 'gate', name: RV.MAPS[mi].name, need, lv: p.level }); return; }
    const m = this.maps[mi]; if (p.traveling) p.travelAt = now; let tx, ty; if (kind === 'town' || kind === 'farm') [tx, ty] = m.temple; else { const up = m.exits.find((e) => e.side === 'up') || { x: m.w >> 1, y: m.h >> 1 }; [tx, ty] = [up.x, up.y + 1]; }
    p.tpAt = now; this.fx(p.map, p.x, p.y, 'teleport'); const [fx, fy] = this.findFree(mi, tx, ty); this.changeMap(p, mi, fx, fy); this.fx(mi, fx, fy, 'teleport'); this.msg(p, 'log', `Teleporte para ${RV.MAPS[mi].name}.`);
  }
  // mochila cheia: o que não coube fica separado e o jogador escolhe mandar para o baú (depósito) ou deixar no chão
  overflow(p, items) {
    if (p.opts && p.opts.autoBau) { this.toDepot(p, items); return; }
    p.overflow = (p.overflow || []).concat(items).slice(-60); p.dirty.inv = 1;
    if (!(p.askedFullAt > this.now - 4000)) { p.askedFullAt = this.now; this.sendTo(p, { t: 'bpFull', items: p.overflow.map((o) => ({ k: o.k, n: o.n, r: o.r | 0 })) }); }
  }
  toDepot(p, items) { const cap = RV.depotCap(); let sent = 0;
    for (const o of items) { if (RV.backpackStack(p.depot, o.k, o.r) || p.depot.length < cap) { RV.mergeBackpackItem(p.depot, o); sent++; } else this.addCorpse(p.map, p.x, p.y, { items: [o], gold: 0, loose: 1 }); }
    this.msg(p, 'log', sent === items.length ? `Enviado ao baú: ${items.map((o) => RV.itemName(o)).join(', ')}.` : 'O baú também está cheio: o que não coube caiu no chão.'); p.dirty.inv = 1; }
  overflowAnswer(p, m) { const items = p.overflow || []; p.overflow = []; if (!items.length) return; if (m.always) { p.opts = p.opts || {}; p.opts.autoBau = 1; }
    if (m.to === 'bau') this.toDepot(p, items); else { this.addCorpse(p.map, p.x, p.y, { items, gold: 0, loose: 1 }); this.msg(p, 'log', 'Os itens ficaram no chão.'); } p.dirty.inv = 1; }
  removeItem(p, k, n) { for (let i = p.bp.length - 1; i >= 0 && n > 0; i--) { const s = p.bp[i]; if (s.k !== k) continue; const r = Math.min(s.n, n); s.n -= r; n -= r; if (s.n <= 0) p.bp.splice(i, 1); } if (n > 0 && p.bolsas) this.tiraDasBolsas(p, k, n); p.dirty.inv = 1; }
  useInv(p, i) {
    const s = p.bp[i]; if (!s) return; const it = RV.ITEMS[s.k]; if (!it) return;
    if (it.mount) { this.usaMontaria(p, i, it.mount); return; }
    if (it.use === 'bolsa' && this.bolsaAbre) return this.bolsaAbre(p, i);
    if (it.use === 'movel' && this.casaMobilia) return this.casaMobilia(p, i, it);
    if (it.use === 'runa' && this.usaRuna) return this.usaRuna(p, i, it);
    if (it.use === 'gift' && this.useSeasonItem) return this.useSeasonItem(p, i, it);
    if (it.use) {
      // a recarga é por efeito (vida, mana, comida, pergaminho): duas poções de vida ainda esperam uma pela outra
      if (this.now < (p.itemCd[it.use] || 0)) { this.msg(p, 'log', 'Você está exausto.'); return; }
      if (it.lvl && p.level < it.lvl) { this.msg(p, 'log', `Requer nível ${it.lvl}.`); return; }
      if (it.use === 'heal') this.heal(p, rnd(it.val[0], it.val[1]));
      else if (it.use === 'mana') { const v = rnd(it.val[0], it.val[1]); p.mp = Math.min(p.maxMp, p.mp + v); this.text(p.map, p.x, p.y, '+' + v, '#5a8aff'); this.fx(p.map, p.x, p.y, 'mana'); }
      else if (it.use === 'xpboost') { p.xpBoostUntil = Math.min(this.now + 180 * 60e3, Math.max(p.xpBoostUntil || 0, this.now) + it.val * 60e3); /* acumula no máximo 3 h */ this.fx(p.map, p.x, p.y, 'holy'); this.msg(p, 'log', `${it.name}: +50% de experiência dos monstros por mais ${it.val} minutos (total: ${Math.ceil((p.xpBoostUntil - this.now) / 60e3)} min).`); p.dirty.stats = 1; }
      else if (it.use === 'food') { if (p.food > this.now + 600e3) { this.msg(p, 'log', 'Você está satisfeito.'); return; } p.food = Math.max(p.food, this.now) + it.val * 1000; this.say(p, 'Munch.'); }
      p.itemCd[it.use] = this.now + 1000;
      this.sendTo(p, { t: 'cooldown', item: it.use, duration: 1000 });
      s.n--; if (s.n <= 0) p.bp.splice(i, 1); p.dirty.inv = 1; p.dirty.stats = 1; return;
    }
    if (it.slot) return this.equip(p, i);
    this.msg(p, 'log', this.describeItem(s));
  }
  equip(p, i) {
    const s = p.bp[i]; const it = RV.ITEMS[s.k];
    if (it.lvl && p.level < it.lvl) { this.msg(p, 'log', `Você precisa do nível ${it.lvl} para usar ${it.name}.`); return; }
    if (it.voc && !it.voc.includes(p.voc)) { this.msg(p, 'log', 'Sua vocação não pode usar este item.'); return; }
    const slot = it.slot; const cur = p.eq[slot];
    if (slot === 'back' && p.bp.length > RV.bpCap({ eq: { back: s } })) { this.msg(p, 'log', 'Suas coisas não cabem nessa mochila.'); return; }
    const same = cur?.k === s.k && (cur.r | 0) === (s.r | 0);
    const amount = it.stack ? Math.min(Math.max(0, 100 - (same ? cur.n : 0)), s.n) : 1;
    if (!amount) return;
    if (same) {
      if (!it.stack) return;
      cur.n += amount;
    } else {
      if (cur && s.n > amount && !this.canAdd(p, cur.k, cur.n, cur.r, false)) {
        this.msg(p, 'log', 'Mochila cheia.');
        return;
      }
      p.eq[slot] = { ...s, n: amount };
    }
    s.n -= amount;
    if (!s.n) p.bp.splice(i, 1);
    if (cur && p.eq[slot] !== cur) RV.mergeBackpackItem(p.bp, cur);
    this.recalc(p); p.dirty.inv = 1; p.dirty.stats = 1;
  }
  unequip(p, slot) { const cur = own(p.eq, slot); if (!cur || !cur.k) return; if (slot === 'back') { this.msg(p, 'log', 'Você não pode tirar a mochila.'); return; } if (!this.canAdd(p, cur.k, cur.n, cur.r, false)) { this.msg(p, 'log', 'Mochila cheia.'); return; } delete p.eq[slot]; this.addItem(p, cur.k, cur.n, false, cur.r, false); this.recalc(p); p.dirty.stats = 1; }
  takeBackpackAmount(p, i, amount) {
    const stack = p.bp[i];
    if (!stack) return null;
    const n = amount ?? stack.n;
    if (!Number.isSafeInteger(n) || n < 1 || n > stack.n) return null;
    const item = { ...stack, n };
    stack.n -= n;
    if (!stack.n) p.bp.splice(i, 1);
    p.dirty.inv = 1;
    return item;
  }
  dropInv(p, i, amount) {
    if (p.bp[i] && (RV.ITEMS[p.bp[i].k] || {}).preso) { this.msg(p, 'log', 'Este item pertence só a você: não dá para largar no chão. Guarde no baú.'); return; }
    const item = this.takeBackpackAmount(p, i, amount);
    if (!item) return;
    if (this.casaLarga && this.maps[p.map].casas) { const r = this.casaLarga(p, item); if (r === null) { RV.mergeBackpackItem(p.bp, item); this.msg(p, 'log', 'Não cabe mais nada neste ponto do chão.'); return; } if (r) { this.msg(p, 'log', `Você deixou ${item.n}x ${RV.itemName(item)} em casa. Fica guardado aí.`); return; } }
    this.addCorpse(p.map, p.x, p.y, { items: [item], gold: 0, loose: 1 });
    this.msg(p, 'log', `Você largou ${item.n}x ${RV.itemName(item)}.`);
  }
  describeItem(s) {
    const it = RV.ITEMS[s.k]; const parts = [];
    if (it.atk) parts.push('Ataque ' + it.atk); if (it.dmg) parts.push(`Dano ${it.dmg[0]}-${it.dmg[1]} (${it.el})`); if (it.def) parts.push('Defesa ' + it.def); if (it.arm) parts.push('Armadura ' + it.arm);
    if (it.mlv) parts.push('Nível mágico +' + it.mlv); if (it.speed) parts.push('Velocidade +' + it.speed); if (it.lvl) parts.push('Requer nível ' + it.lvl); if (it.voc) parts.push('Só ' + it.voc.map((v) => RV.VOCATIONS[v].name).join('/'));
    return `Você vê ${s.n > 1 ? s.n + 'x ' : ''}${it.name}${parts.length ? ' (' + parts.join(', ') + ')' : ''}.${it.quest ? ' Um pedaço da Coroa de Cinza, morno ao toque.' : ''}`;
  }
  // ------------------------------------------------------------ chão / contêineres
  openView(p) {
    const o = p.open; if (!o) return null;
    if (o.type === 'tile') { const arr = (this.ground[p.map].get(o.x + ',' + o.y) || []).filter((c) => !this.lootLocked(p, c)); const list = []; arr.slice().reverse().forEach((c) => c.items.forEach((it, j) => list.push({ c, j, it }))); return { list, arr, gold: arr.reduce((a, c) => a + (c.gold || 0), 0) }; }
    if (o.type === 'depot') return { list: p.depot.map((it, j) => ({ it, j })) };
    return null;
  }
  sendOpen(p) {
    const o = p.open; const v = this.openView(p); if (!v) return;
    const title = o.type === 'depot' ? 'Depósito' : o.title;
    this.sendTo(p, { t: 'cont', title, kind: o.type, items: v.list.map((e) => [e.it.k, e.it.n, e.it.r | 0]), gold: v.gold || 0, cap: o.type === 'depot' ? RV.depotCap() : 0 });
  }
  useTile(p, x, y) {
    const m = this.maps[p.map]; if (!m.inb(x, y)) return;
    if (Math.max(Math.abs(p.x - x), Math.abs(p.y - y)) > 1) { this.msg(p, 'log', 'Chegue mais perto.'); return; }
    const key = x + ',' + y; const arr = this.ground[p.map].get(key);
    if (arr && arr.length && m.casas && this.casaEm) { const c = this.casaEm(p.map, x, y); if (c && !this.casaPode(p, c)) return this.casaMostra(p, c); }
    if (arr && arr.length) {
      const top = arr[arr.length - 1];
      if (top.owner && top.owner !== p.id && this.now < top.ownerUntil && !this.sameParty(p, this.ents.get(top.owner) || {})) { this.msg(p, 'log', 'Você ainda não pode saquear este corpo.'); return; }
      if (arr.some((c) => c.gold && !this.lootLocked(p, c))) { arr.forEach((c) => { if (this.lootLocked(p, c)) return; p.gold += c.gold || 0; if (c.gold) this.msg(p, 'log', `Você pegou ${c.gold} moedas de ouro.`); c.gold = 0; }); p.dirty.inv = 1; }
      p.open = { type: 'tile', x, y, title: top.corpse ? (top.corpse === 'player' ? `Corpo de ${top.name}` : 'Corpo de ' + RV.MONSTERS[top.corpse.slice(2)].name) : 'Chão' };
      this.sendOpen(p); return;
    }
    const ob = m.o(x, y); const od = ob && RV.OBJECTS[ob];
    if (od && od.use === 'seg' && this.usaSegredo) return this.usaSegredo(p, x, y, od);
    if (this.useSys && this.useSys(p, x, y, od)) return;
    if (od && od.use === 'depot') { if (!m.isPZ(p.x, p.y) && !m.isPZ(x, y + 1)) {} p.open = { type: 'depot', x, y }; this.sendOpen(p); this.msg(p, 'log', 'Depósito aberto. Use "Guardar" no menu de um item da mochila.'); return; }
    if (od && od.use === 'chest' && m.def.sobre && this.bauAlto) return this.bauAlto(p, m);
    if (od && od.use === 'chest') {
      const id = m.id; if (p.quests.chests[id]) { this.msg(p, 'log', 'O baú está vazio.'); return; }
      p.quests.chests[id] = 1; const loot = CHEST_LOOT[id] || [['pocao_vida', 5]]; loot.forEach(([k, n]) => this.addItem(p, k, n, true)); p.gold += 500;
      this.msg(p, 'log', `Você encontrou: ${loot.map(([k, n]) => n + 'x ' + RV.ITEMS[k].name).join(', ')} e 500 moedas.`); this.fx(p.map, x, y, 'holy'); return;
    }
    if (m.casas && this.casaEm) { const c = this.casaEm(p.map, x, y); if (c && od && od.k === 'door') { this.casaMostra(p, c); return; } if (od && od.use === 'boneco') return this.treinaBoneco(p, x, y); }
    if (od && od.use === 'sign') { this.msg(p, 'log', m.signs[key] || 'A placa está ilegível.'); return; }
    if (od && od.use === 'altar') { this.heal(p, p.maxHp); p.mp = p.maxMp; p.cond = {}; this.msg(p, 'log', 'A Chama do altar restaura seu corpo e sua mente.'); return; }
    if (od && od.exit) { const ex = m.exitAt(x, y); if (ex) this.useExit(p, ex); return; }
  }
  takeFromOpen(p, i) {
    const v = this.openView(p); if (!v) return; const e = v.list[i]; if (!e) return;
    if (p.open.type === 'tile') { if (Math.max(Math.abs(p.x - p.open.x), Math.abs(p.y - p.open.y)) > 1) return; if (!this.canAdd(p, e.it.k, e.it.n, e.it.r)) { this.msg(p, 'log', 'Mochila cheia.'); return; } e.c.items.splice(e.j, 1); this.addItem(p, e.it.k, e.it.n, false, e.it.r); this.msg(p, 'log', `Você pegou ${e.it.n}x ${RV.itemName(e.it)}.`);
      const key = p.open.x + ',' + p.open.y; const arr = this.ground[p.map].get(key); const left = arr.filter((c) => !(c.loose && !c.items.length)); if (left.length) this.ground[p.map].set(key, left); else this.ground[p.map].delete(key); }
    else if (p.open.type === 'depot') { if (!this.canAdd(p, e.it.k, e.it.n, e.it.r)) { this.msg(p, 'log', 'Mochila cheia.'); return; } p.depot.splice(e.j, 1); this.addItem(p, e.it.k, e.it.n, false, e.it.r); }
    if (p.open.type === 'tile' && this.maps[p.map].casas && this.casaSalvaChao) this.casaSalvaChao(p.map, p.open.x, p.open.y);
    this.sendOpen(p);
  }
  storeDepot(p, i, amount) {
    if (p.open?.type !== 'depot') { this.msg(p, 'log', 'Abra um depósito primeiro.'); return; }
    const src = p.bp[i]; if (src && !RV.backpackStack(p.depot, src.k, src.r) && p.depot.length >= RV.depotCap()) { this.msg(p, 'log', 'Depósito cheio.'); return; }
    const item = this.takeBackpackAmount(p, i, amount);
    if (!item) return;
    RV.mergeBackpackItem(p.depot, item); // iguais dividem o mesmo espaço
    this.sendOpen(p);
  }
  // guarda de uma vez tudo o que já tem um igual no baú (poções, materiais, itens repetidos)
  storeSame(p) {
    if (p.open?.type !== 'depot') { this.msg(p, 'log', 'Abra um depósito primeiro.'); return; }
    let n = 0; for (let i = p.bp.length - 1; i >= 0; i--) if (RV.backpackStack(p.depot, p.bp[i].k, p.bp[i].r)) { RV.mergeBackpackItem(p.depot, this.takeBackpackAmount(p, i)); n++; }
    this.msg(p, 'log', n ? `Guardado no baú: ${n} tipo(s) de item.` : 'Nada na mochila tem um igual no baú.'); this.sendOpen(p);
  }
  look(p, x, y) {
    const m = this.maps[p.map]; if (!m.inb(x, y)) return; const e = this.at(p.map, x, y);
    if (e) { if (e.kind === 'player') this.msg(p, 'log', `Você vê ${e === p ? 'a si mesmo' : e.name} (Nível ${e.level}). ${RV.VOCATIONS[e.voc].name}. Marca: ${['limpa', 'branca', 'rubra'][this.skullOf(e)]}.`); else if (e.kind === 'npc') this.msg(p, 'log', `Você vê ${e.name}. Diga "oi" para conversar.`); else { const md = RV.MONSTERS[e.key]; const n = (p.bestiary || {})[e.key] | 0; this.msg(p, 'log', `Você vê ${e.name}${md.desc ? ` — ${md.desc}` : md.boss ? ' (chefe).' : '.'}${n ? ` Você já derrotou ${n}.` : ''}`); } return; }
    const arr = this.ground[p.map].get(x + ',' + y); if (arr && arr.length) { const c = arr[arr.length - 1]; this.msg(p, 'log', c.corpse ? (c.corpse === 'player' ? `Você vê o corpo de ${c.name}.` : `Você vê um corpo de ${RV.MONSTERS[c.corpse.slice(2)].name}.`) : `Você vê ${c.items.map((i) => RV.ITEMS[i.k].name).join(', ')}.`); return; }
    const ex = m.exitAt(x, y); if (ex) { this.msg(p, 'log', `Passagem para: ${ex.toName}.`); return; }
    const ob = m.o(x, y); if (ob) { const k = RV.OBJECTS[ob].k; if (k === 'sign') return this.msg(p, 'log', m.signs[x + ',' + y] || 'Uma placa.'); return this.msg(p, 'log', `Você vê ${RV.OBJ_NAMES[k] || k}.`); }
    this.msg(p, 'log', `Você vê ${RV.GROUND_NAMES[RV.GROUNDS[m.g(x, y)].k] || 'o chão'}.${m.isPZ(x, y) ? ' (Zona de proteção)' : ''}`);
  }
  // ------------------------------------------------------------ IA dos monstros
  pathStep(e, tx, ty, adjacentOk, firingRange = 0) {
    const m = this.maps[e.map], hero = e.kind === 'player'; const sx = e.x, sy = e.y; if (sx === tx && sy === ty) return -1;
    const R = 12, x0 = Math.max(0, Math.min(sx, tx) - R), y0 = Math.max(0, Math.min(sy, ty) - R), x1 = Math.min(m.w - 1, Math.max(sx, tx) + R), y1 = Math.min(m.h - 1, Math.max(sy, ty) + R);
    const W = x1 - x0 + 1, H = y1 - y0 + 1; if (W * H > 2500) return firingRange ? -1 : this.greedyStep(e, tx, ty);
    // alvo cercado: sem casa livre ao lado dele não há caminho, e procurar custaria centenas de casas (1.82)
    if (adjacentOk && !firingRange && remainingTo(sx, sy, tx, ty) > 1) { let livre = false; for (let d = 0; d < 8 && !livre; d++) { const nx = tx + DX[d], ny = ty + DY[d]; livre = m.walkable(nx, ny, hero) && !this.at(e.map, nx, ny) && !m.exitAt(nx, ny); } if (!livre) return this.greedyStep(e, tx, ty); }
    const came = new Int16Array(W * H).fill(-1), dist = new Float32Array(W * H).fill(1e9); const idx = (x, y) => (y - y0) * W + (x - x0);
    const remaining = (x, y) => Math.max(Math.abs(x - tx), Math.abs(y - ty));
    const aim = { x: tx, y: ty };
    const open = [[0, sx, sy]]; dist[idx(sx, sy)] = 0; let found = null, n = 0;
    while (open.length && n++ < 1000) {
      const [, cx, cy] = heapPop(open);
      const dLeft = remaining(cx, cy);
      if (firingRange ? dLeft <= firingRange && this.los(e.map, { x: cx, y: cy }, aim) : dLeft <= (adjacentOk ? 1 : 0)) { found = [cx, cy]; break; }
      for (let d = 0; d < 8; d++) { const nx = cx + DX[d], ny = cy + DY[d]; if (nx < x0 || ny < y0 || nx > x1 || ny > y1) continue;
        const goal = nx === tx && ny === ty; if (!m.walkable(nx, ny, hero) || (!goal && this.at(e.map, nx, ny)) || m.exitAt(nx, ny)) continue; if (goal && (!adjacentOk || firingRange) && this.at(e.map, nx, ny)) continue;
        if (firingRange && m.isPZ(nx, ny)) continue;
        if (d >= 4 && (!m.walkable(cx + DX[d], cy, hero) || !m.walkable(cx, cy + DY[d], hero))) continue;
        const nd = dist[idx(cx, cy)] + (d >= 4 ? 1.5 : 1); if (nd < dist[idx(nx, ny)]) { dist[idx(nx, ny)] = nd; came[idx(nx, ny)] = d; const falta = Math.max(0, remaining(nx, ny) - firingRange); heapPush(open, [nd + falta * 1.001, nx, ny]); } } // no empate, primeiro a casa mais perto do alvo
    }
    if (!found) return firingRange ? -1 : this.greedyStep(e, tx, ty);
    let [cx, cy] = found, lastD = -1; while (!(cx === sx && cy === sy)) { const d = came[idx(cx, cy)]; if (d < 0) return -1; lastD = d; cx -= DX[d]; cy -= DY[d]; }
    return lastD;
  }
  // caminho até um spot de caça, de qualquer lugar do mapa: a distância de cada casa até o spot é calculada uma vez e guardada (2.0)
  spotStep(p, m, k, goal) {
    const F = (m._ate = m._ate || []); let f = F[k];
    if (!f) { f = F[k] = new Int16Array(m.w * m.h).fill(-1); let q = []; for (let r = 0; r <= 3 && !q.length; r++) for (let b = -r; b <= r; b++) for (let a = -r; a <= r; a++) if (m.walkable(goal[0] + a, goal[1] + b, true)) q.push([goal[0] + a, goal[1] + b]); q = q.slice(0, 1); for (const [x, y] of q) f[m.i(x, y)] = 0;
      for (let h = 0; h < q.length; h++) { const [x, y] = q[h]; for (let d = 0; d < 4; d++) { const a = x + DX[d], b = y + DY[d]; if (!m.walkable(a, b, true) || f[m.i(a, b)] >= 0 || m.exitAt(a, b)) continue; f[m.i(a, b)] = f[m.i(x, y)] + 1; q.push([a, b]); } } }
    const aqui = f[m.i(p.x, p.y)]; if (aqui < 0) return this.pathStep(p, goal[0], goal[1], true); let best = -1, bv = aqui + 1;
    for (let d = 0; d < 8; d++) { const a = p.x + DX[d], b = p.y + DY[d]; if (!m.inb(a, b) || f[m.i(a, b)] < 0 || !this.free(p.map, a, b, true) || m.exitAt(a, b)) continue; if (d >= 4 && (!m.walkable(p.x + DX[d], p.y, true) || !m.walkable(p.x, p.y + DY[d], true))) continue; const v = f[m.i(a, b)] + (d >= 4 ? 1.5 : 1); if (v < bv) { bv = v; best = d; } }
    return best >= 0 ? best : this.pathStep(p, goal[0], goal[1], true);
  }
  greedyStep(e, tx, ty) {
    const dx = Math.sign(tx - e.x), dy = Math.sign(ty - e.y); const cands = [];
    for (let d = 0; d < 8; d++) if ((DX[d] === dx || !dx) && (DY[d] === dy || !dy) && (DX[d] || DY[d])) cands.push(d);
    for (const d of cands) if (this.free(e.map, e.x + DX[d], e.y + DY[d], e.kind === 'player') && !this.maps[e.map].exitAt(e.x + DX[d], e.y + DY[d])) return d; return -1;
  }
  moveEnt(e, d) {
    if (e.kind === 'player' && e.cond.paralyze > this.now) return false;
    const m = this.maps[e.map], nx = e.x + DX[d], ny = e.y + DY[d];
    if (!this.free(e.map, nx, ny, e.kind === 'player') || m.exitAt(nx, ny)) return false;
    if (e.kind === 'mon' && m.isPZ(nx, ny)) return false; if (e.kind === 'player' && this.casaBarra && this.casaBarra(e, nx, ny)) return false; if (e.kind === 'player' && this.portaBarra && this.portaBarra(e, nx, ny)) return false;
    const ms = Math.floor(this.stepMs(e, d) * (e.kind === 'mon' && e.slowUntil > this.now ? 1.9 : 1)); this.place(e, e.map, nx, ny); if (e.kind === 'player') this.explore(e); e.dir = FACE[d]; e.lastStep = ms; e.nextMove = this.now + ms; return true;
  }
  monsterThink(e) {
    const md = RV.MONSTERS[e.key], now = this.now;
    if (e.stunUntil > now) {
      if (e.charge && e.stunUntil > e.charge.at) {
        e.charge.at = e.stunUntil;
        this.warnCharge(e);
      }
      return;
    }
    if (e.charge) {
      if (now < e.charge.at) return;
      const charge = e.charge;
      e.charge = null;
      this.event(e.map, e.x, e.y, ['cr', e.id]);
      this.chargeHit(e, charge);
      e.nextAttack = now + RV.CONFIG.attackMs;
      return;
    }
    let t = e.target && this.ents.get(e.target);
    if (t && (t.map !== e.map || t.dead || cheb(t, e) > 12 || this.maps[e.map].isPZ(t.x, t.y) || t.kind !== 'player' || (md.boss && t.bg))) { t = null; e.target = 0; }
    if (!t && !md.passive) { let best = null, bd = md.look + 1; for (const p of this.playersOn(e.map)) { if (p.map !== e.map || p.dead || (md.boss && p.bg)) continue; if (md.faction && p.faction === md.faction) continue; const d = cheb(p, e); if (d < bd && !this.maps[e.map].isPZ(p.x, p.y)) { bd = d; best = p; } } if (best) { e.target = best.id; t = best; } }
    if (t && !md.passive) {
      const d = cheb(e, t);
      // recuar: com pouca vida, monstros comuns fogem do alvo (e avisam)
      const fleeing = !md.boss && md.flee && e.hp < e.maxHp * md.flee;
      if (fleeing && !e.fled) { e.fled = 1; this.text(e.map, e.x, e.y, 'foge!', '#ffd040'); this.say(e, ['Não! Para trás!', 'Socorro!', 'Recuar!'][e.id % 3]); }
      if (fleeing && now >= e.nextMove) { let bestD = -1, bs = d; for (let k = 0; k < 8; k++) { const nx = e.x + DX[k], ny = e.y + DY[k]; if (!this.free(e.map, nx, ny) || this.maps[e.map].exitAt(nx, ny)) continue; const nd = Math.max(Math.abs(nx - t.x), Math.abs(ny - t.y)); if (nd > bs) { bs = nd; bestD = k; } } if (bestD >= 0) this.moveEnt(e, bestD); else e.nextMove = now + 400; }
      if (!fleeing && now >= e.nextMove) {
        let dir = -1; const keep = md.keep || 0;
        if (keep && d < keep) { let bestD = -1, bs = d; for (let k = 0; k < 8; k++) { const nx = e.x + DX[k], ny = e.y + DY[k]; if (!this.free(e.map, nx, ny)) continue; const nd = Math.max(Math.abs(nx - t.x), Math.abs(ny - t.y)); if (nd > bs) { bs = nd; bestD = k; } } dir = bestD; }
        else if (d > (keep || 1) || (keep && !this.los(e.map, e, t))) dir = this.pathStep(e, t.x, t.y, !keep);
        if (dir >= 0) this.moveEnt(e, dir); else e.nextMove = now + 300;
        if (d <= 1 || dir < 0) e.dir = Math.abs(t.x - e.x) > Math.abs(t.y - e.y) ? (t.x > e.x ? 1 : 3) : (t.y > e.y ? 2 : 0);
      }
      if (now >= e.nextAttack) {
        e.nextAttack = now + RV.CONFIG.attackMs; let acted = false;
        if (md.spells) for (const s of md.spells) { if (Math.random() < s.ch) { acted = this.monsterSpell(e, t, s); if (acted) break; } }
        if (!acted && md.ranged && d <= md.ranged.r && d > 0 && Math.random() < md.ranged.ch && this.los(e.map, e, t)) { this.proj(e.map, e, t, md.ranged.p); this.damage(e, t, rnd(md.ranged.d[0], md.ranged.d[1]), md.ranged.el); acted = true; }
        if (!acted && d <= 1 && md.atk > 0) { const dmg = this.damage(e, t, rnd(0, Math.round(md.atk * (e.enraged ? 1.5 : 1))), 'phys'); if (md.poison && dmg > 0 && Math.random() < 0.4) { t.cond.poison = { dmg: md.poison, left: 6, next: now + 2000 }; } if (dmg > 0) this.onHitTraits(e, md, t, dmg); }
      }
    } else if (now >= e.nextMove) {
      if (Math.random() < 0.3) { const home = e.spawn || e; let d = Math.floor(Math.random() * 4); if (Math.abs(e.x - home.x) > 5 || Math.abs(e.y - home.y) > 5) d = this.greedyStep(e, home.x, home.y); if (d >= 0) this.moveEnt(e, d); }
      e.nextMove = now + 1200 + Math.random() * 2000;
    }
    if (e.hp < e.maxHp && now >= (e.nextRegen || 0) && (e.nextRegen = now + 3000)) e.hp = Math.min(e.maxHp, e.hp + Math.ceil(e.maxHp / 200));
    if (md.traits) this.traitTick(e, md, t, now);
  }
  // características das criaturas geradas (shared/bestiario.js)
  onHitTraits(e, md, t, dmg) {
    if (md.lifesteal) { e.hp = Math.min(e.maxHp, e.hp + Math.ceil(dmg * md.lifesteal)); }
    if (md.slowHit && t.kind === 'player') { t.slowUntil = Math.max(t.slowUntil || 0, this.now + md.slowHit); t.dirty.stats = 1; }
    if (md.stunHit && t.kind === 'player' && Math.random() < md.stunHit) { t.cond.paralyze = this.now + 1000; this.text(t.map, t.x, t.y, 'atordoado', '#ffe060'); }
    if (md.drain && t.kind === 'player' && t.mp > 0) { const dr = Math.min(t.mp, rnd(Math.floor(md.drain / 2), md.drain)); t.mp -= dr; t.dirty.stats = 1; this.text(t.map, t.x, t.y, '-' + dr + ' mana', '#6080ff'); }
  }
  traitTick(e, md, t, now) {
    if (md.regen && now >= (e.nextTr || 0)) { e.nextTr = now + 2000; if (e.hp < e.maxHp) { e.hp = Math.min(e.maxHp, e.hp + Math.ceil(e.maxHp * md.regen)); this.fx(e.map, e.x, e.y, 'heal'); } }
    if (md.enrage && !e.enraged && e.hp < e.maxHp * md.enrage) { e.enraged = 1; e.speed = (e.speed || md.speed) + 50; this.text(e.map, e.x, e.y, 'furioso!', '#ff4020'); this.say(e, 'GRRAAAH!'); }
    if (md.aura && t && cheb(e, t) <= 1 && now >= (e.nextAura || 0)) { e.nextAura = now + 2000; for (const p of this.players.values()) if (p.map === e.map && !p.dead && cheb(p, e) <= 1) this.damage(e, p, rnd(Math.ceil(md.aura / 2), md.aura), md.el && md.el !== 'phys' ? md.el : 'fire'); }
    if (md.blink && t && cheb(e, t) > 2 && now >= (e.nextBlink || 0)) { e.nextBlink = now + md.blink; const [x, y] = this.findFree(e.map, t.x + rnd(-1, 1), t.y + rnd(-1, 1)); if (Math.max(Math.abs(x - t.x), Math.abs(y - t.y)) <= 2 && !this.maps[e.map].isPZ(x, y)) { this.fx(e.map, e.x, e.y, 'teleport'); this.place(e, e.map, x, y); this.fx(e.map, x, y, 'teleport'); } }
    if (md.healer && now >= (e.nextHeal || 0)) { e.nextHeal = now + 4000; let best = null; for (const o of this.ents.values()) if (o.kind === 'mon' && !o.dead && o !== e && o.map === e.map && cheb(o, e) <= 4 && o.hp < o.maxHp * 0.8 && (!best || o.hp / o.maxHp < best.hp / best.maxHp)) best = o; if (best) { this.heal(best, best.maxHp * md.healer * (RV.MONSTERS[best.key].boss ? 0.05 : 1)); /* chefe não se refaz com um curandeiro ao lado */ this.say(e, 'Levante-se!'); } }
  }
  monsterSpell(e, t, s) {
    const m = this.maps[e.map];
    if (s.k === 'heal') { if (e.hp > e.maxHp * 0.7) return false; this.heal(e, rnd(s.d[0], s.d[1])); return true; }
    if (s.k === 'summon') { const count = [...this.ents.values()].filter((x) => x.summoner === e.id).length; if (count >= 3) return false; const [x, y] = this.findFree(e.map, e.x + rnd(-1, 1), e.y + rnd(-1, 1)); const sm = this.spawnMonster(e.map, { m: s.m, x, y, summon: 1 }); sm.summoner = e.id; sm.summoned = 1; this.fx(e.map, x, y, 'teleport'); this.event(e.map, e.x, e.y, ['su', e.id]); this.say(e, 'Venham, crias!'); return true; }
    const prep = (tiles, ms) => {
      e.charge = { start: this.now, at: this.now + ms, tiles, s };
      this.warnCharge(e);
      this.text(e.map, e.x, e.y, '!', '#ff4040');
      if (s.cast && !(e.shoutAt > this.now - 6000)) {
        e.shoutAt = this.now;
        this.say(e, s.cast);
      }
      e.nextMove = Math.max(e.nextMove, this.now + ms);
      return true;
    };
    if (s.k === 'blast') { if (cheb(e, t) > 5 || !this.los(e.map, e, t)) return false; const tiles = []; const r = s.r || 1; for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) tiles.push([t.x + dx, t.y + dy]); return prep(tiles, 900); }
    if ((s.k === 'wave' || s.k === 'aoe') && !s.instant) { if (s.k === 'wave') { if (cheb(e, t) > 4) return false; const dx = Math.sign(t.x - e.x), dy = Math.sign(t.y - e.y); const d = Math.abs(t.x - e.x) > Math.abs(t.y - e.y) ? (dx > 0 ? 1 : 3) : (dy > 0 ? 2 : 0); e.dir = d; const fx = DX[d], fy = DY[d], sx = -fy, sy = fx; const tiles = []; [0, 1, 1, 2].forEach((w, i) => { for (let k = -w; k <= w; k++) tiles.push([e.x + fx * (i + 1) + sx * k, e.y + fy * (i + 1) + sy * k]); }); return prep(tiles, 800); }
      if (cheb(e, t) > (s.r || 2)) return false; const tiles = []; const r = s.r || 2; for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) if ((dx || dy) && dx * dx + dy * dy <= r * r + 1) tiles.push([e.x + dx, e.y + dy]); return prep(tiles, 700); }
    const hitTiles = (tiles, fxName) => tiles.forEach(([x, y]) => { if (!(this.existe ? this.existe(e.map, x, y) : m.inb(x, y))) return; this.fx(e.map, x, y, fxName); const v = this.at(e.map, x, y); if (v && v.kind === 'player') this.damage(e, v, rnd(s.d[0], s.d[1]), s.el); });
    if (s.k === 'wave') { if (cheb(e, t) > 4) return false; const dx = Math.sign(t.x - e.x), dy = Math.sign(t.y - e.y); const d = Math.abs(t.x - e.x) > Math.abs(t.y - e.y) ? (dx > 0 ? 1 : 3) : (dy > 0 ? 2 : 0); e.dir = d; const fx = DX[d], fy = DY[d], sx = -fy, sy = fx; const tiles = []; [0, 1, 1, 2].forEach((w, i) => { for (let k = -w; k <= w; k++) tiles.push([e.x + fx * (i + 1) + sx * k, e.y + fy * (i + 1) + sy * k]); }); hitTiles(tiles, ELFX[s.el]); return true; }
    if (s.k === 'aoe') { if (cheb(e, t) > (s.r || 2)) return false; const tiles = []; const r = s.r || 2; for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) if ((dx || dy) && dx * dx + dy * dy <= r * r + 1) tiles.push([e.x + dx, e.y + dy]); hitTiles(tiles, ELFX[s.el] === 'blood' ? 'hit' : ELFX[s.el]); return true; }
    return false;
  }
  warnCharge(e) {
    const { tiles, at, s } = e.charge;
    const remaining = at - this.now, map = this.maps[e.map];
    this.event(e.map, e.x, e.y, ['ch', e.id, remaining]);
    for (const [x, y] of tiles) {
      if (this.existe ? this.existe(e.map, x, y) : map.inb(x, y)) this.event(e.map, x, y, ['wn', x, y, remaining, e.id, s.el]);
    }
  }
  chargeHit(e, c) { const m = this.maps[e.map], s = c.s; const fxName = ELFX[s.el] === 'blood' ? 'hit' : ELFX[s.el] || 'hit';
    for (const [x, y] of c.tiles) { if (!(this.existe ? this.existe(e.map, x, y) : m.inb(x, y))) continue; this.fx(e.map, x, y, fxName); const v = this.at(e.map, x, y); if (v && v.kind === 'player') this.damage(e, v, rnd(s.d[0], s.d[1]), s.el); }
    if (this.campoDoChefe && RV.MONSTERS[e.key]?.boss) this.campoDoChefe(e, c.tiles, s.el, s.d); }
  // ------------------------------------------------------------ laço principal
  tick(now) {
    this.now = now || Date.now();
    // índice por mapa (montado uma vez por tick): evita percorrer todas as criaturas do mundo em cada busca
    this.indexEnts(); this._pBy = null; this._inTick = true;
    try { this.tickAll(); } finally { this._inTick = false; }
  }
  tickAll() {
    if (this.sysTick) this.sysTick(this.now);
    if (this.classicoTick) this.classicoTick(this.now); if (this.casasTick) this.casasTick(this.now); if (this.tilesTick) this.tilesTick(this.now);
    if (this.blasts && this.blasts.length) { const due = this.blasts.filter((b) => b.at <= this.now); this.blasts = this.blasts.filter((b) => b.at > this.now); for (const b of due) this.chargeHit({ map: b.map, kind: 'mon', name: b.name, id: -1 }, b); }
    const activeMaps = new Set(); for (const p of this.players.values()) if (this.mapasAtivos) this.mapasAtivos(p, activeMaps); else activeMaps.add(p.map);
    for (const e of this.ents.values()) {
      if (e.dead) continue;
      if (e.kind === 'mon') { if (activeMaps.has(e.map)) this.monsterThink(e); }
      else if (e.kind === 'player') this.playerTick(e);
      if (e.cond && e.cond.poison && this.now >= e.cond.poison.next) { const c = e.cond.poison; this.damage(null, e, c.dmg, 'poison'); c.left--; c.next = this.now + 2000; if (c.left <= 0) delete e.cond.poison; }
    }
    // respawn
    for (let i = this.respawnQ.length - 1; i >= 0; i--) { const r = this.respawnQ[i]; if (this.now < r.at) continue;
      let near = false; for (const p of this.playersOn(r.map)) if (p.map === r.map && cheb(p, r.s) < RV.CONFIG.respawnClear) { near = true; break; } if (near) { r.at = this.now + RV.CONFIG.respawnRetryMs; continue; }
      this.spawnMonster(r.map, r.s); this.respawnQ.splice(i, 1); }
    // corpos expiram
    if (this.now >= (this.nextSweep || 0) && (this.nextSweep = this.now + 5000)) this.ground.forEach((g) => { for (const [k, arr] of g) { const left = arr.filter((c) => c.expire > this.now); if (left.length) g.set(k, left); else g.delete(k); } });
    for (const p of this.players.values()) this.flush(p);
  }
  playerTick(p) {
    const now = this.now;
    if (!p.send && p.logoutAt && now >= p.logoutAt) { this.removePlayer(p, true); return; }
    if (p.arcoGuardado && now >= (p.nextArco || 0)) { p.nextArco = now + 1000; this.voltaArco(p); }
    this.buffTick(p, now); if (p.treina && this.treinaTick) this.treinaTick(p, now);
    if (p.hasteUntil && p.hasteUntil < now) { p.hasteUntil = 0; this.recalc(p); }
    // regeneração (mais rápida alimentado)
    if (now >= (p.nextRegen || 0)) { p.nextRegen = now + 2000; const v = RV.VOCATIONS[p.voc]; const fed = p.food > now ? 2 : 1; const inPZ = this.maps[p.map].isPZ(p.x, p.y) ? 2 : 1;
      if (p.hp < p.maxHp) { p.hp = Math.min(p.maxHp, p.hp + (v.regenHp + p.hpR) * fed * inPZ); p.dirty.stats = 1; }
      if (p.mp < p.maxMp) { p.mp = Math.min(p.maxMp, p.mp + (v.regenMp + p.mpR) * fed * inPZ * 2); p.dirty.stats = 1; } }
    let t = p.target && this.ents.get(p.target);
    if (p.target && (!t || t.dead || t.map !== p.map || cheb(p, t) > 10)) { p.target = 0; p.autoT = 0; this.sendTo(p, { t: 'target', id: 0 }); }
    else if (!p.target && !p.autoHunt && !this.missionActive(p)) this.autoTarget(p);
    if (p.traveling && now - (p.travelAt || 0) > 6000) this.setTravel(p, { v: 0 }); // viagem sem passos há 6 s: considera encerrada
    if (p.autoHunt && !p.traveling) {
      // Um alvo pode ter passado atrás de uma parede entre ciclos da caça.
      if (p.target && t?.kind === 'mon' && !this.los(p.map, p, t)) p.nextHunt = now;
      this.autoHuntTick(p);
    }
    t = p.target && this.ents.get(p.target);
    if (p.trade && now >= (p.nextTradeCheck || 0)) { p.nextTradeCheck = now + 500; const tr = this.tradeOf(p); const o = tr && this.tradeOther(tr, p); if (!o || o.map !== p.map || cheb(o, p) > RV.CONFIG.nearRange + 2) this.tradeClose(p, 'se afastou e cancelou'); }
    if (p.pendingParty && now >= (p.nextPartyCheck || 0)) { p.nextPartyCheck = now + 1000; const pt = this.parties.get(p.pendingParty); if (!pt || !(pt.invites.get(p.id) > now)) { p.pendingParty = 0; if (pt) { pt.invites.delete(p.id); if (pt.members.size <= 1 && !pt.invites.size) this.partyDisband(pt); } } }
    else if (t) {
      if (this.canHealAlly(p, t)) return;
      if (t.kind === 'player' && !this.canAttack(p, t, true)) { p.target = 0; this.sendTo(p, { t: 'target', id: 0 }); return; }
      const auto = (p.autoT === t.id || p.autoHunt) && !(p.manualUntil > now);
      const reach = this.reachOf(p);
      const firingRange = p.autoHunt && t.kind === 'mon' ? reach : 0;
      if (firingRange && !this.los(p.map, p, t)) return;
      if ((p.chase || auto) && !p.traveling && cheb(p, t) > reach && now >= p.nextMove && !(p.cond.paralyze > now)) {
        const d = this.pathStep(p, t.x, t.y, true, firingRange);
        if (d >= 0) this.moveEnt(p, d);
        else if (firingRange) { this.skipHuntTarget(p, t); return; }
      }
      if (now >= p.nextAttack && (!firingRange || this.los(p.map, p, t))) { if (this.playerAttack(p, t)) { p.nextAttack = now + RV.CONFIG.attackMs; this.event(p.map, p.x, p.y, ['sw', p.id, t.x, t.y, p.eq.rhand ? p.eq.rhand.k : '']); } else p.nextAttack = now + 250; if (t.kind === 'player') p.pzLock = Math.max(p.pzLock, now + RV.CONFIG.pzLockMs); }
    }
  }
  // ------------------------------------------------------------ missões extras
  sideState(p) {
    const st = (p.quests.side = p.quests.side || {}), dia = new Date(this.now).toISOString().slice(0, 10);
    for (const q of RV.SIDEQUESTS) if (q.repete && st[q.id] && st[q.id].s === 2 && st[q.id].dia !== dia) delete st[q.id]; // a missão que se repete volta no dia seguinte (UTC)
    return st;
  }
  sideDone(p, q) { const st = this.sideState(p)[q.id]; if (!st || st.s !== 1) return false; if (q.type === 'steps') return (st.step | 0) >= q.steps.length - 1; return q.type === 'kill' ? st.p >= q.n : this.count(p, q.k) >= q.n; }
  // missão em etapas: avança ao entrar no mapa pedido ou ao completar as mortes (mortes do grupo por perto contam para todos)
  sideStep(p, q, s) { const g = (q.steps[s.step | 0] || {}).give; if (g) { this.addItem(p, g[0], g[1], true); p.dirty.inv = 1; this.msg(p, 'log', `Você guardou ${g[1]}× ${RV.ITEMS[g[0]].name}.`); } s.step = (s.step | 0) + 1; s.p = 0; p.dirty.stats = 1; const nx = q.steps[s.step]; this.msg(p, 'log', `${q.name}: ${nx ? nx.d : 'concluída'}`); this.fx(p.map, p.x, p.y, 'holy'); this.skipReach(p, q, s); }
  skipReach(p, q, s) { const c = q.steps[s.step | 0]; if (c && c.t === 'reach' && RV.MAP_INDEX[c.map] === p.map) this.sideStep(p, q, s); }
  sideReach(p, mi) { const st = this.sideState(p); for (const q of RV.SIDEQUESTS) { const s = st[q.id]; if (q.type !== 'steps' || !s || s.s !== 1) continue; const c = q.steps[s.step | 0]; if (c && c.t === 'reach' && RV.MAP_INDEX[c.map] === mi) this.sideStep(p, q, s); } }
  sideKill(p, key, manualSpell = false) { const autoOnly = p.autoHunt && !manualSpell; if (autoOnly && !this.isFarmZone(p.map)) return; /* na zona de caça, a caça automática conta só para missões do tipo matar X */ const st = this.sideState(p); for (const q of RV.SIDEQUESTS) { const s = st[q.id]; if (q.type === 'steps') { const c = s && s.s === 1 && q.steps[s.step | 0]; if (c && c.t === 'kill' && c.m === key && (!c.map || RV.MAP_INDEX[c.map] === p.map)) { s.p = (s.p | 0) + 1; p.dirty.stats = 1; if (s.p >= c.n) this.sideStep(p, q, s); else if (c.n > 1) this.msg(p, 'log', `${q.name}: ${s.p}/${c.n} ${RV.MONSTERS[c.m].name}`); } continue; } if (q.type === 'kill' && q.m === key && s && s.s === 1 && s.p < q.n) { s.p++; p.dirty.stats = 1; if (s.p === q.n) this.msg(p, 'log', `Missão extra concluída: ${q.name}. Volte para receber a recompensa.`); } } }
  sideTalk(p, npc, low) {
    const st = this.sideState(p); const list = RV.SIDEQUESTS.filter((q) => q.npc === npc.key);
    const prog = (q) => q.type === 'steps' ? (() => { const s = st[q.id] || {}; const c = q.steps[s.step | 0] || {}; return c.t === 'kill' ? `${c.d} (${s.p | 0}/${c.n})` : c.d || ''; })() : q.type === 'kill' ? `${(st[q.id] || {}).p || 0}/${q.n} ${RV.MONSTERS[q.m].name}` : `${Math.min(this.count(p, q.k), q.n)}/${q.n} ${RV.ITEMS[q.k].name}`;
    const rewards = (q) => q.rewardsBy?.[p.voc] ||
      [{ k: q.itemBy?.[p.voc] || q.item[0], r: q.item[1] }];
    const rew = (q) => `${q.xp} XP, ${q.gold} moedas e ${rewards(q).map(RV.itemName).join(', ')}`;
    const [, id, choice] = low.split(/\s+/);
    const pick = list.find((q) => q.id === id);
    const ref = RV.NPCS[npc.key].refuse && RV.NPCS[npc.key].refuse[p.faction]; if (ref) { this.npcSay(npc, p, ref); return; }
    if (pick && /entregar/.test(low)) {
      if (!this.sideDone(p, pick)) { this.npcSay(npc, p, `Ainda falta: ${prog(pick)}.`); return; }
      // escolha com consequência: o jogador decide o destino da missão (e a facção)
      if (pick.choice) { const key = own(pick.choice, choice) ? choice : null; if (!key) { this.npcSay(npc, p, pick.choiceAsk || 'O que você decide?', Object.entries(pick.choice).map(([k, c]) => [c.label, `entregar ${pick.id} ${k}`])); return; }
        const c = pick.choice[key]; st[pick.id] = { s: 2, choice: key }; p.faction = c.faction || p.faction; this.gainExp(p, pick.xp); p.gold += pick.gold; if (c.item) this.addItem(p, c.item, 1, true, 2); p.dirty.inv = 1; p.dirty.stats = 1; this.fx(p.map, p.x, p.y, 'holy');
        this.npcSay(npc, p, c.say.replace('{name}', p.name)); this.msg(p, 'log', `Sua escolha em ${pick.name}: ${c.label}. ${c.efeito || ''}`); return; }
      if (pick.rewardsBy && RV.compactBackpack([...p.bp, ...rewards(pick).map(item => ({ ...item, n: 1 }))]).length > RV.bpCap(p)) {
        this.npcSay(npc, p, `Libere ${rewards(pick).length} espaços na mochila para receber o equipamento.`);
        return;
      }
      if (pick.type === 'bring') this.removeItem(p, pick.k, pick.n);
      st[pick.id] = pick.repete ? { s: 2, dia: new Date(this.now).toISOString().slice(0, 10) } : { s: 2 };
      this.gainExp(p, pick.xp);
      p.gold += pick.gold;
      for (const { k, r } of rewards(pick)) this.addItem(p, k, 1, true, r);
      if (pick.done) { this.npcSay(npc, p, pick.done.replace('{name}', p.name)); } p.dirty.inv = 1; p.dirty.stats = 1; this.fx(p.map, p.x, p.y, 'holy');
      this.npcSay(npc, p, `Muito obrigado! Recompensa: ${rew(pick)}. Quer ver outras {extras}?`); return; }
    if (pick && /aceitar/.test(low)) {
      if (p.level < pick.lvl) { this.npcSay(npc, p, `Volte no nível ${pick.lvl}.`); return; }
      if (pick.requires && !(st[pick.requires] && st[pick.requires].s === 2)) { this.npcSay(npc, p, `Antes, conclua: ${(RV.SIDEQUESTS.find((x) => x.id === pick.requires) || {}).name}.`); return; }
      if (st[pick.id]) { this.npcSay(npc, p, st[pick.id].s === 2 ? (pick.repete ? 'Por hoje chega. Volte amanhã.' : 'Você já fez essa missão.') : `Você já aceitou. Progresso: ${prog(pick)}.`); return; }
      this.setHunt(p, false); st[pick.id] = { s: 1, p: 0, step: 0 }; p.dirty.stats = 1; this.npcSay(npc, p, `${pick.desc} Recompensa: ${rew(pick)}.`, [['Ir até lá', 'route-side:' + pick.id]]); if (pick.type === 'steps') { this.msg(p, 'log', `${pick.name}: ${pick.steps[0].d}`); this.skipReach(p, pick, st[pick.id]); } return; }
    const opts = []; const lines = list.map((q) => { const s = st[q.id];
      if (s && s.s === 2) return `${q.name}: feita${s.choice && q.choice ? ` (${q.choice[s.choice].label.toLowerCase()})` : ''}`;
      if (s && s.s === 1) { if (this.sideDone(p, q)) opts.push([`Entregar: ${q.name}`, 'entregar ' + q.id]); return `${q.name}: ${prog(q)}`; }
      if (q.requires && !(st[q.requires] && st[q.requires].s === 2)) return `${q.name}: depois de ${(RV.SIDEQUESTS.find((x) => x.id === q.requires) || {}).name}`;
      if (p.level >= q.lvl) { opts.push([`Aceitar: ${q.name}`, 'aceitar ' + q.id]); return `${q.name} (nível ${q.lvl}): ${rew(q)}`; }
      return `${q.name}: a partir do nível ${q.lvl}`; });
    this.npcSay(npc, p, 'Missões extras: ' + lines.join('; ') + '.', opts);
  }
  // ------------------------------------------------------------ caça automática e pontos automáticos
  autoPoints(p) {
    if (!p.autoPts || !(p.points > 0)) return; const b = RV.AUTO_BUILD[p.voc] || ['vig']; let n = 0;
    while (p.points > 0) { const k = b[(p.autoIdx = ((p.autoIdx | 0) + 1) % b.length)]; p.attrs[k]++; p.points--; n++; }
    if (n) { this.recalc(p); p.dirty.stats = 1; }
  }
  skipHuntTarget(p, target) {
    (p.huntSkip ||= {})[target.id] = this.now + 20000;
    p.target = 0; p.autoT = 0; p.huntT = 0;
    this.sendTo(p, { t: 'target', id: 0 });
  }
  autoHuntTick(p) {
    const now = this.now; if (!p.autoHunt || now < (p.nextHunt || 0)) return; p.nextHunt = now + 300;
    const m = this.maps[p.map]; if (!this.isFarmZone(p.map)) { p.autoHunt = false; p.dirty.stats = 1; this.msg(p, 'log', 'Caça automática desligada: você saiu da zona de caça.'); return; }
    const voc = p.voc; const have = (k) => ((RV.ITEMS[k].lvl || 0) > p.level ? -1 : this.achaItem(p, k));
    if (p.hp < p.maxHp * 0.45 && now >= (p.itemCd.heal || 0)) { const i = [have('pocao_vida_suprema'), have('pocao_vida_forte'), have('pocao_vida')].find((x) => x >= 0); if (i !== undefined) { this.useInv(p, i); return; } }
    if (p.voc === 'ritualista' && p.party) { const hurt = this.partyNear(this.partyOf(p) || { members: new Set() }, p).filter((x) => x !== p && cheb(x, p) <= 7 && x.hp < x.maxHp * 0.5); if (hurt.length && this.canCast(p, 'sana grex')) { this.castSpell(p, 'sana grex'); return; } }
    if (p.hp < p.maxHp * 0.6) { const heal = ['sana kor', 'sana vel', 'sana'].find((w) => this.canCast(p, w)); if (heal) { this.castSpell(p, heal); return; } }
    if (p.mp < p.maxMp * 0.3 && now >= (p.itemCd.mana || 0)) { const i = [have('pocao_mana_suprema'), have('pocao_mana_forte'), have('pocao_mana')].find((x) => x >= 0); if (i !== undefined) { this.useInv(p, i); return; } }
    p.huntSkip ||= {};
    for (const id in p.huntSkip) if (p.huntSkip[id] <= now) delete p.huntSkip[id];
    const valid = (e) => e && e.kind === 'mon' && !e.dead && e.map === p.map && !(p.bg && RV.MONSTERS[e.key].boss) &&
      !m.isPZ(e.x, e.y) && !p.huntSkip[e.id] &&
      !(p.faction && RV.MONSTERS[e.key].faction === p.faction) &&
      cheb(p, e) <= 10 && this.los(p.map, p, e);
    let t = this.ents.get(p.target);
    if (!valid(t)) {
      const reach = this.reachOf(p);
      const candidates = this.entsOn(p.map).filter(valid).sort((a, b) => cheb(p, a) - cheb(p, b));
      let tentativas = 0; // sem caminho agora: deixa esse de lado por 1,5 s em vez de refazer a conta a cada ciclo (1.82)
      t = candidates.find((e) => { if (cheb(p, e) <= reach) return true; if (tentativas >= 5) return false; tentativas++; if (this.pathStep(p, e.x, e.y, true, reach) >= 0) return true; p.huntSkip[e.id] = now + 1500; return false; });
      if (p.target !== (t?.id || 0)) {
        p.target = t?.id || 0;
        p.autoT = p.target;
        this.sendTo(p, { t: 'target', id: p.target });
      }
    }
    // sem progresso por 5 s (não chega perto nem acerta): ignora esse monstro por 20 s e procura outro
    if (t) { if (p.huntT !== t.id) { p.huntT = t.id; p.huntT0 = now; p.huntD0 = cheb(p, t); p.huntHp0 = t.hp; }
      else if (now - p.huntT0 > 5000) { const d = cheb(p, t); if (d >= p.huntD0 && t.hp >= p.huntHp0 && d > this.reachOf(p)) { this.skipHuntTarget(p, t); return; } p.huntT0 = now; p.huntD0 = d; p.huntHp0 = t.hp; } }
    else p.huntT = 0;
    const near = this.entsOn(p.map).filter((e) => e.kind === 'mon' && !e.dead && cheb(p, e) <= 2 && !m.isPZ(e.x, e.y) && this.los(p.map, p, e)).length;
    const boss = t && RV.MONSTERS[t.key]?.boss && near && cheb(p, t) <= 2; // contra chefe, magia de área vale mesmo com um alvo só
    // efeitos por tempo: proteção quando apanha, força contra chefe ou grupo; o Brado só para tirar criaturas dos aliados
    if (t && near && p.level >= 50 && p.mp > p.maxMp * 0.4) {
      const low = p.hp < p.maxHp * 0.75, ally = p.party && this.entsOn(p.map).some((e) => e.kind === 'mon' && !e.dead && cheb(p, e) <= 5 && e.target && e.target !== p.id);
      const w = Object.keys(RV.SPELLS).find((k) => { const s = RV.SPELLS[k]; if (!s.buff || !s.voc.includes(voc) || !this.canCast(p, k)) return false; if (s.kind === 'taunt') return ally; return !this.buffOf(p, s.buff) && (s.buff === 'might' ? boss || near >= 3 : low); });
      if (w) { this.castSpell(p, w); return; }
    }
    if ((near >= 3 || boss) && p.mp > p.maxMp * 0.25) { const area = Object.entries(RV.SPELLS).filter(([, s]) => s.voc && s.voc.includes(voc) && ['aoe', 'wave', 'ball'].includes(s.kind)).sort((a, b) => b[1].lvl - a[1].lvl).map(([w]) => w).find((w) => this.canCast(p, w)); if (area) { this.castSpell(p, area); return; } }
    if (t && p.mp > p.maxMp * 0.5 && this.los(p.map, p, t)) { const atk = Object.entries(RV.SPELLS).filter(([, s]) => s.voc && s.voc.includes(voc) && s.kind === 'strike').sort((a, b) => b[1].lvl - a[1].lvl).map(([w]) => w).find((w) => this.canCast(p, w) && cheb(p, t) <= (RV.SPELLS[w].range || 1)); if (atk) { this.castSpell(p, atk); return; } }
    // sem monstros por perto: segue para um spot com monstros vivos (o spot escolhido fica fixo até chegar;
    // spots já visitados e vazios ficam de lado por 40 s, para não ir e voltar entre dois spots)
    if (!t && now >= p.nextMove && m.spots && m.spots.length && !(p.manualUntil > now)) {
      p.spotSeen = p.spotSeen || {}; const alive = (sx, sy) => { let n = 0; for (const e of this.entsOn(p.map)) if (e.kind === 'mon' && !e.dead && e.map === p.map && Math.abs(e.x - sx) <= 6 && Math.abs(e.y - sy) <= 6) n++; return n; };
      let goal = p.huntSpot != null && p.huntSpotMap === p.map ? m.spots[p.huntSpot] : null;
      if (goal && Math.max(Math.abs(goal[0] - p.x), Math.abs(goal[1] - p.y)) <= 2) { p.spotSeen[p.huntSpot] = now; goal = null; p.huntSpot = null; }
      if (!goal) { let bi = -1, bs = -1e9; m.spots.forEach(([x, y], k) => { const d = Math.abs(x - p.x) + Math.abs(y - p.y); if (d <= 2) { p.spotSeen[k] = now; return; } const fresh = !(p.spotSeen[k] > now - 40000); const n = alive(x, y); const score = (n ? 1000 + n * 10 : fresh ? 500 : 0) - d; if (score > bs) { bs = score; bi = k; } });
        if (bi >= 0) { p.huntSpot = bi; p.huntSpotMap = p.map; goal = m.spots[bi]; } }
      if (goal) { const d = this.spotStep(p, m, p.huntSpot, goal); if (d >= 0) { this.moveEnt(p, d); p.nextMove = now + p.lastStep; } else { p.spotSeen[p.huntSpot] = now; p.huntSpot = null; } }
    }
  }
  // usado só pela caça automática, que segue lançando no máximo uma magia por segundo (autoCd)
  canCast(p, w) { const sp = own(RV.SPELLS, w); return !!(sp && (!sp.voc || sp.voc.includes(p.voc)) && p.level >= sp.lvl && p.mp >= RV.spellMana(p.voc, sp) && this.now >= (p.autoCd || 0) && this.now >= ((p.spellCd || {})[w] || 0)); }
  // ------------------------------------------------------------ negociação entre jogadores
  tradeOf(p) { return (p.trade && this.trades && this.trades.get(p.trade)) || null; }
  tradeRequest(p, t) {
    if (!t || t.kind !== 'player' || t === p || !t.send) { this.msg(p, 'log', 'Jogador não encontrado.'); return; }
    if (t.map !== p.map || cheb(p, t) > RV.CONFIG.nearRange) { this.msg(p, 'log', `Chegue mais perto de ${t.name} para negociar.`); return; }
    if (p.trade || t.trade) { this.msg(p, 'log', p.trade ? 'Você já está negociando.' : `${t.name} já está negociando com outra pessoa.`); return; }
    p.tradeAsk = t.id; this.sendTo(t, { t: 'treq', id: p.id, from: p.name }); this.msg(p, 'log', `Pedido de negociação enviado para ${t.name}.`);
  }
  tradeAccept(p, id) {
    const a = this.ents.get(id); if (!a || a.kind !== 'player' || a.tradeAsk !== p.id) { this.msg(p, 'log', 'Esse pedido de negociação não vale mais.'); return; }
    if (a.map !== p.map || cheb(a, p) > RV.CONFIG.nearRange) { this.msg(p, 'log', 'Vocês se afastaram demais.'); return; }
    if (a.trade || p.trade) return; a.tradeAsk = 0;
    const tr = { id: (this.nextTrade = (this.nextTrade || 0) + 1), a: a.id, b: p.id, off: { [a.id]: { items: [], gold: 0 }, [p.id]: { items: [], gold: 0 } }, ok: {} };
    (this.trades = this.trades || new Map()).set(tr.id, tr); a.trade = p.trade = tr.id; this.tradeSync(tr);
  }
  tradeOther(tr, p) { return this.ents.get(tr.a === p.id ? tr.b : tr.a); }
  tradeSync(tr) {
    for (const id of [tr.a, tr.b]) { const me = this.ents.get(id), ot = me && this.tradeOther(tr, me); if (!me || !ot) continue; const mo = tr.off[id], oo = tr.off[ot.id];
      const view = (o) => o.items.map((it) => [it.k, it.n, it.r | 0]);
      this.sendTo(me, { t: 'trade', with: ot.name, mine: view(mo), theirs: view(oo), mg: mo.gold, tg: oo.gold, okMe: !!tr.ok[id], okThem: !!tr.ok[ot.id], bp: mo.items.map((it) => me.bp.indexOf(it.ref)) }); }
  }
  tradeOffer(p, m) {
    const tr = this.tradeOf(p); if (!tr) return; const o = tr.off[p.id];
    if (m.add != null) { const it = p.bp[m.add | 0]; if (it && !o.items.some(entry => entry.ref === it)) { if (RV.ITEMS[it.k] && (RV.ITEMS[it.k].quest || RV.ITEMS[it.k].preso)) { this.msg(p, 'log', 'Itens de missão não podem ser negociados.'); return; } if (o.items.length >= 8) { this.msg(p, 'log', 'No máximo 8 itens por troca.'); return; } o.items.push({ ref: it, ...it }); } }
    if (m.rem != null) o.items.splice(m.rem | 0, 1);
    if (m.gold != null) o.gold = Math.max(0, Math.min(p.gold, Math.floor(+m.gold) || 0));
    tr.ok = {}; this.tradeSync(tr);
  }
  tradeConfirm(p) {
    const tr = this.tradeOf(p); if (!tr) return; tr.ok[p.id] = true;
    const a = this.ents.get(tr.a), b = this.ents.get(tr.b); if (!a || !b) { this.tradeClose(p, 'saiu'); return; }
    if (!(tr.ok[tr.a] && tr.ok[tr.b])) { this.tradeSync(tr); return; }
    const oa = tr.off[a.id], ob = tr.off[b.id];
    const valid = (pl, o) => o.items.every((it) => pl.bp.includes(it.ref) && it.n === it.ref.n && (it.r | 0) === (it.ref.r | 0)) && pl.gold >= o.gold;
    if (!valid(a, oa) || !valid(b, ob)) { oa.items = []; ob.items = []; tr.ok = {}; this.tradeSync(tr); for (const x of [a, b]) this.msg(x, 'log', 'A negociação mudou; confiram de novo.'); return; }
    const room = (pl, give, get) => RV.compactBackpack([
      ...pl.bp.filter(it => !give.some(entry => entry.ref === it)), ...get,
    ]).length <= RV.bpCap();
    if (!room(a, oa.items, ob.items) || !room(b, ob.items, oa.items)) { tr.ok = {}; this.tradeSync(tr); for (const x of [a, b]) this.msg(x, 'log', 'Falta espaço na mochila para concluir a troca.'); return; }
    for (const it of oa.items) a.bp.splice(a.bp.indexOf(it.ref), 1); for (const it of ob.items) b.bp.splice(b.bp.indexOf(it.ref), 1);
    for (const { ref } of oa.items) RV.mergeBackpackItem(b.bp, ref);
    for (const { ref } of ob.items) RV.mergeBackpackItem(a.bp, ref);
    a.gold += ob.gold - oa.gold; b.gold += oa.gold - ob.gold;
    for (const x of [a, b]) { x.dirty.inv = 1; x.dirty.stats = 1; x.trade = 0; this.sendTo(x, { t: 'trade', close: 1 }); }
    this.trades.delete(tr.id);
    const desc = (o) => [...o.items.map((it) => (it.n > 1 ? it.n + 'x ' : '') + RV.itemName(it)), o.gold ? o.gold + ' moedas' : ''].filter(Boolean).join(', ') || 'nada';
    this.msg(a, 'log', `Troca concluída com ${b.name}: você deu ${desc(oa)} e recebeu ${desc(ob)}.`); this.msg(b, 'log', `Troca concluída com ${a.name}: você deu ${desc(ob)} e recebeu ${desc(oa)}.`);
    this.onSave(this.serialize(a)); this.onSave(this.serialize(b));
  }
  tradeClose(p, why) {
    const tr = this.tradeOf(p); p.trade = 0; if (!tr) return; this.trades.delete(tr.id);
    for (const id of [tr.a, tr.b]) { const x = this.ents.get(id); if (!x) continue; x.trade = 0; this.sendTo(x, { t: 'trade', close: 1 }); this.msg(x, 'log', x === p ? 'Negociação cancelada.' : `${p.name} ${why || 'cancelou'} a negociação.`); }
  }
  // ------------------------------------------------------------ grupo (party)
  partyOf(p) { return p && p.party ? this.parties.get(p.party) || null : null; }
  sameParty(a, b) { return !!(a && b && a !== b && a.kind === 'player' && b.kind === 'player' && a.party && a.party === b.party); }
  partyNear(pt, at, r = RV.CONFIG.partyRange) { return [...pt.members].map((id) => this.ents.get(id)).filter((x) => x && !x.dead && (this.distMundo ? this.distMundo(x, at) <= r : x.map === at.map && cheb(x, at) <= r)); }
  partySend(pt, o) { for (const id of pt.members) { const x = this.ents.get(id); if (x) this.sendTo(x, o); } }
  partyNote(pt, text) { this.partySend(pt, { t: 'msg', ch: 'party', text, sys: 1 }); for (const id of pt.members) { const x = this.ents.get(id); if (x) x.dirty.stats = 1; } }
  partyInvite(p, t) {
    if (!t || t.kind !== 'player' || !this.players.has(t.id) || !t.send) { this.msg(p, 'log', 'Jogador não encontrado ou offline.'); return; }
    if (t === p) { this.msg(p, 'log', 'Você não pode convidar a si mesmo.'); return; }
    if (t.map !== p.map || cheb(p, t) > RV.CONFIG.nearRange) { this.msg(p, 'log', `Chegue mais perto de ${t.name} para convidar (até ${RV.CONFIG.nearRange} quadrados).`); return; }
    let pt = this.partyOf(p);
    if (pt && pt.leader !== p.id) { this.msg(p, 'log', 'Só o líder do grupo pode convidar.'); return; }
    if (t.party) { this.msg(p, 'log', t.party === p.party ? `${t.name} já está no seu grupo.` : `${t.name} já está em outro grupo.`); return; }
    if (pt && pt.members.size >= RV.CONFIG.partyMax) { this.msg(p, 'log', `O grupo está cheio (máximo ${RV.CONFIG.partyMax}).`); return; }
    if (!pt) { pt = { id: this.nextParty++, leader: p.id, members: new Set([p.id]), invites: new Map() }; this.parties.set(pt.id, pt); p.party = pt.id; p.dirty.stats = 1; }
    pt.invites.set(t.id, this.now + RV.CONFIG.partyInviteMs); t.pendingParty = pt.id;
    this.sendTo(t, { t: 'pinv', id: pt.id, from: p.name });
    this.msg(t, 'log', `${p.name} convidou você para um grupo. Aceite na janela que apareceu ou digite /aceitar.`);
    this.msg(p, 'log', `Convite enviado para ${t.name}.`);
  }
  partyAccept(p, id) {
    const pt = this.parties.get(id); if (!pt || !(pt.invites.get(p.id) > this.now)) { this.msg(p, 'log', 'Não há convite válido para aceitar.'); return; }
    if (p.party) { this.msg(p, 'log', 'Saia do seu grupo atual antes (/sair).'); return; }
    if (pt.members.size >= RV.CONFIG.partyMax) { this.msg(p, 'log', 'O grupo está cheio.'); return; }
    pt.invites.delete(p.id); p.pendingParty = 0; pt.members.add(p.id); p.party = pt.id;
    this.partyNote(pt, `${p.name} entrou no grupo. A experiência dos monstros é dividida entre quem estiver perto.`);
  }
  partyDecline(p, id) {
    const pt = this.parties.get(id); p.pendingParty = 0; if (!pt || !pt.invites.has(p.id)) return; pt.invites.delete(p.id);
    const l = this.ents.get(pt.leader); if (l) this.msg(l, 'log', `${p.name} recusou o convite para o grupo.`);
    if (pt.members.size <= 1 && !pt.invites.size) this.partyDisband(pt);
  }
  partyLeave(p, quiet) {
    const pt = this.partyOf(p); if (!pt) { if (!quiet) this.msg(p, 'log', 'Você não está em um grupo.'); return; }
    pt.members.delete(p.id); p.party = 0; p.dirty.stats = 1; if (!quiet || this.players.has(p.id)) this.msg(p, 'log', 'Você saiu do grupo.');
    if (pt.members.size <= 1) { const last = this.ents.get([...pt.members][0]); if (last && pt.members.size) this.msg(last, 'log', `${p.name} saiu. O grupo foi desfeito.`); this.partyDisband(pt); return; }
    if (pt.leader === p.id) { pt.leader = [...pt.members][0]; const l = this.ents.get(pt.leader); this.partyNote(pt, `${p.name} saiu do grupo. ${l ? l.name : '?'} agora é o líder.`); }
    else this.partyNote(pt, `${p.name} saiu do grupo.`);
  }
  partyKick(p, t) {
    const pt = this.partyOf(p); if (!pt || pt.leader !== p.id) { this.msg(p, 'log', 'Só o líder do grupo pode expulsar.'); return; }
    if (!t || t === p || t.party !== pt.id) { this.msg(p, 'log', 'Esse jogador não está no seu grupo.'); return; }
    this.msg(t, 'log', `${p.name} removeu você do grupo.`); this.partyLeave(t, true);
  }
  partyLead(p, t) {
    const pt = this.partyOf(p); if (!pt || pt.leader !== p.id) { this.msg(p, 'log', 'Só o líder pode passar a liderança.'); return; }
    if (!t || t === p || t.party !== pt.id) { this.msg(p, 'log', 'Esse jogador não está no seu grupo.'); return; }
    pt.leader = t.id; this.partyNote(pt, `${t.name} agora é o líder do grupo.`);
  }
  partyDisband(pt) { for (const id of pt.members) { const x = this.ents.get(id); if (x) { x.party = 0; x.dirty.stats = 1; } } for (const id of pt.invites.keys()) { const x = this.ents.get(id); if (x && x.pendingParty === pt.id) x.pendingParty = 0; } this.parties.delete(pt.id); }
  partyView(p) { const pt = this.partyOf(p); if (!pt) return null;
    return { id: pt.id, l: pt.leader, m: [...pt.members].map((id) => this.ents.get(id)).filter(Boolean).map((x) => [x.id, x.name, x.level, x.voc, Math.round((100 * x.hp) / x.maxHp), Math.round((100 * x.mp) / Math.max(1, x.maxMp)), x.map === p.map ? 1 : 0, x.send ? 1 : 0, x.map, x.x, x.y]) }; }
  // alcance do ataque básico (1 = corpo a corpo)
  reachOf(p) { const w = p.eq.rhand && RV.ITEMS[p.eq.rhand.k]; if (!w) return 1; if (w.wk === 'dist') return Math.min(4, w.range || 4); if (w.wk === 'wand') return Math.min(4, w.range || 4); return 1; }
  isFarmZone(mi) { const d = RV.MAPS[mi]; return !!d && ['outdoor', 'cave', 'dungeon', 'fenda', 'pacto'].includes(d.kind); }
  // ataque automático: nas zonas de caça, sem alvo, escolhe o monstro mais próximo
  autoTarget(p) {
    const now = this.now; if (!RV.CONFIG.autoAttack || p.traveling || now < (p.nextAuto || 0) || p.autoOffUntil > now) return; p.nextAuto = now + 400;
    const m = this.maps[p.map]; if (!this.isFarmZone(p.map) || m.isPZ(p.x, p.y)) return;
    let best = null, bd = RV.CONFIG.autoAttackRange + 1;
    for (const e of this.entsOn(p.map)) { if (e.kind !== 'mon' || e.dead || e.map !== p.map || (p.faction && RV.MONSTERS[e.key].faction === p.faction)) continue; const d = cheb(p, e); if (d < bd && !m.isPZ(e.x, e.y) && this.los(p.map, p, e)) { bd = d; best = e; } }
    if (!best) return; p.target = best.id; p.autoT = best.id; p.nextAttack = Math.max(p.nextAttack || 0, now + 200); this.sendTo(p, { t: 'target', id: best.id });
  }
  // o que os outros veem de uma criatura: [linha, texto]. Montado uma vez por tick e reaproveitado para todos (1.82)
  entRow(e) {
    if (e._rowT === this.now && e._row && this._inTick) return e._row;
      let look; if (e.kind === 'player') look = RV.lookOf(e.voc, e.outfit); else if (e.kind === 'npc') look = 'n:' + e.key; else look = 'm:' + e.key;
      const cs = RV.COMBAT_STATUS;
      const conditions = ((e.cond.paralyze > this.now || e.stunUntil > this.now) ? cs.rooted : 0) |
        (e.slowUntil > this.now ? cs.slow : 0) | (e.cond.poison ? cs.poison : 0);
    const row = [e.id, e.kind === 'player' ? 0 : e.kind === 'mon' ? 1 : 2, e.name, e.x, e.y, e.dir, Math.max(0, Math.round((100 * e.hp) / e.maxHp)), look, this.skullOf(e), e.lastStep, e.level || 0, e.kind === 'player' ? `${e.mount || ''}|${(this.guildOf && (this.guildOf(e) || {}).tag) || ''}|${e.title || (e.quests.promotion === 'done' ? RV.PROMOTIONS[e.voc].title : '')}|${RV.equipmentLook(e.eq)}` : '', conditions];
    e._rowT = this.now; return (e._row = [row, JSON.stringify(row)]);
  }
  flush(p) {
    if (!p.send) { p.outbox.length = 0; return; }
    const m = this.maps[p.map], ents = [], warnings = [];
    const warn = (id, attack) => {
      if (attack.at <= this.now) return;
      const tiles = attack.tiles.filter(([x, y]) =>
        Math.abs(p.x - x) <= RV.VISTA[0] + 1 && Math.abs(p.y - y) <= RV.VISTA[1] + 1 && m.inb(x, y));
      if (tiles.length) warnings.push([id, attack.start, attack.at, attack.s.el, tiles]);
    };
    for (const blast of this.blasts || []) if (blast.map === p.map) warn(blast.id, blast);
    for (const e of this.entsOn(p.map)) {
      if (!e.dead && e.charge) warn(e.id, e.charge);
      if (e.map !== p.map || Math.abs(e.x - p.x) > RV.VISTA[0] || Math.abs(e.y - p.y) > RV.VISTA[1] || e.dead) continue;
      if (e.kind === 'mon' && RV.MONSTERS[e.key].stealth && cheb(e, p) > RV.MONSTERS[e.key].stealth && !(e.revealUntil > this.now)) continue; // furtivo: só aparece perto, ou logo depois de atacar/ser atingido
      ents.push(this.entRow(e));
    }
    const g = []; const gm = this.ground[p.map];
    for (const [k, arr] of gm) { const [x, y] = k.split(',').map(Number); if (Math.abs(x - p.x) > RV.VISTA[0] || Math.abs(y - p.y) > RV.VISTA[1]) continue; const c = arr[arr.length - 1]; g.push([x, y, c.corpse || (c.items[0] ? 'i:' + c.items[0].k : 'i:mochila'), c.big ? 1 : 0, arr.some((q) => q.items.length || q.gold) ? 1 : 0]); }
    const me = { x: p.x, y: p.y, s: p.seq, hp: p.hp, mhp: p.maxHp, mp: p.mp, mmp: p.maxMp, lv: p.level, xp: p.exp, xpA: RV.expForLevel(p.level), xpB: RV.expForLevel(p.level + 1), ml: p.ml + (p.bonusMl || 0), sk: [p.skills.melee.lv, p.skills.dist.lv, p.skills.shield.lv],
      speed: p.speed, rooted: p.cond.paralyze > this.now ? 1 : 0, slow: p.slowUntil > this.now ? 1 : 0, depth: p.depth || 0, craft: p.craft || {}, title: p.title || '', guild: p.guild ? ((this.guildOf && this.guildOf(p)) || {}).tag || '' : '', explored: p.explored || {}, promotion: p.quests.promotion || '', className: p.quests.promotion === 'done' ? RV.PROMOTIONS[p.voc].title : RV.VOCATIONS[p.voc].name, achN: Object.keys(p.ach || {}).length, tgt: p.target, skull: this.skullOf(p), pz: p.pzLock > this.now ? 1 : 0, inPZ: m.isPZ(p.x, p.y) ? 1 : 0, haste: p.hasteUntil > this.now ? 1 : 0, poison: p.cond.poison ? 1 : 0, light: p.lightUntil > this.now ? 1 : 0, fed: p.food > this.now ? 1 : 0, gold: p.gold, blessed: RV.bencaosDe ? RV.bencaosDe(p) : p.blessed ? 1 : 0,
      vg: Math.floor(p.vigor ?? 0), tr: p.treino || '',
      bf: p.buffs ? Object.keys(p.buffs) : [], xb: p.xpBoostUntil > this.now ? Math.ceil((p.xpBoostUntil - this.now) / 60e3) : 0, fl: p.flags || {}, ah: p.autoHunt ? 1 : 0, ap: p.autoPts ? 1 : 0, mt: p.mount ? 2 : (p.mounts || []).length ? 1 : 0, side: p.quests.side || {}, pts: p.points || 0, at: p.attrs, al: p.autoloot ? 1 : 0, pt: this.partyView(p), q: { main: p.quests.main, task: p.quests.task, frags: RV.FRAGMENTS.filter((f) => this.count(p, f) > 0) }, pvp: m.def.pvp, secure: p.secure, mode: p.mode, chase: p.chase };
    // envia só o que mudou desde o último pacote (economiza banda)
    if (!p.sentE) this.resetView(p);
    const msg = { t: 's' }; const a = [], seen = new Set();
    for (const [row, str] of ents) { const id = row[0]; seen.add(id); if (p.sentE.get(id) !== str) { p.sentE.set(id, str); a.push(row); } }
    const r = []; for (const id of p.sentE.keys()) if (!seen.has(id)) { p.sentE.delete(id); r.push(id); }
    if (a.length) msg.a = a; if (r.length) msg.r = r;
    const gs = JSON.stringify(g); if (gs !== p.sentG) { p.sentG = gs; msg.g = g; }
    const ms = JSON.stringify(me); if (ms !== p.sentM) { p.sentM = ms; msg.m = me; }
    if (this.camposDe) { const f = this.camposDe(p), fs = JSON.stringify(f); if (fs !== p.sentF) { p.sentF = fs; msg.f = f; } }
    const warningKey = JSON.stringify(warnings);
    if (warningKey !== p.sentWarnings) {
      p.sentWarnings = warningKey;
      msg.aw = [this.now, warnings];
    }
    if (p.outbox.length) msg.ev = p.outbox.splice(0);
    if (this.vizinhosManda) this.vizinhosManda(p, msg);
    if (msg.va || msg.vr || msg.vg || msg.a || msg.r || msg.g || msg.m || msg.ev || msg.aw || msg.f) this.sendTo(p, msg);
    if (p.dirty.inv) { p.dirty.inv = 0; this.sendTo(p, { t: 'inv', eq: p.eq, bp: p.bp, bolsas: (p.bolsas || []).map((b) => [b.k, b.tipo, b.itens]), gold: p.gold, cap: RV.bpCap(p), kg: this.cabePeso ? [Math.round(RV.cargaTotal(p)), RV.cargaMax(p)] : null, of: (p.overflow || []).length, autoBau: !!(p.opts && p.opts.autoBau) }); if (p.open && p.open.type === 'tile') this.sendOpen(p); }
  }
}
RV.World = World;

RV.OBJ_NAMES = { tree: 'uma árvore', pine: 'um pinheiro', palm: 'uma palmeira', deadtree: 'uma árvore morta', bush: 'um arbusto', rock: 'pedras', boulder: 'uma rocha', cactus: 'um cacto', crystal: 'um cristal pulsante', mushroom: 'cogumelos', flowers: 'flores', tuft: 'capim',
  stalagmite: 'uma estalagmite', bones: 'ossos', torch: 'uma tocha', fountain: 'uma fonte', barrel: 'um barril', crate: 'um caixote', table: 'uma mesa', chest: 'um baú', statue: 'uma estátua antiga', column: 'uma coluna', tomb: 'um túmulo', coral: 'corais', reed: 'juncos', icicle: 'um pingente de gelo',
  altar: 'o altar da Chama (use para se restaurar)', depot: 'um baú de depósito', bookshelf: 'uma estante', brazier: 'um braseiro', web: 'uma teia', door: 'uma porta', lamp: 'um lampião', bed: 'uma cama', anvil: 'uma bigorna', skullpile: 'uma pilha de crânios', banner: 'um estandarte', tent: 'uma tenda', moonflower: 'uma flor lunar', chair: 'uma cadeira', rug: 'um tapete', plant: 'um vaso de planta', dummy: 'um boneco de treino', mato: 'mato fechado (corte com um Facão)', monte: 'terra remexida (cave com uma Pá)', cova: 'um buraco', ponto_corda: 'uma argola no teto (suba com uma Corda)', grade: 'uma grade de ferro', porta_chave: 'uma porta trancada', porta_nivel: 'uma porta de luz', alav_azul: 'uma alavanca azul', alav_vermelha: 'uma alavanca vermelha', alav_verde: 'uma alavanca verde', arca: 'uma arca antiga', lavarock: 'rocha incandescente' };
RV.GROUND_NAMES = { grass: 'grama', dirt: 'terra', road: 'uma estrada', sand: 'areia', water: 'água', wood: 'tábuas de madeira', stone: 'piso de pedra', marble: 'mármore', snow: 'neve', ice: 'gelo', swamp: 'lodo', cave: 'chão de caverna', lava: 'lava', ash: 'cinzas', crystal: 'cristal', jungle: 'mato denso', mud: 'lama', darkstone: 'pedra negra', moon: 'grama lunar', deepwater: 'água funda', sandstone: 'arenito', void: 'o vazio' };
})();
