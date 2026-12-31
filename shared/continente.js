// RUNAVAR — mundo contínuo e andares (2.0)
// ------------------------------------------------------------------------------------------------
// As regiões ligadas pela borda (n, s, e, w) se encaixam: as 4 últimas fileiras de uma são as 4 primeiras da outra.
// Quem pisa na penúltima fileira passa para a outra região exatamente na mesma casa do mundo, sem troca de tela.
//   x na outra = x + ox,  y na outra = y + oy
// Andar de cima (def.sobre = região de baixo): mesmo tamanho e mesmas coordenadas da região de baixo; onde não há piso é céu.
(function () {
const RV = (globalThis.RV = globalThis.RV || {});
const LADO = { n: 1, s: 1, e: 1, w: 1 }, OPOSTO = { n: 's', s: 'n', e: 'w', w: 'e' }, ABERTO = (d) => d && (d.kind === 'outdoor' || d.kind === 'town'), def = (id) => RV.MAPS[RV.MAP_INDEX[id]];
const hash = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; };
const h2 = (a, b, c) => { let h = Math.imul(a | 0, 0x27d4eb2d) ^ Math.imul(b | 0, 0x165667b1) ^ Math.imul(c | 0, 0x9e3779b9); h = Math.imul(h ^ h >>> 15, 0x85ebca6b); h = Math.imul(h ^ h >>> 13, 0xc2b2ae35); return (h ^ h >>> 16) >>> 0; };
// passagens escolhidas à mão para uma região não cair em cima da outra no mapa do mundo
const FIXO = { 'bosque_sussurrante:s': 24, 'campos_aurora:e': 38, 'campos_aurora:s': 26, 'pantano_morvena:n': 36, 'costa_naufragios:n': 18, 'ermos_cinza:s': 22 }, own = (o, k) => (Object.hasOwn(o, k) ? o[k] : undefined);
// lugar da passagem na borda: nas cidades, no meio; nas regiões, sorteado pelo nome (os dois lados da conta chegam ao mesmo número)
RV.bordaPos = function (id, lado) {
  const d = def(id), n = lado === 'n' || lado === 's', L = n ? d.w : d.h, c = (L >> 1) + (d.kind === 'town' ? 0 : (hash(id + lado) % 21) - 10), fixo = own(FIXO, id + ':' + lado);
  return n ? [fixo || c, lado === 'n' ? 1 : d.h - 2] : [lado === 'w' ? 1 : d.w - 2, fixo || c];
};
const guarda = {};
RV.costurasDe = function (id) {
  if (guarda[id]) return guarda[id]; const l = [], A = def(id); if (ABERTO(A)) for (const [a, as, b, bs] of RV.LINKS) for (const [x, xs, y, ys] of [[a, as, b, bs], [b, bs, a, as]]) {
    if (x !== id || !LADO[xs] || OPOSTO[xs] !== ys || !ABERTO(def(y))) continue; const B = def(y), p = RV.bordaPos(x, xs), q = RV.bordaPos(y, ys), v = xs === 'n' || xs === 's';
    l.push({ lado: xs, to: RV.MAP_INDEX[y], id: y, w: B.w, h: B.h, meio: v ? p[0] : p[1], ox: v ? q[0] - p[0] : xs === 'w' ? B.w - 4 : 4 - A.w, oy: v ? (xs === 'n' ? B.h - 4 : 4 - A.h) : q[1] - p[1], chave: [x, y].sort().join('|') }); }
  return (guarda[id] = l);
};
// posição de cada região no mundo, a partir de uma delas: Map índice → { x, y } (canto de cima, à esquerda)
RV.continenteDe = function (idx) {
  const d0 = RV.MAPS[idx], base = d0 && d0.sobre ? RV.MAP_INDEX[d0.sobre] : idx, ids = [base], pos = new Map([[base, { x: 0, y: 0 }]]);
  while (ids.length) { const i = ids.shift(), p = pos.get(i); for (const c of RV.costurasDe(RV.MAPS[i].id)) if (!pos.has(c.to)) { pos.set(c.to, { x: p.x - c.ox, y: p.y - c.oy }); ids.push(c.to); } } return pos;
};

// ---------------------------------------------------------------- andares de cima
const arvore = (d) => (d.deco || []).filter((k) => RV.OBJECTS[RV.O[k]] && RV.OBJECTS[RV.O[k]].big && RV.OBJECTS[RV.O[k]].nat);
// as quatro fileiras em comum são refeitas do mesmo jeito nos dois lados: uma linha de mata com a estrada aberta no meio
function costura(m) {
  const cs = RV.costurasDe(m.id); if (!cs.length) return; m.costuras = cs; const G = RV.G, O = RV.O;
  for (const c of cs) {
    const v = c.lado === 'n' || c.lado === 's', L = v ? m.w : m.h, fim = c.lado === 's' || c.lado === 'e', prof = v ? m.h : m.w, B = RV.MAPS[c.to], s = hash(c.chave), pri = c.chave.split('|')[0] === m.id, desl = v ? c.ox : c.oy, LB = v ? c.w : c.h;
    for (let t = 0; t < L; t++) { const tb = t + desl; if (tb < 0 || tb >= LB) continue; const chaveT = pri ? t : tb;
      for (let k = 0; k < 4; k++) { // k: 0 e 1 do lado da outra região, 2 e 3 do lado desta
        const f = fim ? prof - 1 - k : k, x = v ? t : f, y = v ? f : t, deles = k < 2, D = deles ? B : m.def, r = h2(s, chaveT, pri ? k : 3 - k), dist = Math.abs(t - c.meio), muro = (id) => id === 'cidadela_pedra';
        m.setO(x, y, 0); m.setG(x, y, dist <= 1 ? (m.def.kind === 'town' || B.kind === 'town' ? G.road : G.dirt) : G[D.base] || G.grass); if (dist <= 2) continue;
        if ((muro(m.id) && k === 2) || (muro(c.id) && k === 1)) { m.setO(x, y, O.w_obsidian); continue; }
        const a = arvore(D), q = r % 100; if (q < (k === 1 || k === 2 ? 62 : 34)) m.setO(x, y, O[a.length ? a[(r >>> 8) % a.length] : 'boulder']); else if (q < 74) { const e = (D.deco || []).filter((n) => { const o = RV.OBJECTS[O[n]]; return o && !o.big && !o.w && !o.light && (!o.b || o.nat); }); if (e.length) m.setO(x, y, O[e[(r >>> 8) % e.length]]); }
      } }
  }
  // a estrada velha podia correr pela borda: abre caminho reto de cada passagem até o maior trecho andável
  const comp = new Int32Array(m.w * m.h), tam = [0]; for (let i = 0; i < comp.length; i++) { if (comp[i] || !m.walkable(i % m.w, (i / m.w) | 0)) continue; const n = tam.length, f = [i]; comp[i] = n; let q = 0; while (f.length) { const j = f.pop(), x = j % m.w, y = (j / m.w) | 0; q++; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (m.walkable(x + a, y + b) && !comp[j + a + b * m.w]) { comp[j + a + b * m.w] = n; f.push(j + a + b * m.w); } } tam.push(q); }
  const maior = tam.indexOf(Math.max(...tam));
  for (const e of m.exits) { const d = { w: [1, 0], e: [-1, 0], n: [0, 1], s: [0, -1] }[e.side]; if (!d) continue; for (let k = 0, x = e.x, y = e.y; k < 30 && comp[m.i(x, y)] !== maior; k++, x += d[0], y += d[1]) for (const l of [0, 1]) { const a = x + d[1] * l, b = y + d[0] * l, ob = RV.OBJECTS[m.o(a, b)]; if (ob && (ob.exit || ob.use || ob.w)) continue; if (ob && ob.b) m.setO(a, b, 0); if (RV.GROUNDS[m.g(a, b)].block) m.setG(a, b, G.wood); } }
  if (m.temple && (m.exitAt(...m.temple) || !m.walkable(...m.temple))) m.temple = RV.arrivalTile(m, m.exits[0].x, m.exits[0].y);
  // o que ficou em cima da mata nova sai do lugar
  m.spawns = m.spawns.filter((q) => { for (let r = 0; r < 9; r++) for (let b = -r; b <= r; b++) for (let a = -r; a <= r; a++) if (Math.max(Math.abs(a), Math.abs(b)) === r && m.walkable(q.x + a, q.y + b) && !m.exitAt(q.x + a, q.y + b)) { q.x += a; q.y += b; return true; } return false; });
  for (const k in m.signs) { const [x, y] = k.split(',').map(Number); if (RV.OBJECTS[m.o(x, y)]?.k !== 'sign') { delete m.signs[k]; } }
  for (const e of m.exits) if (LADO[e.side]) { const v = e.side === 'n' || e.side === 's', x = v ? e.x + 2 : e.x + (e.side === 'w' ? 2 : -2), y = v ? e.y + (e.side === 'n' ? 2 : -2) : e.y + 2; if (m.costuras.some((c) => c.lado === e.side) && m.inb(x, y)) { m.setO(x, y, RV.O.sign); m.signs[x + ',' + y] = `Para: ${e.toName}`; } }
}
const GM = RV.GameMap.prototype, saidaAntes = GM.exitAt;
GM.exitAt = function (x, y) {
  const e = saidaAntes.call(this, x, y); if (e || !this.costuras || (x !== 1 && y !== 1 && x !== this.w - 2 && y !== this.h - 2)) return e;
  for (const c of this.costuras) { if (c.lado === 'w' ? x !== 1 : c.lado === 'e' ? x !== this.w - 2 : c.lado === 'n' ? y !== 1 : y !== this.h - 2) continue; const a = x + c.ox, b = y + c.oy; if (a < 1 || b < 1 || a >= c.w - 1 || b >= c.h - 1) continue; return { x, y, side: c.lado, to: c.to, toSide: OPOSTO[c.lado], toName: RV.MAPS[c.to].name, faixa: 1 }; }
  return undefined;
};
RV.costuraEm = (m, ex) => (m.costuras && LADO[ex.side] && m.costuras.find((c) => c.lado === ex.side && c.to === ex.to)) || null;

// lugar das escadas para cima, dentro dos prédios: canto livre do cômodo, longe da porta
function escadas(m) {
  const and = (RV.ANDARES || []).filter((d) => d.sobre === m.id && d.z === 1).map((d) => [d, RV.MAP_INDEX[d.id]]); if (!and.length) return; const O = RV.O; m.altos = [];
  const livre = (x, y) => m.walkable(x, y) && !m.o(x, y) && !m.exitAt(x, y) && !(m.npcs || []).some((n) => n.x === x && n.y === y);
  for (const [d, i] of and) {
    if (d.torre) { const b = torreEm(m); if (b) { b.torre = 1; m.altos.push({ to: i, b, x: b.x0 + 1, y: b.y0 + 1 }); } }
    else for (const b of m.buildings || []) { if (b.torre) continue; const c = []; for (let y = b.y0 + 1; y < b.y0 + b.h - 2; y++) for (let x = b.x0 + 1; x < b.x0 + b.w - 1; x++) if (livre(x, y)) c.push([x, y, Math.abs(x - b.door[0]) + Math.abs(y - b.door[1]) + (x === b.x0 + 1 || x === b.x0 + b.w - 2 ? 3 : 0)]); c.sort((p, q) => q[2] - p[2] || p[0] - q[0]);
      const p = c.find(([x, y]) => [[0, 1], [1, 0], [-1, 0], [0, -1]].some(([a, e]) => livre(x + a, y + e))); if (p) m.altos.push({ to: i, b, x: p[0], y: p[1] }); }
  }
  for (const a of m.altos) { m.setO(a.x, a.y, O.ladder); m.exits.push({ x: a.x, y: a.y, side: 'sobe', to: a.to, toSide: 'desce', toName: RV.MAPS[a.to].name, alto: 1 }); }
}
// torre de vigia: 6x6 num descampado longe das passagens
function torreEm(m) {
  const r = RV.rng(hash(m.id + ':torre')); let best = null, bd = -1;
  for (let t = 0; t < 900; t++) { const x = 7 + Math.floor(r() * (m.w - 20)), y = 7 + Math.floor(r() * (m.h - 20)); const d = Math.min(...m.exits.map((e) => Math.abs(e.x - x) + Math.abs(e.y - y))) - Math.abs(x + 3 - m.w / 2) - Math.abs(y + 3 - m.h / 2); if (best && d <= bd) continue; let ok = true, ag = 0; // só confere o terreno de quem já ganha na distância
    for (let b = -1; b <= 7 && ok && !ag; b++) for (let a = -1; a <= 6 && ok; a++) { const ob = RV.OBJECTS[m.o(x + a, y + b)]; if (RV.GROUNDS[m.g(x + a, y + b)].block) ag++; ok = !m.exitAt(x + a, y + b) && !(m.flags[m.i(x + a, y + b)] & 5) && !(ob && (ob.w || ob.exit || ob.use || ob.light)); }
    if (!ok || ag || (m.segredo && Math.abs(m.segredo.x - x - 3) < 7 && Math.abs(m.segredo.y - y - 3) < 7) || (m.npcs || []).some((n) => Math.abs(n.x - x - 3) < 7 && Math.abs(n.y - y - 3) < 7) || !m._alcanca(x + 3, y + 7)) continue;
    bd = d; best = [x, y]; }
  if (!best) return null; const [x, y] = best, O = RV.O, b = RV.predio(m, x, y, 6, 6, 'w_stone', 'stone', 's'); for (let a = -1; a <= 6; a++) for (let c = -1; c <= 7; c++) if ((a < 0 || a > 5 || c < 0 || c > 5) && m.o(x + a, y + c)) m.setO(x + a, y + c, 0);
  m.setO(x + 4, y + 1, O.torch); m.spawns = m.spawns.filter((s) => s.x < x || s.y < y || s.x > x + 5 || s.y > y + 5); return b;
}
function andar(m, d) {
  if (!planta[d.sobre]) RV.generateMap(RV.MAP_INDEX[d.sobre]); const B = planta[d.sobre], G = RV.G, O = RV.O, base = B.idx; m.sobre = base; m.ground.fill(G.ceu); m.altos = []; m.spawns = []; m.npcs = [];
  const sai = (x, y, to, side, ts, ob) => { m.setO(x, y, O[ob]); m.exits.push({ x, y, side, to, toSide: ts, toName: RV.MAPS[to].name, alto: 1 }); }, idx = m.idx, acima = RV.MAPS.findIndex((q) => q.sobre === d.sobre && q.torre && d.torre && q.z === d.z + 1), abaixo = d.z === 1 ? base : RV.MAPS.findIndex((q) => q.sobre === d.sobre && q.torre && q.z === d.z - 1);
  if (d.torre) { const a = B.altos.find((q) => q.b.torre); if (!a) return; const b = a.b; m.temple = [b.x0 + 2, b.y0 + 2]; m.torre = b;
    if (acima >= 0) { for (let y = b.y0; y < b.y0 + b.h; y++) for (let x = b.x0; x < b.x0 + b.w; x++) { m.setG(x, y, G.wood); if (x === b.x0 || y === b.y0 || x === b.x0 + b.w - 1 || y === b.y0 + b.h - 1) m.setO(x, y, O.w_stone); }
      sai(a.x, a.y, abaixo, 'desce', 'sobe', 'stairs_down'); sai(b.x0 + b.w - 2, b.y0 + b.h - 2, acima, 'sobe', 'desce', 'ladder'); m.setO(b.x0 + 4, b.y0 + 1, O.torch); m.setO(b.x0 + 1, b.y0 + 4, O.barrel); }
    else { for (let y = b.y0; y < b.y0 + b.h; y++) for (let x = b.x0; x < b.x0 + b.w; x++) { m.setG(x, y, G.stone); if (x === b.x0 || y === b.y0 || x === b.x0 + b.w - 1 || y === b.y0 + b.h - 1) m.setO(x, y, O.ameia); }
      sai(b.x0 + b.w - 2, b.y0 + b.h - 2, abaixo, 'desce', 'sobe', 'stairs_down'); m.setO(b.x0 + 1, b.y0 + 1, O.chest); m.chests.push({ x: b.x0 + 1, y: b.y0 + 1 }); m.setO(b.x0 + 4, b.y0 + 1, O.brazier); m.mirante = 1; }
  } else {
    for (const a of B.altos) { const b = a.b; if (a.to !== idx) continue; const y0 = b.lado === 'n' ? b.y0 + 1 : b.y0; for (let y = y0; y <= b.y0 + b.h - 2; y++) for (let x = b.x0; x < b.x0 + b.w; x++) m.setG(x, y, G.telha); }
    for (const a of B.altos) if (a.to === idx) sai(a.x, a.y, base, 'desce', 'sobe', 'stairs_down');
    pontes(m, B); const lon = B.altos.filter((a) => a.to === idx), c = [B.w >> 1, B.h >> 1], q = lon.slice().sort((p, s) => Math.hypot(s.b.cx - c[0], s.b.cy - c[1]) - Math.hypot(p.b.cx - c[0], p.b.cy - c[1]))[0];
    if (q) { for (const [x, y] of [[q.b.x0 + 1, q.b.y0 + 1], [q.b.x0 + q.b.w - 2, q.b.y0 + 1], [q.b.x0 + 1, q.b.y0 + q.b.h - 3]]) if (!m.o(x, y) && m.walkable(x, y) && Math.max(Math.abs(x - q.x), Math.abs(y - q.y)) > 1) { m.setO(x, y, O.chest); m.chests.push({ x, y }); break; } m.temple = [lon[0].x, lon[0].y]; }
  }
  for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) { const ob = m.o(x, y); if (ob && RV.OBJECTS[ob].light) m.lights.push([x, y, RV.OBJECTS[ob].light, RV.OBJECTS[ob].lc]); if (B.isPZ(x, y)) m.flags[m.i(x, y)] |= 1; }
  if (!m.temple) m.temple = B.temple; if (d.pvp === 'safe') for (let i = 0; i < m.flags.length; i++) m.flags[i] |= 2;
}
// pranchas de um telhado ao outro, por cima da rua
function pontes(m, B) {
  const l = B.altos.filter((a) => a.to === m.idx).map((a) => a.b), top = (b) => (b.lado === 'n' ? b.y0 + 1 : b.y0), pe = (b) => b.y0 + b.h - 2, G = RV.G;
  for (const a of l) for (const b of l) { if (a === b) continue;
    const dx = b.x0 - (a.x0 + a.w); if (dx >= 1 && dx <= 7) { const y0 = Math.max(top(a), top(b)), y1 = Math.min(pe(a), pe(b)); if (y1 >= y0 && !l.some((c) => c !== a && c !== b && c.x0 < b.x0 && c.x0 + c.w > a.x0 + a.w && top(c) <= y1 && pe(c) >= y0)) { const y = (y0 + y1) >> 1; for (let x = a.x0 + a.w; x < b.x0; x++) m.setG(x, y, G.prancha); } }
    const dy = top(b) - (pe(a) + 1); if (dy >= 1 && dy <= 7) { const x0 = Math.max(a.x0, b.x0), x1 = Math.min(a.x0 + a.w, b.x0 + b.w) - 1; if (x1 >= x0 && !l.some((c) => c !== a && c !== b && top(c) < top(b) && pe(c) > pe(a) && c.x0 <= x1 && c.x0 + c.w > x0)) { const x = (x0 + x1) >> 1; for (let y = pe(a) + 1; y < top(b); y++) m.setG(x, y, G.prancha); } } }
}
const gera = RV.generateMap, planta = {}; // planta: o que o andar de cima precisa saber da região de baixo
RV.generateMap = function (idx) {
  const d = RV.MAPS[idx]; if (d && d.sobre) { const m = new RV.GameMap(d, idx); andar(m, d); return m; }
  const m = gera(idx); costura(m); if ((RV.ANDARES || []).some((q) => q.sobre === m.id)) { let D = null; m._alcanca = (x, y) => { if (!D) { D = new Uint8Array(m.w * m.h); const f = [[m.temple[0], m.temple[1]]]; D[m.i(...m.temple)] = 1; while (f.length) { const [a, b] = f.pop(); for (const [p, q] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (m.walkable(a + p, b + q) && !D[m.i(a + p, b + q)]) { D[m.i(a + p, b + q)] = 1; f.push([a + p, b + q]); } } } return D[m.i(x, y)]; }; escadas(m); delete m._alcanca; const fl = Uint8Array.from(m.flags); planta[m.id] = { idx, w: m.w, h: m.h, altos: m.altos, temple: m.temple, isPZ: (x, y) => (fl[y * m.w + x] & 1) === 1 }; }
  return m;
};

// 2.2: buraco ou escada para baixo encostado no herói: por ele se vê o andar de baixo. Devolve { ex, ox, oy } (casa de baixo = casa daqui + ox, oy)
RV.buracoPerto = function (m, x, y, mapa) {
  let b = null, bd = 2; for (const ex of m.exits) { const d = Math.max(Math.abs(ex.x - x), Math.abs(ex.y - y)); if (ex.alto || LADO[ex.side] || d >= bd || !(RV.mapZ(ex.to) < RV.mapZ(m.idx))) continue; b = ex; bd = d; } if (!b) return null;
  const t = mapa(b.to); if (!t) return null; const e = t.exits.find((q) => q.to === m.idx && q.side === b.toSide) || t.exits.find((q) => q.to === m.idx); return e ? { ex: b, t, ox: e.x - b.x, oy: e.y - b.y } : null;
};

// ---------------------------------------------------------------- servidor
const W = RV.World && RV.World.prototype; if (!W) return;
const VX = () => RV.VISTA[0], VY = () => RV.VISTA[1];
// regiões que aparecem na tela deste herói além da dele: [índice, ox, oy, nível] (1 = ao lado, 2 = andar de cima, 3 = de baixo). (x,y) lá + (-ox,-oy) = aqui
W.vizinhosDe = function (p) {
  const m = this.maps[p.map], l = [], perto = (c, x, y) => x >= -VX() && y >= -VY() && x < c.w + VX() && y < c.h + VY();
  if (m.costuras) for (const c of m.costuras) if (perto(c, p.x + c.ox, p.y + c.oy)) l.push([c.to, c.ox, c.oy, 1]);
  if (m.altos) { const v = new Set(); for (const a of m.altos) if (!v.has(a.to) && Math.abs(a.x - p.x) <= VX() + 8 && Math.abs(a.y - p.y) <= VY() + 8) { v.add(a.to); l.push([a.to, 0, 0, 2]); } }
  if (m.sobre != null) l.push([m.sobre, 0, 0, 3]); const f = RV.buracoPerto(m, p.x, p.y, (i) => this.maps[i]); if (f) l.push([f.ex.to, f.ox, f.oy, 4]); return l;
};
// quem e o que está nas regiões vizinhas, já nas coordenadas da região do herói; manda só o que mudou
W.vizinhosManda = function (p, msg) {
  const V = this.vizinhosDe(p), novo = new Map(), va = [], g = []; if (!p.sentV) p.sentV = new Map();
  for (const [mi, ox, oy, nv] of V) { if (!this.maps[mi]) continue; const px = p.x + ox, py = p.y + oy, ax = nv === 4 ? 4 : VX(), ay = nv === 4 ? 4 : VY();
    for (const e of this.entsOn(mi)) { if (e.dead || e.map !== mi || Math.abs(e.x - px) > ax || Math.abs(e.y - py) > ay || (e.kind === 'mon' && RV.MONSTERS[e.key].stealth)) continue; const r = this.entRow(e), k = nv + r[1]; novo.set(e.id, k); if (p.sentV.get(e.id) !== k) { const c = r[0].slice(); c[3] -= ox; c[4] -= oy; c[13] = nv; va.push(c); } }
    if (nv !== 2 && nv !== 4) for (const [k, arr] of this.ground[mi]) { const [x, y] = k.split(',').map(Number); if (Math.abs(x - px) > VX() || Math.abs(y - py) > VY()) continue; const c = arr[arr.length - 1]; g.push([x - ox, y - oy, c.corpse || (c.items[0] ? 'i:' + c.items[0].k : 'i:mochila'), c.big ? 1 : 0, 0]); } }
  const vr = []; for (const id of p.sentV.keys()) if (!novo.has(id)) vr.push(id); p.sentV = novo; if (va.length) msg.va = va; if (vr.length) msg.vr = vr; const gs = g.length ? JSON.stringify(g) : ''; if (gs !== (p.sentVG || '')) { p.sentVG = gs; msg.vg = g; }
};
// efeitos e falas atravessam a borda
const evento = W.event, fala = W.say, vira = { fx: 1, tx: 1, pr: 2 };
W.event = function (mi, x, y, ev) {
  evento.call(this, mi, x, y, ev); const m = this.maps[mi], n = vira[ev[0]]; if (!n || !m || !m.costuras) return;
  for (const c of m.costuras) { const a = x + c.ox, b = y + c.oy; if (a < -VX() || b < -VY() || a > c.w + VX() || b > c.h + VY()) continue; let e2 = null; for (const p of this.playersOn(c.to)) if (p.map === c.to && Math.abs(p.x - a) <= VX() + 1 && Math.abs(p.y - b) <= VY() + 1) { if (!e2) { e2 = ev.slice(); e2[1] += c.ox; e2[2] += c.oy; if (n === 2) { e2[3] += c.ox; e2[4] += c.oy; } } p.outbox.push(e2); } }
};
W.say = function (e, text, color) {
  fala.call(this, e, text, color); const m = this.maps[e.map]; if (!m || !m.costuras || e.kind === 'mon') return;
  for (const c of m.costuras) for (const p of this.playersOn(c.to)) if (p.map === c.to && Math.abs(p.x - e.x - c.ox) <= 8 && Math.abs(p.y - e.y - c.oy) <= 6) this.sendTo(p, { t: 'msg', ch: e.kind === 'npc' ? 'npc' : 'local', from: e.name, text, x: e.x + c.ox, y: e.y + c.oy, lvl: e.level, npc: e.kind === 'npc' ? 1 : 0 });
};
// passagem sem corte: mesma casa do mundo, mesmo passo. true = tratou a saída
W.atravessa = function (p, ex) {
  const m = this.maps[p.map];
  if (ex.alto) { if (!this.ensureMap(ex.to)) return true; const t = this.maps[ex.to], e = t.exits.filter((q) => q.to === p.map && q.alto).sort((a, b) => Math.hypot(a.x - ex.x, a.y - ex.y) - Math.hypot(b.x - ex.x, b.y - ex.y))[0] || { x: ex.x, y: ex.y }; if (p.pzLock > this.now && t.def.pvp === 'safe') { this.msg(p, 'log', 'Você não pode subir enquanto luta contra um Marcado.'); return true; }
    const viz = [[0, 1], [1, 0], [-1, 0], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]].map(([a, b]) => [e.x + a, e.y + b]).find(([x, y]) => this.free(ex.to, x, y, true) && !t.exitAt(x, y)); this.changeMap(p, ex.to, ...(viz || this.findFree(ex.to, e.x, e.y)), 2); if (t.mirante) this.mirante(p, t); return true; }
  const c = RV.costuraEm(m, ex); if (!c) return false; const need = RV.mapLevel(ex.to), volta = () => { const v = v0(c.lado); const [x, y] = this.free(p.map, p.x + v[0], p.y + v[1], true) ? [p.x + v[0], p.y + v[1]] : this.findFree(p.map, p.x + v[0] * 2, p.y + v[1] * 2); this.place(p, p.map, x, y); p.nextMove = this.now + 300; this.sendTo(p, { t: 'warp', x, y }); };
  if (p.level < need) { volta(); if (this.now >= (p.gateT || 0)) { p.gateT = this.now + 1500; this.msg(p, 'log', `${RV.MAPS[ex.to].name} exige nível ${need} para entrar e caçar. Você está no nível ${p.level}.`); this.sendTo(p, { t: 'gate', name: RV.MAPS[ex.to].name, need, lv: p.level }); } return true; }
  const a = p.x + c.ox, b = p.y + c.oy, t = this.maps[ex.to]; if (!t.walkable(a, b, true)) { volta(); return true; }
  const oc = this.at(ex.to, a, b), alvo = p.target && this.ents.get(p.target), [x, y] = !oc || oc === p ? [a, b] : this.findFree(ex.to, a, b); const passo = p.nextMove, livre = p.target; this.changeMap(p, ex.to, x, y, 1); p.nextMove = passo; if (alvo && !alvo.dead && alvo.map === ex.to) { p.target = livre; this.sendTo(p, { t: 'target', id: livre }); } else if (livre) this.sendTo(p, { t: 'target', id: 0 }); return true; // 2.2: quem persegue continua com o alvo
};
const v0 = (l) => ({ w: [1, 0], e: [-1, 0], n: [0, 1], s: [0, -1] })[l];
// alto da torre: mostra a região inteira no mapa de quem subiu
W.mirante = function (p, t) {
  const R = RV.MAPS[t.sobre]; if (!p.explored?.[R.id]) { (p.explored ||= {})[R.id] = true; p.dirty.stats = 1; this.msg(p, 'log', `Do alto você enxerga tudo: o mapa de ${R.name} foi revelado.`); }
  p.quests.mirantes = p.quests.mirantes || {}; if (p.quests.mirantes[R.id]) return; p.quests.mirantes[R.id] = 1; const n = Object.keys(p.quests.mirantes).length; this.sendTo(p, { t: 'banner', title: 'Mirante', text: `${R.name} (${n}/${RV.TORRES.length})` }); if (this.checkAch) this.checkAch(p);
};
// baús dos andares de cima: uma vez por personagem, conforme a região
W.bauAlto = function (p, m) {
  if (p.quests.chests[m.id]) return this.msg(p, 'log', 'O baú está vazio.'); const tr = RV.TORRES.find((q) => q[0] === m.def.sobre && m.def.torre), L = tr ? tr[2] : 10, l = tr ? [['pocao_vida', 10], ['pocao_mana', 10], ['essencia', Math.max(1, Math.round(L / 15))]] : [['pocao_vida', 5], ['pocao_mana', 5]], ouro = tr ? L * 150 : 800;
  if (l.some(([k, n]) => !this.canAdd(p, k, n, 0))) return this.msg(p, 'log', 'Mochila cheia.'); p.quests.chests[m.id] = 1; l.forEach(([k, n]) => this.addItem(p, k, n, true)); p.gold += ouro; p.dirty.inv = 1; this.fx(p.map, p.x, p.y, 'holy'); this.msg(p, 'log', `Você encontrou: ${l.map(([k, n]) => n + 'x ' + RV.ITEMS[k].name).join(', ')} e ${ouro} moedas.`);
};
if (RV.ACHIEVEMENTS) RV.ACHIEVEMENTS.push({ id: 'mirantes', nome: 'Olhos do Alto', titulo: 'Vigia do Horizonte', desc: 'Suba ao mirante das quatro torres.', ok: (p) => Object.keys((p.quests || {}).mirantes || {}).length >= RV.TORRES.length });
})();
