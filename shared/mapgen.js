// Gerador determinístico de mapas (mesma semente => mesmo mapa no servidor e no cliente)
(function () {
const RV = (globalThis.RV = globalThis.RV || {});
const G = () => RV.G, O = () => RV.O;

function hashStr(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
function rng(seed) { let a = seed >>> 0; return function () { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
RV.rng = rng; RV.hashStr = hashStr;

function makeNoise(r, w, h, scale) {
  const gw = Math.ceil(w / scale) + 2, gh = Math.ceil(h / scale) + 2, g = new Float32Array(gw * gh);
  for (let i = 0; i < g.length; i++) g[i] = r();
  const sm = (t) => t * t * (3 - 2 * t);
  return (x, y) => { const fx = x / scale, fy = y / scale, ix = Math.floor(fx), iy = Math.floor(fy), tx = sm(fx - ix), ty = sm(fy - iy);
    const a = g[iy * gw + ix], b = g[iy * gw + ix + 1], c = g[(iy + 1) * gw + ix], d = g[(iy + 1) * gw + ix + 1];
    return a + (b - a) * tx + (c - a) * ty + (a - b - c + d) * tx * ty; };
}
function fbm(r, w, h) { const n1 = makeNoise(r, w, h, 12), n2 = makeNoise(r, w, h, 6), n3 = makeNoise(r, w, h, 3); return (x, y) => n1(x, y) * 0.6 + n2(x, y) * 0.3 + n3(x, y) * 0.1; }

class GameMap {
  constructor(def, idx) {
    this.def = def; this.id = def.id; this.idx = idx; this.w = def.w; this.h = def.h; this.name = def.name;
    const n = this.w * this.h;
    this.ground = new Uint8Array(n); this.obj = new Uint8Array(n); this.flags = new Uint8Array(n);
    this.exits = []; this.spawns = []; this.npcSpots = []; this.chests = []; this.signs = {}; this.temple = null; this.lights = [];
  }
  i(x, y) { return y * this.w + x; }
  inb(x, y) { return x >= 0 && y >= 0 && x < this.w && y < this.h; }
  g(x, y) { return this.ground[this.i(x, y)]; }
  o(x, y) { return this.obj[this.i(x, y)]; }
  setG(x, y, v) { if (this.inb(x, y)) this.ground[this.i(x, y)] = v; }
  setO(x, y, v) { if (this.inb(x, y)) this.obj[this.i(x, y)] = v; }
  // hero = true: heróis atravessam obstáculos naturais (árvores, arbustos, pedras, cristais…).
  // Paredes, construções, água/lava e a borda do mapa continuam bloqueando todo mundo; monstros ficam presos aos naturais.
  walkable(x, y, hero) {
    if (!this.inb(x, y)) return false; const i = this.i(x, y);
    const gd = RV.GROUNDS[this.ground[i]]; if (!gd || gd.block) return false;
    const ob = this.obj[i]; if (!ob) return true; const od = RV.OBJECTS[ob]; return !od.b || (!!hero && !!(od.nat || od.porta));
  }
  blocksProjectile(x, y) { if (!this.inb(x, y)) return true; const ob = this.obj[this.i(x, y)]; return ob && RV.OBJECTS[ob].bp; }
  isPZ(x, y) { return this.inb(x, y) && (this.flags[this.i(x, y)] & 1) === 1; }
  groundSpeed(x, y) { const gd = RV.GROUNDS[this.g(x, y)]; return (gd && gd.s) || 150; }
  exitAt(x, y) { // índice por posição, refeito quando a lista de saídas muda de tamanho (a busca de caminho pergunta isto o tempo todo)
    if (!this._ex || this._exN !== this.exits.length) { this._exN = this.exits.length; this._ex = new Map(); for (const e of this.exits) { const k = e.y * 4096 + e.x; if (!this._ex.has(k)) this._ex.set(k, e); } }
    return this._ex.get(y * 4096 + x); }
}
RV.GameMap = GameMap;

// -------------------------------------------------------------- utilitários
function fillRect(m, x0, y0, x1, y1, g, o) { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { if (!m.inb(x, y)) continue; if (g != null) m.setG(x, y, g); if (o != null) m.setO(x, y, o); } }
function percentile(fn, m, frac) { const arr = []; for (let y = 0; y < m.h; y += 2) for (let x = 0; x < m.w; x += 2) arr.push(fn(x, y)); arr.sort((a, b) => a - b); return arr[Math.floor(arr.length * (1 - frac))] ?? 2; }
function carvePath(m, r, ax, ay, bx, by, pathG, width) {
  let x = ax, y = ay, guard = 0; const horizFirst = r() < 0.5;
  const step = () => {
    for (let dy = 0; dy < width; dy++) for (let dx = 0; dx < width; dx++) {
      const px = x + dx, py = y + dy; if (!m.inb(px, py) || px === 0 || py === 0 || px === m.w - 1 || py === m.h - 1) continue;
      const i = m.i(px, py); const ob = m.obj[i];
      if (ob && RV.OBJECTS[ob].exit) continue;
      if (ob && (RV.OBJECTS[ob].b)) m.obj[i] = 0;
      const gd = RV.GROUNDS[m.ground[i]];
      if (gd && gd.block) m.ground[i] = G().wood; // ponte
      else if (pathG) m.ground[i] = pathG;
    }
  };
  while ((x !== bx || y !== by) && guard++ < 4000) {
    step();
    const goH = horizFirst ? x !== bx : y === by;
    if (r() < 0.2) { if (r() < 0.5 && x !== bx) x += Math.sign(bx - x); else if (y !== by) y += Math.sign(by - y); continue; }
    if (goH && x !== bx) x += Math.sign(bx - x); else if (y !== by) y += Math.sign(by - y); else x += Math.sign(bx - x);
  }
  step();
}
function bfs(m, sx, sy) {
  const dist = new Int32Array(m.w * m.h).fill(-1); const q = [m.i(sx, sy)]; dist[q[0]] = 0; let h = 0;
  while (h < q.length) { const c = q[h++], cx = c % m.w, cy = (c / m.w) | 0;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = cx + dx, ny = cy + dy; if (!m.inb(nx, ny)) continue; const ni = m.i(nx, ny);
      if (dist[ni] >= 0) continue; const ob = m.obj[ni]; const isExit = ob && RV.OBJECTS[ob].exit;
      if (!m.walkable(nx, ny) && !isExit) continue; dist[ni] = dist[c] + 1; q.push(ni); } }
  return dist;
}
function randomWalkable(m, r, test, tries = 3000) { for (let t = 0; t < tries; t++) { const x = 2 + Math.floor(r() * (m.w - 4)), y = 2 + Math.floor(r() * (m.h - 4)); if (m.walkable(x, y) && !m.o(x, y) && (!test || test(x, y))) return [x, y]; } return null; }
const exitObj = (side) => { if (side.startsWith('boat')) return 'boat'; if (side.startsWith('portal')) return 'portal'; if (side === 'sealed') return 'sealed_portal'; if (side.startsWith('down')) return 'stairs_down'; if (side === 'up') return 'stairs_up'; return 'pathway'; };
const EDGE = { n: 1, s: 1, e: 1, w: 1 };

function placeEdgeExit(m, r, side, extra) {
  const j = Math.floor((r() - 0.5) * (side === 'n' || side === 's' ? m.w : m.h) * 0.3);
  let x, y; if (side === 'n') { x = (m.w >> 1) + j; y = 1; } else if (side === 's') { x = (m.w >> 1) + j; y = m.h - 2; } else if (side === 'w') { x = 1; y = (m.h >> 1) + j; } else { x = m.w - 2; y = (m.h >> 1) + j; }
  if (extra) { x = extra[0]; y = extra[1]; }
  // garante chão andável ao redor da saída
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const px = x + dx, py = y + dy; if (!m.inb(px, py) || px === 0 || py === 0 || px === m.w - 1 || py === m.h - 1) continue; m.setO(px, py, 0); const gd = RV.GROUNDS[m.g(px, py)]; if (gd.block) m.setG(px, py, G().dirt); }
  m.setO(x, y, O().pathway);
  return [x, y];
}
function placeInteriorExit(m, r, side, avoid) {
  const p = randomWalkable(m, r, (x, y) => avoid.every(([ax, ay]) => Math.abs(ax - x) + Math.abs(ay - y) > Math.min(m.w, m.h) * 0.35) && !m.isPZ(x, y)) || randomWalkable(m, r);
  const [x, y] = p; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const ob = m.o(x + dx, y + dy); if (ob && RV.OBJECTS[ob].b && !RV.OBJECTS[ob].w) m.setO(x + dx, y + dy, 0); }
  m.setO(x, y, O()[exitObj(side)]); return [x, y];
}
function ringBorder(m, r, objs, thick) {
  for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) {
    const d = Math.min(x, y, m.w - 1 - x, m.h - 1 - y);
    if (d < thick || (d === thick && r() < 0.5)) { m.setO(x, y, O()[objs[Math.floor(r() * objs.length)]]); const gd = RV.GROUNDS[m.g(x, y)]; if (gd.block && d >= 1) m.setG(x, y, G().dirt); }
  }
}
// 1.86: cidades mais cheias. Roda no fim, com sorteio próprio, para não mudar nada do que já existia no mapa.
// Só enfeita casas vazias, longe de portas e saídas, e nunca corta uma passagem.
function enfeitaCidade(m, def) {
  const r = RV.rng([...def.id].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 186)), o = O(), portas = (m.buildings || []).map((b) => b.door), rua = new Set([G().road, G().darkstone]);
  const longe = (l, x, y, d) => l.every(([a, b]) => Math.max(Math.abs(a - x), Math.abs(b - y)) > d), saidas = m.exits.map((e) => [e.x, e.y]), gente = (m.npcs || []).map((n) => [n.x, n.y]);
  const vaga = (x, y) => m.inb(x, y) && m.walkable(x, y) && !m.o(x, y) && !(m.flags[m.i(x, y)] & 5) && longe(portas, x, y, 1) && longe(saidas, x, y, 3) && longe(gente, x, y, 1) && !(m.temple[0] === x && m.temple[1] === y);
  // em volta da casa, as passagens livres formam um trecho só: fechar esta casa não separa nada
  const naoFecha = (x, y) => { const v = [[0, -1], [1, -1], [1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1]].map(([a, b]) => m.walkable(x + a, y + b)); let t = 0; for (let i = 0; i < 8; i++) if (v[i] && !v[(i + 1) % 8]) t++; return t <= 1; };
  const poe = (x, y, k, livre) => { if (!vaga(x, y) || (!livre && !naoFecha(x, y))) return false; m.setO(x, y, o[k]); return true; };
  const flor = { sand: 'tuft', sandstone: 'tuft', darkstone: 'mushroom', ash: 'mushroom' }[def.base] || 'flowers';
  for (const b of m.buildings || []) {
    const borda = []; for (let x = b.x0 - 1; x <= b.x0 + b.w; x++) borda.push([x, b.y0 - 1], [x, b.y0 + b.h]); for (let y = b.y0; y < b.y0 + b.h; y++) borda.push([b.x0 - 1, y], [b.x0 + b.w, y]);
    let coisas = 0; for (const [x, y] of borda) { if (!vaga(x, y) || rua.has(m.g(x, y))) continue; const d = r(); if (d < 0.3) poe(x, y, flor, 1); else if (d < 0.42 && coisas < 4 && poe(x, y, ['barrel', 'crate', 'bush'][Math.floor(r() * 3)])) coisas++; }
  }
  // lampiões ao longo das ruas principais e estandartes na praça
  const cx = m.w >> 1, cy = m.h >> 1;
  for (let d = 9; d < Math.max(m.w, m.h) / 2 - 4; d += 6) for (const s of [-1, 1]) { poe(cx + s * d, cy - 2, 'lamp'); poe(cx + (s > 0 ? 2 : -2), cy + s * d, 'lamp'); }
  for (const [x, y] of [[cx - 3, cy - 5], [cx + 3, cy - 5], [cx - 3, cy + 5], [cx + 3, cy + 5]]) poe(x, y, 'banner');
}
function building(m, x0, y0, w, h, wall, floor, doorSide) {
  fillRect(m, x0, y0, x0 + w - 1, y0 + h - 1, G()[floor], 0);
  for (let x = x0; x < x0 + w; x++) { m.setO(x, y0, O()[wall]); m.setO(x, y0 + h - 1, O()[wall]); }
  for (let y = y0; y < y0 + h; y++) { m.setO(x0, y, O()[wall]); m.setO(x0 + w - 1, y, O()[wall]); }
  let dx, dy; if (doorSide === 's') { dx = x0 + (w >> 1); dy = y0 + h - 1; } else if (doorSide === 'n') { dx = x0 + (w >> 1); dy = y0; } else if (doorSide === 'e') { dx = x0 + w - 1; dy = y0 + (h >> 1); } else { dx = x0; dy = y0 + (h >> 1); }
  m.setO(dx, dy, O().door);
  for (let y = y0 + 1; y < y0 + h - 1; y++) for (let x = x0 + 1; x < x0 + w - 1; x++) m.flags[m.i(x, y)] |= 4;
  const b = { x0, y0, w, h, door: [dx, dy], lado: doorSide, wall, cx: x0 + (w >> 1), cy: y0 + (h >> 1) }; (m.buildings = m.buildings || []).push(b); // o cliente desenha os telhados (1.86)
  return b;
}

