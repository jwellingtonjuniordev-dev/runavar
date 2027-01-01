// RUNAVAR — gráficos detalhados (carregado depois de sprites.js)
// ------------------------------------------------------------------------------------------------
// Mesmo estilo de pixel art, com mais detalhe: chão com relevo e variações (pedrinhas, flores, rachaduras,
// veios), transições arredondadas entre terrenos, espuma na beira da água, sombras de paredes, objetos e
// criaturas, paredes com tijolos e pedras em relevo, objetos com luz de contorno e ícones de itens em 64 px.
// Tudo gerado aqui mesmo, sem imagens de fora. Em Opções → Tela dá para voltar ao visual clássico.
(function () {
const RV = globalThis.RV, SP = RV.SP; if (!SP || !SP._u) return;
const { shade, C, pack, unpack, toHex } = SP._u;
let pref = 'hd'; try { pref = localStorage.getItem('rv_gfx') || 'hd'; } catch (e) {}
SP.setGfx = (hd) => { try { localStorage.setItem('rv_gfx', hd ? 'hd' : 'classico'); } catch (e) {} location.reload(); };
SP.HD = !!globalThis.RV_SITE_ART || pref !== 'classico';
if (!SP.HD) return;

const mk = (w, h) => SP.mkCanvas(w, h);
const clamp = (v) => (v < 0 ? 0 : v > 255 ? 255 : v | 0);
const mix = (a, b, t) => { const [r1, g1, b1, a1] = unpack(a), [r2, g2, b2, a2] = unpack(b); return pack(clamp(r1 + (r2 - r1) * t), clamp(g1 + (g2 - g1) * t), clamp(b1 + (b2 - b1) * t), clamp(a1 + (a2 - a1) * t)); };
const mul = (c, f) => { const [r, g, b, a] = unpack(c); return pack(clamp(r * f), clamp(g * f), clamp(b * f), a); };
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16 - 0.5);
// ruído suave que se repete a cada "per" pixels (para o chão encaixar sem emenda)
function noise(seed, per) {
  const r = RV.rng(seed); const g = new Float32Array(per * per); for (let i = 0; i < g.length; i++) g[i] = r();
  const at = (x, y) => g[(((y % per) + per) % per) * per + (((x % per) + per) % per)]; const sm = (t) => t * t * (3 - 2 * t);
  return (x, y) => { const xi = Math.floor(x), yi = Math.floor(y), fx = sm(x - xi), fy = sm(y - yi); const a = at(xi, yi), b = at(xi + 1, yi), c = at(xi, yi + 1), d = at(xi + 1, yi + 1); return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy; };
}
const toCanvas = (d, w, h, q) => { const c = mk(w, h); const ctx = c.getContext('2d'); const id = ctx.createImageData(w, h); new Uint32Array(id.data.buffer).set(d); ctx.putImageData(id, 0, 0); c._q = q; return c; };

// ---------------------------------------------------------------- CHÃO
const gCache = {};
function biomeDetail(kind, canvas, q, variant) {
  if (!['sand', 'ice', 'snow', 'swamp'].includes(kind)) return;
  const b = new SP.Buf(32, 32, q);
  const rand = RV.rng(RV.hashStr(kind) + variant * 5197);
  for (let i = 0; i < (kind === 'snow' ? 3 : 6); i++) {
    const x = 4 + Math.floor(rand() * 23), y = 5 + Math.floor(rand() * 22);
    if (kind === 'sand') {
      const wind = 4 + Math.floor(rand() * 7);
      b.line(x - 3, y + 1, Math.min(31, x + wind), y, '#a97d48', 1, 0.41);
      b.line(x - 2, y + 2, Math.min(31, x + wind), y + 1, '#f8d994', 1, 0.54);
      if (variant % 3 === 0) b.px(x + 1, y + 4, '#a28664');
    } else if (kind === 'ice') {
      b.line(x - 2, y - 4, x + 1, y, '#5389a9', 1, 0.66);
      b.line(x + 1, y, x + 5, y + 3, '#487e9d', 1, 0.58);
      b.line(x + 1, y + 1, x - 1, y + 5, '#d8f6ff', 1, 0.85);
    } else if (kind === 'snow') {
      b.ell(x, y, 4 + i, 1.7, '#c5dbe6', { flat: 1 });
      b.line(x - 3, y - 1, x + 3, y - 2, '#fffdf8', 1, 0.75);
    } else {
      b.ell(x, y, 3.2, 1.7, '#273e33', { flat: 1 });
      b.line(x - 2, y - 1, x + 1, y - 1, '#648570', 1, 0.8);
      if (variant % 3 === 0) {
        b.line(x, y, x - 1, y - 5, '#738c4b');
        b.line(x + 1, y, x + 3, y - 6, '#819b51');
        b.px(x + 3, y - 6, '#d0b183');
      }
    }
  }
  canvas.getContext('2d').drawImage(b.canvas(), 0, 0);
}
function groundHD(gi, v, fr) {
  const q = SP.Q, key = gi + ':' + v + ':' + fr + ':' + q; if (gCache[key]) return gCache[key];
  const gd = RV.GROUNDS[gi];
  const art = SP.groundArt && SP.groundArt(gd.k, v, fr);
  if (art) {
    const canvas = mk(32 * q, 32 * q), ctx = canvas.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(art, 0, 0, canvas.width, canvas.height);
    if (gd.pat === 'water') {
      ctx.scale(q, q);
      const phase = fr * Math.PI / 4;
      for (let i = 0; i < 4; i++) {
        const x = 1 + (i * 19 + v * 7) % 25, y = 4 + (i * 11 + v * 3) % 25;
        const alpha = (gd.k === 'water' ? 0.31 : 0.16) + 0.09 * Math.sin(phase + i + v);
        ctx.fillStyle = `rgba(132,221,233,${alpha})`;
        ctx.fillRect(x, y, 4 + i % 2, 1);
        ctx.fillRect(x + 2, y + 1, 5, 1);
      }
    }
    biomeDetail(gd.k, canvas, q, v);
    canvas._q = q;
    return (gCache[key] = canvas);
  }
  const [c0, c1, c2, c3] = gd.c.map((h) => C(h)); const N = 32 * q; const d = new Uint32Array(N * N);
  const r = RV.rng(gi * 7919 + v * 131 + 7); const n1 = noise(gi * 13 + 1, 4), n2 = noise(gi * 13 + 2, 8), n3 = noise(gi * 13 + 3, 16);
  const ox = (v & 3) * 32, oy = (v >> 2) * 32; // cada variação é um pedaço diferente do mesmo ruído contínuo
  const fbm = (x, y) => n1((x + ox) / 8, (y + oy) / 8) * 0.5 + n2((x + ox) / 4, (y + oy) / 4) * 0.3 + n3((x + ox) / 2, (y + oy) / 2) * 0.2;
  const put = (x, y, c) => { x = Math.round(x * q); y = Math.round(y * q); for (let j = 0; j < q; j++) for (let i = 0; i < q; i++) { const X = x + i, Y = y + j; if (X >= 0 && Y >= 0 && X < N && Y < N) d[Y * N + X] = c; } };
  const get = (x, y) => d[Math.min(N - 1, Math.max(0, Math.round(y * q))) * N + Math.min(N - 1, Math.max(0, Math.round(x * q)))];
  const pat = gd.pat, k = gd.k;
  // base: tons do terreno misturados por ruído, com pontilhado ordenado (sem faixas)
  const base = (x, y) => { const t = fbm(x, y) + BAYER[((y * q) & 3) * 4 + ((x * q) & 3)] * 0.18; return t < 0.38 ? c1 : t > 0.66 ? c2 : t > 0.6 ? mix(c0, c2, 0.5) : c0; };
  if (pat === 'water' || pat === 'lava') {
    const t = (fr / 8) * Math.PI * 2;
    for (let Y = 0; Y < N; Y++) for (let X = 0; X < N; X++) { const x = X / q + (v & 1) * 32, y = Y / q + (v >> 1 & 1) * 32;
      const w = Math.sin((x * Math.PI) / 16 + t) * 0.9 + Math.sin((y * Math.PI) / 10.67 + x * 0.1 + t * 0.7) + Math.sin(((x + y) * Math.PI) / 32 + t * 1.3) * 0.8 + (n2(x / 4, y / 4) - 0.5) * 1.2;
      let c = w > 1.5 ? c2 : w > 0.4 ? mix(c0, c2, 0.35) : w > -0.6 ? c0 : w > -1.6 ? c1 : c3;
      if (pat === 'water') { if (w > 2.4) c = C('#d8ecff'); else if (w > 2.1) c = mix(c2, C('#d8ecff'), 0.4); }
      else { if (w > 2.1) c = C('#ffe680'); else if (w > 1.7) c = c3; else if (w < -1.4) c = mix(c1, C('#3a0a00'), 0.5); }
      d[Y * N + X] = c; }
  } else if (pat === 'cobble') {
    // pedras irregulares (Voronoi que se repete a cada 32 px) com rejunte e relevo.
    // O traçado é o mesmo em todas as variações (as juntas casam entre casas vizinhas, sem grade);
    // cada variação sorteia tom e brilho de cada pedra, o que esconde a repetição.
    const layout = RV.rng(gi * 7919 + 7), tones = RV.rng(gi * 131 + v * 977 + 3);
    const pts = []; for (let i = 0; i < 13; i++) pts.push([layout() * 32, layout() * 32, tones(), 0.9 + tones() * 0.22]);
    for (let Y = 0; Y < N; Y++) for (let X = 0; X < N; X++) { const x = X / q, y = Y / q; let b1 = 1e9, b2 = 1e9, bp = null;
      for (const p of pts) for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const dx = x - (p[0] + a * 32), dy = y - (p[1] + b * 32), dd = dx * dx + dy * dy; if (dd < b1) { b2 = b1; b1 = dd; bp = [p, dx, dy]; } else if (dd < b2) b2 = dd; }
      const edge = Math.sqrt(b2) - Math.sqrt(b1); const [p, dx, dy] = bp; const tone = mul(p[2] < 0.33 ? c0 : p[2] < 0.66 ? c1 : c2, p[3]);
      let c = edge < 1.1 ? c3 : tone; if (edge >= 1.1 && edge < 2.2) c = (dx + dy) < 0 ? mul(tone, 1.18) : mul(tone, 0.8); if (edge >= 1.1 && (n3(x / 1.5, y / 1.5) > 0.82)) c = mul(c, 0.9); d[Y * N + X] = c; }
  } else if (pat === 'planks') {
    for (let Y = 0; Y < N; Y++) for (let X = 0; X < N; X++) { const x = X / q, y = Y / q; const row = Math.floor(y / 8), ly = y - row * 8; const shift = (row * 13 + v * 5) % 32; const seam = ((x + shift) % 32) < 1;
      const toneB = [c0, mul(c0, 0.93), mul(c0, 1.06), c0][row % 4]; const gr = Math.sin(x * 0.55 + row * 3 + n2(x / 3, y / 2) * 6);
      let c = gr > 0.75 ? c1 : gr < -0.85 ? c2 : toneB; if (ly >= 7) c = c3; else if (ly < 1) c = mul(toneB, 1.15); if (seam) c = c3; d[Y * N + X] = c; }
    for (let row = 0; row < 4; row++) { const shift = (row * 13 + v * 5) % 32; for (const nx of [(32 - shift + 2) % 32, (32 - shift + 29) % 32]) { put(nx, row * 8 + 3, C('#3a3a40')); put(nx, row * 8 + 2, C('#8a8a90')); } }
    if (r() < 0.6) { const kx = 4 + r() * 24, ky = Math.floor(r() * 4) * 8 + 4; for (let a = 0; a < 6.3; a += 0.5) put(kx + Math.cos(a) * 1.6, ky + Math.sin(a), c3); }
  } else if (pat === 'tiles') {
    const marble = k === 'marble', glow = k === 'crystal' || k === 'void';
    const slabTone = RV.rng(gi * 211 + v * 53 + 5), slabs = Array.from({ length: 4 }, () => 0.9 + slabTone() * 0.2);
    const wrap = (n) => ((n % 32) + 32) % 32;
    for (let Y = 0; Y < N; Y++) for (let X = 0; X < N; X++) { const x = X / q, y = Y / q;
      // coordenadas levemente onduladas (ruído que se repete a cada 32 px): as juntas deixam de ser retas perfeitas
      const wx = x + (n2(x / 4, y / 4) - 0.5) * 2.6, wy = y + (n2(y / 4 + 3, x / 4 + 5) - 0.5) * 2.6;
      const row = wrap(wy) >= 16 ? 1 : 0, sx = wrap(wx + row * 8);
      const lx = sx % 16, ly = wrap(wy) % 16, slab = (sx >= 16 ? 1 : 0) + row * 2;
      let c = mul(c0, slabs[slab]); const t = fbm(x, y);
      if (t < 0.36) c = mix(c, c1, 0.6); else if (t > 0.68) c = mix(c, c2, 0.5);
      if (marble) { const vein = Math.abs(Math.sin((x * 0.35 + y * 0.18) + n2(x / 3, y / 3) * 4)); if (vein < 0.06) c = mul(c3, 0.95); }
      // a junta some em alguns trechos (lascada ou apagada), o que quebra o ritmo da malha
      if (n3(x / 3, y / 3) < 0.78) { if (lx < 1 || ly < 1) c = mul(c2, 1.05); else if (lx >= 15 || ly >= 15) c = c3; else if (lx < 2 || ly < 2) c = mix(c, c2, 0.4); else if (lx >= 14 || ly >= 14) c = mix(c, c3, 0.45); }
      else if (lx < 1 || ly < 1 || lx >= 15 || ly >= 15) c = mix(c, c3, 0.3);
      if (glow && n3(x / 2, y / 2) > 0.86) c = C(gd.c[3]); d[Y * N + X] = c; }
    if (r() < 0.35) { let x = 3 + r() * 26, y = 3 + r() * 26; for (let i = 0; i < 7; i++) { put(x, y, c3); x += r() < 0.5 ? 1 : 0; y += 1; if (r() < 0.3) x -= 1; } }
  } else if (pat === 'ice') {
    for (let Y = 0; Y < N; Y++) for (let X = 0; X < N; X++) { const x = X / q, y = Y / q; const t = fbm(x, y); const s = Math.abs(((x + ox) - (y + oy) * 0.6) % 13); let c = t < 0.4 ? c1 : t > 0.65 ? c2 : c0; if (s < 0.7) c = mix(c, C('#ffffff'), 0.55); d[Y * N + X] = c; }
    for (let i = 0; i < 2; i++) { let x = r() * 30, y = r() * 30; for (let j = 0; j < 9; j++) { put(x, y, mul(c3, 0.9)); x += r() * 2 - 0.5; y += r() * 1.6 - 0.3; } }
  } else if (pat === 'swamp') {
    for (let Y = 0; Y < N; Y++) for (let X = 0; X < N; X++) { const x = X / q, y = Y / q; d[Y * N + X] = base(x, y); }
    for (let i = 0; i < 2; i++) { const cx = 5 + r() * 22, cy = 5 + r() * 22, rx = 3 + r() * 3, ry = 1.6 + r() * 1.4; for (let Y = 0; Y < N; Y++) for (let X = 0; X < N; X++) { const nx = (X / q - cx) / rx, ny = (Y / q - cy) / ry, qq = nx * nx + ny * ny; if (qq < 1) d[Y * N + X] = qq > 0.7 && ny < 0 ? C('#4a6a4a') : ny < -0.2 && nx < 0 ? C('#3a5040') : C('#22301c'); } }
    for (let i = 0; i < 3; i++) { const x = r() * 30, y = 6 + r() * 24; for (let j = 0; j < 5; j++) put(x + j * 0.2, y - j, j > 3 ? C('#8a6a3a') : C('#5a7a30')); }
  } else {
    for (let Y = 0; Y < N; Y++) for (let X = 0; X < N; X++) { const x = X / q, y = Y / q; d[Y * N + X] = base(x, y); }
    const grassy = k === 'grass' || k === 'jungle' || k === 'moon';
    if (grassy) {
      for (let i = 0; i < 46; i++) { const x = r() * 32, y = 2 + r() * 30, h = 2 + Math.floor(r() * 3), lean = (r() - 0.5) * 0.8; for (let j = 0; j < h; j++) put(x + lean * j, y - j, j === h - 1 ? mul(c2, 1.12) : j === 0 ? c1 : c2); }
      if (k === 'grass' && v === 7) { const fl = ['#f0e040', '#ffffff', '#e04060', '#80a0ff', '#e080f0'][Math.floor(r() * 5)]; for (let i = 0; i < 3; i++) { const x = 3 + r() * 26, y = 3 + r() * 26; put(x, y + 1, C('#2a6a20')); put(x - 1, y, C(fl)); put(x + 1, y, C(fl)); put(x, y - 1, C(fl)); put(x, y + 1, C(fl)); put(x, y, C('#f0c020')); } }
      if (k === 'grass' && v === 3) for (let i = 0; i < 4; i++) { const x = 4 + r() * 24, y = 4 + r() * 24; put(x, y, C('#8a8680')); put(x + 1, y, C('#a8a49c')); put(x, y + 1, C('#5a5650')); }
      if (k === 'moon') for (let i = 0; i < 3; i++) put(r() * 32, r() * 32, C(gd.c[3]));
    } else if (k === 'sand') {
      for (let Y = 0; Y < N; Y++) for (let X = 0; X < N; X++) { const x = X / q, y = Y / q; const w = Math.sin((y + ox * 0.3) * 0.9 + n2(x / 4, y / 4) * 5 + x * 0.15); if (w > 0.95) d[Y * N + X] = mix(d[Y * N + X], c2, 0.45); else if (w < -0.93) d[Y * N + X] = mix(d[Y * N + X], c3, 0.55); }
      if (v === 6) { const x = 6 + r() * 20, y = 6 + r() * 20; put(x, y, C('#f4e8d8')); put(x + 1, y, C('#e8c8b0')); put(x, y + 1, C('#c8a088')); }
    } else if (k === 'snow') {
      for (let i = 0; i < 10; i++) put(r() * 32, r() * 32, C('#ffffff'));
      for (let i = 0; i < 3; i++) { const x = r() * 28, y = r() * 28; put(x, y, mix(c3, c0, 0.4)); put(x + 1, y, mix(c3, c0, 0.4)); put(x + 2, y + 1, mix(c3, c0, 0.6)); }
    } else {
      // terra, caverna, cinza, lama: pedrinhas com relevo e rachaduras
      for (let i = 0; i < 6; i++) { const x = 2 + r() * 28, y = 2 + r() * 28, s = r() < 0.3 ? 2 : 1; for (let a = -s; a <= s; a++) for (let b = -s; b <= s; b++) if (a * a + b * b <= s * s + 0.5) put(x + a, y + b, a + b < 0 ? mul(c2, 1.1) : a + b > 0 ? mul(c3, 0.9) : mix(c0, c2, 0.5)); put(x + s + 1, y + s, mul(c3, 0.75)); }
      if (v % 3 === 0) { let x = 4 + r() * 24, y = 4 + r() * 24; for (let j = 0; j < 8; j++) { put(x, y, mul(c3, 0.8)); x += r() < 0.6 ? 1 : 0; y += r() < 0.7 ? 1 : -1; } }
    }
  }
  const canvas = toCanvas(d, N, N, q);
  biomeDetail(k, canvas, q, v);
  return (gCache[key] = canvas);
}
const _ground = SP.ground;
// sorteio estável por casa, sem ciclos visíveis (mistura completa dos bits, como no MurmurHash3)
function groundVariant(x, y) {
  let h = Math.imul(x | 0, 0x27d4eb2d) ^ Math.imul(y | 0, 0x165667b1);
  h = Math.imul(h ^ h >>> 15, 0x85ebca6b); h = Math.imul(h ^ h >>> 13, 0xc2b2ae35);
  return ((h ^ h >>> 16) >>> 0) & 7;
}
SP.hash2 = (x, y) => { let h = Math.imul(x | 0, 0x27d4eb2d) ^ Math.imul(y | 0, 0x165667b1); h = Math.imul(h ^ h >>> 15, 0x85ebca6b); h = Math.imul(h ^ h >>> 13, 0xc2b2ae35); return (h ^ h >>> 16) >>> 0; };
// 1.82: calçada contínua. Um só desenho de 6x6 casas (pedras irregulares que se repetem nas pontas), recortado pela posição no mundo:
// nenhuma casa tem borda própria, então a grade some.
const RUA_N = 6; let ruaTex = null; const ruaCorte = {};
function ruaMapa() {
  if (ruaTex) return ruaTex; const S = RUA_N * 32, G = 24, passo = S / G, r = RV.rng(4242), pts = [], cel = (i, j) => pts[((j % G + G) % G) * G + ((i % G + G) % G)];
  const tons = ['#8c7d66', '#9a8b72', '#7d705c', '#a89a80', '#857a6a', '#94826a'].map((h) => C(h)), junta = C('#4e4538'), fundo = C('#5d5344');
  for (let j = 0; j < G; j++) for (let i = 0; i < G; i++) pts.push([(i + 0.5 + (r() - 0.5) * 0.85) * passo, (j + 0.5 + (r() - 0.5) * 0.85) * passo, tons[Math.floor(r() * 6)], 0.92 + r() * 0.16, 0.75 + r() * 0.5]);
  const d = new Uint32Array(S * S);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { let b1 = 1e9, b2 = 1e9, bp = null, bx = 0, by = 0; const ci = Math.floor(x / passo), cj = Math.floor(y / passo);
    for (let j = cj - 2; j <= cj + 2; j++) for (let i = ci - 2; i <= ci + 2; i++) { const p = cel(i, j), dx = x + 0.5 - p[0] - Math.floor(i / G) * S, dy = y + 0.5 - p[1] - Math.floor(j / G) * S, dd = Math.hypot(dx, dy) / p[4]; if (dd < b1) { b2 = b1; b1 = dd; bp = p; bx = dx; by = dy; } else if (dd < b2) b2 = dd; }
    const e = b2 - b1, tom = mul(bp[2], bp[3]); d[y * S + x] = e < 0.7 ? junta : e < 1.5 ? (bx + by > 0 ? fundo : mul(tom, 0.92)) : e < 2.9 ? (bx + by < 0 ? mul(tom, 1.2) : mul(tom, 0.84)) : tom; }
  return (ruaTex = toCanvas(d, S, S, 1));
}
function ruaHD(x, y) {
  const q = SP.Q, i = ((x % RUA_N) + RUA_N) % RUA_N, j = ((y % RUA_N) + RUA_N) % RUA_N, k = q + ':' + i + ':' + j; if (ruaCorte[k]) return ruaCorte[k];
  const c = mk(32 * q, 32 * q), g = c.getContext('2d'); g.imageSmoothingEnabled = false; g.drawImage(ruaMapa(), i * 32, j * 32, 32, 32, 0, 0, 32 * q, 32 * q); c._q = q; return (ruaCorte[k] = c);
}
// 1.86: lava, cinza, lama, caverna, neve e grama lunar também são um desenho só, que se repete a cada 6 casas sem emenda.
const CONT = new Set(['lava', 'ash', 'mud', 'cave', 'snow', 'moon', 'crystal']), contTex = {}, contCorte = {};
function ruidoPer(S, n, semente) { const r = RV.rng(semente), g = Float32Array.from({ length: n * n }, () => r()), f = n / S; return (x, y) => { const fx = (((x % S) + S) % S) * f, fy = (((y % S) + S) % S) * f, x0 = Math.floor(fx), y0 = Math.floor(fy), tx = fx - x0, ty = fy - y0, sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty), at = (i, j) => g[(j % n) * n + (i % n)]; const a = at(x0, y0) + (at(x0 + 1, y0) - at(x0, y0)) * sx, b = at(x0, y0 + 1) + (at(x0 + 1, y0 + 1) - at(x0, y0 + 1)) * sx; return a + (b - a) * sy; }; }
function contMapa(k, fr) {
  const id = k + fr; if (contTex[id]) return contTex[id]; const S = RUA_N * 32, d = new Uint32Array(S * S), s0 = k.length * 97 + k.charCodeAt(0) * 13, A = ruidoPer(S, 9, s0 + 1), B = ruidoPer(S, 21, s0 + 2), D = ruidoPer(S, 48, s0 + 3), F = ruidoPer(S, 13, s0 + 4), r = RV.rng(s0 + 5);
  const put = (x, y, c) => { d[((y % S + S) % S) * S + ((x % S + S) % S)] = c; };
  const P = { ash: ['#383433', '#453f3d', '#524b48', '#231f20', '#6a615c'], mud: ['#4e3d2a', '#5a4631', '#66503a', '#38291c', '#786046'], crystal: ['#2a2742', '#332f52', '#3e3963', '#1a182c', '#6a60a4'], cave: ['#2f2a27', '#3a342f', '#463f38', '#1d1a19', '#5a5148'], snow: ['#dfe9f1', '#eaf1f6', '#f6fafc', '#c6d6e3', '#ffffff'], moon: ['#2b4757', '#335264', '#3c5e70', '#21394a', '#5f8c9a'] }[k];
  if (k === 'lava') { const cores = ['#5a1406', '#8f260a', '#c43c0e', '#e85a14', '#f98a24', '#ffc044', '#ffe98a'].map((h) => C(h)), a = (fr / 8) * Math.PI * 2, ox = Math.cos(a) * 5, oy = Math.sin(a) * 5;
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const v = A(x + ox, y + oy) * 0.5 + B(x - oy, y + ox) * 0.32 + D(x + oy * 0.5, y) * 0.18, veia = 1 - Math.abs(F(x + oy, y - ox) - 0.5) * 7; let q = (v - 0.24) * 7.4; if (veia > 0.35) q += veia * 1.9; d[y * S + x] = cores[Math.max(0, Math.min(6, Math.floor(q)))]; } }
  else { const c = P.map((h) => C(h));
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const v = A(x, y) * 0.5 + B(x, y) * 0.3 + D(x, y) * 0.2 + BAYER[(y & 3) * 4 + (x & 3)] * 0.07; d[y * S + x] = v < 0.4 ? c[3] === c[0] ? c[0] : mix(c[0], c[3], 0.45) : v < 0.52 ? c[0] : v < 0.64 ? c[1] : c[2]; }
    const pedra = (x, y, q) => { for (let j = -q; j <= q; j++) for (let i = -q; i <= q; i++) if (i * i + j * j <= q * q + 0.6) put(x + i, y + j, i + j < -q * 0.4 ? c[4] : i + j > q * 0.5 ? c[3] : c[2]); for (let i = -q + 1; i <= q + 1; i++) put(x + i, y + q + 1, c[3]); };
    if (k === 'snow') { for (let i = 0; i < 26; i++) { let x = Math.floor(r() * S), y = Math.floor(r() * S); const n = 5 + Math.floor(r() * 10); for (let j = 0; j < n; j++) { put(x + j, y + Math.round(Math.sin(j / n * 3) * -1.6), c[3]); put(x + j, y + 1 + Math.round(Math.sin(j / n * 3) * -1.6), c[4]); } } for (let i = 0; i < 70; i++) put(Math.floor(r() * S), Math.floor(r() * S), c[4]); }
    else if (k === 'moon') { for (let i = 0; i < 150; i++) { const x = Math.floor(r() * S), y = Math.floor(r() * S), h = 2 + Math.floor(r() * 3); for (let j = 0; j < h; j++) put(x + (j > 1 ? 1 : 0), y - j, j === h - 1 ? c[4] : c[2]); } for (let i = 0; i < 24; i++) put(Math.floor(r() * S), Math.floor(r() * S), C('#b8e6f0')); }
    else { const n = { ash: 95, mud: 34, cave: 60, crystal: 44 }[k]; for (let i = 0; i < n; i++) pedra(Math.floor(r() * S), Math.floor(r() * S), r() < 0.25 ? 2 : 1);
      for (let i = 0; i < (k === 'mud' ? 8 : 16); i++) { let x = r() * S, y = r() * S, a = r() * 6.3; for (let j = 0; j < 14 + r() * 16; j++) { put(Math.round(x), Math.round(y), c[3]); a += (r() - 0.5) * 0.9; x += Math.cos(a); y += Math.sin(a); } }
      if (k === 'mud') for (let i = 0; i < 9; i++) { const X = r() * S, Y = r() * S, rx = 5 + r() * 7, ry = 3 + r() * 3; for (let y = -ry; y <= ry; y++) for (let x = -rx; x <= rx; x++) { const e = (x * x) / (rx * rx) + (y * y) / (ry * ry); if (e < 1) put(Math.round(X + x), Math.round(Y + y), e > 0.72 ? c[3] : y < -ry * 0.3 && x < 0 ? C('#7f8a86') : C('#4c5450')); } } } }
  return (contTex[id] = toCanvas(d, S, S, 1));
}
// 1.86: rocha contínua no alto das paredes naturais (antes era um quadrado por casa)
const ROCHA = { w_cave: ['#5a4a3a', '#6b5946', '#7d6a54', '#94806a', '#33281e'], w_obsidian: ['#2c2834', '#383242', '#474052', '#5f566c', '#15121a'], w_ice: ['#6f9fd0', '#8ab8e2', '#a9d2f0', '#d2ecfb', '#3f6da4'], w_sand: ['#a88448', '#bd9858', '#cfac6c', '#e6ca92', '#74562c'], w_crystal: ['#4a3a86', '#5c4a9e', '#7563ba', '#a596e6', '#281e50'], w_jungle: ['#2f5a2a', '#3d6c34', '#4f8042', '#74a45c', '#183618'] };
function rochaMapa(k) {
  const id = 'r' + k; if (contTex[id]) return contTex[id]; const S = RUA_N * 32, G = 8, passo = S / G, sem = k.length * 311 + k.charCodeAt(2), r = RV.rng(sem), p = ROCHA[k].map((h) => C(h)), pts = [], B = ruidoPer(S, 40, sem + 1), A = ruidoPer(S, 12, sem + 2), d = new Uint32Array(S * S);
  for (let j = 0; j < G; j++) for (let i = 0; i < G; i++) pts.push([(i + 0.5 + (r() - 0.5) * 0.9) * passo, (j + 0.5 + (r() - 0.5) * 0.9) * passo, r(), r() * 0.8 - 0.4]);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const wx = x + (A(x, y) - 0.5) * 14, wy = y + (A(x + 50, y + 90) - 0.5) * 14; let b1 = 1e9, b2 = 1e9, bp = null, bx = 0, by = 0; const ci = Math.floor(wx / passo), cj = Math.floor(wy / passo);
    for (let j = cj - 2; j <= cj + 2; j++) for (let i = ci - 2; i <= ci + 2; i++) { const q = pts[((j % G + G) % G) * G + ((i % G + G) % G)], dx = wx - q[0] - Math.floor(i / G) * S, dy = wy - q[1] - Math.floor(j / G) * S, dd = Math.hypot(dx, dy); if (dd < b1) { b2 = b1; b1 = dd; bp = q; bx = dx; by = dy; } else if (dd < b2) b2 = dd; }
    const e = b2 - b1, luz = -(bx * (0.7 + bp[3]) + by * (1 - bp[3])) / passo + (B(x, y) - 0.5) * 0.9 + (bp[2] - 0.5) * 0.5 + BAYER[(y & 3) * 4 + (x & 3)] * 0.12; d[y * S + x] = e < 1.3 ? p[4] : e < 2.6 && bx + by > 0 ? mix(p[0], p[4], 0.5) : luz < -0.42 ? mix(p[0], p[4], 0.35) : luz < -0.08 ? p[0] : luz < 0.3 ? p[1] : luz < 0.66 ? p[2] : p[3]; }
  return (contTex[id] = toCanvas(d, S, S, 1));
}
SP.rochaTopo = (k, x, y) => { if (!ROCHA[k] || (SP.emCidade && k === 'w_sand')) return null; const q = SP.Q, i = ((x % RUA_N) + RUA_N) % RUA_N, j = ((y % RUA_N) + RUA_N) % RUA_N, id = 'r' + k + ':' + q + ':' + i + ':' + j; if (contCorte[id]) return contCorte[id]; const c = mk(32 * q, 32 * q), g = c.getContext('2d'); g.imageSmoothingEnabled = false; g.drawImage(rochaMapa(k), i * 32, j * 32, 32, 32, 0, 0, 32 * q, 32 * q); c._q = q; return (contCorte[id] = c); };
// beira irregular da rocha: luz em cima e à esquerda, sombra embaixo e à direita
SP.rochaBorda = (g, k, px, py, parede, x, y) => {
  if (!ROCHA[k] || (SP.emCidade && k === 'w_sand')) return; const [, , , h, d] = ROCHA[k], s = SP.hash2(x, y), on = (i) => 1 + ((s >> (i % 13)) & 1) + ((s >> ((i * 3) % 17)) & 1);
  const lado = (a, b) => !parede(a, b), t = (cor, v, i, n) => { g.fillStyle = cor; if (v) g.fillRect(px + i * 4, py + n[0], 4, n[1]); else g.fillRect(px + n[0], py + i * 4, n[1], 4); };
  const N = lado(0, -1), O2 = lado(-1, 0), L = lado(1, 0), U = lado(0, 1); if (!(N || O2 || L || U)) return;
  for (let i = 0; i < 8; i++) { const q = on(i); if (N) { t(d, 1, i, [0, 1]); t(h, 1, i, [1, q]); } if (O2) { t(d, 0, i, [0, 1]); t(h, 0, i, [1, q]); } if (L) { t(d, 0, i, [32 - q - 1, q + 1]); } if (U) { t(h, 1, i, [32 - q - 4, 1]); t(d, 1, i, [32 - q - 2, q + 2]); } }
};
function contHD(k, x, y, fr) {
  const q = SP.Q, i = ((x % RUA_N) + RUA_N) % RUA_N, j = ((y % RUA_N) + RUA_N) % RUA_N, id = k + fr + ':' + q + ':' + i + ':' + j; if (contCorte[id]) return contCorte[id];
  const c = mk(32 * q, 32 * q), g = c.getContext('2d'); g.imageSmoothingEnabled = false; g.drawImage(contMapa(k, fr), i * 32, j * 32, 32, 32, 0, 0, 32 * q, 32 * q); c._q = q; return (contCorte[id] = c);
}
SP.ground = (gi, x, y, t) => {
  const gd = RV.GROUNDS[gi];
  if (!gd) return _ground(gi, x, y, t);
  if (gd.k === 'road') return ruaHD(x, y);
  if (CONT.has(gd.k)) return contHD(gd.k, x, y, gd.k === 'lava' ? Math.floor(t / 180) % 8 : 0);
  const variant = groundVariant(x, y);
  return groundHD(gi, variant, gd.anim ? Math.floor(t / 180) % 8 : 0);
};

