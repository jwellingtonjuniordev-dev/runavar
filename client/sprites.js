// Pixel art 100% procedural (original) no estilo clássico 32x32 com luz vinda do noroeste
(function () {
const RV = (globalThis.RV = globalThis.RV || {});
const SP = (RV.SP = {});

// ---------------------------------------------------------------- cores
const hexRgb = (h) => { h = h.replace('#', ''); if (h.length === 3) h = h.split('').map((c) => c + c).join(''); const n = parseInt(h, 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
const pack = (r, g, b, a = 255) => ((a << 24) | (b << 16) | (g << 8) | r) >>> 0;
const unpack = (c) => [c & 255, (c >> 8) & 255, (c >> 16) & 255, c >>> 24];
function shade(hex, f) { let [r, g, b] = hexRgb(hex); if (f >= 1) { const t = f - 1; r += (255 - r) * t; g += (255 - g) * t; b += (255 - b) * t; } else { r *= f; g *= f; b *= f; } return pack(Math.round(r), Math.round(g), Math.round(b)); }
const C = (hex, a = 255) => { const [r, g, b] = hexRgb(hex); return pack(r, g, b, a); };
const toHex = (c) => { const [r, g, b] = unpack(c); return '#' + [r, g, b].map((v) => v.toString(16).padStart(2, '0')).join(''); };
SP.shadeHex = (hex, f) => toHex(shade(hex, f));
// utilidades para client/arte-hd.js
SP._u = { shade, C, pack, unpack, toHex, hexRgb, seed: (s) => seed(s), rnd: () => R() };

let R = Math.random; const seed = (s) => { R = RV.rng(s); };

// ---------------------------------------------------------------- buffer de pixels
class Buf {
  // k: qualidade (1 = 32 px por quadrado; 2 = 64 px...). As coordenadas de desenho continuam em 32 px.
  constructor(w, h, k = 1) { this.k = k; this.w = Math.round(w * k); this.h = Math.round(h * k); this.d = new Uint32Array(this.w * this.h); this.s = 1; this.sy = 1; this.ox = 0; this.oy = 0; }
  tf(s, ox, oy, sy) { this.s = s; this.sy = sy || s; this.ox = ox; this.oy = oy; return this; }
  X(x) { return (x * this.s + this.ox) * this.k; } Y(y) { return (y * this.sy + this.oy) * this.k; }
  set(x, y, c) { x |= 0; y |= 0; if (x < 0 || y < 0 || x >= this.w || y >= this.h) return; this.d[y * this.w + x] = c; }
  get(x, y) { if (x < 0 || y < 0 || x >= this.w || y >= this.h) return 0; return this.d[y * this.w + x]; }
  blend(x, y, c, a) { x |= 0; y |= 0; if (x < 0 || y < 0 || x >= this.w || y >= this.h) return; const o = this.d[y * this.w + x]; const [r1, g1, b1, a1] = unpack(o), [r2, g2, b2] = unpack(c); if (!a1) { this.d[y * this.w + x] = pack(r2, g2, b2, Math.round(a * 255)); return; } this.d[y * this.w + x] = pack(r1 + (r2 - r1) * a, g1 + (g2 - g1) * a, b1 + (b2 - b1) * a, a1); }
  // elipse sombreada (luz do noroeste)
  ell(cx, cy, rx, ry, hex, o = {}) {
    if (typeof hex === 'number') hex = toHex(hex);
    cx = this.X(cx); cy = this.Y(cy); rx *= this.s * this.k; ry *= this.sy * this.k; if (rx <= 0 || ry <= 0) return;
    const hi = shade(hex, 1.4), lt = shade(hex, 1.15), bs = C(hex), dk = shade(hex, 0.68), dd = shade(hex, 0.5);
    for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
      const nx = (x + 0.5 - cx) / rx, ny = (y + 0.5 - cy) / ry, q = nx * nx + ny * ny; if (q > 1) continue;
      if (o.flat) { this.set(x, y, bs); continue; }
      const v = -(nx * 0.75 + ny * 0.9) + (R() - 0.5) * 0.12;
      this.set(x, y, q > 0.82 && v < 0 ? dd : v > 0.75 ? hi : v > 0.3 ? lt : v < -0.55 ? dk : bs);
    }
  }
  rect(x, y, w, h, hex, o = {}) {
    if (typeof hex === 'number') hex = toHex(hex);
    const x0 = Math.round(this.X(x)), y0 = Math.round(this.Y(y)), x1 = Math.round(this.X(x + w)), y1 = Math.round(this.Y(y + h));
    const hi = shade(hex, 1.3), bs = C(hex), dk = shade(hex, 0.7);
    for (let yy = y0; yy < y1; yy++) for (let xx = x0; xx < x1; xx++) {
      if (o.flat) { this.set(xx, yy, bs); continue; }
      const nx = (xx + 0.5 - (x0 + x1) / 2) / ((x1 - x0) / 2 || 1), ny = (yy + 0.5 - (y0 + y1) / 2) / ((y1 - y0) / 2 || 1); const v = -(nx * 0.8 + ny * 0.6);
      this.set(xx, yy, v > 0.6 ? hi : v < -0.6 ? dk : bs);
    }
  }
  line(x0, y0, x1, y1, hex, w = 1, a) {
    x0 = this.X(x0); y0 = this.Y(y0); x1 = this.X(x1); y1 = this.Y(y1); const c = typeof hex === 'number' ? hex : C(hex); const n = Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))) + 1; const ww = w * this.s * this.k;
    for (let i = 0; i <= n; i++) { const t = i / n, x = x0 + (x1 - x0) * t, y = y0 + (y1 - y0) * t; for (let dy = 0; dy < ww; dy++) for (let dx = 0; dx < ww; dx++) a ? this.blend(x + dx - ww / 2 + 0.5, y + dy - ww / 2 + 0.5, c, a) : this.set(x + dx - ww / 2 + 0.5, y + dy - ww / 2 + 0.5, c); }
  }
  tri(ax, ay, bx, by, cx, cy, hex, o = {}) {
    if (typeof hex === 'number') hex = toHex(hex);
    ax = this.X(ax); ay = this.Y(ay); bx = this.X(bx); by = this.Y(by); cx = this.X(cx); cy = this.Y(cy);
    const minx = Math.floor(Math.min(ax, bx, cx)), maxx = Math.ceil(Math.max(ax, bx, cx)), miny = Math.floor(Math.min(ay, by, cy)), maxy = Math.ceil(Math.max(ay, by, cy));
    const hi = shade(hex, 1.3), bs = C(hex), dk = shade(hex, 0.7); const mx = (ax + bx + cx) / 3, my = (ay + by + cy) / 3, sz = Math.max(maxx - minx, maxy - miny) / 2 || 1;
    const e = (px, py, qx, qy, x, y) => (qx - px) * (y - py) - (qy - py) * (x - px);
    for (let y = miny; y <= maxy; y++) for (let x = minx; x <= maxx; x++) { const px = x + 0.5, py = y + 0.5; const w0 = e(bx, by, cx, cy, px, py), w1 = e(cx, cy, ax, ay, px, py), w2 = e(ax, ay, bx, by, px, py);
      if ((w0 >= 0 && w1 >= 0 && w2 >= 0) || (w0 <= 0 && w1 <= 0 && w2 <= 0)) { if (o.flat) { this.set(x, y, bs); continue; } const v = -((px - mx) * 0.8 + (py - my) * 0.6) / sz; this.set(x, y, v > 0.45 ? hi : v < -0.45 ? dk : bs); } }
  }
  px(x, y, hex) { const X = this.X(x), Y = this.Y(y), c = typeof hex === 'number' ? hex : C(hex); for (let dy = 0; dy < Math.max(1, Math.round(this.sy * this.k)); dy++) for (let dx = 0; dx < Math.max(1, Math.round(this.s * this.k)); dx++) this.set(X + dx, Y + dy, c); }
  grain(p, amt = 0.15) { for (let i = 0; i < this.d.length; i++) { const c = this.d[i]; if (!(c >>> 24) || R() > p) continue; const [r, g, b, a] = unpack(c); const f = 1 + (R() < 0.5 ? -amt : amt); this.d[i] = pack(Math.min(255, r * f), Math.min(255, g * f), Math.min(255, b * f), a); } }
  outline(f = 0.32) {
    const out = new Uint32Array(this.d);
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) { if (this.d[y * this.w + x] >>> 24) continue; let nb = 0;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const c = this.get(x + dx, y + dy); if ((c >>> 24) > 120) { nb = c; break; } }
      if (nb) { const [r, g, b] = unpack(nb); out[y * this.w + x] = pack(r * f, g * f, b * f, 255); } }
    this.d = out; return this;
  }
  alpha(a) { for (let i = 0; i < this.d.length; i++) { const c = this.d[i]; if (c >>> 24) { const [r, g, b] = unpack(c); this.d[i] = pack(r, g, b, Math.round((c >>> 24) * a)); } } return this; }
  mul(f) { for (let i = 0; i < this.d.length; i++) { const c = this.d[i]; if (c >>> 24) { const [r, g, b, a] = unpack(c); this.d[i] = pack(r * f, g * f, b * f, a); } } return this; }
  flipX() { const o = new Uint32Array(this.d.length); for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) o[y * this.w + x] = this.d[y * this.w + (this.w - 1 - x)]; this.d = o; return this; }
  rot(k) { k = ((k % 4) + 4) % 4; for (let t = 0; t < k; t++) { const o = new Uint32Array(this.d.length); const n = this.w; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) o[x * n + (n - 1 - y)] = this.d[y * n + x]; this.d = o; } return this; }
  canvas() { const c = mkCanvas(this.w, this.h); const ctx = c.getContext('2d'); const id = ctx.createImageData(this.w, this.h); new Uint32Array(id.data.buffer).set(this.d); ctx.putImageData(id, 0, 0); return c; }
}
function mkCanvas(w, h) { if (typeof OffscreenCanvas !== 'undefined' && !globalThis.document) return new OffscreenCanvas(w, h); const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
SP.Buf = Buf; SP.mkCanvas = mkCanvas;

// ---------------------------------------------------------------- CHÃOS
const groundCache = {};
function groundTex(gi, v, frame) {
  const key = gi + ':' + v + ':' + (frame || 0); if (groundCache[key]) return groundCache[key];
  const gd = RV.GROUNDS[gi]; seed(gi * 1000 + v * 17 + (gd.anim ? 0 : 0)); const b = new Buf(32, 32); const [c0, c1, c2, c3] = gd.c.map((h) => C(h)); const pat = gd.pat;
  const vx = (v & 1) * 32, vy = (v >> 1) * 32;
  if (pat === 'water' || pat === 'lava') {
    const t = (frame || 0) / 8 * Math.PI * 2;
    for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) { const gx = vx + x, gy = vy + y;
      const w = Math.sin((gx * 2 * Math.PI) / 64 * 2 + t) + Math.sin((gy * 2 * Math.PI) / 64 * 3 + gx * 0.1 + t * 0.7) + Math.sin(((gx + gy) * 2 * Math.PI) / 64 + t * 1.3);
      let c = w > 1.6 ? c2 : w > 0.6 ? c0 : w < -1.6 ? c3 : c1; if (pat === 'lava' && w > 2.2) c = C(gd.c[3]);
      if (pat === 'water' && w > 2.3 && ((gx + gy * 3) % 5 === 0)) c = C('#c8e0ff'); b.set(x, y, c); }
  } else if (pat === 'cobble') {
    b.rect(0, 0, 32, 32, gd.c[3], { flat: 1 }); const stones = [[0, 0, 10, 8], [10, 0, 12, 8], [22, 0, 10, 8], [0, 8, 7, 8], [7, 8, 12, 8], [19, 8, 13, 8], [0, 16, 12, 8], [12, 16, 9, 8], [21, 16, 11, 8], [0, 24, 8, 8], [8, 24, 13, 8], [21, 24, 11, 8]];
    stones.forEach(([x, y, w, h]) => { const col = [gd.c[0], gd.c[1], gd.c[2]][Math.floor(R() * 3)]; b.ell(x + w / 2, y + h / 2, w / 2 - 0.6, h / 2 - 0.6, col); }); b.grain(0.2, 0.08);
  } else if (pat === 'planks') {
    for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) { const row = y >> 3; const seam = (y & 7) === 7 || ((x + row * 11) % 32 === 0); const grain = Math.sin(x * 0.7 + row * 3 + Math.sin(y * 1.3) * 2) > 0.85; b.set(x, y, seam ? c3 : grain ? c1 : (R() < 0.08 ? c2 : c0)); }
    for (let r = 0; r < 4; r++) b.set((r * 11 + 3) % 32, r * 8 + 3, c3);
  } else if (pat === 'tiles') {
    for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) { const lx = x & 15, ly = y & 15; let c = R() < 0.12 ? c1 : c0; if (lx === 0 || ly === 0) c = c2; if (lx === 15 || ly === 15) c = c3; if (R() < 0.03) c = c3; b.set(x, y, c); }
  } else if (pat === 'ice') {
    for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) { const s = ((x + vx) - (y + vy) * 0.6) % 13; b.set(x, y, Math.abs(s) < 0.8 ? c2 : R() < 0.1 ? c1 : c0); }
    for (let i = 0; i < 3; i++) { const x = R() * 28, y = R() * 28; b.line(x, y, x + 4, y - 2, gd.c[2]); }
  } else if (pat === 'swamp') {
    for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) b.set(x, y, R() < 0.3 ? c1 : R() < 0.1 ? c3 : c0);
    for (let i = 0; i < 2; i++) b.ell(4 + R() * 24, 4 + R() * 24, 3 + R() * 3, 1.6 + R(), '#2a3a20', { flat: 1 });
    for (let i = 0; i < 4; i++) { const x = R() * 30, y = R() * 30; b.set(x, y, c2); b.set(x + 1, y - 1, c2); }
  } else {
    // ruído orgânico (grama, terra, areia, neve, cinza...)
    const cl = []; for (let i = 0; i < 9; i++) cl.push([R() * 32, R() * 32, 3 + R() * 5]);
    for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) { let inC = cl.some(([cx, cy, r]) => (x - cx) ** 2 + (y - cy) ** 2 < r * r); let c = inC ? c1 : c0; const r = R(); if (r < 0.07) c = c2; else if (r < 0.12) c = c3; b.set(x, y, c); }
    if (gd.k === 'grass' || gd.k === 'jungle' || gd.k === 'moon') for (let i = 0; i < 26; i++) { const x = Math.floor(R() * 32), y = Math.floor(R() * 31); b.set(x, y, c2); b.set(x, y + 1, c1); if (R() < 0.4) b.set(x + 1, y - 1, c2); }
    if (gd.k === 'sand' || gd.k === 'snow') for (let i = 0; i < 4; i++) { const x = R() * 28, y = R() * 30; b.line(x, y, x + 3 + R() * 3, y, R() < 0.5 ? gd.c[2] : gd.c[1]); }
    if (gd.k === 'dirt' || gd.k === 'cave' || gd.k === 'ash' || gd.k === 'mud') for (let i = 0; i < 5; i++) { const x = R() * 30, y = R() * 30; b.set(x, y, c3); b.set(x + 1, y, c2); }
    if (gd.k === 'crystal' || gd.k === 'void') for (let i = 0; i < 3; i++) b.set(R() * 32, R() * 32, C(gd.c[3]));
  }
  return (groundCache[key] = b.canvas());
}
const hiGroundCache = {};
function hiGround(c, key) { const q = SP.Q; if (q === 1) return c; const k = key + '|' + q; if (hiGroundCache[k]) return hiGroundCache[k];
  const o = mkCanvas(32 * q, 32 * q); const ctx = o.getContext('2d'); ctx.imageSmoothingEnabled = false; ctx.drawImage(c, 0, 0, 32 * q, 32 * q);
  const id = ctx.getImageData(0, 0, o.width, o.height), d = id.data; let sd = (key.length * 7919) % 233280;
  const rnd = () => ((sd = (sd * 9301 + 49297) % 233280) / 233280);
  for (let i = 0; i < d.length; i += 4) { const f = 1 + (rnd() - 0.5) * 0.12; d[i] = Math.min(255, d[i] * f); d[i + 1] = Math.min(255, d[i + 1] * f); d[i + 2] = Math.min(255, d[i + 2] * f); }
  ctx.putImageData(id, 0, 0); o._q = q; return (hiGroundCache[k] = o); }