// -------------------------------------------------------------- tipos de mapa
function genOutdoor(m, r, def, linkSides) {
  const n1 = fbm(r, m.w, m.h), n2 = fbm(r, m.w, m.h), n3 = fbm(r, m.w, m.h);
  const base = G()[def.base], alts = (def.alt || []).filter((a) => G()[a] != null).map((a) => G()[a]);
  for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) {
    let g = base; const v = n1(x, y);
    if (alts.length && v > 0.62) g = alts[0]; else if (alts.length > 1 && v < 0.3) g = alts[1];
    m.setG(x, y, g);
  }
  const wf = def.water || 0, lf = def.lava || 0;
  if (wf > 0) { const t = percentile(n2, m, wf); for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) { const v = n2(x, y); if (v >= t) m.setG(x, y, v > t + 0.08 ? G().deepwater : G().water); else if (v > t - 0.03 && def.base !== 'swamp') m.setG(x, y, G().sand); } }
  if (lf > 0) { const t = percentile(n3, m, lf); for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) if (n3(x, y) >= t) m.setG(x, y, G().lava); }
  if (def.coast) {
    const cx = m.w / 2, cy = m.h / 2;
    for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) {
      let d;
      if (def.coast === 'all') { const dd = Math.hypot((x - cx) / (m.w / 2), (y - cy) / (m.h / 2)); d = dd - 0.72 - n3(x, y) * 0.25; }
      else if (def.coast === 's') d = (y / m.h) - 0.74 - n3(x, y) * 0.12;
      else if (def.coast === 'e') d = (x / m.w) - 0.78 - n3(x, y) * 0.1;
      if (d > 0.06) m.setG(x, y, G().deepwater); else if (d > 0) m.setG(x, y, G().water); else if (d > -0.05) m.setG(x, y, G().sand);
    }
  }
  // decoração
  const deco = def.deco || [], dens = def.density || 0.08;
  for (let y = 2; y < m.h - 2; y++) for (let x = 2; x < m.w - 2; x++) {
    if (!m.walkable(x, y)) continue; const cl = n3(x, y) > 0.55 ? 1.8 : 0.6;
    if (r() < dens * cl) { const k = deco[Math.floor(r() * deco.length)]; if (O()[k]) m.setO(x, y, O()[k]); }
  }
  if (def.ruins) {
    for (let k = 0; k < 18; k++) { const x0 = 4 + Math.floor(r() * (m.w - 14)), y0 = 4 + Math.floor(r() * (m.h - 14)), w = 4 + Math.floor(r() * 7), h = 4 + Math.floor(r() * 7);
      const rw = O()[def.ruinWall || 'w_ruin'];
      for (let x = x0; x < x0 + w; x++) for (const y of [y0, y0 + h]) if (r() < 0.7) m.setO(x, y, rw);
      for (let y = y0; y < y0 + h; y++) for (const x of [x0, x0 + w]) if (r() < 0.7) m.setO(x, y, rw);
      for (let y = y0 + 1; y < y0 + h; y++) for (let x = x0 + 1; x < x0 + w; x++) if (r() < 0.6) m.setG(x, y, def.ruinWall === 'w_sand' ? G().sandstone : G().stone); }
  }
  const borderObjs = deco.filter((d) => RV.OBJECTS[O()[d]] && RV.OBJECTS[O()[d]].big);
  ringBorder(m, r, borderObjs.length ? borderObjs : ['boulder'], 2);
}