// ---------------------------------------------------------------- VARIAÇÃO CONTÍNUA DO CHÃO
// Manchas de luz e sombra largas, presas ao mundo (e não ao tile): quebram a repetição dos quadrados
// e fazem o chão parecer um terreno só, com partes mais úmidas, secas, gastas ou ensolaradas.
let macroTex = null;
function macroNoise() {
  const S = 256, d = new Uint8ClampedArray(S * S * 4);
  const grid = (n, seed) => { const r = RV.rng(seed); const g = []; for (let i = 0; i < n * n; i++) g.push(r()); return (x, y) => {
    const fx = x / S * n, fy = y / S * n, x0 = Math.floor(fx), y0 = Math.floor(fy), tx = fx - x0, ty = fy - y0;
    const at = (i, j) => g[((j % n + n) % n) * n + ((i % n + n) % n)]; const sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
    const a = at(x0, y0) + (at(x0 + 1, y0) - at(x0, y0)) * sx, b = at(x0, y0 + 1) + (at(x0 + 1, y0 + 1) - at(x0, y0 + 1)) * sx; return a + (b - a) * sy; }; };
  const lo = grid(4, 911), mid = grid(9, 377), hi = grid(23, 51);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const v = lo(x, y) * 0.55 + mid(x, y) * 0.3 + hi(x, y) * 0.15; const g = 128 + (v - 0.5) * 150; const i = (y * S + x) * 4;
    d[i] = g; d[i + 1] = g; d[i + 2] = g * 0.96; d[i + 3] = 255; }
  const c = mk(S, S); c.getContext('2d').putImageData(new ImageData(d, S, S), 0, 0); return c;
}
SP.macro = (ctx, ox, oy, w, h) => {
  if (!macroTex) { try { macroTex = macroNoise(); } catch (e) { SP.macro = null; return; } }
  const S = 256 * 1.5; ctx.save(); ctx.globalCompositeOperation = 'soft-light'; ctx.globalAlpha = 0.6; ctx.imageSmoothingEnabled = true;
  const sx = -(((ox % S) + S) % S), sy = -(((oy % S) + S) % S);
  for (let y = sy; y < h; y += S) for (let x = sx; x < w; x += S) ctx.drawImage(macroTex, x, y, S, S);
  ctx.restore();
};