SP.ground = (gi, x, y, t) => { const tg = themedGround(gi, x, y); if (tg) return tg; const gd = RV.GROUNDS[gi];
  const v = gd.anim ? (x & 1) + (y & 1) * 2 : ((x * 73856093) ^ (y * 19349663)) & 3, fr = gd.anim ? Math.floor(t / 180) % 8 : 0;
  const c = groundTex(gi, v, fr); return SP.Q > 1 ? hiGround(c, gi + ':' + v + ':' + fr) : c; };

// bordas: o chão vizinho de maior prioridade "invade" a borda deste tile
const borderCache = {};
SP.border = (gi, side) => {
  const key = gi + ':' + side; if (borderCache[key]) return borderCache[key];
  seed(gi * 31 + side.charCodeAt(0)); const tex = groundTex(gi, 0, 0); const c = mkCanvas(32, 32); const ctx = c.getContext('2d');
  const m = new Buf(32, 32); const depth = []; for (let i = 0; i < 32; i++) depth.push(3 + Math.round(Math.sin(i * 0.6 + R() * 2) * 1.5 + R() * 2));
  for (let i = 0; i < 32; i++) for (let d = 0; d < depth[i]; d++) { let x, y; if (side === 'n') { x = i; y = d; } else if (side === 's') { x = i; y = 31 - d; } else if (side === 'w') { x = d; y = i; } else { x = 31 - d; y = i; } m.set(x, y, C('#ffffff')); }
  ctx.drawImage(m.canvas(), 0, 0); ctx.globalCompositeOperation = 'source-in'; ctx.drawImage(tex, 0, 0);
  // linha escura de transição
  ctx.globalCompositeOperation = 'destination-over'; const sh = new Buf(32, 32); for (let i = 0; i < 32; i++) { const d = depth[i]; let x, y; if (side === 'n') { x = i; y = d; } else if (side === 's') { x = i; y = 31 - d; } else if (side === 'w') { x = d; y = i; } else { x = 31 - d; y = i; } sh.set(x, y, pack(0, 0, 0, 70)); }
  ctx.drawImage(sh.canvas(), 0, 0);
  return (borderCache[key] = c);
};

// ---------------------------------------------------------------- OBJETOS
const objCache = {};
const TREE_COL = { tree: ['#2f6e26', '#3f8a2e'], pine: ['#1f4a2a', '#2a5e34'] };
function drawWall(o, k) {
  const b = new Buf(40, 40); const [base, dark, light] = o.c; seed(k.length * 99);
  // faces: topo (0..32), lateral direita e frente (sombra)
  b.tf(1, 0, 0);
  const rocky = k === 'w_cave' || k === 'w_obsidian'; const top = rocky ? base : light;
  for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) b.set(x, y, R() < 0.12 ? shade(top, 0.9) : C(top));
  for (let y = 8; y < 40; y++) for (let x = 32; x < 40; x++) if (x - 32 <= y - 8 + 0) b.set(x, y, R() < 0.15 ? shade(dark, 0.85) : C(dark));
  for (let y = 32; y < 40; y++) for (let x = 8; x < 40; x++) if (y - 32 <= x - 8) b.set(x, y, R() < 0.15 ? shade(base, 0.85) : C(base));
  // textura do topo
  if (k === 'w_wood') { for (let y = 0; y < 32; y += 6) b.line(0, y, 31, y, shade(dark, 1)); for (let y = 32; y < 40; y++) for (let x = 8; x < 40; x += 5) if (y - 32 <= x - 8) b.set(x, y, shade(dark, 0.9)); }
  else if (k === 'w_hedge' || k === 'w_jungle') { for (let i = 0; i < 60; i++) { const x = R() * 30, y = R() * 30; b.ell(x + 1, y + 1, 1.6, 1.4, R() < 0.5 ? light : base, { flat: 1 }); } }
  else if (k === 'w_ice' || k === 'w_crystal') { for (let i = 0; i < 6; i++) { const x = R() * 26 + 3, y = R() * 26 + 3; b.line(x, y, x + 4, y - 4, '#ffffff', 1); } }
  else if (rocky) { for (let i = 0; i < 11; i++) b.ell(3 + R() * 26, 3 + R() * 26, 2.5 + R() * 4, 2 + R() * 3, R() < 0.4 ? light : R() < 0.5 ? base : dark); b.grain(0.35, 0.12); }
  else { for (let y = 0; y < 32; y += 8) { for (let x = 0; x < 32; x++) b.set(x, y, shade(base, 0.85)); const off = (y / 8) % 2 ? 8 : 0; for (let x = off; x < 32; x += 16) for (let yy = y; yy < y + 8; yy++) b.set(x, yy, shade(base, 0.85)); }
    for (let y = 33; y < 40; y += 4) for (let x = 8; x < 40; x++) if (y - 32 <= x - 8) b.set(x, y, shade(dark, 0.8)); }
  if (k === 'w_ruin') { for (let i = 0; i < 40; i++) b.set(R() * 32, R() * 32, 0); }
  b.outline(0.35); return b.canvas();
}
function drawObj(k) {
  const od = RV.OBJECTS[RV.O[k]]; if (od && od.w) return drawWall(od, k);
  seed(RV.hashStr(k)); let b;
  const big = od && od.big;
  const K = SP.Q; if (big) { b = new Buf(64, 64, K); b.tf(1, 0, 0); } else b = new Buf(32, 32, K);
  switch (k) {
    case 'tree': { b.rect(41, 40, 6, 18, '#6a4424'); b.line(44, 48, 38, 40, '#5a3a1e', 2); b.line(45, 46, 52, 38, '#5a3a1e', 2);
      const blobs = [[36, 30, 13, 11], [50, 32, 11, 10], [44, 22, 13, 11], [33, 20, 9, 8], [54, 22, 8, 8], [44, 36, 12, 8]]; blobs.forEach(([x, y, rx, ry]) => b.ell(x, y, rx, ry, TREE_COL.tree[0]));
      blobs.forEach(([x, y, rx, ry]) => b.ell(x - rx * 0.25, y - ry * 0.3, rx * 0.6, ry * 0.55, TREE_COL.tree[1])); for (let i = 0; i < 90 * K; i++) { const x = 24 + R() * 38, y = 12 + R() * 34; if (b.get(b.X(x), b.Y(y)) >>> 24) b.set(b.X(x), b.Y(y), R() < 0.5 ? shade('#5aa040', 1) : shade('#1f4a18', 1)); }
      break; }
    case 'pine': { b.rect(42, 48, 5, 12, '#5a3a1e'); [[44, 14, 9], [44, 24, 13], [44, 35, 17], [44, 46, 18]].forEach(([x, y, w]) => b.tri(x, y - 10, x - w, y + 6, x + w, y + 6, TREE_COL.pine[0])); [[44, 14, 9], [44, 24, 13], [44, 35, 17]].forEach(([x, y, w]) => b.tri(x - 1, y - 8, x - w * 0.7, y + 4, x + 1, y + 4, TREE_COL.pine[1], { flat: 1 }));
      for (let i = 0; i < 40 * K; i++) { const x = 28 + R() * 34, y = 8 + R() * 46; if (b.get(b.X(x), b.Y(y)) >>> 24 && R() < 0.5) b.set(b.X(x), b.Y(y), shade('#e8f0f8', 1)); } break; }
    case 'palm': { for (let i = 0; i < 26; i++) b.ell(44 + Math.sin(i / 8) * 3 - i * 0.15, 58 - i, 2.6, 1.4, i % 3 ? '#8a6a3a' : '#6a4a2a'); const cx = 42, cy = 30;
      for (let a = 0; a < 7; a++) { const ang = (a / 7) * Math.PI * 2 + 0.3; for (let t = 0; t < 16; t++) b.ell(cx + Math.cos(ang) * t, cy + Math.sin(ang) * t * 0.6 + t * t * 0.03, 2.4 - t * 0.1, 1.5, a % 2 ? '#3a8a2a' : '#2f7020'); }
      b.ell(cx, cy + 2, 2.5, 2, '#6a4020'); b.ell(cx + 3, cy + 3, 2, 2, '#6a4020'); break; }
    case 'deadtree': { b.line(44, 60, 44, 36, '#4a3a2a', 4); b.line(44, 44, 34, 30, '#4a3a2a', 3); b.line(44, 40, 54, 26, '#4a3a2a', 3); b.line(36, 32, 30, 28, '#4a3a2a', 2); b.line(52, 28, 58, 30, '#4a3a2a', 2); b.line(44, 36, 46, 22, '#4a3a2a', 2); b.grain(0.3, 0.2); break; }
    case 'tent': { b.tri(40, 18, 18, 60, 62, 60, '#c8a878'); b.tri(40, 18, 34, 60, 46, 60, '#4a3020', { flat: 1 }); b.line(40, 14, 40, 22, '#6a4020', 2); b.line(40, 14, 46, 16, '#c03020', 2); break; }
    case 'bush': b.ell(16, 18, 11, 9, '#2f6a26'); b.ell(12, 15, 6, 5, '#3f8a2e'); b.ell(21, 17, 5, 4, '#3f8a2e'); for (let i = 0; i < 5; i++) b.px(8 + R() * 16, 12 + R() * 10, '#c02a2a'); break;
    case 'rock': b.ell(12, 22, 6, 4, '#8a8680'); b.ell(21, 24, 4, 3, '#7a7670'); b.ell(18, 18, 3, 2.5, '#9a968e'); break;
    case 'boulder': b.ell(16, 18, 12, 10, '#7a7670'); b.ell(12, 13, 5, 4, '#9a968e'); b.grain(0.25, 0.12); break;
    case 'cactus': b.rect(13, 5, 7, 25, '#3a8a3a'); b.rect(6, 12, 5, 4, '#3a8a3a'); b.rect(6, 7, 4, 7, '#3a8a3a'); b.rect(21, 15, 5, 4, '#3a8a3a'); b.rect(22, 9, 4, 8, '#3a8a3a'); for (let i = 0; i < 12; i++) b.px(13 + R() * 7, 6 + R() * 22, '#d8e0a0'); break;
    case 'crystal': b.tri(14, 2, 9, 28, 19, 28, '#8f7fd0'); b.tri(22, 9, 18, 28, 27, 28, '#6d5ca0'); b.tri(8, 14, 4, 28, 11, 28, '#a090ff'); b.line(13, 6, 12, 22, '#e0d8ff'); break;
    case 'mushroom': b.rect(10, 20, 3, 6, '#e0d8c0'); b.ell(11.5, 19, 5, 3.5, '#c02a2a'); b.rect(20, 22, 2, 5, '#e0d8c0'); b.ell(21, 21, 3.5, 2.5, '#c02a2a'); [[10, 18], [13, 18], [21, 20]].forEach(([x, y]) => b.px(x, y, '#ffffff')); break;
    case 'moonflower': for (let i = 0; i < 3; i++) { const x = 8 + i * 7, y = 18 + (i % 2) * 5; b.line(x, y, x, y + 8, '#2a6a4a'); b.ell(x, y, 2.6, 2.2, '#9ad8ff'); b.px(x, y, '#ffffff'); } break;
    case 'flowers': for (let i = 0; i < 7; i++) { const x = 5 + R() * 22, y = 8 + R() * 20, c = ['#e03030', '#f0d020', '#ffffff', '#c040e0', '#40a0ff'][Math.floor(R() * 5)]; b.px(x, y + 1, '#2a6a20'); b.px(x, y, c); b.px(x + 1, y, c); b.px(x, y - 1, c); b.px(x - 1, y, c); } break;
    case 'tuft': for (let i = 0; i < 10; i++) { const x = 10 + R() * 12; b.line(x, 26, x + (R() - 0.5) * 5, 18 + R() * 4, R() < 0.5 ? '#4d8c33' : '#336823'); } break;
    case 'reed': for (let i = 0; i < 8; i++) { const x = 8 + R() * 16; b.line(x, 28, x + (R() - 0.5) * 3, 8 + R() * 8, '#6a7a3a'); b.ell(x, 10 + R() * 6, 1.2, 2.4, '#6a4a2a', { flat: 1 }); } break;
    case 'stalagmite': b.tri(16, 2, 8, 30, 24, 30, '#7a6a5a'); b.tri(16, 4, 12, 26, 16, 26, '#9a8a78', { flat: 1 }); break;
    case 'icicle': b.tri(16, 2, 9, 30, 23, 30, '#a8d8f0'); b.line(15, 6, 13, 24, '#ffffff'); break;
    case 'bones': b.line(6, 22, 18, 18, '#e0d8c0', 2); b.ell(6, 22, 1.8, 1.8, '#e0d8c0'); b.ell(18, 18, 1.8, 1.8, '#e0d8c0'); b.ell(22, 24, 3.4, 3, '#e8e0cc'); b.px(21, 24, '#2a2020'); b.px(23, 24, '#2a2020'); break;
    case 'skullpile': for (let i = 0; i < 6; i++) { const x = 8 + (i % 3) * 7 + (i > 2 ? 3 : 0), y = 22 - (i > 2 ? 6 : 0); b.ell(x, y, 3.6, 3.2, '#e0d8c0'); b.px(x - 1, y, '#2a2020'); b.px(x + 1, y, '#2a2020'); } break;
    case 'torch': b.rect(14, 14, 4, 14, '#5a3a1e'); b.rect(12, 26, 8, 3, '#6a6a6a'); break;
    case 'lamp': b.rect(15, 10, 2, 20, '#3a3a3a'); b.rect(11, 4, 10, 8, '#3a3a3a'); b.rect(12, 5, 8, 6, '#ffd890', { flat: 1 }); b.rect(10, 28, 12, 3, '#4a4a4a'); break;
    case 'brazier': b.ell(16, 20, 9, 4, '#6a6a6a'); b.rect(10, 22, 12, 6, '#5a5a5a'); b.rect(14, 27, 4, 3, '#4a4a4a'); break;
    case 'fountain': b.ell(16, 21, 13, 8, '#9a968e'); b.ell(16, 20, 10, 6, '#3a72b5'); b.rect(14, 6, 4, 14, '#a8a49c'); b.ell(16, 7, 4, 2.4, '#a8a49c'); b.px(15, 4, '#c8e0ff'); b.px(16, 2, '#c8e0ff'); break;
    case 'barrel': b.ell(16, 18, 9, 11, '#8a5a2b'); b.line(8, 12, 24, 12, '#4a4a4a', 2); b.line(8, 24, 24, 24, '#4a4a4a', 2); b.ell(16, 8, 7, 2.5, '#a06a34'); break;
    case 'crate': b.rect(5, 8, 22, 20, '#9c6a36'); b.line(5, 8, 27, 28, '#6a4422', 2); b.line(27, 8, 5, 28, '#6a4422', 2); b.line(5, 8, 27, 8, '#5a3818', 1); break;
    case 'table': b.rect(3, 10, 26, 10, '#8a5a2b'); b.rect(5, 20, 3, 9, '#6a4422'); b.rect(24, 20, 3, 9, '#6a4422'); b.rect(11, 6, 5, 4, '#e0e0e0'); break;
    case 'chest': b.rect(5, 12, 22, 15, '#8a5a2b'); b.rect(5, 8, 22, 6, '#a06a34'); b.line(5, 14, 27, 14, '#c0a030', 2); b.rect(14, 13, 4, 5, '#e0c040'); break;
    case 'depot': b.rect(4, 10, 24, 18, '#6a4a8a'); b.rect(4, 7, 24, 6, '#8a6aa8'); b.line(4, 14, 28, 14, '#d0b040', 2); b.rect(14, 13, 4, 5, '#e0c040'); break;
    case 'statue': b.rect(8, 24, 16, 6, '#8a8680'); b.ell(16, 16, 6, 8, '#a8a49c'); b.ell(16, 6, 4, 4, '#b8b4ac'); b.line(10, 12, 6, 4, '#a8a49c', 2); break;
    case 'column': b.rect(10, 4, 12, 26, '#c8c4bc'); b.rect(8, 2, 16, 4, '#d8d4cc'); b.rect(8, 27, 16, 4, '#a8a49c'); for (let x = 12; x < 22; x += 3) b.line(x, 6, x, 26, '#a8a49c'); break;
    case 'tomb': b.rect(9, 6, 14, 22, '#8a8680'); b.ell(16, 7, 7, 4, '#8a8680'); b.line(16, 10, 16, 20, '#4a4640', 1); b.line(12, 14, 20, 14, '#4a4640', 1); break;
    case 'coral': for (let i = 0; i < 5; i++) { const x = 8 + i * 4, c = ['#ff6a8a', '#ff9a4a', '#e04a6a'][i % 3]; b.line(x, 28, x - 2 + R() * 4, 14 + R() * 6, c, 2); b.line(x, 22, x + 4, 16, c, 1); } break;
    case 'altar': b.rect(4, 14, 24, 14, '#d8d4cc'); b.rect(2, 11, 28, 5, '#ebe7df'); b.rect(12, 6, 8, 6, '#e0b030'); b.ell(16, 5, 3, 3, '#ffcc44'); break;
    case 'sign': b.rect(15, 14, 3, 16, '#5a3a1e'); b.rect(5, 6, 22, 10, '#9c6a36'); b.line(8, 10, 24, 10, '#4a2a14'); b.line(8, 13, 20, 13, '#4a2a14'); break;
    case 'bookshelf': b.rect(4, 2, 24, 28, '#6a4422'); for (let r = 0; r < 3; r++) for (let i = 0; i < 6; i++) b.rect(6 + i * 3.5, 4 + r * 9, 3, 7, ['#8a2a2a', '#2a4a8a', '#2a6a2a', '#8a7a2a'][(i + r) % 4], { flat: 1 }); break;
    case 'web': for (let a = 0; a < 6; a++) b.line(16, 16, 16 + Math.cos(a) * 15, 16 + Math.sin(a) * 15, '#e8e8e8', 1, 0.6); for (let r = 4; r < 15; r += 4) for (let a = 0; a < 6.3; a += 0.3) b.blend(16 + Math.cos(a) * r, 16 + Math.sin(a) * r, C('#e8e8e8'), 0.5); break;
    case 'door': b.rect(0, 0, 32, 32, '#5a5a5a', { flat: 1 }); b.rect(6, 4, 20, 28, '#7a4a22'); b.line(16, 4, 16, 32, '#4a2a14'); b.px(22, 18, '#e0c040'); break;
    case 'stairs_down': b.rect(2, 2, 28, 28, '#2a2420', { flat: 1 }); for (let i = 0; i < 5; i++) b.rect(4 + i * 2, 4 + i * 5, 24 - i * 4, 4, shade('#8a8680', 1 - i * 0.12) && ['#8a8680', '#77736d', '#64605a', '#514d48', '#3e3a36'][i], { flat: 1 }); break;
    case 'stairs_up': for (let i = 0; i < 5; i++) b.rect(4 + i, 26 - i * 5, 24 - i * 2, 5, ['#6a6660', '#7a7670', '#8a8680', '#9a968e', '#aaa69e'][i]); break;
    case 'ladder': b.rect(2, 2, 28, 28, '#1a1410', { flat: 1 }); b.line(9, 2, 9, 30, '#8a5a2b', 2); b.line(23, 2, 23, 30, '#8a5a2b', 2); for (let y = 5; y < 30; y += 5) b.line(9, y, 23, y, '#a06a34', 2); break;
    case 'hole': b.ell(16, 16, 12, 9, '#0a0806', { flat: 1 }); break;
    case 'portal': case 'sealed_portal': { const col = k === 'portal' ? ['#c070ff', '#6a2aa0', '#ffffff'] : ['#ff3040', '#6a0a10', '#ffcc40']; b.ell(16, 18, 13, 10, col[1]); b.ell(16, 18, 10, 7.5, col[0]); b.ell(16, 18, 6, 4.5, col[2], { flat: 1 }); break; }
    case 'boat': b.ell(16, 20, 14, 8, '#7a4a22'); b.ell(16, 18, 11, 5, '#a06a34'); b.line(16, 2, 16, 18, '#5a3a1e', 2); b.tri(17, 3, 17, 15, 27, 13, '#e8e0d0'); break;
    case 'pathway': b.ell(16, 18, 9, 6, '#d8c080', { flat: 1 }); b.tri(16, 6, 9, 16, 23, 16, '#ffe080'); b.rect(13, 15, 6, 6, '#ffe080'); break;
    case 'bed': b.rect(4, 4, 24, 24, '#6a4422'); b.rect(6, 10, 20, 16, '#c03030'); b.rect(7, 5, 18, 6, '#e8e8e8'); break;
    case 'anvil': b.rect(6, 12, 20, 6, '#5a5a60'); b.rect(12, 18, 8, 8, '#4a4a50'); b.rect(8, 26, 16, 3, '#3a3a40'); break;
    case 'banner': b.line(8, 2, 8, 30, '#5a3a1e', 2); b.rect(9, 3, 16, 18, '#7a1a1a'); b.tri(9, 21, 25, 21, 17, 27, '#7a1a1a'); b.ell(17, 11, 4, 4, '#e0b030'); break;
    case 'lavarock': b.ell(16, 20, 10, 7, '#3a2a28'); for (let i = 0; i < 8; i++) b.px(8 + R() * 16, 15 + R() * 10, '#ff8a20'); break;
  }
  if (k !== 'web' && k !== 'door' && k !== 'stairs_down' && k !== 'ladder' && k !== 'hole' && k !== 'pathway') b.outline(0.3);
  return b.canvas();
}
SP.obj = (k) => { const key = k + '|' + SP.Q; if (objCache[key]) return objCache[key]; const c = drawObj(k); const od = RV.OBJECTS[RV.O[k]]; c._q = od && od.w ? 1 : SP.Q; return (objCache[key] = c); };
SP.objOffset = (k) => { const od = RV.OBJECTS[RV.O[k]]; if (od.w) return [-8, -8]; if (od.big) return [-32, -32]; return [0, 0]; };
// chama animada para tochas e braseiros
const flameCache = {};
SP.flame = (f) => { if (flameCache[f]) return flameCache[f]; seed(500 + f); const b = new Buf(16, 16); for (let i = 0; i < 14; i++) { const x = 8 + (R() - 0.5) * 6, y = 10 - R() * 8; b.ell(x, y, 2.2, 3, R() < 0.4 ? '#ffe060' : '#ff8a20', { flat: 1 }); } b.ell(8, 11, 3, 2.4, '#ffcc40', { flat: 1 }); return (flameCache[f] = b.canvas()); };