function genCave(m, r, def) {
  let cells = new Uint8Array(m.w * m.h);
  for (let i = 0; i < cells.length; i++) cells[i] = r() < 0.45 ? 1 : 0;
  for (let it = 0; it < 5; it++) {
    const nc = new Uint8Array(cells.length);
    for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) {
      let c = 0; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const nx = x + dx, ny = y + dy; if (!m.inb(nx, ny) || cells[m.i(nx, ny)]) c++; }
      nc[m.i(x, y)] = c >= 5 ? 1 : 0;
    }
    cells = nc;
  }
  for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) { const border = x < 2 || y < 2 || x >= m.w - 2 || y >= m.h - 2; if (border) cells[m.i(x, y)] = 1; }
  // maior região conectada
  const seen = new Int32Array(cells.length).fill(-1); let best = -1, bestSize = 0, reg = 0;
  for (let s = 0; s < cells.length; s++) { if (cells[s] || seen[s] >= 0) continue; const q = [s]; seen[s] = reg; let h = 0;
    while (h < q.length) { const c = q[h++], cx = c % m.w, cy = (c / m.w) | 0; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const ni = m.i(cx + dx, cy + dy); if (!cells[ni] && seen[ni] < 0) { seen[ni] = reg; q.push(ni); } } }
    if (q.length > bestSize) { bestSize = q.length; best = reg; } reg++; }
  const base = G()[def.base], wall = O()[def.wall];
  const n2 = fbm(r, m.w, m.h);
  for (let i = 0; i < cells.length; i++) { m.ground[i] = base; if (cells[i] || seen[i] !== best) m.obj[i] = wall; }
  // poças de água / lava
  const pf = def.lava || def.water || 0; if (pf) { const t = percentile(n2, m, pf * 1.6); const pg = def.lava ? G().lava : G().water;
    for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) if (!m.o(x, y) && n2(x, y) >= t) m.setG(x, y, pg); }
  const deco = def.deco || [], dens = def.density || 0.05;
  for (let y = 2; y < m.h - 2; y++) for (let x = 2; x < m.w - 2; x++) {
    if (!m.walkable(x, y)) continue; let nearWall = 0; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (m.o(x + dx, y + dy) === wall) nearWall++;
    if (r() < dens * (nearWall ? 1.8 : 0.5)) { let k = deco[Math.floor(r() * deco.length)]; if (k === 'torch' && !nearWall) k = 'rock'; if (O()[k]) m.setO(x, y, O()[k]); }
  }
}

function genDungeon(m, r, def) {
  const base = G()[def.base], wall = O()[def.wall];
  fillRect(m, 0, 0, m.w - 1, m.h - 1, base, wall);
  const rooms = [];
  for (let t = 0; t < 400 && rooms.length < 16; t++) {
    const w = 6 + Math.floor(r() * 8), h = 5 + Math.floor(r() * 7), x = 2 + Math.floor(r() * (m.w - w - 4)), y = 2 + Math.floor(r() * (m.h - h - 4));
    if (rooms.some((o) => x < o.x + o.w + 2 && x + w + 2 > o.x && y < o.y + o.h + 2 && y + h + 2 > o.y)) continue;
    rooms.push({ x, y, w, h, cx: x + (w >> 1), cy: y + (h >> 1) });
  }
  rooms.forEach((rm) => fillRect(m, rm.x, rm.y, rm.x + rm.w - 1, rm.y + rm.h - 1, base, 0));
  rooms.sort((a, b) => a.cx + a.cy * 0.5 - (b.cx + b.cy * 0.5));
  const corr = (a, b) => { let x = a.cx, y = a.cy; while (x !== b.cx) { fillRect(m, x, y, x + 1, y + 1, base, 0); x += Math.sign(b.cx - x); } while (y !== b.cy) { fillRect(m, x, y, x + 1, y + 1, base, 0); y += Math.sign(b.cy - y); } };
  for (let i = 1; i < rooms.length; i++) corr(rooms[i - 1], rooms[i]);
  for (let k = 0; k < 4; k++) corr(rooms[Math.floor(r() * rooms.length)], rooms[Math.floor(r() * rooms.length)]);
  const deco = def.deco || [];
  rooms.forEach((rm) => {
    for (let y = rm.y; y < rm.y + rm.h; y++) for (let x = rm.x; x < rm.x + rm.w; x++) {
      const edge = x === rm.x || y === rm.y || x === rm.x + rm.w - 1 || y === rm.y + rm.h - 1;
      if (edge && r() < 0.12) { const k = deco[Math.floor(r() * deco.length)]; if (O()[k]) m.setO(x, y, O()[k]); }
      if (y === rm.y && (x - rm.x) % 4 === 2 && m.o(x, y - 1) === wall && deco.includes('torch')) m.setO(x, y, O().torch);
    }
  });
  m._rooms = rooms;
}