// ---------------------------------------------------------------- BRILHO DO CÉU NA ÁGUA
// Duas camadas de reflexos (riscos curtos e claros) deslizam devagar em direções diferentes e
// pulsam fora de fase: a água cintila sem repetir o mesmo desenho em cada quadrado. Só nas casas de água.
let glintTex = null;
function glintTexture() {
  const S = 192, c = mk(S, S), x = c.getContext('2d'), r = RV.rng(4242);
  for (let i = 0; i < 70; i++) {
    const gx = r() * S, gy = r() * S, len = 2 + r() * 6, a = 0.25 + r() * 0.55;
    x.fillStyle = `rgba(214,240,255,${a.toFixed(2)})`;
    for (const ox of [0, -S, S]) for (const oy of [0, -S, S]) { x.fillRect(Math.round(gx + ox), Math.round(gy + oy), Math.round(len), 1); if (len > 5) x.fillRect(Math.round(gx + ox + 1), Math.round(gy + oy) - 1, Math.round(len - 3), 1); }
  }
  return c;
}
SP.waterGlint = (ctx, tiles, ox, oy, tms) => {
  if (!glintTex) glintTex = glintTexture(); const S = 192;
  ctx.save(); ctx.beginPath(); for (let i = 0; i < tiles.length; i += 2) ctx.rect(tiles[i], tiles[i + 1], 32, 32); ctx.clip();
  ctx.globalCompositeOperation = 'screen';
  const layers = [[0.011, 0.004, 0], [-0.007, 0.006, 2.1]];
  for (const [vx, vy, ph] of layers) {
    ctx.globalAlpha = 0.28 + 0.22 * Math.sin(tms / 1300 + ph);
    const sx = -((((ox + tms * vx) % S) + S) % S), sy = -((((oy + tms * vy) % S) + S) % S);
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (let i = 0; i < tiles.length; i += 2) { minX = Math.min(minX, tiles[i]); minY = Math.min(minY, tiles[i + 1]); maxX = Math.max(maxX, tiles[i] + 32); maxY = Math.max(maxY, tiles[i + 1] + 32); }
    const startX = sx + Math.floor((minX - sx) / S) * S, startY = sy + Math.floor((minY - sy) / S) * S;
    for (let y = startY; y < maxY; y += S) for (let x = startX; x < maxX; x += S) ctx.drawImage(glintTex, Math.round(x), Math.round(y));
  }
  ctx.restore();
};