// ---------------------------------------------------------------- ARTE EM PIXEL (assets/)
// Folhas de sprites: 8 linhas (S, SO, O, NO, N, NE, L, SE) x 8 colunas (parado, 4 passos, 3 de ação).
// Enquanto as imagens carregam (ou se não existirem), o desenho procedural continua valendo.
const ART = { img: {}, ok: false, ver: 0, cut: {} };
SP.art = ART;
function artClearCaches() { for (const c of [creatureCache, itemCache, fxCache, tsCache, recolorCache]) for (const k in c) delete c[k]; }
SP.clearCaches = () => { artClearCaches(); for (const k in corpseCache) delete corpseCache[k]; };
SP.loadArt = (done) => {
  const A = RV.ART; if (!A || !A.files || typeof Image === 'undefined' || !globalThis.document) { done && done(false); return; }
  const list = Object.keys(A.files); let left = list.length;
  list.forEach((rel) => { const im = new Image(); im.onload = im.onerror = () => { if (im.naturalWidth) { const c = mkCanvas(im.naturalWidth, im.naturalHeight); c.getContext('2d').drawImage(im, 0, 0); ART.img[rel] = c; }
    if (--left === 0) { ART.ok = true; ART.ver++; artClearCaches(); done && done(true); } }; im.src = A.files[rel]; });
};
const recolorCache = {};
// pinta a cor de destaque da roupa (capa, túnica, manto) com a cor escolhida pelo jogador
function recolorSheet(rel, accents, body) {
  const key = rel + body; if (recolorCache[key]) return recolorCache[key];
  const src = ART.img[rel]; if (!src || !accents || !accents.length || !body) return src;
  const c = mkCanvas(src.width, src.height); const ctx = c.getContext('2d'); ctx.drawImage(src, 0, 0);
  const id = ctx.getImageData(0, 0, c.width, c.height); const d = id.data;
  const steps = accents.length === 1 ? [1] : accents.map((_, i) => 0.55 + (0.75 * i) / (accents.length - 1));
  const map = {}; accents.forEach((a, i) => { const [r, g, b] = unpack(shade(body, steps[i])); map[a.toLowerCase()] = [r, g, b]; });
  for (let i = 0; i < d.length; i += 4) { if (!d[i + 3]) continue; const h = '#' + [d[i], d[i + 1], d[i + 2]].map((v) => v.toString(16).padStart(2, '0')).join(''); const t = map[h]; if (t) { d[i] = t[0]; d[i + 1] = t[1]; d[i + 2] = t[2]; } }
  ctx.putImageData(id, 0, 0); return (recolorCache[key] = c);
}
function artSheet(look) {
  const A = RV.ART; if (!A || !ART.ok) return null;
  const [kind, a, b2] = look.split(':');
  if (kind === 'p') { const parts = (b2 || '').split(','); const k = a + '_' + (parts[4] === 'f' ? 'f' : 'm'); const e = A.personagens[k]; if (!e || !ART.img[e.arquivo]) return null; return { rel: e.arquivo, q: e.quadro, accents: e.destaque, body: parts[1] }; }
  const e = kind === 'n' ? A.npcs[a] : kind === 'm' ? A.criaturas[a] : null; if (!e || !ART.img[e.arquivo]) return null; return { rel: e.arquivo, q: e.quadro };
}
const DIR_ROW = { 0: 4, 1: 6, 2: 0, 3: 2 };
function artCreature(look, dir, frame, ghost) {
  const sh = artSheet(look); if (!sh) return null;
  const sheet = sh.accents ? recolorSheet(sh.rel, sh.accents, sh.body) : ART.img[sh.rel]; const q = sh.q;
  const c = mkCanvas(q, q); const ctx = c.getContext('2d'); if (ghost) ctx.globalAlpha = 0.8;
  ctx.drawImage(sheet, Math.min(7, frame | 0) * q, DIR_ROW[dir & 3] * q, q, q, 0, 0, q, q); return c;
}
// chão do mapa com o tileset da região (linha 0: colunas 0–2 chão principal, 3–4 caminho)
const tsCache = {}; let theme = null;
SP.setMap = (mapId) => { const A = RV.ART; const def = RV.MAPS.find((m) => m.id === mapId); theme = A && def && A.tilesets && A.tilesets[mapId] ? { id: mapId, rel: A.tilesets[mapId], base: RV.G[def.base] } : null; };
function tsTile(col, row) { if (!theme) return null; const img = ART.img[theme.rel]; if (!img) return null; const k = theme.id + ':' + col + ':' + row; if (tsCache[k]) return tsCache[k]; const c = mkCanvas(32, 32); c.getContext('2d').drawImage(img, col * 32, row * 32, 32, 32, 0, 0, 32, 32); return (tsCache[k] = c); }
function themedGround(gi, x, y) {
  if (!theme || !ART.ok) return null;
  // o tileset foi desenhado para emendar na horizontal: a coluna segue a posição x
  const xm = ((x % 6) + 6) % 6;
  if (gi === theme.base) return tsTile(xm % 3, 0);
  if ((gi === RV.G.road || gi === RV.G.dirt) && gi !== theme.base) return tsTile(3 + (xm % 2), 0);
  return null;
}