// 1.88: monte de terra que esconde um lugar secreto: longe das saídas, em chão aberto e alcançável; alguns cercados de mato fechado
function escondeSegredo(m, s, dist) {
  const r = RV.rng([...s.id].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 188)); let best = null, bd = -1;
  for (let t = 0; t < 1500; t++) { const x = 5 + Math.floor(r() * (m.w - 10)), y = 5 + Math.floor(r() * (m.h - 10)); let ok = dist[m.i(x, y)] > 0; for (let b = -2; b <= 2 && ok; b++) for (let a = -2; a <= 2 && ok; a++) ok = m.walkable(x + a, y + b) && !m.exitAt(x + a, y + b) && !(m.flags[m.i(x + a, y + b)] & 5); if (!ok) continue;
    if ((m.npcs || []).some((n) => Math.max(Math.abs(n.x - x), Math.abs(n.y - y)) < 5) || m.spawns.some((q) => Math.max(Math.abs(q.x - x), Math.abs(q.y - y)) < 2)) continue; const d = Math.min(...m.exits.map((e) => Math.abs(e.x - x) + Math.abs(e.y - y))) + r() * 6; if (d > bd) { bd = d; best = [x, y]; } }
  if (!best) return; const [x, y] = best; for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) m.setO(x + a, y + b, s.segredo.mato && (a || b) ? O().mato : 0); m.setO(x, y, O().monte); m.segredo = { x, y, to: s.id };
}
// salas em fila, da esquerda para a direita: entrada, uma por enigma e a do tesouro. Entre elas, uma passagem de uma casa com a tranca.
function genSegredo(m, r, def) {
  const S = def.segredo, base = G()[def.base], n = S.enigmas.length + 2, meio = m.h >> 1; fillRect(m, 0, 0, m.w - 1, m.h - 1, base, O()[def.wall]); m._rooms = null; m.trancas = [];
  const salas = []; for (let i = 0; i < n; i++) { const h = i === 0 ? 9 : 11 + Math.floor(r() * 3), w = i === 0 ? 8 : 11, x = 3 + i * 14, y = meio - (h >> 1); fillRect(m, x, y, x + w - 1, y + h - 1, base, 0); for (const [a, b] of [[x, y], [x + w - 1, y], [x, y + h - 1], [x + w - 1, y + h - 1]]) if (r() < 0.8) m.setO(a, b, O()[def.wall]); salas.push({ x, y, w, h, cx: x + (w >> 1), cy: meio }); }
  for (let i = 1; i < n; i++) { const a = salas[i - 1], b = salas[i]; for (let x = a.x + a.w; x < b.x; x++) m.setO(x, meio, 0); if (i > 1) { const e = S.enigmas[i - 2], tx = b.x - 1; m.setO(tx, meio, O()[{ chave: 'porta_chave', nivel: 'porta_nivel', alavancas: 'grade' }[e]]); m.trancas.push({ x: tx, y: meio, tipo: e }); } }
  const s0 = salas[0], fim = salas[n - 1]; m.temple = [s0.x + 2, meio]; m.setO(s0.x + 1, meio, O().ponto_corda); m.corda = [s0.x + 1, meio];
  m.setO(fim.x + fim.w - 3, meio, O().arca); m.arca = [fim.x + fim.w - 3, meio]; for (const dy of [-2, 2]) m.setO(fim.x + fim.w - 3, meio + dy, O().brazier);
  S.enigmas.forEach((e, k) => { const s = salas[k + 1];
    if (e === 'alavancas') { const cores = ['azul', 'vermelha', 'verde'], ordem = cores.slice().sort(() => r() - 0.5); [[s.x + 2, s.y], [s.x + 5, s.y], [s.x + 8, s.y]].forEach(([x, y], i) => m.setO(x, y + 1, O()['alav_' + cores[i]])); m.alavancas = ordem; m.setO(s.x + 9, meio + 3, O().sign); m.signs[(s.x + 9) + ',' + (meio + 3)] = `Primeiro a ${ordem[0]}, depois a ${ordem[1]}, por fim a ${ordem[2]}.`; }
    if (e === 'chave') m.spawns.push({ m: S.guarda, x: s.x + 8, y: meio, guarda: 1, hpx: 4 }); });
  for (const s of salas) { m.setO(s.x + (s.w >> 1), s.y - 1 + 1, m.o(s.x + (s.w >> 1), s.y) || O().torch); }
  // criaturas nas salas do meio e na do tesouro
  m.spots = salas.slice(1).map((s) => [s.cx, s.cy]); m._spots = m.spots; def.mons.forEach(([k, q], j) => { for (let i = 0; i < q; i++) { const s = salas[1 + ((i + j) % (n - 1))]; for (let t = 0; t < 30; t++) { const x = s.x + 1 + Math.floor(r() * (s.w - 2)), y = s.y + 2 + Math.floor(r() * (s.h - 4)); if (m.walkable(x, y) && !m.o(x, y) && !m.spawns.some((a) => a.x === x && a.y === y)) { m.spawns.push({ m: k, x, y }); break; } } } });
  for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) { const ob = m.o(x, y); if (ob && RV.OBJECTS[ob].light) m.lights.push([x, y, RV.OBJECTS[ob].light, RV.OBJECTS[ob].lc]); }
  return m;
}
// 1.87: bairro de casas. Três ruas, 24 casas de três tamanhos e 4 casas de guilda; a praça fica no cruzamento do meio.
function genBairro(m, r, def) {
  const n1 = fbm(r, m.w, m.h), rua = G().road; for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) m.setG(x, y, n1(x, y) > 0.68 ? G().dirt : G().grass);
  ringBorder(m, r, ['tree'], 1); for (const y of [14, 30, 46]) fillRect(m, 2, y, m.w - 3, y + 1, rua, 0); fillRect(m, 32, 0, 34, m.h - 3, rua, 0); fillRect(m, 28, 27, 38, 34, rua, 0);
  m.setO(33, 30, O().fountain); m.setO(33, 31, 0); for (const [x, y] of [[28, 27], [38, 27], [28, 34], [38, 34]]) m.setO(x, y, O().lamp); m.setO(30, 27, O().depot); m.setO(31, 27, O().depot);
  m._townCenter = [33, 30]; m.temple = [33, 32]; m.npcSpots.push({ tag: 'plaza', x: 36, y: 29 }); m.casas = [];
  const casa = (x, y, w, h, lado, wall, guilda) => { const b = building(m, x, y, w, h, wall, guilda ? 'stone' : 'wood', lado); b.id = 'c' + (m.casas.length + 1); b.area = (w - 2) * (h - 2); b.guilda = guilda ? 1 : 0; b.n = (guilda ? 'Salão ' : 'Casa ') + (guilda ? m.casas.filter((c) => c.guilda).length + 1 : m.casas.filter((c) => !c.guilda).length + 1); m.casas.push(b); };
  const g = [2, 12, 22, 37, 47], p = [3, 12, 21, 37, 46, 55];
  g.forEach((x) => casa(x, 7, 9, 7, 's', 'w_wood')); casa(57, 7, 7, 7, 's', 'w_wood');
  p.forEach((x) => casa(x, 16, 7, 6, 'n', 'w_brick')); [[3, 7], [12, 7], [20, 6], [41, 6], [48, 7], [57, 7]].forEach(([x, w]) => casa(x, 24, w, 6, 's', 'w_stone'));
  [[2, 13], [16, 11], [40, 11], [52, 12]].forEach(([x, w]) => casa(x, 32, w, 12, 'n', 'w_brick', 1));
  g.forEach((x) => casa(x, 48, 9, 7, 'n', 'w_wood')); casa(57, 48, 7, 7, 'n', 'w_wood');
}
function genTown(m, r, def, linkSides) {
  const base = G()[def.base], alts = (def.alt || []).map((a) => G()[a]).filter(Boolean), n1 = fbm(r, m.w, m.h);
  for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) m.setG(x, y, alts.length && n1(x, y) > 0.64 ? alts[0] : base);
  const cx = m.w >> 1, cy = m.h >> 1, road = def.id === 'cidadela_pedra' ? G().darkstone : G().road;
  const isCoastE = def.coast === 'e';
  const eastLimit = isCoastE ? m.w - 12 : m.w;
  if (isCoastE) for (let y = 0; y < m.h; y++) for (let x = eastLimit; x < m.w; x++) m.setG(x, y, x > eastLimit + 3 ? G().deepwater : G().water);
  // estradas principais (cruz)
  fillRect(m, 0, cy - 1, eastLimit - 1, cy + 1, road, 0); fillRect(m, cx - 1, 0, cx + 1, m.h - 1, road, 0);
  // praça
  fillRect(m, cx - 5, cy - 4, cx + 5, cy + 4, road, 0);
  if (def.pond) { fillRect(m, cx - 2, cy - 1, cx + 2, cy + 1, G().water, 0); } else m.setO(cx, cy, O().fountain);
  [[cx - 5, cy - 4], [cx + 5, cy - 4], [cx - 5, cy + 4], [cx + 5, cy + 4]].forEach(([x, y]) => m.setO(x, y, O().lamp));
  // borda
  if (def.id === 'cidadela_pedra') { ringBorder(m, r, ['w_obsidian'], 1); }
  else ringBorder(m, r, def.deco.filter((d) => RV.OBJECTS[O()[d]].big).length ? def.deco.filter((d) => RV.OBJECTS[O()[d]].big) : ['tree'], 2);
  // reabrir estradas na borda
  fillRect(m, 0, cy - 1, eastLimit - 1, cy + 1, road, 0); fillRect(m, cx - 1, 0, cx + 1, m.h - 1, road, 0);
  if (isCoastE) for (let y = 0; y < m.h; y++) for (let x = eastLimit; x < m.w; x++) m.setO(x, y, 0);
  // prédios por quadrante
  const B = [];
  const wall = def.wall, floor = def.floor;
  const temple = building(m, cx - 17, cy - 15, 11, 9, wall, 'marble', 's');
  for (let y = temple.y0 + 1; y < temple.y0 + temple.h - 1; y++) for (let x = temple.x0 + 1; x < temple.x0 + temple.w - 1; x++) m.flags[m.i(x, y)] |= 1;
  m.setO(temple.cx, temple.y0 + 2, O().altar); m.setO(temple.x0 + 2, temple.y0 + 2, O().brazier); m.setO(temple.x0 + temple.w - 3, temple.y0 + 2, O().brazier);
  m.temple = [temple.cx, temple.y0 + 4]; m.npcSpots.push({ tag: 'temple', x: temple.cx + 2, y: temple.y0 + 3 });
  const depot = building(m, cx + 7, cy - 13, 9, 7, wall, floor, 's');
  for (let y = depot.y0 + 1; y < depot.y0 + depot.h - 1; y++) for (let x = depot.x0 + 1; x < depot.x0 + depot.w - 1; x++) m.flags[m.i(x, y)] |= 1;
  for (let x = depot.x0 + 1; x < depot.x0 + depot.w - 1; x += 2) m.setO(x, depot.y0 + 1, O().depot);
  const shopSpots = [[cx - 17, cy + 5], [cx + 7, cy + 5], [cx - 17, cy + 14], [cx + 7, cy + 14], [cx + 16, cy - 13], [cx - 26, cy + 5]];
  shopSpots.forEach(([x, y], k) => {
    if (x < 3 || y < 3 || x + 9 > eastLimit - 2 || y + 7 > m.h - 3) return;
    const b = building(m, x, y, 9, 7, wall, floor, 'n'); m.setO(b.x0 + 2, b.y0 + 3, O().table); m.setO(b.x0 + 6, b.y0 + 3, O().table);
    m.setO(b.x0 + 1, b.y0 + b.h - 2, k % 2 ? O().barrel : O().crate); m.setO(b.x0 + b.w - 2, b.y0 + b.h - 2, O().bookshelf);
    m.npcSpots.push({ tag: 'shop', x: b.cx, y: b.y0 + 4 }); B.push(b);
  });
  // casas extras
  for (let t = 0; t < 40; t++) {
    const w = 5 + Math.floor(r() * 3), h = 5 + Math.floor(r() * 2), x = 3 + Math.floor(r() * (eastLimit - w - 6)), y = 3 + Math.floor(r() * (m.h - h - 6));
    let ok = true; for (let yy = y - 1; yy <= y + h && ok; yy++) for (let xx = x - 1; xx <= x + w && ok; xx++) { if (!m.inb(xx, yy)) { ok = false; break; } const g = m.g(xx, yy); if (g === road || m.flags[m.i(xx, yy)] & 4 || m.o(xx, yy) || RV.GROUNDS[g].block) ok = false; }
    if (!ok) continue; const b = building(m, x, y, w, h, wall, floor, y > cy ? 'n' : 's'); m.setO(b.x0 + 1, b.y0 + 1, O().bed);
    const [ddx, ddy] = b.door; carvePath(m, r, ddx, ddy + (y > cy ? -1 : 1), cx, ddy + (y > cy ? -1 : 1) > cy ? cy + 1 : cy - 1, road, 1);
  }
  // decoração externa
  for (let y = 3; y < m.h - 3; y++) for (let x = 3; x < eastLimit - 1; x++) { if (!m.walkable(x, y) || m.o(x, y) || m.g(x, y) === road || m.flags[m.i(x, y)] & 4) continue; if (r() < 0.05) { const k = def.deco[Math.floor(r() * def.deco.length)]; m.setO(x, y, O()[k]); } }
  // cais
  if (isCoastE) { fillRect(m, eastLimit, cy - 1, m.w - 3, cy + 1, G().wood, 0); fillRect(m, m.w - 5, cy - 7, m.w - 3, cy + 7, G().wood, 0); m.npcSpots.push({ tag: 'dock', x: eastLimit + 2, y: cy - 1 }); m._boats = [[m.w - 3, cy - 6], [m.w - 3, cy], [m.w - 3, cy + 6]]; }
  m.npcSpots.push({ tag: 'plaza', x: cx + 3, y: cy - 2 });
  m._townCenter = [cx, cy];
  m.signs[`${cx - 4},${cy + 3}`] = `${def.name}. Templo a noroeste, depósito a nordeste, lojas ao sul.`; m.setO(cx - 4, cy + 3, O().sign);
}