// ---------------------------------------------------------------- FUNDO DA ÁGUA
// De vez em quando: pedrinhas vistas através da água rasa, ou algas na água funda (meio apagadas pela água).
const subCache = {};
SP.subaqua = (deep, h) => {
  const kind = h % 17; if (kind > 1) return null; const v = (h >>> 5) & 3, key = deep + ':' + kind + ':' + v + ':' + SP.Q;
  if (subCache[key] !== undefined) return subCache[key];
  const q = SP.Q, c = mk(32 * q, 32 * q), x = c.getContext('2d'); x.scale(q, q); const r = RV.rng(h % 7919 + (deep ? 99 : 7));
  if (!deep) {
    for (let i = 0; i < 3 + v; i++) { const px = 6 + r() * 20, py = 6 + r() * 20, rw = 1.5 + r() * 2.2;
      x.fillStyle = 'rgba(48,60,58,0.68)'; x.beginPath(); x.ellipse(px, py, rw, rw * 0.7, 0, 0, 7); x.fill();
      x.fillStyle = 'rgba(180,210,200,0.55)'; x.fillRect(Math.round(px - rw / 2), Math.round(py - rw * 0.6), 1, 1); }
  } else {
    x.strokeStyle = 'rgba(40,110,70,0.72)'; x.lineWidth = 1.4;
    for (let i = 0; i < 3 + v; i++) { const bx = 8 + r() * 16, by = 26 - r() * 4, hgt = 8 + r() * 10, sw = (r() - 0.5) * 6; x.beginPath(); x.moveTo(bx, by); x.quadraticCurveTo(bx + sw, by - hgt / 2, bx - sw / 2, by - hgt); x.stroke(); }
  }
  c._q = q; return (subCache[key] = c);
};