// ---------------------------------------------------------------- CRIATURAS
// dir: 0 N, 1 L, 2 S, 3 O ; frame: 0 parado, 1/2 passos
// ---------------------------------------------------------------- HUMANOIDES (v1.2)
// Desenho em 32x32 com perspectiva de cima (3/4), cabeça grande, contorno escuro e roupas por estilo.
// o.style: 'knight' | 'scout' | 'mage' | 'druid' (jogadores); NPCs e monstros usam os mesmos campos de antes.
// dir: 0 N (costas), 1 L (perfil), 2 S (frente); o oeste é o leste espelhado. f: 0 parado, 1/2 passos.
const INK = '#120a06';
const TALL_W = 40, TALL_H = 48;
function humanoid(b, o, dir, f) {
  const sk = o.skin || '#d8a878', body = o.body || '#5a5a5a', legs = o.legs || '#4a3a2a', feet = o.feet || '#2a2018', head = o.head || '#5a3010';
  const skel = o.skel, side = dir === 1, back = dir === 0, front = dir === 2;
  const st = o.style || (o.robe ? 'robe' : ''); const robe = st === 'mage' || st === 'druid' || st === 'robe' || o.robe;
  const robeC = o.robe || body;
  const metal = o.metal || '#b4b8c4'; const trim = o.trim || '#e0b840';
  const step = f === 1 ? 1 : f === 2 ? -1 : 0;
  const bob = f ? 1 : 0; // o corpo sobe 1px no meio do passo
  const T = 12 - bob; // topo do tronco
  const belt = st === 'mage' ? '#3a2a5a' : st === 'druid' ? '#4a6a2a' : '#3a2412';
  const fem = !!o.fem; const HAIRS = ['#e8c878', '#9a5226', '#3a2418', '#c0482a', '#d8d0c0']; const hairC = o.hk === 'hair' || o.hk === 'circlet' || o.hk === 'helm' ? head : HAIRS[[...head].reduce((x, c) => x + c.charCodeAt(0), 0) % HAIRS.length];
  const hx0 = side ? 17 : 16, hy0 = 7.5 - bob;
  // cabelo longo por trás dos ombros (feminino)
  if (fem && !back && !skel) { if (side) { b.rect(hx0 - 7, hy0, 5, 11, hairC); b.rect(hx0 - 6, hy0 + 10, 3, 2, shade(hairC, 0.8)); } else { b.rect(hx0 - 7, hy0, 14, 10, hairC); b.line(hx0 - 6, hy0 + 10, hx0 + 6, hy0 + 10, shade(hairC, 0.7)); } }

  // ---------- atrás de tudo: capa, aljava (frente/perfil), cauda do chapéu
  if (o.cape && !back) { if (side) { b.rect(9, T + 1, 6, 15 + bob, o.cape); b.line(9, T + 2, 9, T + 15, shade(o.cape, 0.6)); } else { b.rect(8, T + 1, 16, 15 + bob, o.cape); } }
  if (st === 'scout' && !back) { const qx = side ? 10 : 21; b.rect(qx, T - 1, 3, 10, '#6a4422'); for (let i = 0; i < 3; i++) { b.px(qx + i, T - 3, '#e8e0d0'); b.px(qx + i, T - 2, '#a03020'); } }

  // ---------- pernas / saia
  if (robe) {
    const y0 = T + 7, hem = 28;
    b.rect(10, y0, 12, hem - y0, robeC); b.tri(10, y0, 10, hem, 7 - (side ? 0 : 0), hem, robeC); b.tri(22, y0, 22, hem, 25, hem, robeC);
    b.rect(7, hem - 1, 18, 2, shade(robeC, 0.62)); b.line(8, hem - 2, 24, hem - 2, C(trim), 1);
    if (!back) b.line(16, y0 + 1, 16, hem - 2, shade(robeC, 0.7));
    // pés aparecendo
    if (side) { b.rect(14 + step * 2, hem, 5, 2, feet); b.rect(13 - step * 2, hem, 4, 2, shade(feet, 0.8)); }
    else { b.rect(11, hem + (step > 0 ? 0 : 1), 4, 2, feet); b.rect(17, hem + (step < 0 ? 0 : 1), 4, 2, feet); }
  } else if (side) {
    // perna de trás (mais escura) e da frente
    const by = 21 - bob, fl = 15 + step * 2, bl = 14 - step * 2;
    b.rect(bl, by, 4, 6, shade(legs, 0.72)); b.rect(bl - 1, 26, 6, 3, shade(feet, 0.75));
    b.rect(fl, by, 4, 6, legs); b.rect(fl, 26, 6, 3, feet); b.px(fl + 5, 26, shade(feet, 1.35));
    if (st === 'knight') { b.rect(fl, by + 1, 4, 2, metal); }
  } else if (skel) {
    b.rect(12, 21 - bob, 2, 6 + step, sk); b.rect(18, 21 - bob, 2, 6 - step, sk); b.rect(11, 27 + step, 4, 2, sk); b.rect(17, 27 - step, 4, 2, sk);
  } else {
    const by = 21 - bob;
    b.rect(11, by, 5, 6 + step, legs); b.rect(16, by, 5, 6 - step, legs); b.line(16, by + 1, 16, 26, shade(legs, 0.55));
    // botas
    b.rect(10.5, 25 + step, 5.5, 4, feet); b.rect(16, 25 - step, 5.5, 4, feet);
    b.line(11, 25 + step, 15, 25 + step, shade(feet, 1.35)); b.line(17, 25 - step, 21, 25 - step, shade(feet, 1.35));
    if (st === 'knight') { b.rect(11, by + 1, 4, 2, metal); b.rect(17, by + 1, 4, 2, metal); }
  }

  // ---------- tronco
  const tx = side ? 11 : fem ? 11 : 10, tw = side ? 10 : fem ? 10 : 12;
  b.rect(tx, T, tw, 10, robe ? robeC : body);
  if (skel) { for (let y = T + 2; y < T + 9; y += 2) b.line(tx + 1, y, tx + tw - 2, y, '#2a2420'); b.line(16, T, 16, T + 9, '#2a2420'); }
  else if (st === 'knight') {
    // peitoral metálico com sobreveste da cor do corpo
    b.rect(tx + 1, T, tw - 2, 9, metal);
    if (front) { b.rect(13, T + 2, 6, 8, body); b.line(13, T + 2, 13, T + 9, C(trim)); b.line(18, T + 2, 18, T + 9, C(trim)); b.px(15, T + 4, C(trim)); b.px(16, T + 4, C(trim)); b.px(15, T + 5, C(trim)); b.px(16, T + 5, C(trim)); }
    else if (side) { b.rect(15, T + 2, 4, 8, body); b.line(15, T + 2, 15, T + 9, C(trim)); }
    else { b.rect(12, T + 1, 8, 8, body); }
    b.line(tx + 1, T + 7, tx + tw - 2, T + 7, shade(metal, 0.6));
  } else if (st === 'scout') {
    // gibão de couro com alça diagonal
    if (!back) { b.line(tx + 1, T, tx + tw - 2, T + 8, '#4a2a12', 2); b.rect(tx + 1, T, tw - 2, 2, shade(body, 0.75)); }
    else { b.line(tx + tw - 2, T, tx + 1, T + 8, '#4a2a12', 2); }
  } else if (st === 'mage' || st === 'druid') {
    if (!back) { b.line(16, T + 1, 16, T + 9, C(trim)); b.rect(13, T, 6, 2, C(trim)); b.rect(14, T, 4, 1, shade(robeC, 0.55)); }
    if (st === 'druid' && !back) { b.line(tx, T + 2, tx + tw - 1, T + 8, '#5a8a2a', 2); b.px(tx + 3, T + 4, '#8ac840'); b.px(tx + 7, T + 6, '#8ac840'); }
  }
  if (fem && !robe && !skel) { const sc = st === 'knight' ? metal : body; b.rect(side ? 11 : 10, T + 9, side ? 10 : 12, 4, sc); b.line(side ? 11 : 10, T + 12, side ? 20 : 21, T + 12, shade(sc, 0.6)); if (!side && st === 'knight') { b.rect(13, T + 9, 6, 4, body); } }
  // cinto
  if (!skel) { b.rect(tx, T + 8, tw, 2, belt); if (front) { b.rect(15, T + 8, 2, 2, C(trim)); } if (st === 'scout' && front) { b.rect(19, T + 9, 3, 3, '#6a4422'); } }

  // ---------- braços
  const sleeve = robe ? robeC : body; const hand = st === 'knight' ? metal : sk;
  if (side) {
    const ax = 15 + step; b.rect(ax, T + 1, 3, 7, sleeve); if (robe) b.rect(ax - 1, T + 6, 5, 2, shade(sleeve, 0.8));
    b.rect(ax, T + 8, 3, 2, hand);
    if (st === 'knight') b.ell(16, T + 1.5, 3.2, 2.4, metal);
  } else {
    const la = back ? 0 : step, ra = back ? 0 : -step; const L = fem ? 8 : 7, Rr = fem ? 21 : 22;
    b.rect(L, T + 1 + la, 3, 7, skel ? sk : sleeve); b.rect(Rr, T + 1 + ra, 3, 7, skel ? sk : sleeve);
    if (robe) { b.rect(L - 1, T + 6 + la, 5, 2, shade(sleeve, 0.85)); b.rect(Rr - 1, T + 6 + ra, 5, 2, shade(sleeve, 0.85)); }
    b.rect(L, T + 8 + la, 3, 2, hand); b.rect(Rr, T + 8 + ra, 3, 2, hand);
    if (st === 'knight') { b.ell(L + 1.5, T + 1.5, 3.2, 2.6, metal); b.ell(Rr + 1.5, T + 1.5, 3.2, 2.6, metal); b.px(L + 1, T + 1, shade(metal, 1.4)); b.px(Rr + 1, T + 1, shade(metal, 1.4)); }
    if (st === 'scout') { b.rect(L, T + 6 + la, 3, 2, '#5a3a1a'); b.rect(Rr, T + 6 + ra, 3, 2, '#5a3a1a'); }
  }
  // capa por cima (vista de costas) e aljava nas costas
  if (o.cape && back) { b.rect(9, T, 14, 16 + bob, o.cape); b.line(12, T + 3, 12, T + 15, shade(o.cape, 0.7)); b.line(19, T + 3, 19, T + 15, shade(o.cape, 0.7)); b.rect(9, T + 15 + bob, 14, 1, shade(o.cape, 0.6)); }
  if (st === 'scout' && back) { b.line(12, T + 9, 20, T - 3, '#6a4422', 3); for (let i = 0; i < 3; i++) { b.px(19 + i, T - 4, '#e8e0d0'); b.px(19 + i, T - 3, '#a03020'); } }

  // ---------- cabeça
  const hx = side ? 17 : 16, hy = 7.5 - bob;
  b.ell(hx, hy, 5.6, 5.4, sk);
  const eyeY = Math.round(hy + 1);
  const eyes = (col = INK) => { if (back) return; if (side) { b.px(hx + 3, eyeY, col); b.px(hx + 5, eyeY + 1, shade(sk, 0.75)); } else { b.px(hx - 3, eyeY, col); b.px(hx + 2, eyeY, col); b.px(hx - 3, eyeY - 1, shade(sk, 0.7)); b.px(hx + 2, eyeY - 1, shade(sk, 0.7)); b.px(hx, eyeY + 3, shade(sk, 0.72)); b.px(hx - 1, eyeY + 3, shade(sk, 0.72)); } };
  if (!skel) eyes();
  if (fem && !skel && !back) { if (side) { b.px(hx + 3, eyeY - 1, INK); b.px(hx + 4, eyeY + 3, '#c0504a'); } else { b.px(hx - 4, eyeY - 1, INK); b.px(hx + 3, eyeY - 1, INK); b.px(hx, eyeY + 3, '#c0504a'); b.px(hx - 1, eyeY + 3, '#c0504a'); } }
  if (skel && !back) { if (side) { b.rect(hx + 2, eyeY - 1, 2, 2, INK, { flat: 1 }); } else { b.rect(hx - 4, eyeY - 1, 2, 2, INK, { flat: 1 }); b.rect(hx + 1, eyeY - 1, 2, 2, INK, { flat: 1 }); b.line(hx - 2, eyeY + 3, hx + 2, eyeY + 3, '#3a3020'); } }
  if (o.beard && !back) { b.ell(hx + (side ? 2 : 0), hy + 4.5, side ? 2.6 : 4, 2.6, head); if (!side) b.px(hx, hy + 3, shade(sk, 0.6)); }
  const hk = o.hk;
  switch (hk) {
    case 'hair': case 'circlet': {
      // cabelo volumoso com franja e mechas laterais
      b.ell(hx - (side ? 1 : 0), hy - 2.2, 6, back ? 5.6 : 3.8, head);
      if (back) b.rect(hx - 6, hy - 2, 12, 6, head);
      else if (side) { b.rect(hx - 6, hy - 2, 4, 8, head); b.px(hx + 4, hy - 1, head); }
      else { b.rect(hx - 6, hy - 2, 2, 6, head); b.rect(hx + 4, hy - 2, 2, 6, head); b.px(hx - 2, hy - 0.5, head); b.px(hx + 1, hy - 0.5, head); }
      if (hk === 'circlet') { b.line(hx - 5, hy - 2, hx + 5, hy - 2, C('#e8c040')); if (!back) b.px(hx + (side ? 4 : 0), hy - 2, '#80e0ff'); }
      break; }
    case 'helm': {
      // elmo com protetor de nariz e penacho (cor da cabeça)
      const mc = o.style === 'knight' ? metal : head;
      b.ell(hx, hy - 2.6, 6.2, 4, mc);
      if (back) b.rect(hx - 6, hy - 2, 12, 7, mc);
      else if (side) { b.rect(hx - 6, hy - 2, 5, 7, mc); b.line(hx - 1, hy - 0.5, hx + 6, hy - 0.5, shade(mc, 0.55)); }
      else { b.rect(hx - 6, hy - 1, 2, 6, mc); b.rect(hx + 4, hy - 1, 2, 6, mc); b.rect(hx - 0.5, hy - 1, 1, 3, mc); b.line(hx - 5, hy - 0.5, hx + 5, hy - 0.5, shade(mc, 0.55)); }
      eyes();
      if (o.style === 'knight') { b.ell(hx - (side ? 2 : 0), hy - 6.5, side ? 3.4 : 2, 2.2, head); if (side || back) b.line(hx - 2, hy - 6, hx - 6, hy - 1, C(head), 2); b.px(hx - 1, hy - 3, shade(metal, 1.5)); }
      break; }
    case 'hood': case 'witch': case 'wizard': {
      if (hk === 'wizard' && o.style === 'mage') {
        // chapéu de aba larga com ponta torta
        if (!back) { b.ell(hx + (side ? 1 : 0), hy - 1.5, 5.6, 2.2, shade(sk, 0.55)); }
        else b.ell(hx, hy - 1, 6, 5, '#7a5a3a');
        b.ell(hx, hy - 2.5, 9.5, 2.4, head); b.tri(hx - 5, hy - 3, hx + 5, hy - 3, hx + (side ? -6 : 3), hy - 12, head);
        b.line(hx - 5, hy - 4, hx + 5, hy - 4, C(trim)); b.px(hx + (side ? -5 : 3), hy - 11, C(trim));
        if (!back) { b.rect(hx - 6, hy, 2, 6, '#7a5a3a'); if (!side) b.rect(hx + 4, hy, 2, 6, '#7a5a3a'); }
        break; }
      b.ell(hx, hy, 6.4, 6.2, head);
      if (!back) { b.ell(hx + (side ? 2.2 : 0), hy + 1.8, side ? 2.6 : 3.8, 3.4, sk); b.line(hx - (side ? -1 : 3), hy - 1, hx + (side ? 5 : 3), hy - 1, shade(sk, 0.5)); }
      if (back) b.tri(hx - 3, hy + 4, hx + 3, hy + 4, hx, hy + 9, head);
      if (!back && !side) { b.px(hx - 2, hy + 2, INK); b.px(hx + 2, hy + 2, INK); }
      if (!back && side) b.px(hx + 3, hy + 2, INK);
      if (hk === 'witch' || hk === 'wizard') { b.ell(hx, hy - 3.5, 9, 2.2, head); b.tri(hx - 5, hy - 4, hx + 5, hy - 4, hx + (side ? -4 : 2), hy - 12, head); if (hk === 'wizard') b.px(hx + (side ? -4 : 2), hy - 11, C(trim)); }
      break; }
    case 'hat': b.ell(hx, hy - 3.5, 8.5, 2.2, head); b.ell(hx, hy - 5, 4.6, 3.2, head); b.line(hx - 4, hy - 4, hx + 4, hy - 4, C(trim)); break;
    case 'ears': b.tri(hx - 4, hy, hx - 10, hy - 5, hx - 4, hy + 3, sk); b.tri(hx + 4, hy, hx + 10, hy - 5, hx + 4, hy + 3, sk); break;
    case 'horns': b.ell(hx, hy - 1.5, 5.8, 4.4, head); b.tri(hx - 4, hy - 3, hx - 9, hy - 10, hx - 2, hy - 4, '#e8e0c8'); b.tri(hx + 4, hy - 3, hx + 9, hy - 10, hx + 2, hy - 4, '#e8e0c8'); break;
    case 'bandana': b.ell(hx, hy - 2, 5.8, 3.4, head); b.line(hx - 5, hy - 1, hx - 9, hy + 3, C(head), 2); break;
    case 'turban': b.ell(hx, hy - 3, 6.4, 4.4, head); b.line(hx - 5, hy - 3, hx + 5, hy - 5, shade(head, 0.7)); b.px(hx, hy - 5, '#e02040'); break;
    case 'wrap': for (let y = hy - 4; y < hy + 6; y += 2) b.line(hx - 5, y, hx + 5, y + 1, shade(sk, 0.78)); if (!back) { b.px(hx - 2, eyeY, '#ffcc40'); b.px(hx + 2, eyeY, '#ffcc40'); } break;
    case 'fin': b.tri(hx, hy - 9, hx - 2, hy, hx + 2, hy, head); b.ell(hx, hy - 2, 5.4, 3, head); break;
    case 'feather': b.line(hx - 5, hy - 2, hx + 5, hy - 2, C(head), 2); b.line(hx + 3, hy - 2, hx + 6, hy - 10, '#e03020', 2); break;
    case 'cobra': b.ell(hx, hy - 1.5, 8, 6, head); if (!back) { b.ell(hx, hy + 1.5, 4, 4, sk); b.px(hx - 2, eyeY, '#ffe040'); b.px(hx + 2, eyeY, '#ffe040'); } break;
    case 'crown': b.rect(hx - 5, hy - 6, 10, 4, '#e0b030'); b.px(hx - 4, hy - 7, '#e0b030'); b.px(hx, hy - 8, '#e0b030'); b.px(hx + 4, hy - 7, '#e0b030'); b.px(hx, hy - 5, '#e02040'); break;
    case 'pharaoh': b.ell(hx, hy - 2, 6.4, 5, head); b.rect(hx - 7, hy - 2, 3, 9, head); b.rect(hx + 4, hy - 2, 3, 9, head); for (let y = hy - 2; y < hy + 7; y += 2) { b.px(hx - 6, y, '#2a4a8a'); b.px(hx + 5, y, '#2a4a8a'); } break;
  }
  if (fem && back && !skel && hk !== 'hood') { b.rect(hx - 5, hy + 1, 10, 9, hairC); b.line(hx, hy + 2, hx, hy + 9, shade(hairC, 0.7)); b.rect(hx - 4, hy + 10, 8, 1, shade(hairC, 0.75)); }
  if (o.crown && hk !== 'crown') { b.rect(hx - 4, hy - 7, 8, 3, '#e0b030'); b.px(hx, hy - 8, '#e0b030'); }

  if (fem && !back && hk === 'hood') { const [r0, g0, b0] = hexRgb(head); const hc = (r0 * 0.3 + g0 * 0.59 + b0 * 0.11) < 110 ? '#e8c878' : '#4a2a18'; if (side) b.rect(hx + 1, hy + 3, 2, 8, hc); else { b.rect(hx - 5, hy + 2, 2, 9, hc); b.rect(hx + 3, hy + 2, 2, 9, hc); b.px(hx - 5, hy + 11, shade(hc, 0.7)); b.px(hx + 4, hy + 11, shade(hc, 0.7)); } }
  if (fem && !back && (hk === 'helm' || hk === 'wizard')) { if (side) b.rect(hx - 6, hy - 1, 3, 7, hairC); else { b.rect(hx - 6, hy - 1, 2, 7, hairC); b.rect(hx + 4, hy - 1, 2, 7, hairC); } }
  // ---------- escudo (guardião), na mão esquerda
  if (o.shield && !back) {
    const sc = o.shield;
    if (front) { b.ell(24.5, T + 6, 4, 5, metal); b.ell(24.5, T + 6, 3, 4, sc); b.line(24.5, T + 3, 24.5, T + 9, C(trim)); b.line(22.5, T + 6, 26.5, T + 6, C(trim)); }
    else if (side) { b.rect(11, T + 2, 2, 9, shade(metal, 0.8)); }
  }
  if (o.shield && back) { b.ell(16, T + 5, 4.5, 5, metal); b.ell(16, T + 5, 3.4, 4, o.shield); }

  // ---------- arma
  const wpn = o.wpn; if (!wpn) return;
  let ax, ay; if (side) { ax = 16 + step; ay = T + 9; } else if (back) { ax = 23; ay = T + 9 + (back ? 0 : -step); } else { ax = 8; ay = T + 9 + step; }
  const up = side ? [5, -11] : back ? [2, -11] : [-3, -12];
  if (wpn === 'sword') {
    const tx2 = ax + up[0], ty2 = ay + up[1];
    b.line(ax, ay - 1, tx2, ty2, '#e4e6ee', 2); b.line(ax + (side ? 1 : 0), ay - 2, tx2 + (side ? 1 : 0), ty2 + 1, '#8a8e9a', 1);
    b.line(ax - 2, ay - 1, ax + 2, ay - 1, C(trim), 1); b.px(ax, ay + 1, '#6a4422'); b.px(ax, ay + 2, C(trim));
  }
  if (wpn === 'axe') { b.line(ax, ay + 3, ax + up[0] * 0.8, ay + up[1], '#6a4422', 2); b.ell(ax + up[0] * 0.8 + (side ? 2.5 : -2.5), ay + up[1] + 2.5, 3.4, 4, '#b8bcc8'); }
  if (wpn === 'club') { b.line(ax, ay + 3, ax + up[0] * 0.8, ay + up[1] * 0.8, '#6a4422', 2); b.ell(ax + up[0] * 0.8, ay + up[1] * 0.8, 3.2, 3.2, '#7a7a80'); }
  if (wpn === 'spear') { b.line(ax, ay + 6, ax + up[0] * 1.2, ay + up[1] * 1.3, '#8a6a3a', 1); b.tri(ax + up[0] * 1.2 - 2, ay + up[1] * 1.3 + 1, ax + up[0] * 1.2 + 2, ay + up[1] * 1.3 + 1, ax + up[0] * 1.3, ay + up[1] * 1.3 - 4, '#d0d4dc'); }
  if (wpn === 'staff') {
    const orb = o.orb || '#ff6020'; const sx = side ? hx + 6 : ax;
    b.line(sx, ay + 7, sx, ay - 18, '#5a3a1a', 2); b.line(sx, ay - 15, sx, ay - 17, C(trim), 2);
    if (o.crystal) { b.tri(sx - 2, ay - 18, sx + 2, ay - 18, sx, ay - 24, orb); b.px(sx - 1, ay - 20, '#ffffff'); }
    else { b.ell(sx, ay - 20, 2.8, 2.8, orb); b.px(sx - 1, ay - 21, '#ffffff'); }
  }
  if (wpn === 'bow') {
    const bx = ax + (side ? 2 : -1), dirx = side ? 1 : -1;
    for (let t = -8; t <= 8; t++) { const dx = Math.round(Math.cos(t / 5.5) * 3.5) * dirx; b.px(bx + dx, ay - 5 + t, '#8a5a2a'); b.px(bx + dx + dirx, ay - 5 + t, '#5a3a1a'); }
    b.line(bx, ay - 13, bx, ay + 3, '#e8e0c8');
  }
}
function quad(b, o, dir, f) {
  const c = o.c, bl = o.b || shade(c, 1.2) && o.b; const st = f === 1 ? 1 : f === 2 ? -1 : 0; const bulky = o.big ? 1.25 : 1; const lng = o.long ? 1.35 : 1;
  if (dir === 1) {
    b.line(7, 16, 3, 12 + st, c, 2);
    [[9, 1], [12, -1], [19, 1], [22, -1]].forEach(([x, s], i) => b.rect(x + st * s * (i < 2 ? 1 : -1), 20, 2.5, 7, i % 2 ? shade(c, 0.85) && c : c));
    b.ell(15, 17, 9 * lng * bulky * 0.9, 5.5 * bulky, c); if (bl) b.ell(15, 20, 6 * lng, 2.2, bl, { flat: 1 });
    if (o.spots) for (let i = 0; i < 8; i++) b.px(9 + R() * 12, 14 + R() * 6, '#3a2010');
    const hx = 15 + 9 * lng * bulky * 0.9; b.ell(hx, 13, 4.4, 4, c); b.ell(hx + 3.5, 15, o.e === 'croc' ? 5 : 2.6, 2, bl || c); b.px(hx + 1, 12, '#1a1010'); b.px(hx + 6, 14, '#1a1010');
    if (o.e === 'pointy') b.tri(hx - 2, 10, hx, 5, hx + 1, 10, c); if (o.e === 'round') b.ell(hx - 1, 9.5, 1.8, 1.8, c); if (o.e === 'tusk') b.px(hx + 4, 17, '#ffffff'); if (o.e === 'horn') b.tri(hx, 9, hx + 3, 4, hx + 2, 10, '#e0d8c0');
    if (o.fire) for (let i = 0; i < 5; i++) b.px(8 + R() * 14, 11 + R() * 3, '#ff8a20');
  } else {
    const front = dir === 2; const hy = front ? 21 : 9, by = front ? 14 : 18;
    if (!front) b.line(16, 23, 16 + st, 29, c, 2);
    b.rect(11, by + 3, 2.5, 8 + st, c); b.rect(18.5, by + 3, 2.5, 8 - st, c);
    b.ell(16, by, 6 * bulky, 7 * bulky, c); if (bl && front) b.ell(16, by + 3, 3, 3, bl, { flat: 1 });
    if (o.spots) for (let i = 0; i < 6; i++) b.px(12 + R() * 8, by - 4 + R() * 8, '#3a2010');
    b.ell(16, hy, 4.8, 4.2, c);
    if (o.e === 'pointy') { b.tri(12, hy - 2, 11, hy - 8, 15, hy - 3, c); b.tri(20, hy - 2, 21, hy - 8, 17, hy - 3, c); } if (o.e === 'round') { b.ell(12, hy - 3.5, 1.8, 1.8, c); b.ell(20, hy - 3.5, 1.8, 1.8, c); }
    if (front) { b.ell(16, hy + 2.5, o.e === 'croc' ? 3.4 : 2.5, 2, bl || c); b.px(14, hy, '#1a1010'); b.px(18, hy, '#1a1010'); b.px(16, hy + 2, '#1a1010'); if (o.e === 'tusk') { b.px(14, hy + 4, '#ffffff'); b.px(18, hy + 4, '#ffffff'); } }
    if (o.fire) for (let i = 0; i < 5; i++) b.px(12 + R() * 8, by - 6 + R() * 3, '#ff8a20');
  }
}
function rat(b, o, dir, f) { b.tf(0.78, 3.5, 6.5); quad(b, { c: o.c, b: o.b, e: o.ears ? 'pointy' : 'round', long: 1 }, dir, f); b.tf(1, 0, 0); if (dir === 1) b.line(7, 22, 2, 24 + (f === 1 ? 1 : 0), '#d8a0a0'); }
function blob(b, o, dir, f) {
  const sq = f === 1 ? [10, 6] : f === 2 ? [8.5, 7.5] : [9, 7]; b.ell(16, 28 - sq[1], sq[0], sq[1], o.c); b.ell(13, 24 - sq[1], 3, 2, shade(o.c, 1.5) && '#ffffff', { flat: 1 });
  if (o.frog) { b.ell(11, 17 - sq[1] / 2, 2.6, 2.6, o.c); b.ell(21, 17 - sq[1] / 2, 2.6, 2.6, o.c); }
  if (dir !== 0) { const ex = dir === 1 ? 4 : 0; b.px(13 + ex, 26 - sq[1], o.eyes || '#000'); b.px(19 + ex, 26 - sq[1], o.eyes || '#000'); if (o.frog) { b.px(11 + ex / 2, 17 - sq[1] / 2, '#000'); b.px(21 + ex / 2, 17 - sq[1] / 2, '#000'); } }
}
function spider(b, o, dir, f) { // desenhado olhando para o sul; rotacionado depois
  const st = f ? (f === 1 ? 1.5 : -1.5) : 0; const c = o.c;
  for (let i = 0; i < (o.beetle ? 3 : 4); i++) { const y = 14 + i * 3; const s = (i % 2 ? st : -st); b.line(12, y, 5, y - 4 + s, c, 1.5); b.line(5, y - 4 + s, 2, y + 3 + s, c, 1.5); b.line(20, y, 27, y - 4 - s, c, 1.5); b.line(27, y - 4 - s, 30, y + 3 - s, c, 1.5); }
  if (o.beetle) { b.ell(16, 15, 7.5, 9, c); b.line(16, 7, 16, 24, shade(c, 0.6)); b.ell(13, 12, 2, 3, o.b, { flat: 1 }); b.ell(16, 25, 4, 3, shade(c, 0.8) && c); b.px(14, 26, '#ffffff'); b.px(18, 26, '#ffffff'); return; }
  b.ell(16, 11, 7, 7.5, c); b.ell(16, 11, 2.5, 4, o.b, { flat: 1 }); b.ell(16, 21, 4.5, 4, c); b.px(14, 23, '#ff2020'); b.px(18, 23, '#ff2020'); b.px(15, 24, '#ff2020'); b.px(17, 24, '#ff2020');
}
function scorp(b, o, dir, f) { const c = o.c; const st = f ? (f === 1 ? 1 : -1) : 0;
  for (let i = 0; i < 4; i++) { const y = 13 + i * 3; b.line(12, y, 6, y + 2 + (i % 2 ? st : -st), c, 1); b.line(20, y, 26, y + 2 - (i % 2 ? st : -st), c, 1); }
  b.ell(16, 17, 5, 8, c); for (let i = 0; i < 5; i++) b.ell(16 + Math.sin(i * 0.6) * 2, 8 - i * 1.6, 2.4 - i * 0.2, 1.8, c); b.ell(19, 1.5, 2, 1.5, shade(c, 0.6) && '#3a2010');
  b.line(13, 24, 9, 28, c, 2); b.line(19, 24, 23, 28, c, 2); b.ell(8, 29, 2.6, 2, c); b.ell(24, 29, 2.6, 2, c); b.px(15, 24, '#1a1010'); b.px(17, 24, '#1a1010'); }