function genArena(m, r, def) {
  fillRect(m, 0, 0, m.w - 1, m.h - 1, G().sand, O().w_stone);
  fillRect(m, 3, 3, m.w - 4, m.h - 10, G().sand, 0);
  fillRect(m, (m.w >> 1) - 3, m.h - 9, (m.w >> 1) + 3, m.h - 4, G().stone, 0);
  for (let x = 3; x < m.w - 3; x++) m.setO(x, m.h - 10, (x >= (m.w >> 1) - 1 && x <= (m.w >> 1) + 1) ? 0 : O().w_stone);
  for (let y = m.h - 9; y <= m.h - 4; y++) for (let x = (m.w >> 1) - 3; x <= (m.w >> 1) + 3; x++) m.flags[m.i(x, y)] |= 1;
  for (let k = 0; k < 10; k++) { const p = randomWalkable(m, r, (x, y) => y < m.h - 12 && y > 5); if (p) m.setO(p[0], p[1], O().column); }
  [[4, 4], [m.w - 5, 4], [4, m.h - 12], [m.w - 5, m.h - 12]].forEach(([x, y]) => m.setO(x, y, O().brazier));
  m.temple = [m.w >> 1, m.h - 6]; m._fixedExit = { portal: [m.w >> 1, m.h - 5] };
}