// ---------------------------------------------------------------- BARCO NO CAIS
// Barco de viagem desenhado em detalhe: casco de tábuas com friso e quilha, mastro, vela com sombra e
// bandeira. `bob` (0–3) é o quadro do balanço na água; `beached` deita o barco em terra, sem balanço.
const boatCache = {};
SP.boatHD = (bob = 0, beached = false) => {
  const key = bob + ':' + beached + ':' + SP.Q; if (boatCache[key]) return boatCache[key];
  const W = 56, H = 52, q = SP.Q, c = mk(W * q, H * q), x = c.getContext('2d'); x.scale(q, q);
  const tilt = beached ? -0.08 : [0, 0.03, 0, -0.03][bob], lift = beached ? 0 : [0, -0.6, -1, -0.6][bob];
  x.translate(W / 2, 40 + lift); x.rotate(tilt);
  // casco
  const hull = new Path2D(); hull.moveTo(-25, -9); hull.lineTo(25, -11); hull.quadraticCurveTo(22, 3, 13, 7); hull.lineTo(-15, 7); hull.quadraticCurveTo(-24, 2, -25, -9); hull.closePath();
  const hg = x.createLinearGradient(0, -11, 0, 7); hg.addColorStop(0, '#9a6638'); hg.addColorStop(0.45, '#7a4a26'); hg.addColorStop(1, '#4a2a16');
  x.fillStyle = hg; x.fill(hull); x.save(); x.clip(hull);
  x.strokeStyle = 'rgba(40,22,10,0.55)'; x.lineWidth = 0.8; for (const yy of [-5, -1, 3]) { x.beginPath(); x.moveTo(-26, yy); x.lineTo(26, yy - 1.5); x.stroke(); }
  x.fillStyle = 'rgba(255,220,160,0.18)'; x.fillRect(-26, -10, 52, 2);
  x.restore();
  x.strokeStyle = '#2c180c'; x.lineWidth = 1; x.stroke(hull);
  x.fillStyle = '#c8955a'; x.fillRect(-24, -11.5, 49, 1.6); x.fillStyle = '#3a2210'; x.fillRect(-24, -10, 49, 0.8);  // friso da borda
  x.fillStyle = '#5a3a1e'; for (const px of [-14, 0, 14]) x.fillRect(px, -12.5, 2, 1.6);                              // toletes
  // mastro, vela e bandeira
  x.fillStyle = '#4a2c14'; x.fillRect(-1.5, -38, 3, 28); x.fillStyle = '#7a5030'; x.fillRect(-1.5, -38, 1, 28);
  const sail = new Path2D(); sail.moveTo(2, -36); sail.quadraticCurveTo(15, -25, 19, -13); sail.lineTo(2, -13); sail.closePath();
  const sg = x.createLinearGradient(2, -36, 19, -13); sg.addColorStop(0, '#f4ecd8'); sg.addColorStop(1, '#cbbd9c'); x.fillStyle = sg; x.fill(sail);
  x.strokeStyle = 'rgba(90,70,40,0.6)'; x.lineWidth = 0.7; x.stroke(sail); x.beginPath(); x.moveTo(3, -25); x.quadraticCurveTo(10, -22, 14, -18); x.stroke();
  const jib = new Path2D(); jib.moveTo(-2, -33); jib.lineTo(-17, -13); jib.lineTo(-2, -13); jib.closePath();
  const jg = x.createLinearGradient(-17, -13, -2, -33); jg.addColorStop(0, '#d9ccaa'); jg.addColorStop(1, '#efe5cc'); x.fillStyle = jg; x.fill(jib); x.stroke(jib);
  x.fillStyle = '#b8302a'; x.beginPath(); x.moveTo(1.5, -38); x.lineTo(9, -36.5 + bob * 0.4); x.lineTo(1.5, -35); x.fill();
  x.strokeStyle = 'rgba(40,25,10,0.7)'; x.lineWidth = 0.6; x.beginPath(); x.moveTo(0, -37); x.lineTo(24, -11); x.moveTo(0, -37); x.lineTo(-24, -9); x.stroke(); // cabos
  c._q = q; return (boatCache[key] = c);
};

// ---------------------------------------------------------------- DESGASTE DOS PISOS CONSTRUÍDOS
// Em lajotas, mármore e arenito: rachaduras, cantos lascados, laje mais escura e (no arenito) areia
// acumulada, sorteados por casa. Quebra a monotonia de pátios e salões grandes.
const wCache2 = {};
SP.desgaste = (gi, h) => {
  const gd = RV.GROUNDS[gi]; if (!gd || gd.pat !== 'tiles') return null;
  const kind = h % 13; if (kind > 4) return null; const v = (h >>> 4) & 3; const key = gi + ':' + kind + ':' + v + ':' + SP.Q;
  if (wCache2[key] !== undefined) return wCache2[key];
  const q = SP.Q, c = mk(32 * q, 32 * q), x = c.getContext('2d'); x.scale(q, q); const r = RV.rng(h % 9973 + gi * 31);
  const dark = 'rgba(20,14,10,0.5)', lite = 'rgba(255,245,220,0.35)';
  const px = (X, Y, col) => { x.fillStyle = col; x.fillRect(Math.round(X), Math.round(Y), 1, 1); };
  const line = (x0, y0, x1, y1, col) => { const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) | 0; for (let i = 0; i <= n; i++) px(x0 + (x1 - x0) * i / (n || 1), y0 + (y1 - y0) * i / (n || 1), col); };
  const blob = (cx, cy, rx, ry, col) => { x.fillStyle = col; for (let Y = -ry; Y <= ry; Y++) { const w = Math.round(rx * Math.sqrt(Math.max(0, 1 - (Y * Y) / (ry * ry)))); x.fillRect(Math.round(cx - w), Math.round(cy + Y), w * 2, 1); } };
  if (kind === 0 || kind === 1) { // rachadura em zigue-zague
    // cada rachadura segue uma direção sorteada, quebrando para os lados a cada trecho
    const ang = r() * Math.PI * 2, ca = Math.cos(ang), sa = Math.sin(ang); let X = 16 - ca * 9, Y = 16 - sa * 9;
    for (let i = 0; i < 4; i++) { const len = 3 + r() * 3, side = (r() - 0.5) * 4; const nx = X + ca * len - sa * side, ny = Y + sa * len + ca * side; line(X, Y, nx, ny, dark); line(X + 1, Y + 1, nx + 1, ny + 1, lite); X = nx; Y = ny; }
  } else if (kind === 2) { // canto lascado
    const cx = v & 1 ? 27 : 4, cy = v & 2 ? 27 : 4; blob(cx, cy, 3, 2, 'rgba(25,18,12,0.45)'); px(cx + 1, cy - 1, lite);
  } else if (kind === 3) { // laje gasta, mais escura
    x.fillStyle = 'rgba(30,22,16,0.16)'; x.fillRect(2 + v * 3, 3 + v * 2, 12, 9);
  } else if (gd.k === 'sandstone') { // areia trazida pelo vento
    blob(8 + v * 5, 24, 9, 4, 'rgba(214,180,118,0.75)'); blob(11 + v * 5, 23, 5, 2, 'rgba(240,212,150,0.7)');
  } else { // musgo entre as pedras
    for (let i = 0; i < 7; i++) px(4 + r() * 24, 4 + r() * 24, 'rgba(70,110,60,0.6)');
  }
  c._q = q;
  return (wCache2[key] = c);
};

// ---------------------------------------------------------------- TRANSIÇÕES ARREDONDADAS
// a borda do terreno vizinho entra no tile em curva suave, com uma linha de sombra e uma de luz
const bCache = {};
function edgeMask(seed) {
  const r = RV.rng(seed), phase = r() * Math.PI * 2;
  // borda mais funda e irregular: o terreno vizinho avança até ~11 px, em ondas de tamanhos diferentes
  return (i) => 5.5 + Math.sin(i * Math.PI / 32) * (Math.sin(i * 0.21 + phase) * 4.2 + Math.sin(i * 0.57 + phase * 1.7) * 1.6 + Math.sin(i * 1.3 + phase) * 0.6);
}
function maskedFrom(gi, variant, test) {
  const q = SP.Q, N = 32 * q; const tex = groundHD(gi, variant, 0); const ctx = tex.getContext('2d'); const src = new Uint32Array(ctx.getImageData(0, 0, N, N).data.buffer);
  const d = new Uint32Array(N * N);
  for (let Y = 0; Y < N; Y++) for (let X = 0; X < N; X++) { const m = test(X / q + 0.5 / q, Y / q + 0.5 / q);
    if (m > 0) d[Y * N + X] = m > 1.2 ? src[Y * N + X] : m > 0.6 ? mul(src[Y * N + X], 0.82) : pack(0, 0, 0, 60); }
  return toCanvas(d, N, N, q);
}
SP.edgeMask = edgeMask; SP.groundVariant = groundVariant; // usados também por obliquo-jogo.js
SP.border = (gi, side, tx = 0, ty = 0) => {
  const v = groundVariant(tx, ty), key = [gi, side, v, SP.Q].join(':');
  if (bCache[key]) return bCache[key];
  const dep = edgeMask(gi * 31 + v * 97 + side.charCodeAt(0));
  return (bCache[key] = maskedFrom(gi, v, (x, y) => {
    const [i, dd] = side === 'n' ? [x, y] : side === 's' ? [x, 32 - y] : side === 'w' ? [y, x] : [y, 32 - x];
    return dep(i) - dd + 0.5;
  }));
};
// Espuma que acompanha a borda ondulada da margem (mesma curva de SP.border), com o tracejado andando.
const bfCache = {};
SP.borderFoam = (gi, side, tx = 0, ty = 0, fr = 0) => {
  const v = groundVariant(tx, ty), key = [gi, side, v, fr & 7, SP.Q].join(':');
  if (bfCache[key]) return bfCache[key];
  const dep = edgeMask(gi * 31 + v * 97 + side.charCodeAt(0)), q = SP.Q, c = mk(32 * q, 32 * q), x = c.getContext('2d'); x.scale(q, q);
  for (let i = 0; i < 32; i++) {
    const d = dep(i + 0.5) + 0.6, on = (i + fr) % 5 < 3; if (!on) continue;
    const put = (dd, a) => { x.fillStyle = `rgba(236,248,250,${a})`; if (side === 'n') x.fillRect(i, dd, 1, 1); else if (side === 's') x.fillRect(i, 31 - dd, 1, 1); else if (side === 'w') x.fillRect(dd, i, 1, 1); else x.fillRect(31 - dd, i, 1, 1); };
    put(Math.round(d), 0.8); if ((i + fr) % 5 === 1) put(Math.round(d + 1.6), 0.4);
  }
  c._q = q; return (bfCache[key] = c);
};
SP.corner = (gi, c, inner, tx = 0, ty = 0) => {
  const v = groundVariant(tx, ty), key = [gi, c, inner, v, SP.Q].join(':');
  if (bCache[key]) return bCache[key];
  const cx = c[1] === 'w' ? 0 : 32, cy = c[0] === 'n' ? 0 : 32;
  const radius = (inner ? 9.5 : 5.2) + (v % 3 - 1) * 0.4;
  return (bCache[key] = maskedFrom(gi, v, (x, y) => {
    const ax = Math.abs(x - cx), ay = Math.abs(y - cy);
    if (!inner) return radius - Math.hypot(ax, ay) + 0.5;
    if (ax >= radius || ay >= radius) return 0;
    return Math.hypot(ax - radius, ay - radius) - radius + 0.5;
  }));
};
// espuma na beira da água (animada)
const fCache = {};
SP.foam = (side, fr) => { const q = SP.Q, key = side + ':' + fr + ':' + q; if (fCache[key]) return fCache[key]; const N = 32 * q; const d = new Uint32Array(N * N); const t = (fr / 8) * Math.PI * 2;
  for (let Y = 0; Y < N; Y++) for (let X = 0; X < N; X++) { const x = X / q, y = Y / q; const [i, dd] = side === 'n' ? [x, y] : side === 's' ? [x, 32 - y] : side === 'w' ? [y, x] : [y, 32 - x];
    const edge = 5.2 + Math.sin(i * 0.5 + t) * 1.2; const w = dd - edge; if (w > -0.6 && w < 1.6 && Math.sin(i * 1.3 - t * 2) > -0.2) d[Y * N + X] = pack(235, 245, 255, w < 0.6 ? 210 : 110); else if (w >= 1.6 && w < 3 && Math.sin(i * 0.8 + t) > 0.6) d[Y * N + X] = pack(220, 235, 255, 70); }
  return (fCache[key] = toCanvas(d, N, N, q)); };