function snake(b, o, dir, f) { const ph = (f || 0) * 0.8; const n = o.legs ? 8 : 10;
  for (let i = 0; i < n; i++) { const t = i / (n - 1); const x = 16 + Math.sin(t * 5 + ph) * 5 * (1 - t * 0.3), y = 3 + t * 21; const r = 1.6 + t * 2.4; b.ell(x, y, r, r * 0.9, i % 2 ? o.c : (o.b && i > 2 ? o.b : o.c)); if (o.legs && i % 3 === 1) { b.line(x - r, y, x - r - 3, y + 2, o.c); b.line(x + r, y, x + r + 3, y + 2, o.c); } }
  const hx = 16, hy = 26; b.ell(hx, hy, 4.2, 3.6, o.c); b.px(hx - 2, hy + 1, '#ffe040'); b.px(hx + 2, hy + 1, '#ffe040'); b.px(hx, hy + 4, '#e02020'); }
function wing(b, o, dir, f) { const up = f === 1 ? -5 : f === 2 ? 3 : 0; const wc = o.w || o.c;
  const wa = o.fairy ? 0.75 : 1;
  const wb = new Buf(b.w / b.k, b.h / b.k, b.k).tf(b.s, 0, 0, b.sy); wb.tri(14, 14, 1, 8 + up, 4, 20, wc); wb.tri(18, 14, 31, 8 + up, 28, 20, wc); if (!o.beak && !o.fairy) { wb.tri(4, 20, 7, 16, 9, 21, '#000000'); wb.tri(28, 20, 25, 16, 23, 21, '#000000'); }
  wb.alpha(wa); for (let i = 0; i < wb.d.length; i++) if (wb.d[i] >>> 24 && (wb.d[i] & 0xffffff) !== 0) b.d[i] = wb.d[i];
  b.ell(16, 16, 4, 6.5, o.c); b.ell(16, 23, 3.4, 3, o.c); b.px(15, 24, o.fairy ? '#ffffff' : '#ff2020'); b.px(17, 24, o.fairy ? '#ffffff' : '#ff2020');
  if (o.beak) b.tri(15, 25.5, 17, 25.5, 16, 29, '#e0a020'); if (o.fairy) { b.ell(16, 22, 3, 3, '#ffe0f0'); }
  if (!o.beak && !o.fairy) { b.tri(13, 21, 14, 17, 15, 21, o.c); b.tri(19, 21, 18, 17, 17, 21, o.c); }
}
function ghost(b, o, dir, f) { const w = (f || 0); const c = o.c;
  b.ell(16 + (dir === 1 ? 1 : 0), 10, 6.5, 6.5, c); b.tri(9.5, 11, 22.5, 11, 16, 30, c); b.rect(10, 11, 12, 10, c);
  for (let i = 0; i < 4; i++) b.tri(10 + i * 3.4, 20, 13.4 + i * 3.4, 20, 11.7 + i * 3.4 + ((i + w) % 2 ? 1.5 : -1.5), 28, c);
  b.line(10, 13, 5, 19 + (w === 1 ? 1 : 0), c, 2); b.line(22, 13, 27, 19 + (w === 2 ? 1 : 0), c, 2);
  if (dir !== 0) { const ex = dir === 1 ? 2 : 0; b.rect(12.5 + ex, 9, 2, 2.5, o.glow, { flat: 1 }); b.rect(17.5 + ex, 9, 2, 2.5, o.glow, { flat: 1 }); b.ell(16 + ex, 14, 1.5, 1.8, '#1a1020', { flat: 1 }); }
  if (o.crown) { b.rect(11.5, 2, 9, 3, '#c0d8ff'); b.px(12, 1, '#c0d8ff'); b.px(16, 0, '#c0d8ff'); b.px(20, 1, '#c0d8ff'); }
}
function golem(b, o, dir, f) { const st = f === 1 ? 1 : f === 2 ? -1 : 0; const c = o.c, d = o.d;
  b.rect(10, 22, 5, 7 + st, d); b.rect(17, 22, 5, 7 - st, d);
  b.ell(16, 17, 8.5, 7.5, c); b.ell(5.5, 18 + st, 3.6, 6.5, c); b.ell(26.5, 18 - st, 3.6, 6.5, c); b.ell(16, 8, 4.4, 3.8, c);
  for (let i = 0; i < 4; i++) { const x = 11 + R() * 10, y = 13 + R() * 8; b.line(x, y, x + 2 - R() * 4, y + 3, d); }
  if (dir !== 0) { const ex = dir === 1 ? 2 : 0; const eye = o.fire ? '#ffe040' : o.ice ? '#ffffff' : '#ffb020'; b.px(14 + ex, 8, eye); b.px(18 + ex, 8, eye); }
  if (o.fire) for (let i = 0; i < 8; i++) b.ell(10 + R() * 12, 3 + R() * 4, 1.2, 2, R() < 0.5 ? '#ffe040' : '#ff6020', { flat: 1 });
  if (o.ice) { b.tri(5, 11, 3, 3, 8, 11, '#e0f4ff'); b.tri(27, 11, 29, 3, 24, 11, '#e0f4ff'); }
  if (o.furry) b.grain(0.5, 0.18);
}
function ent(b, o, dir, f) { const st = f === 1 ? 1 : f === 2 ? -1 : 0;
  b.line(12, 29, 10 + st, 24, o.c, 3); b.line(20, 29, 22 - st, 24, o.c, 3); b.rect(11, 11, 10, 16, o.c); for (let y = 12; y < 26; y += 3) b.line(13, y, 13 + (y % 2), y + 2, shade(o.c, 0.6));
  b.line(11, 14, 3, 9 + st, o.c, 2); b.line(21, 14, 29, 9 - st, o.c, 2); b.ell(3, 8, 3, 2.5, o.l); b.ell(29, 8, 3, 2.5, o.l);
  b.ell(16, 7, 9, 6, o.l); b.ell(12, 5, 4, 3, shade(o.l, 1.3) && o.l);
  if (dir !== 0) { const ex = dir === 1 ? 2 : 0; b.rect(13 + ex, 15, 2, 2, '#ffe060', { flat: 1 }); b.rect(17 + ex, 15, 2, 2, '#ffe060', { flat: 1 }); b.line(14 + ex, 20, 18 + ex, 20, '#1a1008'); }
}
function crab(b, o, dir, f) { const st = f ? (f === 1 ? 1 : -1) : 0;
  for (let i = 0; i < 3; i++) { const y = 13 + i * 3; b.line(9, y, 3, y - 2 + (i % 2 ? st : -st), o.c, 1.5); b.line(23, y, 29, y - 2 - (i % 2 ? st : -st), o.c, 1.5); }
  b.ell(16, 16, 9, 6.5, o.c); b.ell(7, 25, 4, 3, o.c); b.ell(25, 25, 4, 3, o.c); b.line(11, 21, 8, 23, o.c, 2); b.line(21, 21, 24, 23, o.c, 2);
  b.line(13, 21, 13, 24, o.c); b.line(19, 21, 19, 24, o.c); b.px(13, 25, '#000'); b.px(19, 25, '#000'); }