// arena dos eventos (Fenda e Pacto): salão aberto, colunas nas beiras e entrada protegida embaixo
function genEvento(m, r, def) {
  const base = G()[def.base], wall = O()[def.wall], cx = m.w >> 1;
  fillRect(m, 0, 0, m.w - 1, m.h - 1, base, wall);
  fillRect(m, 3, 3, m.w - 4, m.h - 4, base, 0);
  const deco = def.deco.map((k) => O()[k]);
  for (let x = 6; x < m.w - 6; x += 5) { m.setO(x, 4, deco[x % 2]); if (Math.abs(x - cx) > 4) m.setO(x, m.h - 5, deco[(x + 1) % 2]); }
  for (let y = 9; y < m.h - 8; y += 5) { m.setO(4, y, deco[y % 2]); m.setO(m.w - 5, y, deco[(y + 1) % 2]); }
  for (const [x, y] of [[4, 4], [m.w - 5, 4], [4, m.h - 5], [m.w - 5, m.h - 5], [cx - 6, 12], [cx + 6, 12], [cx - 6, 21], [cx + 6, 21]]) m.setO(x, y, O().brazier);
  m.temple = [cx, m.h - 6]; m.spots = [[cx, 8], [10, 10], [m.w - 11, 10], [10, 20], [m.w - 11, 20], [cx, 17]];
  if (def.kind === 'pacto') { const cantos = [[9, 10], [m.w - 10, 10], [9, 23], [m.w - 10, 23]]; m.selos = def.prova === 'chamas' || def.prova === 'runas' ? cantos : def.prova === 'altar' ? [[cx, 16]] : def.prova ? [] : [[9, 16], [m.w - 10, 16]]; for (const [x, y] of m.selos) { fillRect(m, x - 1, y - 1, x + 1, y + 1, G().moon, 0); m.lights.push([x, y, 4, '#ffe9a0']); } }
  for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) { const ob = m.o(x, y); if (ob && RV.OBJECTS[ob].light) m.lights.push([x, y, RV.OBJECTS[ob].light, RV.OBJECTS[ob].lc]); }
  return m;
}

function genThrone(m, r, def) {
  fillRect(m, 0, 0, m.w - 1, m.h - 1, G().void, O().w_obsidian);
  fillRect(m, 6, 4, m.w - 7, m.h - 5, G().void, 0);
  fillRect(m, (m.w >> 1) - 2, 4, (m.w >> 1) + 2, m.h - 5, G().darkstone, 0);
  for (let y = 8; y < m.h - 8; y += 4) { m.setO(9, y, O().column); m.setO(m.w - 10, y, O().column); m.setO(12, y + 2, O().brazier); m.setO(m.w - 13, y + 2, O().brazier); }
  fillRect(m, 8, 5, m.w - 9, 12, G().lava, null); fillRect(m, 11, 6, m.w - 12, 12, G().void, 0);
  m._fixedExit = { portal: [m.w >> 1, m.h - 6] }; m._bossSpot = [m.w >> 1, 8];
}

function genHut(m, r, tag) {
  const p = randomWalkable(m, r, (x, y) => x > 8 && y > 8 && x < m.w - 14 && y < m.h - 14) || [10, 10];
  const b = building(m, p[0], p[1], 7, 6, 'w_wood', 'wood', 's'); m.setO(b.x0 + 1, b.y0 + 1, O().bed);
  for (let y = b.y0 + 1; y < b.y0 + b.h - 1; y++) for (let x = b.x0 + 1; x < b.x0 + b.w - 1; x++) m.flags[m.i(x, y)] |= 1;
  m.npcSpots.push({ tag, x: b.cx, y: b.cy }); return b;
}