// sombra no chão ao pé de uma parede (norte) ou ao lado dela (oeste): oclusão que cai suavemente; 'nw' é o canto
const WALL_SHADE_REACH = 12, WALL_SHADE_ALPHA = 125;
SP.wallShade = (side) => { const q = SP.Q, key = 'ws:' + side + ':' + q; if (fCache[key]) return fCache[key]; const N = 32 * q; const d = new Uint32Array(N * N);
  for (let Y = 0; Y < N; Y++) for (let X = 0; X < N; X++) {
    const x = X / q, y = Y / q; const dd = side === 'nw' ? Math.hypot(x, y) : (side === 'n' ? y : x);
    const a = dd < WALL_SHADE_REACH ? Math.pow(1 - dd / WALL_SHADE_REACH, 1.7) * WALL_SHADE_ALPHA : 0; if (a > 0) d[Y * N + X] = pack(10, 8, 18, a | 0); }
  return (fCache[key] = toCanvas(d, N, N, q)); };
// sombra oval sob criaturas e objetos
SP.shadow = (w) => { const key = 'sh:' + w; if (fCache[key]) return fCache[key]; const W = Math.round(w), H = Math.max(4, Math.round(w * 0.38)); const c = mk(W, H); const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(W / 2, H / 2, 0, W / 2, H / 2, W / 2); g.addColorStop(0, 'rgba(0,0,0,0.3)'); g.addColorStop(0.7, 'rgba(0,0,0,0.16)'); g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.setTransform(1, 0, 0, H / W, 0, 0); ctx.fillStyle = g; ctx.fillRect(0, 0, W, W); return (fCache[key] = c); };

// ---------------------------------------------------------------- LUZ DE CONTORNO (objetos e itens)
// destaca as bordas viradas para a luz (noroeste) e escurece as do lado oposto: dá volume sem mudar o desenho
function rim(c, strength = 1) {
  const w = c.width, h = c.height; const ctx = c.getContext('2d'); const id = ctx.getImageData(0, 0, w, h); const d = new Uint32Array(id.data.buffer); const o = new Uint32Array(d);
  const A = (x, y) => (x < 0 || y < 0 || x >= w || y >= h ? 0 : d[y * w + x] >>> 24); const s = Math.max(1, Math.round((c._q || 1)));
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const v = d[y * w + x]; if ((v >>> 24) < 200) continue;
    const lit = A(x - s, y) < 100 || A(x, y - s) < 100, dark = A(x + s, y) < 100 || A(x, y + s) < 100;
    if (lit && !dark) o[y * w + x] = mix(v, pack(255, 250, 230, 255), 0.22 * strength); else if (dark && !lit) o[y * w + x] = mul(v, 1 - 0.2 * strength); }
  const n = mk(w, h); const nctx = n.getContext('2d'); const nid = nctx.createImageData(w, h); new Uint32Array(nid.data.buffer).set(o); nctx.putImageData(nid, 0, 0); n._q = c._q; return n;
}

// ---------------------------------------------------------------- PAREDES EM RELEVO
const wCache = {};
function wallHD(k, od, variant, facade, tx = 0, ty = 0) {
  const q = SP.Q; const W = 40 * q; const d = new Uint32Array(W * W); const [base, dark, light] = od.c.map((h) => C(h)); const r = RV.rng(RV.hashStr(k) + 5 + variant * 17);
  const n2 = noise(RV.hashStr(k) + 1 + variant * 31, 8), n3 = noise(RV.hashStr(k) + 2 + variant * 43, 16);
  const rocky = k === 'w_cave' || k === 'w_obsidian', leafy = k === 'w_hedge' || k === 'w_jungle', icy = k === 'w_ice' || k === 'w_crystal', wood = k === 'w_wood';
  const pts = []; for (let i = 0; i < 9; i++) pts.push([r() * 32, r() * 32, r()]);
  const topCol = (x, y) => {
    if (wood) { const ring = Math.sin(Math.hypot(x - 16, y - 16) * 1.1 + n2(x / 3, y / 3) * 3); const plank = (y % 8) < 1; return plank ? mul(dark, 0.85) : ring > 0.7 ? mul(light, 0.9) : mix(light, base, 0.3 + n3(x / 2, y / 2) * 0.3); }
    if (leafy) { const t = n2(x / 2.2, y / 2.2) + n3(x, y) * 0.5; return t > 1.0 ? mul(light, 1.15) : t > 0.75 ? light : t > 0.55 ? base : mul(base, 0.75); }
    if (icy) { // facetas de cristal: cada uma com tom próprio e aresta clara (antes eram riscos diagonais)
      let b1 = 1e9, b2 = 1e9, bp = null; for (const p of pts) { const dd = (x - p[0]) ** 2 + (y - p[1]) ** 2; if (dd < b1) { b2 = b1; b1 = dd; bp = p; } else if (dd < b2) b2 = dd; }
      const e = Math.sqrt(b2) - Math.sqrt(b1), facet = bp[2] < 0.35 ? base : bp[2] < 0.7 ? mix(light, base, 0.4) : mix(light, pack(255, 255, 255, 255), 0.25);
      return e < 0.8 ? mix(light, pack(255, 255, 255, 255), 0.7) : e < 1.8 ? mix(facet, light, 0.35) : mix(facet, dark, n2(x / 4, y / 4) * 0.25);
    }
    if (rocky) { let b1 = 1e9, b2 = 1e9, bp = null; for (const p of pts) { const dd = (x - p[0]) ** 2 + (y - p[1]) ** 2; if (dd < b1) { b2 = b1; b1 = dd; bp = p; } else if (dd < b2) b2 = dd; } const e = Math.sqrt(b2) - Math.sqrt(b1); const tone = bp[2] < 0.4 ? base : bp[2] < 0.75 ? light : mix(base, dark, 0.4); return e < 0.9 ? mul(dark, 0.7) : e < 2 ? mul(tone, 1.15) : tone; }
    // tijolos com rejunte e relevo
    const row = Math.floor(y / 6), off = row % 2 ? 7 : 0, lx = (x + off) % 14, ly = y % 6; const tone = [light, mix(light, base, 0.35), mix(light, base, 0.15)][(Math.floor((x + off) / 14) + row) % 3];
    if (ly < 0.9 || lx < 0.9) return mul(base, 0.7); if (ly < 1.9 || lx < 1.9) return mul(tone, 1.12); if (ly > 5 || lx > 13) return mul(tone, 0.86); return n3(x, y) > 0.8 ? mul(tone, 0.92) : tone;
  };
  for (let Y = 0; Y < W; Y++) for (let X = 0; X < W; X++) { const x = X / q, y = Y / q; let c = 0;
    if (x < 32 && y < 32) c = topCol(x, y);
    else if (x >= 32 && y >= 8 && x - 32 <= y - 8) { const t = n2(x / 3, y / 3); c = mix(dark, mul(dark, 0.7), (x - 32) / 8 * 0.5 + (t - 0.5) * 0.3); if (!leafy && !icy && !rocky && ((y - 8) % 6) < 0.9) c = mul(c, 0.75); }
    else if (y >= 32 && x >= 8 && y - 32 <= x - 8) { const t = n2(x / 3, y / 3); c = mix(base, mul(base, 0.72), (y - 32) / 8 * 0.6 + (t - 0.5) * 0.25); if (!leafy && !icy && !rocky && (((x + (Math.floor((y - 32) / 4) % 2) * 6) % 12) < 0.9 || ((y - 32) % 4) < 0.9)) c = mul(c, 0.78); }
    if (c) { if (k === 'w_ruin' && n3(x * 1.5, y * 1.5) > 0.83) c = 0; if (c && (k === 'w_stone' || k === 'w_ruin' || rocky) && y > 26 && n2(x / 2, y) > 0.7) c = mix(c, C('#3a6a2a'), 0.55); d[Y * W + X] = c; } }
  // contorno escuro
  const o = new Uint32Array(d); for (let Y = 0; Y < W; Y++) for (let X = 0; X < W; X++) { if (d[Y * W + X] >>> 24) continue; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const xx = X + dx, yy = Y + dy; if (xx < 0 || yy < 0 || xx >= W || yy >= W) continue; const c = d[yy * W + xx]; if ((c >>> 24) > 120) { o[Y * W + X] = mul(c, 0.32); break; } } }
  const canvas = toCanvas(o, W, W, q);
  const texture = SP.wallArt && SP.wallArt(k, tx, ty);
  if (texture) {
    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    ctx.globalCompositeOperation = 'source-atop';
    ctx.globalAlpha = k === 'w_ruin' ? 0.58 : 0.8;
    if (k === 'w_ruin') ctx.filter = 'saturate(0.35)';
    if (variant & 1) {
      ctx.translate(32 * q, 0);
      ctx.scale(-1, 1);
    }
    ctx.drawImage(texture, 0, 0, 32 * q, 32 * q);
  }
  if (facade) {
    const ctx = canvas.getContext('2d');
    ctx.setTransform(q, 0, 0, q, 0, 0);
    ctx.globalAlpha = 1;
    ctx.filter = 'none';
    ctx.globalCompositeOperation = 'source-atop';
    ctx.fillStyle = k === 'w_wood' ? '#523322' : '#392b31';
    ctx.fillRect(0, 23, 32, 3);
    ctx.fillRect(0, 31, 34, 3);
    ctx.fillStyle = k === 'w_brick' ? '#d79a66' : '#b2a28a';
    ctx.fillRect(0, 23, 32, 1);
    ctx.fillRect(0, 31, 34, 1);
    if (variant !== 0) {
      ctx.fillStyle = '#322629';
      ctx.fillRect(9, 25, 14, 7);
      ctx.fillStyle = variant === 2 ? '#c59058' : '#6a8184';
      ctx.fillRect(11, 26, 10, 4);
      ctx.fillStyle = '#322629';
      ctx.fillRect(15, 25, 2, 6);
    }
  }
  return canvas;
}
const clearCaches = SP.clearCaches;
SP.clearCaches = () => {
  clearCaches();
  for (const cache of [gCache, bCache, wCache]) {
    for (const key of Object.keys(cache)) delete cache[key];
  }
};
const _obj = SP.obj;
SP.obj = (k, x = 0, y = 0, _t = 0, facade = false) => {
  const od = RV.OBJECTS[RV.O[k]];
  const variant = od?.w ? groundVariant(x, y) % 3 : 0;
  const art = od?.w && SP.wallArtIndex ? SP.wallArtIndex(k, x, y) : 0;
  const key = [k, SP.Q, variant, facade, art].join('|');
  if (wCache[key]) return wCache[key];
  if (od?.w) return (wCache[key] = wallHD(k, od, variant, facade, x, y));
  const c = _obj(k);
  const flat = ['web', 'door', 'stairs_down', 'ladder', 'hole', 'pathway'].includes(k);
  return (wCache[key] = flat ? c : rim(c, od?.big ? 0.9 : 1));
};