function dragon(b, o, dir, f) { const fl = f === 1 ? -3 : f === 2 ? 2 : 0; const c = o.c, w = o.w, bl = o.b;
  if (dir === 1) {
    b.line(8, 20, 2, 14, c, 3); b.line(2, 14, 1, 9, c, 2);
    b.tri(12, 14, 6, 1 + fl, 22, 12, w); b.tri(14, 14, 12, 2 + fl, 26, 13, shade(w, 1.2) && w);
    b.rect(9, 21, 3, 7, c); b.rect(18, 21, 3, 7, c); b.ell(15, 18, 9, 6, c); b.ell(15, 21, 6, 2.4, bl, { flat: 1 });
    b.line(21, 15, 25, 9, c, 3); b.ell(26, 8, 4, 3.2, c); b.ell(29, 9, 2.4, 1.8, c); b.px(27, 7, o.eclipse ? '#ff40ff' : '#ffe040'); b.tri(24, 5, 23, 1, 26, 5, '#e0d8c0');
  } else { const front = dir === 2; const hy = front ? 24 : 5, ty = front ? 2 : 29;
    b.line(16, front ? 8 : 24, 16 + (f === 1 ? 2 : -2), ty, c, 3);
    b.tri(12, 13, 0, 3 + fl, 4, 20, w); b.tri(20, 13, 32, 3 + fl, 28, 20, w);
    b.rect(10, 20, 3, 7, c); b.rect(19, 20, 3, 7, c); b.ell(16, 15, 7, 8, c); if (front) b.ell(16, 17, 3.5, 5, bl, { flat: 1 });
    b.ell(16, hy, 4.5, 4, c); b.tri(12, hy - 2, 10, hy - 7, 14, hy - 3, '#e0d8c0'); b.tri(20, hy - 2, 22, hy - 7, 18, hy - 3, '#e0d8c0');
    if (front) { b.px(14, hy, o.eclipse ? '#ff40ff' : '#ffe040'); b.px(18, hy, o.eclipse ? '#ff40ff' : '#ffe040'); b.ell(16, hy + 3, 2.4, 1.6, c); } }
}
const TEMPLATES = { hum: humanoid, skel: (b, o, d, f) => humanoid(b, Object.assign({ skel: 1, skin: o.c, hk: o.crown ? 'crown' : 'none', body: o.c, legs: o.c, feet: o.c }, o), d, f), quad, rat, blob, spider, scorp, snake, wing, ghost, golem, ent, crab, dragon };
const ROTATED = { spider: 1, scorp: 1, snake: 1, wing: 1, crab: 1 };

const creatureCache = {};
SP.monsterSize = (key) => { const md = RV.MONSTERS[key]; if (!md) return 32; const t = md.spr.t; return md.spr.big && (md.boss || ['dragon', 'golem', 'ent', 'snake', 'wing', 'ghost', 'hum'].includes(t) || md.hp >= 260) || t === 'dragon' ? 64 : 32; };
function lookSpec(look) {
  const [kind, a, b2] = look.split(':');
  if (kind === 'm') { const md = RV.MONSTERS[a]; return { t: md.spr.t, o: md.spr, size: SP.monsterSize(a), ghost: md.ghost }; }
  if (kind === 'mt') { const mt = RV.MOUNTS[a]; return { t: mt.look.t, o: mt.look, size: 32 }; }
  if (kind === 'n') { const n = RV.NPCS[a]; return { t: 'hum', o: Object.assign({ wpn: null }, n.look), size: 32, ghost: n.ghost, hum: 1 }; }
  // jogador p:voc:head,body,legs,feet
  const [h, bd, lg, ft, sx] = b2.split(','); const v = RV.VOCATIONS[a] || RV.VOCATIONS.guardiao;
  const wpn = { guardiao: 'sword', batedor: 'bow', arcanista: 'staff', ritualista: 'staff' }[a]; const orb = a === 'ritualista' ? '#80e8ff' : '#ff6020';
  const style = { guardiao: 'knight', batedor: 'scout', arcanista: 'mage', ritualista: 'druid' }[a] || 'knight';
  return { t: 'hum', o: { skin: '#e8b890', fem: sx === 'f', style, hk: v.head, head: h, body: bd, legs: lg, feet: ft, wpn, orb, crystal: a === 'ritualista', robe: style === 'mage' || style === 'druid' ? bd : null,
    cape: a === 'guardiao' ? SP.shadeHex(bd, 0.62) : a === 'arcanista' ? SP.shadeHex(lg, 0.8) : null, shield: a === 'guardiao' ? SP.shadeHex(bd, 0.85) : null }, size: 32, hum: 1 };
}
// marcas próprias das criaturas do Abismo: chifres, espinhos, listras ou manchas, olhos brilhantes e aura do elemento.
// Tudo sai do nome da criatura (hash), então cada uma tem sempre a mesma combinação.
const EL_GLOW = { fire: [255, 110, 40], ice: [140, 210, 255], energy: [190, 140, 255], earth: [140, 220, 90], death: [200, 80, 160], holy: [255, 230, 120], phys: null };
function marcasAbismo(b, key, dir) {
  const md = RV.MONSTERS[key]; if (!md || !/^ab\d/.test(key)) return; let h = RV.hashStr(key + ':marcas') >>> 0; const bit = (n) => { const v = h % n; h = Math.floor(h / n) ^ (h << 7 >>> 0); return v; };
  const W = b.w, H = b.h, u = Math.max(1, Math.round(W / 32)); let x0 = W, x1 = -1, y0 = H, y1 = -1;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (b.d[y * W + x] >>> 24) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  if (x1 < 0) return; const bw = x1 - x0 + 1, bh = y1 - y0 + 1; const top = (x) => { for (let y = 0; y < H; y++) if (b.d[y * W + x] >>> 24) return y; return -1; };
  const glow = EL_GLOW[md.el] || null; const bone = [[232, 224, 200], [60, 50, 60], [200, 60, 40], [240, 200, 90]][bit(4)];
  const put = (x, y, [r, g, bb], a = 255) => b.set(x, y, pack(r, g, bb, a));
  const humano = md.spr.t === 'hum' || md.spr.t === 'skel'; const pattern = humano ? (bit(4), 0) : bit(4); // 0 nada, 1 listras, 2 manchas, 3 escamas claras
  if (pattern) for (let y = y0 + Math.round(bh * 0.3); y <= y1 - 2 * u; y++) for (let x = x0; x <= x1; x++) { const c = b.d[y * W + x]; if (!(c >>> 24)) continue; const [r, g, bb] = unpack(c);
    const on = pattern === 1 ? ((Math.floor((x + y * 0.5) / (2 * u)) % 3) === 0) : pattern === 2 ? ((RV.hashStr(key + (x / (3 * u) | 0) + ':' + (y / (3 * u) | 0)) % 5) === 0) : (((x + y) / u | 0) % 4 === 0);
    if (on) b.d[y * W + x] = pattern === 3 ? pack(Math.min(255, r * 1.25), Math.min(255, g * 1.25), Math.min(255, bb * 1.25), 255) : pack(r * 0.62, g * 0.62, bb * 0.62, 255); }
  const crown = bit(4); // 0 nada, 1 chifres, 2 espinhos nas costas, 3 crista
  if (crown === 1 && dir !== 0) { const hx = [x0 + Math.round(bw * 0.3), x0 + Math.round(bw * 0.7)]; for (const cx of hx) { const ty = top(cx); if (ty < 0) continue; for (let i = 0; i < 5 * u; i++) for (let w = 0; w < Math.max(1, (5 * u - i) >> 1); w++) put(cx + (cx < x0 + bw / 2 ? -i / 2 : i / 2) + w, ty - i, bone); } }
  if (crown === 2) for (let x = x0 + 2 * u; x <= x1 - 2 * u; x += 3 * u) { const ty = top(x); if (ty < 0 || ty > y0 + bh * 0.6) continue; for (let i = 0; i < 3 * u; i++) put(x, ty - i - 1, bone); }
  if (crown === 3) { const cx = x0 + (bw >> 1); for (let dx = -3 * u; dx <= 3 * u; dx++) { const ty = top(cx + dx); if (ty < 0) continue; const hgt = Math.round((3 * u - Math.abs(dx)) * 0.8) + u; for (let i = 0; i < hgt; i++) put(cx + dx, ty - 1 - i, glow ? glow : bone); } }
  if (glow && dir !== 0 && bit(3) > 0) { const ey = y0 + Math.round(bh * (md.spr.t === 'hum' || md.spr.t === 'skel' ? 0.18 : 0.35)); const ex = dir === 1 ? [x0 + Math.round(bw * 0.78)] : dir === 3 ? [x0 + Math.round(bw * 0.22)] : [x0 + Math.round(bw * 0.38), x0 + Math.round(bw * 0.62)];
    for (const x of ex) if (b.d[ey * W + x] >>> 24) for (let dy = 0; dy < u; dy++) for (let dx = 0; dx < u; dx++) put(x + dx, ey + dy, [Math.min(255, glow[0] + 60), Math.min(255, glow[1] + 60), Math.min(255, glow[2] + 60)]); }
  b._aura = glow && (md.boss || bit(3) === 0) ? glow : null;
}
function auraDe(b) { const g = b._aura; if (!g) return; const W = b.w, H = b.h, out = new Uint32Array(b.d); const r = Math.max(1, Math.round(W / 32));
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { if (b.d[y * W + x] >>> 24) continue; let near = 0; for (let dy = -r; dy <= r && !near; dy++) for (let dx = -r; dx <= r; dx++) if ((b.get(x + dx, y + dy) >>> 24) > 200) { near = 1; break; } if (near) out[y * W + x] = pack(g[0], g[1], g[2], 110); }
  b.d = out; }