// -------------------------------------------------------------- gerador principal
RV.generateMap = function (idx) {
  if (RV.garanteMapa) RV.garanteMapa(idx); if (RV.MAPS[idx] && RV.MAPS[idx].abyss && RV.abismoAte) RV.abismoAte(RV.MAPS[idx].abyss);
  const def = RV.MAPS[idx], m = new GameMap(def, idx), r = rng(hashStr(def.id + ':runavar'));
  if (def.evento) return genEvento(m, r, def);
  if (def.segredo) return genSegredo(m, r, def);
  const links = [];
  RV.LINKS.forEach(([a, as, b, bs]) => { if (a === def.id) links.push({ side: as, to: b, toSide: bs }); if (b === def.id) links.push({ side: bs, to: a, toSide: as }); });
  if (def.kind === 'outdoor') genOutdoor(m, r, def, links);
  else if (def.kind === 'cave') genCave(m, r, def);
  else if (def.kind === 'dungeon') genDungeon(m, r, def);
  else if (def.bairro) genBairro(m, r, def);
  else if (def.kind === 'town') genTown(m, r, def, links);
  else if (def.kind === 'arena') genArena(m, r, def);
  else if (def.kind === 'throne') genThrone(m, r, def);
  (def.npcs || []).forEach(([npc, tag]) => { if (tag === 'hut') genHut(m, r, 'hut'); if (tag === 'center') m.npcSpots.push({ tag: 'center', x: m.w >> 1, y: (m.h >> 1) - 2 }); });

  // saídas
  const placed = [];
  let boatI = 0;
  links.forEach((l) => {
    let pos;
    if (EDGE[l.side]) {
      if (def.kind === 'town') { const [cx, cy] = m._townCenter; const p = { n: [cx, 1], s: [cx, m.h - 2], w: [1, cy], e: [m.w - 2, cy] }[l.side]; pos = placeEdgeExit(m, r, l.side, p); }
      else if (def.kind === 'cave' || def.kind === 'dungeon') pos = placeInteriorExit(m, r, 'up', placed);
      else pos = placeEdgeExit(m, r, l.side, RV.bordaPos && RV.bordaPos(def.id, l.side)); // 2.0: posição fixa por região, para as bordas se encaixarem
      if (def.kind === 'cave' || def.kind === 'dungeon') m.setO(pos[0], pos[1], O().pathway);
    } else if (l.side.startsWith('boat') && m._boats) { pos = m._boats[boatI++]; m.setO(pos[0], pos[1], O().boat); }
    else if (m._fixedExit && m._fixedExit[l.side.replace(/\d$/, '')] && !placed.some((p) => p[0] === m._fixedExit.portal[0])) { pos = m._fixedExit[l.side.replace(/\d$/, '')]; m.setO(pos[0], pos[1], O()[exitObj(l.side)]); }
    else if (def.kind === 'town') {
      const [cx, cy] = m._townCenter; const spots = { down: [cx - 4, cy - 3], portal: [cx + 4, cy + 3], portal2: [cx + 4, cy - 3], boat: [cx + 4, cy + 3] };
      pos = spots[l.side] || [cx - 4, cy + 2]; m.setO(pos[0], pos[1], O()[exitObj(l.side)]);
    } else if (def.kind === 'dungeon' && m._rooms) {
      const rm = m._rooms[placed.length === 0 ? 0 : m._rooms.length - 1 - placed.length]; pos = [rm.cx, rm.cy]; m.setO(pos[0], pos[1], O()[exitObj(l.side)]);
    } else if (l.side === 'sealed') { pos = [m.w >> 1, m.h >> 1]; fillRect(m, pos[0] - 2, pos[1] - 2, pos[0] + 2, pos[1] + 2, G().darkstone, 0); m.setO(pos[0], pos[1], O().sealed_portal); }
    else pos = placeInteriorExit(m, r, l.side, placed);
    placed.push(pos);
    m.exits.push({ x: pos[0], y: pos[1], side: l.side, to: RV.MAP_INDEX[l.to], toSide: l.toSide, toName: RV.MAPS[RV.MAP_INDEX[l.to]].name, sealed: l.side === 'sealed' });
  });
  // conecta todas as saídas ao centro (caminhos e pontes)
  const center = m._townCenter || (m._rooms ? [m._rooms[0].cx, m._rooms[0].cy] : null) || [m.w >> 1, m.h >> 1];
  let [ccx, ccy] = center;
  if (!m.walkable(ccx, ccy) && def.kind !== 'town') { const p = randomWalkable(m, r); if (p) [ccx, ccy] = p; }
  const pathG = def.kind === 'outdoor' ? (def.ruins ? G().road : (def.base === 'snow' ? null : (def.base === 'sand' || def.base === 'swamp' ? null : G().dirt))) : null;
  if (def.kind !== 'town' && def.kind !== 'arena' && def.kind !== 'throne') m.exits.forEach((e) => carvePath(m, r, e.x, e.y, ccx, ccy, pathG, def.kind === 'outdoor' ? 2 : 2));
  if (def.kind === 'outdoor') m.npcSpots.forEach((s) => carvePath(m, r, s.x, s.y + 3, ccx, ccy, pathG, 1));
  // placas
  m.exits.forEach((e) => { if (e.side.length === 1) { const sx = e.x + (e.side === 'w' ? 1 : e.side === 'e' ? -1 : 2), sy = e.y + (e.side === 'n' ? 1 : e.side === 's' ? -1 : 2); if (m.inb(sx, sy) && m.walkable(sx, sy) && !m.o(sx, sy) && !m.exitAt(sx, sy)) { m.setO(sx, sy, O().sign); m.signs[`${sx},${sy}`] = `Para: ${e.toName}`; } } });
  // templo fora de cidades: ponto de reaparecimento = primeira saída
  if (!m.temple) { const e = m.exits[0]; m.temple = arrivalTile(m, e.x, e.y); }
  // alcance a partir da primeira saída
  const e0 = m.exits[0]; const dist = bfs(m, e0.x, e0.y);
  m.exits.forEach((e) => { if (dist[m.i(e.x, e.y)] < 0) carvePath(m, r, e.x, e.y, e0.x, e0.y, null, 1); });
  const dist2 = bfs(m, e0.x, e0.y); m._dist = dist2;
  // NPCs
  const used = {};
  (def.npcs || []).forEach(([npc, tag]) => { const s = m.npcSpots.find((sp) => sp.tag === tag && !used[`${sp.x},${sp.y}`]) || m.npcSpots.find((sp) => sp.tag === tag) || { x: m.temple[0] + 1, y: m.temple[1] };
    used[`${s.x},${s.y}`] = 1; let [x, y] = [s.x, s.y]; if (m.o(x, y)) m.setO(x, y, 0); m.npcs = m.npcs || []; m.npcs.push({ key: npc, x, y }); });
  // baú de recompensa em masmorras
  if (def.kind === 'cave' || def.kind === 'dungeon') {
    let best = null, bd = 0; for (let t = 0; t < 600; t++) { const p = randomWalkable(m, r); if (!p) break; const d = dist2[m.i(p[0], p[1])]; if (d > bd && !m.exitAt(p[0], p[1])) { bd = d; best = p; } }
    if (best) { m.setO(best[0], best[1], O().chest); m.chests.push({ x: best[0], y: best[1] }); }
  }
  // spawns de monstros
  const far = (x, y, d) => m.exits.every((e) => Math.abs(e.x - x) + Math.abs(e.y - y) > d) && Math.abs(m.temple[0] - x) + Math.abs(m.temple[1] - y) > d;
  (def.mons || []).forEach(([mk, count]) => {
    const md = RV.MONSTERS[mk];
    if (md.boss) {
      let best = m._bossSpot || null, bd = 0;
      if (!best) for (let t = 0; t < 800; t++) { const p = randomWalkable(m, r); if (!p) break; const d = dist2[m.i(p[0], p[1])]; if (d > bd && !m.isPZ(p[0], p[1])) { bd = d; best = p; } }
      if (best) m.spawns.push({ m: mk, x: best[0], y: best[1], boss: 1 });
      return;
    }
    const n = Math.round(count * (def.pvp === 'safe' ? 1.3 : RV.SPAWN_MULT || 1)); // mais monstros para caçar
    // spots de caça (como no Tibia): grupos de 6 a 8 monstros nascendo juntos no mesmo lugar
    const ok = (x, y) => m.walkable(x, y) && dist2[m.i(x, y)] > 0 && !m.isPZ(x, y) && far(x, y, 6) && !(m.flags[m.i(x, y)] & 4);
    let left = n;
    while (left > 0) {
      const size = Math.min(left, left <= 9 ? left : 6 + Math.floor(r() * 3));
      const c = randomWalkable(m, r, (x, y) => ok(x, y) && (m._spots || []).every(([sx, sy]) => Math.abs(sx - x) + Math.abs(sy - y) > 9)) || randomWalkable(m, r, ok); if (!c) break;
      (m._spots = m._spots || []).push(c); m.spots = m._spots;
      let placed = 0; for (let t = 0; t < 120 && placed < size; t++) { const x = c[0] + Math.round((r() - 0.5) * 8), y = c[1] + Math.round((r() - 0.5) * 8); if (m.inb(x, y) && ok(x, y) && !m.spawns.some((s) => s.x === x && s.y === y)) { m.spawns.push({ m: mk, x, y, spot: m._spots.length - 1 }); placed++; } }
      left -= Math.max(1, placed);
    }
  });
  // bigorna da forja nas cidades, perto da praça (posição fixa, não muda o resto do mapa)
  if (def.kind === 'town' && m._townCenter) { const [cx, cy] = m._townCenter; const npcAt = (x, y) => (m.npcs || []).some((n) => n.x === x && n.y === y);
    for (const [dx, dy] of [[6, -2], [6, -1], [-6, -2], [-6, 2], [5, 2], [-5, -2], [0, 4], [2, 4], [-2, 4]]) { const x = cx + dx, y = cy + dy; if (m.inb(x, y) && m.walkable(x, y) && !m.o(x, y) && !m.exitAt(x, y) && !npcAt(x, y) && [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([a, b]) => m.walkable(x + a, y + b)).length >= 3) { m.setO(x, y, O().anvil); m.anvil = [x, y]; break; } } }
  if (RV.SOFT_WATER !== false) softenWater(m);
  if (def.kind === 'town') enfeitaCidade(m, def);
  { const s = (RV.SEGREDOS || []).find((q) => q.segredo.regiao === def.id); if (s) escondeSegredo(m, s, dist2); }
  // zona segura no mapa inteiro, se for o caso
  if (def.pvp === 'safe') for (let i = 0; i < m.flags.length; i++) m.flags[i] |= 2;
  // fontes de luz
  for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) { const ob = m.o(x, y); if (ob && RV.OBJECTS[ob].light) m.lights.push([x, y, RV.OBJECTS[ob].light, RV.OBJECTS[ob].lc]); const gd = RV.GROUNDS[m.g(x, y)]; if (gd.k === 'lava' && (x + y) % 3 === 0) m.lights.push([x, y, 2, '#ff6020']); }
  delete m._dist;
  return m;
};