// ---------------------------------------------------------------- ÍCONES DE ITENS (64 px)
const iCache = {};
const _item = SP.item;
function itemHD(k) {
  const it = RV.ITEMS[k]; if (!it || !it.spr) return _item(k); const s = it.spr; const c = s.c, c2 = s.c2 || '#5a3a1a';
  const b = new SP.Buf(32, 32, 2); SP._u.seed(RV.hashStr(k)); const sc = s.s || 1; b.tf(sc, 16 - 16 * sc, 16 - 16 * sc);
  const L = (hex, f) => toHex(shade(hex, f)); const wood = '#6a4424', woodL = '#8a5c34', steelHi = '#f4f8ff';
  const blade = (x0, y0, x1, y1, col, w) => { b.line(x0, y0, x1, y1, L(col, 0.75), w + 1); b.line(x0, y0, x1, y1, col, w); const nx = (y1 - y0), ny = -(x1 - x0), ln = Math.hypot(nx, ny) || 1; b.line(x0 + nx / ln * 0.7, y0 + ny / ln * 0.7, x1 + nx / ln * 0.7, y1 + ny / ln * 0.7, L(col, 1.45), 0.6); b.line(x0 - nx / ln * 0.2, y0 - ny / ln * 0.2, x1 - nx / ln * 0.2, y1 - ny / ln * 0.2, L(col, 0.85), 0.5); };
  const handle = (x0, y0, x1, y1, w) => { b.line(x0, y0, x1, y1, wood, w); for (let t = 0.15; t < 1; t += 0.25) b.px(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, woodL); };
  const gemAt = (x, y, rr, col) => { b.ell(x, y, rr, rr, col); b.px(x - rr * 0.4, y - rr * 0.4, '#ffffff'); };
  switch (s.k) {
    case 'sword': blade(10, 22, 24, 6, c, 2.4); b.tri(24, 6, 26, 4, 25, 7.5, L(c, 1.3)); b.line(7, 18.5, 13.5, 25, c2, 2.2); b.line(7.5, 18.5, 13, 24, L(c2, 1.4), 0.6); handle(5.5, 27, 9.5, 23, 2); b.ell(5, 27.5, 1.6, 1.6, c2); break;
    case 'axe': handle(7, 27, 21, 9, 2.2); b.ell(22, 11, 6, 6.6, c); b.ell(24, 10.5, 2.6, 5, L(c, 1.35)); b.line(26.5, 5.5, 27.5, 15, L(c, 1.6), 0.6); b.ell(19.5, 12.5, 2, 2, L(c, 0.7)); break;
    case 'club': handle(7, 27, 18, 14, 2.6); b.ell(21, 10.5, 6, 6, c); b.ell(19.5, 9, 2.6, 2.4, L(c, 1.35)); for (let i = 0; i < 7; i++) { const a = i * 0.9, x = 21 + Math.cos(a) * 5.4, y = 10.5 + Math.sin(a) * 5.4; b.tri(x - 0.8, y, x + 0.8, y, x + Math.cos(a) * 2, y + Math.sin(a) * 2, '#d8d8e0'); } break;
    case 'bow': for (let t = -11; t <= 11; t += 0.5) { const x = 9 + Math.cos(t / 7.5) * 8 - 4, y = 16 + t; b.px(x, y, L(c, 0.8)); b.px(x - 0.5, y, c); } b.px(9.5, 5.5, L(c, 1.4)); b.px(9.5, 26.5, L(c, 1.4)); b.line(8.4, 5, 8.4, 27, '#e8e0d0', 0.5); b.rect(10, 14.5, 3, 3, c2); break;
    case 'xbow': b.line(8, 24, 22, 10, c, 3); b.line(8, 24, 22, 10, L(c, 1.3), 0.8); b.line(11, 7, 25, 21, '#8a8a92', 2); b.line(11, 7, 25, 21, '#c8c8d0', 0.6); b.line(11, 7, 18, 14, '#e8e0d0', 0.5); b.line(25, 21, 18, 14, '#e8e0d0', 0.5); b.tri(22, 8, 26, 6, 24, 11, '#c0c0c8'); break;
    case 'spear': handle(5, 27, 21, 11, 1.6); b.tri(20, 8, 27, 5, 24.5, 12.5, c); b.line(21.5, 10, 26, 6, L(c, 1.5), 0.6); b.line(19, 12, 21, 14, c2, 1.5); break;
    case 'arrow': for (let i = 0; i < 3; i++) { const o = i * 4; b.line(6 + o, 24, 20 + o, 10, '#b08a5a', 1); b.tri(19 + o, 8, 23.5 + o, 6.5, 22 + o, 11, '#d8d8e0'); b.px(22 + o, 8, '#ffffff'); b.tri(5 + o, 23, 8 + o, 23, 6 + o, 26, c); b.tri(5 + o, 23, 6 + o, 26, 3.5 + o, 25.5, L(c, 0.75)); } break;
    case 'wand': b.line(9, 24, 21, 10, c, 2.6); b.line(9.5, 23, 20.5, 10, L(c, 1.35), 0.6); b.line(9, 24, 11, 21.7, '#d0b040', 2.8); b.ell(22, 9, 3.4, 3.4, c2); b.ell(21.2, 8.2, 1.3, 1.3, L(c2, 1.6)); b.px(24.5, 6.5, '#ffffff'); b.px(19, 6, L(c2, 1.5)); break;
    case 'rod': b.line(8, 25, 21, 10, c, 2.2); b.line(8.5, 24, 20.5, 10, L(c, 1.35), 0.6); for (let t = 0; t < 4; t++) b.px(10 + t * 3, 22 - t * 3.4, '#d0b040'); b.tri(19, 5.5, 26, 8, 21, 14, c2); b.tri(19, 5.5, 22, 9, 21, 14, L(c2, 1.4)); b.px(21.5, 8, '#ffffff'); break;
    case 'shield': b.ell(16, 15.5, 10.5, 11.5, L(c, 0.7)); b.ell(16, 15, 9.6, 10.6, c); b.ell(16, 15, 6.2, 7.2, c2); b.ell(14.5, 12.5, 2.4, 2.6, L(c2, 1.3)); b.ell(16, 15, 2.6, 2.6, '#e0c040'); b.px(15, 14, '#fff6c0'); for (let a = 0; a < 6.3; a += 0.785) b.px(16 + Math.cos(a) * 8.4, 15 + Math.sin(a) * 9.4, '#d8d8e0'); break;
    case 'helmet': b.ell(16, 15.5, 10, 9.5, c); b.rect(6, 16.5, 20, 6.5, c); b.ell(13, 11.5, 4, 3, L(c, 1.35)); b.rect(14, 18, 4, 7, L(c2, 0.8)); b.rect(8, 18, 5, 2, '#1a1a20'); b.rect(19, 18, 5, 2, '#1a1a20'); b.line(6.5, 15.5, 25.5, 15.5, c2, 1.2); for (let x = 8; x <= 24; x += 4) b.px(x, 15.5, '#e8e8f0'); break;
    case 'hat': b.ell(16, 23.5, 13.5, 4.2, L(c, 0.8)); b.ell(16, 23, 13, 3.6, c); b.tri(16, 2, 8.5, 22, 23.5, 22, c); b.tri(16, 2, 12, 21, 15, 21, L(c, 1.3)); b.line(10, 20, 22, 20, c2, 2.2); b.px(16, 3, c2); b.px(18, 20, '#ffe080'); break;
    case 'crown': b.rect(7, 13, 18, 10, c); for (let i = 0; i < 4; i++) b.tri(7 + i * 6, 13, 11 + i * 6, 13, 9 + i * 6, 5.5, c); b.line(7, 14, 25, 14, L(c, 1.4), 0.8); b.line(7, 22, 25, 22, L(c, 0.7), 0.8); gemAt(16, 18, 2.4, c2); gemAt(10, 18, 1.6, c2); gemAt(22, 18, 1.6, c2); break;
    case 'armor': b.rect(8, 7, 16, 19, c); b.rect(4, 8, 6, 9, c); b.rect(22, 8, 6, 9, c); b.ell(6.5, 9.5, 2.8, 2.4, L(c, 1.3)); b.ell(25.5, 9.5, 2.8, 2.4, L(c, 1.1)); b.rect(10, 9, 5, 8, L(c, 1.2)); b.line(16, 8, 16, 25, L(c2, 0.9), 1); b.rect(12, 5.5, 8, 3, c2); b.line(9, 19, 23, 19, L(c, 0.75), 1); b.line(9, 22.5, 23, 22.5, L(c, 0.75), 1); for (const y of [11, 15, 19]) b.px(16, y, '#e0c040'); break;
    case 'robe': b.tri(16, 5, 5, 28, 27, 28, c); b.rect(4, 8, 6, 8, c); b.rect(22, 8, 6, 8, c); b.tri(16, 6, 9, 27, 14, 27, L(c, 1.25)); b.line(16, 6, 16, 27, c2, 1.2); b.line(6, 27.5, 26, 27.5, c2, 1); b.line(4, 15.5, 10, 15.5, c2, 1); b.line(22, 15.5, 28, 15.5, c2, 1); break;
    case 'legs': b.rect(9, 5, 14, 6, c); b.rect(9, 10, 6, 17, c); b.rect(17, 10, 6, 17, c); b.rect(10, 11, 2, 14, L(c, 1.25)); b.rect(18, 11, 2, 14, L(c, 1.25)); b.line(9, 7, 22.5, 7, c2, 1.2); b.px(16, 7, '#e0c040'); b.line(9, 18, 15, 18, L(c, 0.75)); b.line(17, 18, 23, 18, L(c, 0.75)); break;
    case 'boots': b.rect(7, 8, 6, 14, c); b.rect(7, 20, 10, 6, c); b.rect(18, 8, 6, 14, c); b.rect(18, 20, 10, 6, c); b.rect(8, 9, 2, 11, L(c, 1.25)); b.rect(19, 9, 2, 11, L(c, 1.25)); b.line(7, 25.5, 17, 25.5, L(c, 0.6), 1); b.line(18, 25.5, 28, 25.5, L(c, 0.6), 1); b.line(7, 10, 12.5, 10, c2, 1.2); b.line(18, 10, 23.5, 10, c2, 1.2); break;
    case 'ring': for (let a = 0; a < 6.3; a += 0.05) { const x = 16 + Math.cos(a) * 6, y = 19 + Math.sin(a) * 5; b.px(x, y, a > 3.4 && a < 5.9 ? L(c, 1.4) : a < 1.6 ? L(c, 0.7) : c); b.px(16 + Math.cos(a) * 6.6, 19 + Math.sin(a) * 5.5, L(c, 0.85)); } b.tri(16, 9, 12.5, 13, 19.5, 13, c); gemAt(16, 11.5, 3, c2); break;
    case 'amulet': b.line(9, 5, 16, 17, L(c, 0.9), 0.8); b.line(23, 5, 16, 17, L(c, 0.9), 0.8); for (let t = 0; t < 1; t += 0.14) { b.px(9 + 7 * t, 5 + 12 * t, L(c, 1.4)); b.px(23 - 7 * t, 5 + 12 * t, L(c, 1.4)); } b.ell(16, 21, 5.4, 5.9, c); b.ell(16, 21, 3.3, 3.7, c2); b.ell(15, 19.8, 1.2, 1.3, L(c2, 1.7)); break;
    case 'backpack': b.ell(16, 18, 10, 11, c); b.ell(13, 14, 5, 5, L(c, 1.2)); b.rect(9, 12, 14, 6, c2); b.line(12, 6, 12, 10, c2, 2); b.line(20, 6, 20, 10, c2, 2); b.rect(14, 15, 4, 3, '#d0b040'); b.line(9, 24, 23, 24, L(c, 0.7)); break;
    case 'potion': b.ell(16, 20, 8.5, 8.5, '#a8c8d8'); b.ell(16, 21, 7.4, 6.6, c); b.ell(16, 18.2, 6.6, 1.6, L(c, 1.35)); b.rect(13, 6, 6, 8, '#c8e0e8'); b.rect(14, 7, 1.5, 6, '#ffffff'); b.rect(12, 3.5, 8, 3.5, '#8a6a3a'); b.line(12, 4, 20, 4, '#b08a5a', 0.6); b.ell(12.5, 17, 1.8, 3, '#ffffff', { flat: 1 }); b.px(18, 23, L(c, 1.6)); b.px(15, 25, L(c, 1.5)); break;
    case 'food':
      if (/^(peixe|enguia)/.test(k)) {
        const eel = k.startsWith('enguia'), h = eel ? 3 : 6;
        b.tri(8, 17, 3, 10, 4, 23, L(c, 0.8));
        b.ell(16, 16, 10, h, c);
        b.ell(17, 18, 8, h / 2, L(c, 0.8));
        b.tri(13, 12, 16, 7, 20, 13, L(c, 0.8));
        b.tri(17, 15, 11, 19, 17, 20, L(c, 0.68));
        b.px(22, 14.5, '#141923');
        b.px(22.5, 14, '#fff3cd');
        for (const x of [11, 14, 17]) b.line(x, 14, x + 1, 16, L(c, 1.4), 0.7);
        break;
      }
      if (k === 'biscoito_gengibre') {
        b.ell(16, 8, 4, 4, c);
        b.line(9, 15, 23, 15, c, 5);
        b.line(16, 11, 16, 21, c, 8);
        b.line(14, 19, 11, 26, c, 4.5);
        b.line(18, 19, 21, 26, c, 4.5);
        for (const x of [14.5, 17.5]) b.px(x, 7.5, '#fff0d4');
        for (const y of [13, 16, 19]) b.ell(16, y, 0.8, 0.8, '#b63e32');
        break;
      }
      b.ell(16, 19, 11, 7, c); b.ell(13, 16.5, 6, 3, L(c, 1.2)); b.line(9, 17, 13, 15, L(c, 0.6)); b.line(15, 16, 19, 14, L(c, 0.6)); b.line(20, 18, 24, 16, L(c, 0.6)); for (let i = 0; i < 6; i++) b.px(9 + i * 2.6, 21 + (i % 2), L(c, 1.4)); break;
    case 'meat': b.ell(17, 16, 9, 7, c); b.ell(17, 16, 5.4, 4.2, '#e07a6a'); b.ell(16, 14.8, 2.4, 1.6, '#f0a090'); b.line(6, 25, 10, 21, '#efe8d8', 3); b.ell(5.5, 25.5, 1.8, 1.8, '#efe8d8'); break;
    case 'hide': b.ell(16, 17, 11, 9, c); b.tri(5, 10, 9, 14, 4, 16, c); b.tri(27, 10, 23, 14, 28, 16, c); b.ell(13, 14, 5, 3.6, L(c, 1.18)); for (let i = 0; i < 40; i++) b.px(7 + SP._u.rnd() * 18, 10 + SP._u.rnd() * 14, L(c, SP._u.rnd() < 0.5 ? 0.82 : 1.15)); break;
    case 'tooth': b.tri(10, 8, 22, 8, 16, 27, c); b.ell(16, 9, 6, 3, c); b.tri(11, 8, 15, 8, 15.5, 23, L(c, 1.2)); break;
    case 'gem':
      if (k === 'presente_inverno') { b.rect(7, 13, 18, 14, c); b.rect(6, 10, 20, 4, L(c, 1.15)); b.rect(14.5, 10, 3, 17, c2); b.rect(6, 11, 20, 1.5, L(c, 1.35)); b.ell(13, 8, 3.4, 2.4, c2); b.ell(19, 8, 3.4, 2.4, c2); b.ell(16, 9.2, 1.6, 1.6, L(c2, 0.8)); break; }
      if (k === 'sino_prata') { b.ell(16, 16, 7, 8, c); b.rect(9, 16, 14, 7, c); b.ell(16, 23.5, 9, 2.4, L(c, 0.85)); b.ell(13, 13, 2.2, 3.4, '#ffffff'); b.ell(16, 26, 1.8, 1.8, '#c0a040'); b.ell(16, 7.5, 2, 1.6, L(c, 0.8)); break; }
      if (k.startsWith('barra_')) {
        b.tri(5, 21, 9, 12, 24, 10, L(c, 1.35));
        b.tri(5, 21, 24, 10, 28, 17, L(c, 1.12));
        b.tri(5, 21, 28, 17, 24, 23, L(c, 0.88));
        b.tri(5, 21, 24, 23, 8, 25, L(c, 0.62));
        b.line(9, 12, 24, 10, L(c, 1.65), 0.7);
        b.line(5, 21, 28, 17, L(c, 1.38), 0.7);
        b.line(14, 16, 20, 15, L(c, 0.9), 1.2);
        break;
      }
      if (/^minerio|^perola/.test(k)) { b.ell(16, 19, 9, 7.5, L(c, 0.8)); b.ell(15, 18, 8, 6.5, c); b.ell(12.5, 15.5, 3.2, 2.4, L(c, 1.35)); for (let i = 0; i < 5; i++) b.px(10 + SP._u.rnd() * 12, 16 + SP._u.rnd() * 6, c2); b.px(19, 20, L(c, 0.6)); break; }
      b.tri(16, 5, 6.5, 15, 25.5, 15, L(c, 1.25)); b.tri(6.5, 15, 25.5, 15, 16, 27.5, c); b.tri(16, 5, 6.5, 15, 16, 15, L(c, 1.5)); b.tri(6.5, 15, 16, 15, 16, 27.5, L(c, 0.85)); b.line(6.5, 15, 25.5, 15, L(c, 1.7), 0.6); b.px(11.5, 11, '#ffffff'); b.px(12.5, 10, '#ffffff'); b.px(20, 19, L(c, 1.6)); break;
    case 'scroll': b.rect(8, 8, 16, 17, c); b.ell(8, 16.5, 2.6, 8.6, L(c, 0.8)); b.ell(24, 16.5, 2.6, 8.6, L(c, 1.1)); for (let y = 11; y < 23; y += 2.4) b.line(11, y, 11 + 4 + ((y * 7) % 6), y, '#7a5a3a', 0.6); b.ell(16, 24.5, 3, 2.6, c2); b.px(15, 23.8, L(c2, 1.6)); break;
    case 'bone': b.line(8, 22, 24, 10, c, 3); b.line(8.5, 21, 23.5, 9, L(c, 1.25), 0.7); b.ell(7, 23, 2.6, 2.6, c); b.ell(25, 9, 2.6, 2.6, c); b.ell(9.5, 24.5, 2.2, 2.2, c); b.ell(23, 7, 2.2, 2.2, c); break;
    case 'orb': b.ell(16, 16, 9.5, 9.5, L(c, 0.75)); b.ell(16, 16, 8.6, 8.6, c); b.ell(18, 18, 4.5, 4.5, L(c, 1.25)); b.ell(13, 12.5, 3, 2.4, '#ffffff'); b.px(20.5, 21, '#ffffff'); break;
    case 'fragment': b.tri(16, 3, 6, 18, 20, 28, c); b.tri(16, 3, 26, 14, 20, 28, L(c, 1.3)); b.tri(16, 3, 13, 14, 20, 28, L(c, 1.55)); b.line(16, 4, 19, 26, '#ffffff', 1, 0.5); b.px(14, 10, '#ffffff'); b.px(22, 13, L(c, 1.8)); break;
    default: return rim(_item(k));
  }
  b.tf(1, 0, 0); b.outline(0.28); const cv = rim(b.canvas(), 1); cv._q = 2; return cv;
}
SP.item = (k) => { if (iCache[k]) return iCache[k]; const A = RV.ART; if (A && A.itens && A.itens[k]) return _item(k); return (iCache[k] = itemHD(k)); };
const _set = SP.setQuality; SP.setQuality = (q) => { const ch = _set(q); if (ch) { for (const o of [gCache, bCache, fCache, wCache]) for (const k in o) delete o[k]; } return ch; };
})();