SP.creature = (look, dir, frame, q = SP.Q) => {
  const key = look + '|' + dir + '|' + frame + '|' + q; if (creatureCache[key]) return creatureCache[key];
  const spec = lookSpec(look); const ac = artCreature(look, dir, frame, spec.ghost); if (ac) return (creatureCache[key] = ac);
  frame = frame > 2 ? frame - 2 : frame; seed(RV.hashStr(look) + frame * 7);
  // humanoides (jogadores, NPCs, monstros com forma humana) em alta definição: 40x48, mais altos que um quadrado
  const tall = (spec.t === 'hum' || spec.t === 'skel') && spec.size === 32; const S = spec.size; const b = tall ? new Buf(TALL_W, TALL_H, q) : new Buf(S, S, q); if (tall) b.tf(TALL_W / 32, 0, 0, TALL_H / 32); else b.tf(S / 32, 0, 0);
  const fn = TEMPLATES[spec.t] || humanoid; const o = spec.o;
  if (ROTATED[spec.t]) { fn(b, o, 2, frame); b.tf(1, 0, 0); const rotBy = { 0: 2, 1: 3, 2: 0, 3: 1 }[dir]; b.rot(rotBy); }
  else if (dir === 3) { fn(b, o, 1, frame); b.flipX(); }
  else fn(b, o, dir, frame);
  // criaturas pequenas (goblins): encolhe 80% mantendo os pés no chão e o corpo centralizado
  if (spec.o.small) { const W = b.w, H = b.h; const nb = new Buf(W, H); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const sx = Math.floor((x - W * 0.1) / 0.8), sy = Math.floor((y - H * 0.2) / 0.8); nb.d[y * W + x] = b.get(sx, sy); } b.d = nb.d; }
  const mk = look.startsWith('m:') ? look.slice(2) : ''; if (mk) marcasAbismo(b, mk, dir);
  b.grain(0.08, 0.08); b.outline(spec.t === 'hum' || spec.t === 'skel' ? 0.12 : 0.28); if (mk) auraDe(b); if (spec.ghost) b.alpha(0.78);
  const cv = b.canvas(); cv._q = q; return (creatureCache[key] = cv);
};
SP.creatureSize = (look) => { const sh = artSheet(look); if (sh) return sh.q; const sp = lookSpec(look); return (sp.t === 'hum' || sp.t === 'skel') && sp.size === 32 ? TALL_H : sp.size; };
// posição de desenho do sprite em relação ao canto do quadrado: [dx, dy]
SP.creatureOffset = (img) => { const q = img._q || 1, w = img.width / q, h = img.height / q; return w !== h ? [8 - w / 2, 24 - h] : [-8 - (w - 32), -8 - (h - 32)]; };
// A escala do mapa usa a silhueta parada. Retratos e ícones continuam usando o sprite original.
const worldProportions = new WeakMap();
const creatureHeights = {
  hum: 27, skel: 27, rat: 14, snake: 16, blob: 17, crab: 17,
  spider: 20, scorp: 20, quad: 23, ghost: 25, wing: 25, golem: 31, ent: 33,
};
const seatedSprites = new WeakMap();
function seatedRider(img, dir, profile) {
  let variants = seatedSprites.get(img);
  if (!variants) { variants = []; seatedSprites.set(img, variants); }
  if (variants[dir]) return variants[dir];
  const q = img._q || 1, w = img.width, h = img.height;
  const hip = Math.round((profile.top + (profile.bottom - profile.top) * 0.63) * q);
  const leg = Math.min(h, Math.round(profile.bottom * q)) - hip;
  const out = mkCanvas(w, h), ctx = out.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(img, 0, 0, w, hip, 0, 0, w, hip);
  if (leg > 0) {
    const half = Math.floor(w / 2), bend = Math.max(1, Math.round(leg * 0.55));
    if (dir === 0 || dir === 2) {
      ctx.drawImage(img, 0, hip, half, leg, -2 * q, hip, half, bend);
      ctx.drawImage(img, half, hip, w - half, leg, half + 2 * q, hip, w - half, bend);
    } else {
      ctx.drawImage(img, 0, hip, w, leg, dir === 1 ? 2 * q : -2 * q, hip, w, bend);
    }
  }
  out._q = q;
  return (variants[dir] = out);
}
SP.worldCreature = (look, dir, frame, mounted = false, element) => {
  const img = SP.creature(look, dir, frame, undefined, element);
  let [base, resto = ''] = look.split('|'); if (base.startsWith('p:')) base = base.split(':').slice(0, 3).join(':'); // cor, traje e acessório não mudam o tamanho do herói
  const montaria = SP.montado && base.startsWith('p:') ? resto.split('@')[1] : '';
  const rest = SP.creature(base, 2, 0);
  let profile = worldProportions.get(rest);
  if (!profile) {
    const { width, height } = rest;
    const pixels = rest.getContext('2d').getImageData(0, 0, width, height).data;
    let left = width, right = 0, top = height, bottom = 0;
    for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
      if (pixels[(y * width + x) * 4 + 3] < 100) continue;
      left = Math.min(left, x); right = Math.max(right, x + 1);
      top = Math.min(top, y); bottom = Math.max(bottom, y + 1);
    }
    const q = rest._q || 1;
    const [kind, key] = base.split(':');
    const monster = kind === 'm' ? RV.MONSTERS[key] : null;
    const large = monster && SP.monsterSize(key) >= 64;
    const desired = kind === 'mt' ? 29 : large ? (monster.boss ? 54 : 46) :
      monster ? (monster.spr.small ? 21 : creatureHeights[monster.spr.t] || 27) : kind === 'p' && rest.height === SP.HEROI_H ? 34 : 27;
    const maxWidth = kind === 'mt' ? 37 : large ? 55 : monster ? 31 : 33;
    const scale = Math.min(desired * q / Math.max(1, bottom - top), maxWidth * q / Math.max(1, right - left));
    // gente de 32 pontos (NPCs e criaturas em forma de gente) também cresce para acompanhar os heróis
    const alto = kind === 'n' ? 1.16 : monster && !large && !monster.spr.small && ['hum', 'skel'].includes(monster.spr.t) ? 1.14 : 1;
    profile = { alto, top: top / q, bottom: bottom / q, scale, shadow: Math.min(maxWidth, Math.round((right - left) / q * scale * 0.8)) };
    worldProportions.set(rest, profile);
  }
  if (montaria) {
    const passo = frame === 1 || frame === 3 ? frame : 0, im = SP.montado(SP.creature(look.split('@')[0], dir, passo ? 0 : frame), montaria, dir & 3, passo);
    if (im) { const e = profile.scale / 3, w = Math.round(im.width * e), h = Math.round(im.height * e); return { img: im, w, h, dx: 16 - Math.round(w / 2), dy: 29 - Math.round(142 * e), top: 29 - Math.round(142 * e) + Math.round((142 - 53 - 76 + 12) * e), foot: 28, shadow: 32 }; }
  }
  const scale = profile.scale * (mounted ? 0.88 : 1);
  const q = img._q || 1;
  const w = Math.round(img.width / q * scale), h = Math.round(img.height / q * scale * profile.alto);
  const hip = profile.top + (profile.bottom - profile.top) * 0.63;
  const foot = mounted ? 15 : 28;
  const dy = foot - Math.round((mounted ? hip : profile.bottom) * scale * profile.alto);
  return { img: mounted ? seatedRider(img, dir, profile) : img, w, h, dx: 16 - Math.round(w / 2), dy, top: dy + Math.round(profile.top * scale * profile.alto), foot, shadow: profile.shadow };
};
// qualidade gráfica (1 a 3): personagens, monstros, NPCs, árvores e objetos são redesenhados com mais pixels; o chão ganha textura fina
SP.Q = 1;
// desenha um ícone ocupando a tela (canvas) inteira, em qualquer resolução
SP.drawIcon = (ctx, k) => { const img = SP.item(k); ctx.imageSmoothingEnabled = false; ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height); ctx.drawImage(img, 0, 0, ctx.canvas.width, ctx.canvas.height); };
SP.setQuality = (q) => { q = Math.max(1, Math.min(3, q | 0)); if (q === SP.Q) return false; SP.Q = q; for (const c of [creatureCache, objCache, hiGroundCache]) for (const k in c) delete c[k]; return true; };
// desenha um sprite no tamanho lógico (32 px por quadrado), qualquer que seja a resolução em que foi gerado
// Terreno das Minas de Ferro Velho. As variantes são fixas por coordenada.
const ironMineTiles = new Map();
SP.ironMineArt = (part, x, y) => {
  const h = RV.hashStr(x + ',' + y) >>> 0;
  const variant = h % 8;
  const key = part + ':' + variant;
  if (ironMineTiles.has(key)) return ironMineTiles.get(key);
  const b = new Buf(32, 32);
  if (part === 'floor') {
    b.rect(0, 0, 32, 32, '#3f3530');
    // Lajes irregulares de xisto e poeira na passagem.
    const shift = variant % 5;
    b.tri(0, 3 + shift, 18, 0, 24, 17, '#493d34');
    b.tri(0, 3 + shift, 24, 17, 0, 25, '#483c33');
    b.tri(18, 0, 32, 9 + shift, 24, 17, '#3a3230');
    b.tri(0, 25, 24, 17, 32, 31, '#4b4036');
    b.line(0, 25, 24, 17, '#332c28', 1);
    b.line(24, 17, 20, 7 + shift, '#52463b', 1);
    for (let i = 0; i < 38; i++) {
      const px = (i * 13 + variant * 17) & 31, py = ((i * i * 7) + i * 3 + variant * 5) & 31;
      b.px(px, py, i % 4 === 0 ? '#625041' : '#382f2a');
    }
  } else if (part === 'wall') {
    // Face escavada com camadas frias e um talude escuro na base.
    b.rect(0, 0, 32, 32, '#302d30');
    for (let row = 0; row < 4; row++) {
      const yy = row * 8, turn = 11 + ((variant * 3 + row * 7) % 12);
      const depth = 2 + ((variant + row) % 3);
      b.tri(0, yy, 32, yy, turn, yy + 7, ['#615653', '#574d4d', '#4b4243', '#3b3437'][row]);
      b.line(0, yy + depth, turn, yy + 1, '#776460', 1);
      b.line(turn, yy + 7, 32, yy + depth, '#231f22', 1);
      b.px(turn - 3, yy + 4, '#a2795f');
    }
    b.rect(0, 30, 32, 2, '#241f21');
  } else if (part === 'entry') {
    b.rect(3, 0, 3, 28, '#735039');
    b.rect(26, 0, 3, 28, '#735039');
    b.rect(3, 0, 26, 4, '#a27750');
    b.rect(3, 4, 26, 2, '#443024');
    b.rect(5, 6, 1, 21, '#a27750');
    b.rect(27, 6, 1, 21, '#a27750');
    b.px(5, 2, '#d4ae73'); b.px(27, 2, '#d4ae73');
  } else {
    // A crosta ferruginosa distingue um veio explorável dos detritos.
    const inset = variant % 3;
    b.ell(16, 25, 12, 4, '#251e1a', { flat: 1 });
    b.tri(4, 23, 12, 8 + inset, 27, 21, '#65514c');
    b.tri(4, 23, 27, 21, 22, 28, '#46383a');
    b.tri(12, 8 + inset, 22, 11, 27, 21, '#51414a');
    b.line(12, 11 + inset, 15, 17, '#b77b53', 2);
    b.line(15, 17, 21, 15, '#d3a075', 2);
    b.line(21, 15, 24, 20, '#a76c4c', 2);
    b.line(12, 21, 18, 22, '#9b5b40', 1);
    b.px(16, 16, '#ebbc8b'); b.px(22, 17, '#d8a57e');
    b.outline(0.35);
  }
  const tile = b.canvas();
  ironMineTiles.set(key, tile);
  return tile;
};

// O Abismo usa superfícies foscas e cristais claros como referências no caminho.
const crystalCaveTiles = new Map();
SP.crystalCaveArt = (part, x, y) => {
  const variant = (RV.hashStr(x + ',' + y) >>> 0) % 8;
  const key = part + ':' + variant;
  if (crystalCaveTiles.has(key)) return crystalCaveTiles.get(key);
  const b = new Buf(32, 32);
  const seam = 9 + variant;
  if (part === 'floor') {
    b.rect(0, 0, 32, 32, '#343449');
    b.tri(0, 0, 31, 0, seam, 22, '#39394f');
    b.tri(0, 31, seam, 22, 31, 31, '#303044');
    b.line(0, 27, seam, 22, '#272738', 1);
    b.line(seam, 22, 31, 26, '#272738', 1);
    for (let i = 0; i < 13; i++) {
      b.px((i * 13 + variant * 17) & 31, (i * i * 7 + variant * 3) & 31, i % 4 === 0 ? '#52526d' : '#2d2e40');
    }
  } else if (part === 'wall') {
    b.rect(0, 0, 32, 32, '#202033');
    b.tri(0, 0, 31, 0, seam, 16, '#56546e');
    b.tri(0, 0, seam, 16, 0, 24, '#44445e');
    b.tri(31, 0, seam, 16, 31, 23, '#37374e');
    b.line(0, 24, seam, 16, '#2b2b40', 1);
    b.line(seam, 16, 31, 23, '#2b2b40', 1);
    b.line(seam - 4, 11, seam + 3, 5, '#686785', 1);
    b.rect(0, 29, 32, 3, '#191929');
  } else {
    b.ell(16, 26, 13, 4, '#211e35', { flat: 1 });
    for (const [px, top, width] of [[7, 13, 6], [14, 4 + variant % 3, 8], [21, 11, 6]]) {
      const tip = px + (width >> 1);
      b.tri(px, 25, tip, top, px + width, 24, '#8e8ad1');
      b.tri(tip, top, tip, 25, px + width, 24, '#55528e');
      b.line(tip - 1, top + 5, tip - 2, 20, '#c4c6ff', 1);
    }
    b.px(16, 9 + variant % 3, '#eeedff');
    b.outline(0.35);
  }
  const tile = b.canvas();
  crystalCaveTiles.set(key, tile);
  return tile;
};

SP.draw = (ctx, img, x, y) => { const q = img._q || 1; if (q === 1) ctx.drawImage(img, x, y); else ctx.drawImage(img, x, y, img.width / q, img.height / q); };

const corpseCache = {};
SP.corpse = (look, big) => {
  if (corpseCache[look]) return corpseCache[look];
  const S = 32; const b = new Buf(S, S); seed(RV.hashStr(look));
  let kind = 'blood'; if (look.startsWith('m:')) { const t = RV.MONSTERS[look.slice(2)].spr.t; if (['spider', 'scorp', 'blob'].includes(t)) kind = 'slime'; if (['golem', 'ghost', 'skel'].includes(t)) kind = 'dust'; }
  const pool = kind === 'blood' ? '#7a0a0a' : kind === 'slime' ? '#3a7a1a' : '#5a5650';
  b.ell(16, 22, 11, 5, pool, { flat: 1 }); for (let i = 0; i < 6; i++) b.ell(6 + R() * 20, 18 + R() * 9, 1.6, 1.2, pool, { flat: 1 });
  const src = look === 'player' ? SP.creature('p:guardiao:#6a6a6a,#5a5a5a,#4a4a4a,#3a3a3a', 1, 0) : SP.creature(look, 1, 0);
  const c = mkCanvas(32, 32); const ctx = c.getContext('2d'); ctx.drawImage(b.canvas(), 0, 0);
  ctx.save(); ctx.translate(16, 20); ctx.rotate(Math.PI / 2 * 0.9); ctx.scale(1, 0.7); ctx.filter = 'brightness(55%) saturate(60%)'; const sz = src.width === 64 ? 34 : 26; ctx.drawImage(src, -sz / 2, -sz / 2, sz, sz); ctx.restore();
  return (corpseCache[look] = c);
};

// ---------------------------------------------------------------- ITENS
const itemCache = {};
SP.item = (k) => {
  if (itemCache[k]) return itemCache[k]; { const A = RV.ART; const rel = A && ART.ok && A.itens && A.itens[k]; if (rel && ART.img[rel]) return (itemCache[k] = ART.img[rel]); } const it = RV.ITEMS[k]; const b = new Buf(32, 32); if (!it) return b.canvas(); seed(RV.hashStr(k));
  const s = it.spr, c = s.c, c2 = s.c2 || '#5a3a1a'; const sc = s.s || 1; b.tf(sc, 16 - 16 * sc, 16 - 16 * sc);
  switch (s.k) {
    case 'sword': b.line(9, 23, 23, 7, c, 2.5); b.line(10, 22, 22, 8, shade(c, 1.4)); b.line(7, 19, 13, 25, c2, 2); b.line(5, 27, 9, 23, '#5a3a1a', 2); break;
    case 'gem': b.ell(16, 18, 8, 6.5, shade(c, 0.7)); b.ell(15, 17, 7, 5.5, c); b.ell(13, 15, 3, 2, shade(c, 1.5)); b.px(19, 19, c2); b.px(11, 20, c2); b.px(17, 14, '#ffffff'); break;
    case 'pickaxe':
      // Cabo diagonal e cabeça de aço arqueada, com uma ponta de cada lado.
      b.line(7, 27, 21, 12, '#3f291f', 4);
      b.line(7, 27, 21, 12, c2, 2.5);
      b.line(7, 26, 20, 12, '#c78d56', 1);
      b.line(9, 6, 16, 7, '#303943', 3);
      b.line(16, 7, 23, 12, '#303943', 5);
      b.line(23, 12, 26, 21, '#303943', 4);
      b.tri(5, 6, 17, 5, 16, 9, c);
      b.line(16, 7, 22, 12, c, 3);
      b.tri(22, 10, 27, 14, 28, 24, c);
      b.line(23, 13, 27, 21, c, 2);
      b.line(11, 6, 16, 6, '#d6e0e8', 1);
      b.line(16, 6, 22, 10, '#d6e0e8', 1);
      b.line(24, 13, 27, 18, '#b7c8d7', 1);
      break;
    case 'axe': b.line(8, 26, 22, 8, '#6a4a2a', 2); b.ell(21, 11, 5.5, 6, c); b.ell(23, 10, 2.5, 4, shade(c, 1.4) && c2); break;
    case 'club': b.line(8, 26, 19, 13, '#6a4a2a', 2.5); b.ell(21, 10, 5.5, 5.5, c); for (let i = 0; i < 5; i++) b.px(17 + R() * 8, 6 + R() * 8, '#d0d0d0'); break;
    case 'bow': for (let t = -10; t <= 10; t++) b.px(12 + Math.round(Math.cos(t / 7) * 7) - 4, 16 + t, c); b.line(8, 6, 8, 26, c2); break;
    case 'xbow': b.line(8, 24, 22, 10, c, 3); b.line(12, 8, 24, 20, '#7a7a7a', 2); b.line(12, 8, 18, 15, c2); break;
    case 'spear': b.line(6, 26, 22, 10, '#8a6a3a', 1.5); b.tri(21, 7, 26, 6, 25, 11, c); break;
    case 'arrow': for (let i = 0; i < 3; i++) { const o = i * 4; b.line(6 + o, 24, 20 + o, 10, c, 1); b.tri(19 + o, 8, 23 + o, 7, 22 + o, 11, '#c0c0c0'); b.px(6 + o, 24, c2); b.px(7 + o, 25, c2); } break;
    case 'wand': b.line(9, 24, 21, 10, c, 2.5); b.ell(22, 9, 3, 3, c2); b.px(21, 8, '#ffffff'); break;
    case 'rod': b.line(8, 25, 21, 10, c, 2); b.tri(19, 6, 25, 8, 21, 13, c2); b.px(21, 8, '#ffffff'); break;
    case 'shield': b.ell(16, 15, 10, 11, c); b.ell(16, 15, 6, 7, c2); b.ell(16, 15, 2.4, 2.4, shade(c, 1.4) && '#e0c040'); break;
    case 'helmet': b.ell(16, 16, 10, 9, c); b.rect(6, 17, 20, 6, c); b.rect(14, 18, 4, 7, c2); b.line(7, 15, 25, 15, c2); break;
    case 'hat': b.ell(16, 23, 13, 4, c); b.tri(16, 2, 9, 22, 23, 22, c); b.px(16, 3, c2); b.line(10, 20, 22, 20, c2, 2); break;
    case 'crown': b.rect(7, 13, 18, 10, c); for (let i = 0; i < 4; i++) b.tri(7 + i * 6, 13, 11 + i * 6, 13, 9 + i * 6, 6, c); b.ell(16, 18, 2.4, 2.4, c2); b.ell(10, 18, 1.6, 1.6, c2); b.ell(22, 18, 1.6, 1.6, c2); break;
    case 'armor': b.rect(8, 7, 16, 19, c); b.rect(4, 8, 6, 9, c); b.rect(22, 8, 6, 9, c); b.line(16, 8, 16, 25, c2); b.rect(12, 6, 8, 3, c2); break;
    case 'robe': b.tri(16, 5, 5, 28, 27, 28, c); b.rect(4, 8, 6, 8, c); b.rect(22, 8, 6, 8, c); b.line(16, 6, 16, 27, c2); break;
    case 'legs': b.rect(9, 5, 14, 6, c); b.rect(9, 10, 6, 17, c); b.rect(17, 10, 6, 17, c); b.line(9, 7, 22, 7, c2); break;
    case 'boots': b.rect(7, 8, 6, 14, c); b.rect(7, 20, 10, 6, c); b.rect(18, 8, 6, 14, c); b.rect(18, 20, 10, 6, c); b.line(7, 10, 12, 10, c2); b.line(18, 10, 23, 10, c2); break;
    case 'ring': b.ell(16, 18, 7, 6, c); b.ell(16, 18, 4, 3, '#000000', { flat: 1 }); for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) if (b.get(x, y) === pack(0, 0, 0, 255)) b.set(x, y, 0); b.ell(16, 11, 3.4, 3, c2); break;
    case 'amulet': b.line(9, 5, 16, 18, c, 1); b.line(23, 5, 16, 18, c, 1); b.ell(16, 21, 5, 5.5, c); b.ell(16, 21, 3, 3.4, c2); break;
    case 'backpack': b.ell(16, 18, 10, 11, c); b.rect(9, 12, 14, 6, c2); b.line(12, 6, 12, 10, c2, 2); b.line(20, 6, 20, 10, c2, 2); b.rect(14, 15, 4, 3, '#c0a040'); break;
    case 'potion': b.ell(16, 20, 8, 8, c); b.rect(13, 6, 6, 8, '#c8e0e8'); b.rect(12, 4, 8, 3, '#8a6a3a'); b.ell(13, 17, 2.5, 3, '#ffffff', { flat: 1 }); break;
    case 'food': b.ell(16, 19, 11, 7, c); b.line(9, 17, 13, 15, shade(c, 0.6)); b.line(15, 16, 19, 14, shade(c, 0.6)); b.line(20, 18, 24, 16, shade(c, 0.6)); break;
    case 'meat': b.ell(17, 16, 9, 7, c); b.ell(17, 16, 5, 4, '#e07a6a'); b.line(6, 25, 10, 21, '#e8e0d0', 3); break;
    case 'hide': b.ell(16, 17, 11, 9, c); b.tri(5, 10, 9, 14, 4, 16, c); b.tri(27, 10, 23, 14, 28, 16, c); b.grain(0.4, 0.15); break;
    case 'tooth': b.tri(10, 8, 22, 8, 16, 27, c); b.ell(16, 9, 6, 3, c); break;
    case 'gem': b.tri(16, 6, 7, 15, 25, 15, shade(c, 1.3) && c); b.tri(7, 15, 25, 15, 16, 27, c); b.line(16, 6, 16, 27, '#ffffff', 1, 0.4); b.px(12, 12, '#ffffff'); break;
    case 'scroll': b.rect(8, 8, 16, 17, c); b.ell(8, 16.5, 2.5, 8.5, shade(c, 0.8) && c); b.ell(24, 16.5, 2.5, 8.5, c); for (let y = 11; y < 23; y += 3) b.line(11, y, 21, y, '#8a7050'); b.ell(16, 24, 3, 2.5, c2); break;
    case 'bone': b.line(8, 22, 24, 10, c, 3); b.ell(7, 23, 2.6, 2.6, c); b.ell(25, 9, 2.6, 2.6, c); break;
    case 'orb': b.ell(16, 16, 9, 9, c); b.ell(13, 13, 3, 3, '#ffffff'); break;
    case 'fragment': b.tri(16, 3, 6, 18, 20, 28, c); b.tri(16, 3, 26, 14, 20, 28, shade(c, 1.3) && c); b.line(16, 4, 19, 26, '#ffffff', 1, 0.5); b.px(14, 10, '#ffffff'); break;
    default: b.ell(16, 16, 8, 8, c);
  }
  b.tf(1, 0, 0); b.outline(0.3); return (itemCache[k] = b.canvas());
};