// Margens orgânicas: no fim da geração (saídas, NPCs, baús e monstros já no lugar), algumas casas de água
// rasa da beira viram terra: os cantos de lagos e rios (água com terra em dois lados vizinhos e na diagonal)
// e pequenas pontas sorteadas nas beiras retas. Só água vira terra, nunca o contrário: nenhum caminho fecha.
// Ficam de fora: casas perto de barcos, saídas e pontes (madeira), com objeto, junto a água funda e nas bordas.
const SOFT_LAND = ['sand', 'dirt', 'grass', 'swamp', 'mud', 'jungle', 'snow', 'ash'];
function softenWater(m) {
  const Gd = RV.GROUNDS, W = G().water, DW = G().deepwater, land = new Set(SOFT_LAND.map((k) => G()[k]).filter((v) => v !== undefined));
  const near = (x, y, d, test) => { for (let j = -d; j <= d; j++) for (let i = -d; i <= d; i++) if (m.inb(x + i, y + j) && test(x + i, y + j)) return true; return false; };
  const h = (x, y) => { let v = Math.imul(x + 1, 0x27d4eb2d) ^ Math.imul(y + 7, 0x165667b1) ^ Math.imul(m.idx + 3, 0x9e3779b1); v = Math.imul(v ^ v >>> 15, 0x85ebca6b); return (v ^ v >>> 13) >>> 0; };
  const nearPort = (x, y) => near(x, y, 2, (a, b) => m.exitAt(a, b) || (m.o(a, b) && RV.OBJECTS[m.o(a, b)].k === 'boat') || Gd[m.g(a, b)].k === 'wood');
  // uma passada: casas `from` na beira de `outside` viram o vizinho (cantos sempre; pontas nas beiras retas por sorteio)
  const pass = (from, outside, extraKeep, salt) => {
    const snap = m.ground.slice(), at = (x, y) => snap[m.i(x, y)], changes = [];
    for (let y = 1; y < m.h - 1; y++) for (let x = 1; x < m.w - 1; x++) {
      if (at(x, y) !== from || m.o(x, y) || nearPort(x, y) || extraKeep(x, y)) continue;
      const n = at(x, y - 1), s = at(x, y + 1), w = at(x - 1, y), e = at(x + 1, y);
      let pick = null;
      for (const [a, b, d, oa, ob] of [[n, w, at(x - 1, y - 1), s, e], [n, e, at(x + 1, y - 1), s, w], [s, w, at(x - 1, y + 1), n, e], [s, e, at(x + 1, y + 1), n, w]])
        if (outside.has(a) && outside.has(b) && outside.has(d) && oa === from && ob === from) { pick = a; break; }
      if (pick === null && (h(x + salt, y) % 100) < 16) {
        const sides = [[n, s, w, e], [s, n, w, e], [w, e, n, s], [e, w, n, s]].filter(([l, o, a2, b2]) => outside.has(l) && o === from && a2 === from && b2 === from);
        if (sides.length === 1) pick = sides[0][0];
      }
      if (pick !== null) changes.push([x, y, pick]);
    }
    for (const [x, y, g] of changes) m.ground[m.i(x, y)] = g;
    return changes.length;
  };
  // água rasa → terra (não encosta em água funda, para a funda nunca tocar a terra)
  let n = pass(W, land, (x, y) => near(x, y, 1, (a, b) => m.g(a, b) === DW), 0);
  // água funda → rasa (as duas bloqueiam a passagem; só muda o desenho)
  if (DW !== undefined) n += pass(DW, new Set([W]), () => false, 977);
  m._softened = n;
}

function arrivalTile(m, x, y) {
  const dirs = [[0, 1], [0, -1], [1, 0], [-1, 0], [1, 1], [-1, 1], [1, -1], [-1, -1], [0, 2], [2, 0], [-2, 0], [0, -2]];
  for (const [dx, dy] of dirs) { const nx = x + dx, ny = y + dy; if (nx < 1 || ny < 1 || nx >= m.w - 1 || ny >= m.h - 1) continue; if (m.walkable(nx, ny) && !m.exitAt(nx, ny)) return [nx, ny]; }
  return [x, y];
}
RV.arrivalTile = arrivalTile; RV.predio = building;

RV.generateWorld = function () { return RV.MAPS.map((_, i) => RV.generateMap(i)); };
})();