// ---------------------------------------------------------------- EFEITOS
const fxCache = {}; const FX_FRAMES = 6;
SP.fxFrames = FX_FRAMES;
SP.fx = (type, fr) => {
  const key = type + fr; if (fxCache[key]) return fxCache[key];
  { const A = RV.ART; const rel = A && ART.ok && A.efeitos && A.efeitos[type]; const img = rel && ART.img[rel]; if (img) { const c = mkCanvas(32, 32); c.getContext('2d').drawImage(img, Math.min(5, fr) * 32, 0, 32, 32, 0, 0, 32, 32); return (fxCache[key] = c); } } seed(RV.hashStr(type) + 1); const b = new Buf(32, 32); const t = fr / (FX_FRAMES - 1);
  const parts = []; for (let i = 0; i < 14; i++) parts.push([R() * Math.PI * 2, 0.4 + R() * 0.8, R()]);
  const burst = (cols, size, spread, rise = 0) => parts.forEach(([a, sp, k]) => { const r = t * 13 * sp * spread; const x = 16 + Math.cos(a) * r, y = 16 + Math.sin(a) * r - rise * t * 10; const sz = size * (1 - t * 0.7); if (sz > 0.3) b.ell(x, y, sz, sz, cols[Math.floor(k * cols.length)], { flat: 1 }); });
  switch (type) {
    case 'blood': burst(['#c01010', '#8a0a0a', '#e02020'], 2.2, 1); break;
    case 'hit': { const r = 4 + t * 8; for (let a = 0; a < 8; a++) b.line(16 + Math.cos(a * 0.785) * r * 0.4, 16 + Math.sin(a * 0.785) * r * 0.4, 16 + Math.cos(a * 0.785) * r, 16 + Math.sin(a * 0.785) * r, a % 2 ? '#ffffff' : '#ffe040'); break; }
    case 'block': b.ell(16, 16, 7 + t * 4, 7 + t * 4, '#80a0d0', { flat: 1 }); b.ell(16, 16, 5 + t * 3, 5 + t * 3, '#c0d8ff', { flat: 1 }); b.alpha(1 - t * 0.8); break;
    case 'puff': burst(['#c0c0c0', '#e0e0e0', '#909090'], 3.2, 0.6, 0.5); b.alpha(1 - t * 0.6); break;
    case 'fire': parts.forEach(([a, sp, k]) => { const x = 16 + Math.cos(a) * 9 * sp, y = 26 - t * 14 * sp - k * 6; b.ell(x, y, 3 * (1 - t * 0.5), 4 * (1 - t * 0.5), k < 0.3 ? '#ffe060' : k < 0.7 ? '#ff8a20' : '#d03010', { flat: 1 }); }); break;
    case 'ice': parts.forEach(([a, sp, k]) => { const r = 4 + t * 9 * sp; const x = 16 + Math.cos(a) * r, y = 16 + Math.sin(a) * r; b.line(x, y, x + Math.cos(a) * 4, y + Math.sin(a) * 4, k < 0.5 ? '#ffffff' : '#7ad8ff', 1.5); }); break;
    case 'energy': for (let i = 0; i < 4; i++) { let x = 16, y = 16; const a = parts[i][0] + t * 2; for (let s = 0; s < 5; s++) { const nx = x + Math.cos(a + (R() - 0.5) * 1.6) * 3, ny = y + Math.sin(a + (R() - 0.5) * 1.6) * 3; b.line(x, y, nx, ny, s % 2 ? '#ffffff' : '#c070ff', 1.5); x = nx; y = ny; } } break;
    case 'poison': parts.forEach(([a, sp, k]) => { const x = 16 + Math.cos(a) * 9 * sp, y = 24 - t * 16 * sp; b.ell(x, y, 1.6 + k * 1.5, 1.6 + k * 1.5, k < 0.5 ? '#60e040' : '#2a9a20'); }); break;
    case 'death': parts.forEach(([a, sp, k]) => { const r = 3 + t * 10 * sp; b.ell(16 + Math.cos(a + t) * r, 16 + Math.sin(a + t) * r - t * 4, 2.2, 2.2, k < 0.5 ? '#6a1a8a' : '#2a0a3a', { flat: 1 }); }); if (t < 0.6) { b.ell(16, 14, 4, 4, '#d8d0c0'); b.px(14, 14, '#000'); b.px(18, 14, '#000'); } break;
    case 'holy': parts.forEach(([a, sp, k]) => { const r = 4 + t * 10 * sp; const x = 16 + Math.cos(a) * r, y = 16 + Math.sin(a) * r; b.px(x, y, '#fff8c0'); b.px(x + 1, y, '#ffe060'); b.px(x - 1, y, '#ffe060'); b.px(x, y + 1, '#ffe060'); b.px(x, y - 1, '#ffe060'); }); break;
    case 'heal': case 'mana': { const col = type === 'heal' ? ['#a0ffa0', '#ffffff', '#40c0ff'] : ['#6a8aff', '#ffffff', '#3050d0']; parts.forEach(([a, sp, k]) => { const x = 16 + Math.cos(a) * 10 * sp, y = 26 - t * 22 * sp; b.px(x, y, col[Math.floor(k * 3)]); b.px(x, y - 1, col[1]); }); break; }
    case 'teleport': for (let r = 0; r < 3; r++) { const rr = 3 + ((t * 12 + r * 4) % 12); for (let a = 0; a < 6.28; a += 0.2) b.px(16 + Math.cos(a) * rr, 16 + Math.sin(a) * rr * 0.7, r % 2 ? '#a0e0ff' : '#ffffff'); } break;
    case 'levelup': for (let a = 0; a < 6.28; a += 0.12) { const rr = 6 + t * 8; b.px(16 + Math.cos(a) * rr, 20 + Math.sin(a) * rr * 0.4 - t * 12, '#ffe060'); } burst(['#ffffff', '#ffe060'], 1.4, 1, 1); break;
    case 'wind': for (let i = 0; i < 3; i++) for (let a = 0; a < 4; a += 0.15) { const rr = 2 + a * 2; b.px(16 + Math.cos(a + t * 4 + i * 2) * rr, 18 + Math.sin(a + t * 4 + i * 2) * rr * 0.5 - i * 3, '#e8f4ff'); } break;
  }
  return (fxCache[key] = b.canvas());
};
const projCache = {};
SP.proj = (type) => {
  if (projCache[type]) return projCache[type]; const b = new Buf(16, 16);
  switch (type) {
    case 'arrow': case 'firearrow': b.line(1, 8, 14, 8, '#8a6a3a', 1); b.tri(12, 6, 16, 8, 12, 10, '#d0d0d0', { flat: 1 }); b.line(1, 7, 3, 7, '#e0e0e0'); b.line(1, 9, 3, 9, '#e0e0e0'); if (type === 'firearrow') b.ell(13, 8, 2.4, 2, '#ff8a20', { flat: 1 }); break;
    case 'bolt': b.line(3, 8, 14, 8, '#5a5a5a', 2); b.tri(12, 6, 16, 8, 12, 10, '#a0a0a0', { flat: 1 }); break;
    case 'spear': b.line(0, 8, 13, 8, '#8a6a3a', 1); b.tri(11, 6, 16, 8, 11, 10, '#c0c0c8', { flat: 1 }); break;
    case 'fire': b.ell(9, 8, 5, 4, '#ff6020', { flat: 1 }); b.ell(10, 8, 3, 2.4, '#ffe060', { flat: 1 }); b.ell(4, 8, 2.5, 2, '#ff8a20', { flat: 1 }); break;
    case 'ice': b.tri(2, 6, 15, 8, 2, 10, '#a0e0ff'); b.line(3, 8, 13, 8, '#ffffff'); break;
    case 'energy': b.ell(8, 8, 5, 5, '#c070ff', { flat: 1 }); b.ell(8, 8, 2.5, 2.5, '#ffffff', { flat: 1 }); break;
    case 'poison': b.ell(8, 8, 4.5, 4.5, '#40c030', { flat: 1 }); b.ell(7, 7, 1.6, 1.6, '#c0ff80', { flat: 1 }); break;
    case 'death': b.ell(8, 8, 5, 5, '#4a1a6a', { flat: 1 }); b.ell(8, 8, 2.5, 2.5, '#b060ff', { flat: 1 }); break;
    case 'holy': b.ell(8, 8, 4.5, 4.5, '#ffe060', { flat: 1 }); b.ell(8, 8, 2, 2, '#ffffff', { flat: 1 }); break;
    default: b.ell(8, 8, 3, 3, '#ffffff', { flat: 1 });
  }
  return (projCache[type] = b.outline(0.3).canvas());
};
// ---------------------------------------------------------------- ícones de interface
const iconCache = {};
SP.icon = (k) => {
  if (iconCache[k]) return iconCache[k]; const b = new Buf(12, 12);
  if (k === 'skull1' || k === 'skull2') { const c = k === 'skull1' ? '#f0f0f0' : '#e02020'; b.ell(6, 5, 4.5, 4.2, c, { flat: 1 }); b.rect(4, 8, 4, 3, c, { flat: 1 }); b.px(4, 5, '#000'); b.px(8, 5, '#000'); b.px(5, 10, '#000'); b.px(7, 10, '#000'); }
  if (k === 'bf_guard') { b.rect(2, 2, 8, 5, '#c8ccd8', { flat: 1 }); b.rect(3, 7, 6, 2, '#a0a4b4', { flat: 1 }); b.rect(5, 9, 2, 2, '#808498', { flat: 1 }); }
  if (k === 'bf_ward') { b.ell(6, 6, 5, 5, '#5a8aff'); b.ell(6, 6, 2.5, 2.5, '#c0d8ff', { flat: 1 }); }
  if (k === 'bf_might') { b.line(2, 10, 9, 3, '#ffc040', 2); b.rect(8, 1, 3, 3, '#fff0a0', { flat: 1 }); }
  if (k === 'bf_regen') { b.rect(5, 2, 2, 8, '#60ff60', { flat: 1 }); b.rect(2, 5, 8, 2, '#60ff60', { flat: 1 }); }
  if (k === 'poison') { b.ell(6, 7, 4, 4, '#40c030'); b.ell(5, 6, 1.2, 1.2, '#c0ff80', { flat: 1 }); }
  if (k === 'haste') { b.line(2, 9, 9, 2, '#ffffff', 2); b.line(5, 10, 10, 5, '#a0d0ff', 1); }
  if (k === 'pz') { b.rect(2, 2, 8, 8, '#2a7a2a'); b.line(6, 3, 6, 9, '#ffffff', 1); b.line(3, 6, 9, 6, '#ffffff', 1); }
  if (k === 'pzlock') { b.rect(2, 5, 8, 6, '#c03030'); b.ell(6, 4, 3, 3, '#c03030'); b.ell(6, 4, 1.5, 1.6, '#000', { flat: 1 }); }
  if (k === 'fed') { b.ell(6, 7, 4.5, 3, '#c08a40'); }
  if (k === 'light') { b.ell(6, 6, 3, 3, '#ffe060', { flat: 1 }); for (let a = 0; a < 6.3; a += 0.8) b.px(6 + Math.cos(a) * 5, 6 + Math.sin(a) * 5, '#ffe060'); }
  if (k === 'blessed') { b.line(6, 1, 6, 11, '#ffe060', 2); b.line(2, 4, 10, 4, '#ffe060', 2); }
  if (k === 'dove') { b.ell(6, 7, 4, 2.6, '#ffffff'); b.ell(9, 5, 2, 1.8, '#ffffff'); b.tri(1, 6, 5, 1, 6, 6, '#e0e0e0'); b.px(10, 5, '#000'); }
  if (k === 'xp') { b.rect(2, 2, 8, 8, '#e8d8a8'); b.line(4, 4, 8, 4, '#c03020'); b.line(4, 6, 8, 6, '#8a7050'); b.line(4, 8, 8, 8, '#8a7050'); }
  if (k === 'swords') { b.line(2, 10, 10, 2, '#d0d0d8', 1.5); b.line(2, 2, 10, 10, '#d0d0d8', 1.5); }
  return (iconCache[k] = b.outline(0.3).canvas());
};
})();
