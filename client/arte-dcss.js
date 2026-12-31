// RUNAVAR — ilustrações do modo "Gráficos Detalhados" (carregado depois de arte-hd.js)
// ------------------------------------------------------------------------------------------------
// Itens, monstros, NPCs e montarias usam ilustrações do Dungeon Crawl Stone Soup
// (veja assets/dcss/CREDITOS.txt). Os heróis usam as folhas de referência nos dois modos gráficos.
(function () {
const RV = globalThis.RV, SP = RV && RV.SP, D = RV && RV.DCSS;
if (!SP || !D || typeof Image === 'undefined' || !globalThis.document) return;
const referenceHeroes = {};
const referenceReady = Object.entries(D.heroes || {}).map(([key, url]) => new Promise((resolve) => {
  const img = new Image();
  img.onload = () => { if (img.naturalWidth === 120 && img.naturalHeight === 432) referenceHeroes[key] = img; resolve(); };
  img.onerror = resolve;
  img.src = url;
}));
// Arte própria fora do atlas: a folha de elmos (assets/arte/elmos.png) e objetos de 64x64 (D.grandes).
const loose = {};
const looseReady = Object.entries(Object.assign({}, D.grandes, D.elmos ? { elmos: D.elmos } : {})).map(([key, url]) => new Promise((resolve) => {
  const img = new Image();
  img.onload = () => { loose[key] = img; resolve(); };
  img.onerror = resolve;
  img.src = url;
}));
const idx = {}; D.files.forEach((f, i) => { idx[f] = i; });
let atlas = null; const cell = {};
const fallbackCreature = SP.creature;
const heroFrames = new Map(), weaponGrips = new Map();
// Coordenadas da mão no recorte original, em ordem norte, leste, sul e oeste.
const hands = {
  arcanista_f: [[76, 72], [72, 68], [45, 72], [48, 69]],
  arcanista_m: [[79, 58], [80, 71], [41, 73], [40, 71]],
  batedor_f: [[79, 72], [73, 68], [42, 69], [47, 68]],
  batedor_m: [[78, 71], [77, 69], [42, 70], [42, 68]],
  guardiao_f: [[81, 69], [70, 69], [41, 69], [50, 69]],
  guardiao_m: [[81, 70], [70, 69], [41, 69], [45, 69]],
  ritualista_f: [[82, 57], [80, 57], [83, 57], [41, 57]],
  ritualista_m: [[80, 58], [77, 68], [83, 59], [44, 68]],
};
// Cada sequência usa o recorte original, com apoio nos pés e a arma presa à mão.
const combatPoses = {
  5: [-3, -1, .34], 6: [6, 2, -1.02], 7: [2, 1, -.45], // corpo a corpo
  8: [-2, -1, .33], 11: [2, 0, -.19], 12: [0, 0, -.05], // arco
  9: [-1, -3, .46], 10: [3, -4, -.57], 13: [0, -1, -.12], // magia
};
// Margem (px) que a arma e o escudo precisam deixar até a borda do quadro 120x108 do herói.
const FRAME_W = 120, FRAME_H = 108, FRAME_PAD = 2, WEAPON_SCALE = 2.35, SHIELD_SCALE = 2.1, MIN_WEAPON_SCALE = 1.6;
// A arte própria ocupa a célula inteira e se inclina para a direita (o DCSS é menor e inclina para a esquerda).
const OWN_WEAPON_SCALE = 1.55, OWN_MIN_WEAPON_SCALE = 1.2;
const pixelsOf = (img) => img.getContext('2d').getImageData(0, 0, 32, 32).data;
const rowOf = (data, y) => Array.from({ length: 32 }, (_, x) => x).filter((x) => data[(y * 32 + x) * 4 + 3] > 128);
// Pontos opacos do recorte (relativos ao ponto de empunhadura), usados para saber até onde a ponta chega.
function opaquePoints(tile, gx, gy) {
  const data = pixelsOf(tile), points = [];
  for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) if (data[(y * 32 + x) * 4 + 3] > 128) points.push([x - gx, y - gy]);
  return points;
}
// Procura o recorte e o ponto de empunhadura da arma (cacheado por chave).
function weaponGrip(weapon, kind) {
  let grip = weaponGrips.get(weapon);
  if (grip) return grip;
  const held = D.boneco?.item?.[weapon];
  if (held?.startsWith('arte/')) { // arte própria: desenhada na vertical, com a mão em (16, 22)
    const own = cut(held);
    if (own) {
      grip = { tile: own, x: 16, y: 22, angle: 0, own: true };
      grip.points = opaquePoints(own, grip.x, grip.y);
      weaponGrips.set(weapon, grip);
      return grip;
    }
  }
  let tile = held && cut('player/' + held);
  // Algumas peças do atlas só têm a metade inferior do cajado.
  const heldGripRow = 17;
  const heldPixels = tile && pixelsOf(tile);
  const upperRow = heldPixels && rowOf(heldPixels, 15);
  if (!upperRow?.length) {
    tile = cut(D.itens[weapon]);
    if (!tile && RV.ITEMS[weapon]?.set) {
      const icon = SP.item(weapon);
      tile = SP.mkCanvas(32, 32);
      const context = tile.getContext('2d');
      context.imageSmoothingEnabled = false;
      context.drawImage(icon, 0, 0, 32, 32);
    }
    if (!tile) return null;
    const data = pixelsOf(tile);
    const curved = kind === 'bow' || kind === 'xbow';
    const rows = Array.from({ length: 32 }, (_, y) => rowOf(data, y));
    const first = rows.findIndex((r) => r.length);
    const last = rows.findLastIndex((r) => r.length);
    if (first < 0) return null;
    const y = Math.round(first + (last - first) * (curved || kind === 'rod' ? .55 : .8));
    const pivot = rows[y].length ? rows[y] : rows.find((r, i) => i >= y && r.length);
    grip = { tile, x: pivot[Math.floor(pivot.length / 2)], y, angle: curved ? 0 : -Math.PI / 4 };
  } else {
    const gripRow = rowOf(heldPixels, heldGripRow);
    const pivot = gripRow.length ? gripRow : upperRow;
    grip = { tile, x: pivot[Math.floor(pivot.length / 2)], y: heldGripRow + .5, angle: 0 };
  }
  grip.points = opaquePoints(grip.tile, grip.x, grip.y);
  weaponGrips.set(weapon, grip);
  return grip;
}
// Maior escala (até WEAPON_SCALE) em que a ponta da lâmina ainda cabe no quadro, para não cortar armas longas.
function fittingScale(grip, x, y, mirror, angle) {
  const cos = Math.cos(angle), sin = Math.sin(angle), sign = mirror ? -1 : 1;
  let scale = grip.own ? OWN_WEAPON_SCALE : WEAPON_SCALE;
  for (const [px, py] of grip.points) {
    const dx = sign * (px * cos - py * sin), dy = px * sin + py * cos;
    for (const [d, origin, limit] of [[dx, x, FRAME_W], [dy, y, FRAME_H]]) {
      if (!d) continue;
      const room = d > 0 ? limit - FRAME_PAD - origin : origin - FRAME_PAD;
      scale = Math.min(scale, Math.max(0, room) / Math.abs(d));
    }
  }
  return Math.max(grip.own ? OWN_MIN_WEAPON_SCALE : MIN_WEAPON_SCALE, scale);
}
function drawHeroWeapon(ctx, weapon, x, y, dir, frame) {
  if (!atlas) return;
  const kind = RV.ITEMS[weapon].spr.k;
  const grip = weaponGrip(weapon, kind);
  if (!grip) return;
  const mirror = grip.own ? x <= 60 : x > 60; // a ponta sempre se afasta do rosto
  const tilt = dir === 2 ? 0 : dir === 0 ? -.23 : -.32;
  const swing = combatPoses[frame]?.[2] || 0;
  const rotation = grip.angle + (kind === 'rod' ? swing * .45 : tilt + swing);
  const scale = fittingScale(grip, x, y, mirror, rotation);
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(mirror ? -scale : scale, scale);
  ctx.rotate(rotation);
  ctx.drawImage(grip.tile, -grip.x, -grip.y);
  ctx.restore();
}

// ---- escudo (mão esquerda): preso ao braço oposto ao da arma
const shieldGrips = new Map();
// Recorte do escudo do boneco, com o centro do desenho opaco como ponto de apoio.
function shieldGrip(shield) {
  if (!atlas) return null;
  if (shieldGrips.has(shield)) return shieldGrips.get(shield);
  const held = D.boneco?.item?.[shield];
  const tile = held && cut('player/' + held);
  let grip = null;
  if (tile) {
    const data = pixelsOf(tile);
    let x0 = 32, x1 = -1, y0 = 32, y1 = -1;
    for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) if (data[(y * 32 + x) * 4 + 3] > 128) {
      x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
    }
    if (x1 >= 0) grip = { tile, cx: (x0 + x1 + 1) / 2, cy: (y0 + y1 + 1) / 2 };
  }
  shieldGrips.set(shield, grip);
  return grip;
}
// Posição do escudo por direção: lado oposto ao da arma, um pouco para fora do corpo.
function shieldAnchor(hx, hy, dir) {
  const out = [[-9, -1], [-8, 1], [9, 0], [8, 1]][dir];
  return [FRAME_W - hx + out[0], hy + out[1]];
}
function drawHeroShield(ctx, shield, hx, hy, dir) {
  const grip = shieldGrip(shield);
  if (!grip) return;
  const [x, y] = shieldAnchor(hx, hy, dir);
  const tile = dir === 0 ? darkened(grip.tile) : grip.tile;
  const mirror = dir === 3;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(dir === 0 ? .1 : dir === 2 ? -.06 : 0);
  ctx.scale(mirror ? -SHIELD_SCALE : SHIELD_SCALE, SHIELD_SCALE);
  ctx.drawImage(tile, -grip.cx, -grip.cy);
  ctx.restore();
}
// Versão escurecida do recorte, para o lado de trás do escudo (visto de costas).
const darkTiles = new WeakMap();
function darkened(tile) {
  let dark = darkTiles.get(tile);
  if (dark) return dark;
  dark = SP.mkCanvas(32, 32);
  const ctx = dark.getContext('2d');
  ctx.drawImage(tile, 0, 0);
  ctx.globalCompositeOperation = 'source-atop';
  ctx.fillStyle = 'rgba(18,12,28,0.38)';
  ctx.fillRect(0, 0, 32, 32);
  darkTiles.set(tile, dark);
  return dark;
}

// Estilo de elmo desenhado sobre a cabeça do herói, por item (assets/arte/elmos, ver CREDITOS.txt).
// Peças de cabeça fora desta lista (tiara, coroa, mitra da ritualista) ficam sem camada.
const HELMET_STYLES = ['couro', 'ferro', 'guerra', 'mago'];
const HELMET_HEROES = ['guardiao_m', 'guardiao_f', 'batedor_m', 'batedor_f', 'arcanista_m', 'arcanista_f', 'ritualista_m', 'ritualista_f'];
const HELMET_OF = {};
for (const [style, items] of Object.entries({
  couro: 'elmo_couro capuz_cacador capuz_espreita t1_capuz t2_capuz quest_batedor_38_head quest_batedor_72_head capuz_gaviao divino_batedor_head',
  ferro: 'elmo_ferro t1_elmo t2_elmo t3_elmo',
  guerra: 'elmo_guerreiro t4_elmo t5_elmo t6_elmo t7_elmo t8_elmo elmo_bastiao quest_guardiao_38_head quest_guardiao_72_head elmo_alvorecer divino_guardiao_head',
  mago: 'chapeu_mago chapeu_arcano chapeu_erudito_rubro veu_oraculo t3_capuz t4_capuz t5_capuz t6_capuz t7_capuz t8_capuz quest_arcanista_38_head quest_arcanista_72_head chapeu_aurora',
})) for (const item of items.split(' ')) HELMET_OF[item] = style;
// Arma (rhand), escudo (lhand) e estilo do elmo (head) vindos do equipamento "head.body.legs.feet.rhand.lhand".
function heroGear(equipment) {
  const slots = equipment ? equipment.split('.') : [];
  const pick = (index, slot) => (RV.ITEMS[slots[index]]?.slot === slot ? slots[index] : '');
  const off = pick(5, 'lhand'); // a aljava vai nas costas: não aparece na mão
  return { weapon: pick(4, 'rhand'), shield: off.startsWith('aljava_') ? '' : off, helmet: HELMET_OF[pick(0, 'head')] || '' };
}
// Camada do elmo (120x432, as 4 direções) recortada da folha, por herói e estilo.
const helmetSheets = new Map();
function helmetSheet(costume, style) {
  const key = costume + ':' + style;
  if (helmetSheets.has(key)) return helmetSheets.get(key);
  const row = HELMET_HEROES.indexOf(costume), col = HELMET_STYLES.indexOf(style), sheet = loose.elmos;
  let layer = null;
  if (sheet && row >= 0 && col >= 0) {
    layer = SP.mkCanvas(120, 432);
    layer.getContext('2d').drawImage(sheet, col * 120, row * 432, 120, 432, 0, 0, 120, 432);
  }
  helmetSheets.set(key, layer);
  return layer;
}
// Corpo da referência; ao andar as pernas se alternam, sem deixar buraco na costura.
// 2.8: quem usa manto ou capa: [linha da barra, primeira coluna do cajado]. O pano balança inteiro e só os pés dão o passo.
const PANO = {
  guardiao_m: { 0: [98] }, guardiao_f: { 0: [96] }, batedor_f: { 0: [95] },
  arcanista_m: { 0: [96], 1: [95], 2: [96], 3: [95] }, arcanista_f: { 0: [97], 1: [97], 2: [96], 3: [97] },
  ritualista_m: { 0: [96, 77], 1: [94], 2: [96, 77], 3: [94] }, ritualista_f: { 0: [98, 78], 1: [97, 75], 2: [98, 79], 3: [97, -45] },
};
function andaDePano(ctx, source, top, stride, dir, [barra, cajado = 120]) {
  const lado = dir === 1 || dir === 3, s = Math.sign(stride), frente = dir === 3 ? -1 : 1, e0 = cajado < 0 ? -cajado : 0, e1 = cajado < 0 ? 120 : cajado, CINT = 62;
  const pe = (x0, x1, dx, dy) => { const a = Math.max(x0, e0), w = Math.min(x1, e1) - a; if (w > 0) ctx.drawImage(source, a, top + barra - 4, w, 112 - barra, a + dx, barra - 4 + dy, w, 112 - barra); };
  // os pés primeiro: o de trás sai do chão, o outro apoia
  if (lado) { pe(0, 60, s * 3 * frente, s * frente > 0 ? -2 : 0); pe(60, 120, -s * 3 * frente, s * frente > 0 ? 0 : -2); } else { pe(0, 60, 0, s < 0 ? -4 : 0); pe(60, 120, 0, s < 0 ? 0 : -4); }
  // da cintura para baixo o pano estica com o corpo que sobe e pende para um lado, cada fileira um pouco mais
  const alto = barra - CINT; for (let y = CINT - 3; y < barra; y++) { const t = (y - CINT + 3) / (alto + 3), sy = Math.min(barra - 1, Math.round(CINT + t * alto)); ctx.drawImage(source, e0, top + sy, e1 - e0, 1, e0 + Math.round(s * 3 * t ** 1.4), y, e1 - e0, 1); }
  ctx.drawImage(source, 0, top, 120, CINT, 0, -3, 120, CINT);
  if (cajado !== 120) { const x = cajado < 0 ? 0 : cajado, w = cajado < 0 ? -cajado : 120 - cajado; ctx.drawImage(source, x, top + CINT, w, 108 - CINT, x, CINT - 3, w, 108 - CINT); }
}
function drawHeroBody(ctx, source, top, stride, dir, pano) {
  if (stride && pano) return andaDePano(ctx, source, top, stride, dir, pano);
  if (!stride) { ctx.drawImage(source, 0, top, 120, 108, 0, 0, 120, 108); return; }
  const seam = 83, side = dir === 1 || dir === 3;
  const legs = [[0, stride], [60, -stride]];
  // as pernas primeiro, estendidas para cima onde descem, para cobrir a costura
  for (const [leg, offset] of legs) {
    const extra = Math.max(0, offset);
    ctx.drawImage(source, leg, top + seam - extra, 60, 108 - seam + extra,
      leg + (side ? offset : 0), seam - 3 + offset - extra, 60, 108 - seam + extra);
  }
  ctx.drawImage(source, 0, top, 120, seam, 0, -3, 120, seam);
}

// ---------------------------------------------------------------- TRAJE COM CORES ESCOLHIDAS (1.86)
// A folha de referência não muda: em memória, o peito, as pernas e os pés recebem a cor que o jogador escolheu,
// mantendo a luz e a sombra do desenho. Rosto, cabelo, mãos, contorno, capa e bordados ficam como estão.
const TRAJE_ZONAS = { guardiao: [45, 68, 89], batedor: [46, 69, 91], arcanista: [46, 89, 95], ritualista: [46, 89, 95] };
const matiz = (r, g, b) => { const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn; if (!d) return [0, 0]; const h = mx === r ? ((g - b) / d + 6) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; return [h * 60, d / mx]; };
const claro = (r, g, b) => r * 0.3 + g * 0.59 + b * 0.11;
const pele = (r, g, b) => { const [h, sat] = matiz(r, g, b); return h >= 8 && h <= 34 && sat > 0.2 && sat < 0.68 && r > 150 && claro(r, g, b) > 105; };
// partes que não são roupa vestida: barba, capa e bordado
const TRAJE_FORA = {
  guardiao_m: (h, sat) => (h < 15 || h > 340) && sat > 0.5,
  arcanista_m: (h, sat, l, y) => (y < 62 && sat < 0.2 && l > 120) || (h > 32 && h < 56 && sat > 0.35),
  arcanista_f: (h, sat, l, y) => (y < 56 && h > 235 && h < 268 && sat < 0.5) || (h > 25 && h < 56 && sat > 0.35),
  ritualista_m: (h, sat) => h > 25 && h < 56 && sat > 0.35, ritualista_f: (h, sat, l, y) => (y < 58 && h > 225 && l < 85) || (h > 25 && h < 56 && sat > 0.35),
  batedor_f: (h, sat, l, y) => (h > 90 && h < 170 && sat > 0.3 && y > 60) || (y < 56 && h > 30 && h < 52 && l > 95), guardiao_f: (h, sat, l, y) => (h > 200 && h < 250 && sat > 0.4) || (y < 52 && h < 34),
};
function corDoTraje(i) {
  const h = i && RV.TRAJE_CORES[i]; if (!h) return null; const c = [1, 3, 5].map((k) => parseInt(h.slice(k, k + 2), 16)), l = claro(...c), cor = c.map((v) => v / l); cor.claro = Math.max(40, Math.min(150, l)); cor.metal = false; return cor;
}
const trajes = new Map();
function vestir(source, costume, pecas, mundo, traje) {
  const key = costume + ':' + mundo + ':' + pecas.join(':') + ':' + (traje ? traje.id : ''); if (trajes.has(key)) return trajes.get(key);
  const cores = pecas.map(corDoTraje), [z0, z1, z2] = TRAJE_ZONAS[costume.split('_')[0]], fora = TRAJE_FORA[costume], pad = traje && SP.PADRAO && SP.PADRAO[traje.pad], detalhe = pad && corDoTraje(traje.d);
  if (z1 === 89 && !cores[1]) cores[1] = cores[0]; // no manto, a barra acompanha a peça do corpo
  const c = SP.mkCanvas(120, 432), g = c.getContext('2d'); g.drawImage(source, 0, 0); let img; try { img = g.getImageData(0, 0, 120, 432); } catch { return source; }
  const d = img.data, soma = [0, 0, 0], n = [0, 0, 0], onde = new Int8Array(120 * 432).fill(-1);
  for (let y = 0; y < 432; y++) for (let x = 0; x < 120; x++) { const i = (y * 120 + x) * 4, yy = y % 108; if (d[i + 3] < 40 || yy < z0) continue; const z = yy < z1 ? 0 : yy < z2 ? 1 : 2; if (!cores[z]) continue;
    const l = claro(d[i], d[i + 1], d[i + 2]); if (l < 26 || pele(d[i], d[i + 1], d[i + 2])) continue; const [h, sat] = matiz(d[i], d[i + 1], d[i + 2]); if (fora && fora(h, sat, l, yy)) continue; onde[y * 120 + x] = z; soma[z] += l; n[z]++; }
  for (let p = 0; p < onde.length; p++) { const z = onde[p]; if (z < 0) continue; const i = p * 4, py = Math.floor(p / 120), cor = pad && pad(p % 120, py % 108, z, z1, z2, Math.floor(py / 108)) ? detalhe : cores[z], med = Math.max(45, soma[z] / n[z]), l = claro(d[i], d[i + 1], d[i + 2]), luz = l * (0.25 + 0.75 * Math.max(0.35, Math.min(1.6, cor.claro / med))), f = Math.min(228, cor.metal && l > med ? luz * 1.06 : luz * 0.96);
    for (let k = 0; k < 3; k++) d[i + k] = d[i + k] * 0.1 + Math.min(255, cor[k] * f) * 0.9; }
  g.putImageData(img, 0, 0); if (trajes.size > 160) trajes.delete(trajes.keys().next().value); trajes.set(key, c); return c;
}
// onde fica a cabeça em cada direção da folha: centro, topo e meia largura
const cabecas = new Map();
function cabecaDe(costume, dir) {
  const k = costume + dir; if (cabecas.has(k)) return cabecas.get(k); const c = SP.mkCanvas(120, 108), g = c.getContext('2d'); g.drawImage(referenceHeroes[costume], 0, dir * 108, 120, 108, 0, 0, 120, 108); const d = g.getImageData(0, 0, 120, 108).data;
  const linha = (y) => { let a = 120, b = -1; for (let x = 36; x < 80; x++) if (d[(y * 120 + x) * 4 + 3] > 100) { a = Math.min(a, x); b = Math.max(b, x); } return [a, b]; };
  let y = 0; while (y < 60 && linha(y)[1] - linha(y)[0] < 6) y++; const [a, b] = linha(y + 12), h = { x: Math.round((a + b) / 2), y, r: Math.max(11, Math.min(15, Math.round((b - a) / 2))) }; cabecas.set(k, h); return h;
}
SP.limpaTrajes = () => { trajes.clear(); heroFrames.clear(); };
// contorno dourado em volta do herói, por baixo do desenho
function luzDivina(c) {
  const f = SP.mkCanvas(c.width, c.height), g = f.getContext('2d'); g.drawImage(c, 0, 0); g.globalCompositeOperation = 'source-in'; g.fillStyle = '#ffd860'; g.fillRect(0, 0, c.width, c.height);
  const x = c.getContext('2d'); x.save(); x.setTransform(1, 0, 0, 1, 0, 0); x.globalCompositeOperation = 'destination-over';
  for (const [r, a] of [[2, 0.95], [4, 0.4], [6, 0.18]]) { x.globalAlpha = a; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [0.7, 0.7], [-0.7, 0.7], [0.7, -0.7], [-0.7, -0.7]]) x.drawImage(f, Math.round(dx * r), Math.round(dy * r)); }
  x.restore();
}
// 2.1: herói mais alongado (pedido do dono). A cabeça fica como na referência; do queixo aos pés cada fileira estica.
// Tudo é feito depois do herói pronto, só em memória: a folha de referência não muda.
const QUEIXO = 44, PES = 101, ESTICA = 1.36;
SP.HEROI_H = 130;
SP.heroiY = (y) => Math.round(y <= QUEIXO ? y : y <= PES ? QUEIXO + (y - QUEIXO) * ESTICA : QUEIXO + (PES - QUEIXO) * ESTICA + y - PES);
function alonga(c) {
  const o = SP.mkCanvas(120, SP.HEROI_H), g = o.getContext('2d'); g.imageSmoothingEnabled = false; const pes = SP.heroiY(PES);
  g.drawImage(c, 0, 0, 120, QUEIXO, 0, 0, 120, QUEIXO); g.drawImage(c, 0, QUEIXO, 120, PES - QUEIXO, 0, QUEIXO, 120, pes - QUEIXO); g.drawImage(c, 0, PES, 120, 108 - PES, 0, pes, 120, 108 - PES); return o;
}
SP.creature = (look, dir, frame, q) => {
  if (!look.startsWith('p:')) return fallbackCreature(look, dir, frame, q);
  const [base, equipment] = look.split('|');
  const [, voc, appearance = '', cores = ''] = base.split(':'), seg = cores.split('.').map(Number), traje = (RV.trajeDe && RV.trajeDe(seg[3])) || null, ace = traje ? seg[4] & 6 : 0, pecas = RV.coresDoTraje(seg).map((c, i) => c || (traje ? traje.c[i] : 0));
  const sex = appearance.split(',')[4] === 'f' ? 'f' : 'm';
  const costume = voc + '_' + sex;
  // O equipamento não muda o desenho do herói (decisão do dono, 1.85). SP.vitrine liga o desenho das peças; hoje nada usa.
  const inWorld = !!SP.vitrine && equipment !== undefined;
  let source = (inWorld && referenceHeroes[costume + '-world']) || referenceHeroes[costume];
  if (!source) return fallbackCreature(base, dir, frame, q);
  dir &= 3;

  const { weapon, shield, helmet } = heroGear(inWorld ? equipment : '');
  const top = dir * 108;
  const divino = (String(equipment || '').match(/divino_/g) || []).length >= 3; // 1.80: contorno de luz com 3 peças divinas
  const key = [costume, inWorld, dir, frame, weapon, shield, helmet, divino, traje ? traje.id + ace : '', ...pecas].join(':');
  if (heroFrames.has(key)) return heroFrames.get(key);
  if (pecas.some(Boolean)) source = vestir(source, costume, pecas, inWorld, traje);
  let c = SP.mkCanvas(120, 108); const ctx = c.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  const stride = [0, -3, 0, 3, 0][frame] || 0;
  const [hx, hy] = hands[costume][dir];
  const pose = combatPoses[frame];
  if (pose) {
    const [reach, lift] = pose;
    const offset = dir === 1 ? reach : dir === 3 ? -reach : 0;
    ctx.translate(60, 99);
    ctx.transform(1, 0, -offset / 72, 1 - lift / 96, 0, 0);
    ctx.translate(-60, -99);
  }
  const handY = hy - (stride ? 3 : 0);
  const wield = () => drawHeroWeapon(ctx, weapon, hx, handY, dir, frame);
  const carry = () => drawHeroShield(ctx, shield, hx, handY, dir);
  // camadas atrás do corpo: arma e escudo de costas, escudo de perfil (braço mais afastado)
  if (shield && dir !== 2) carry();
  if (weapon && dir === 0) wield();
  const extra = ace && SP.acessorio ? SP.acessorio(costume, traje, ace, dir, cabecaDe(costume, dir), RV.TRAJE_CORES[pecas[0]]) : null, sobe = stride ? -3 : 0;
  if (extra) ctx.drawImage(extra[0], 0, sobe);
  drawHeroBody(ctx, source, top, stride, dir, PANO[costume] && PANO[costume][dir]);
  if (extra) ctx.drawImage(extra[1], 0, sobe);
  const helmetLayer = helmet && helmetSheet(costume, helmet);
  if (helmetLayer) drawHeroBody(ctx, helmetLayer, top, stride, dir); // mesmo recorte e passo do corpo
  if (shield && dir === 2) carry();
  if (weapon && dir !== 0) {
    wield();
    // Recoloca os dedos originais à frente do cabo, com a mesma transformação da pose.
    const fx = hx - 2, fy = hy - 2;
    ctx.drawImage(source, fx, top + fy, 5, 5, fx, fy - (stride ? 3 : 0), 5, 5);
  }
  c = alonga(c); if (divino) luzDivina(c);
  c._q = 3; c._off = [-4, -14];
  if (heroFrames.size >= 640) heroFrames.delete(heroFrames.keys().next().value);
  heroFrames.set(key, c);
  return c;
};
Promise.all(referenceReady).then(() => {
  heroFrames.clear();
  SP.originalHeroesReady = true;
  SP.directionalHeroes = true;
  if (RV._ui) RV._ui.redrawIcons();
  document.dispatchEvent(new Event('runavar-art-ready'));
});
const mk = (w, h) => SP.mkCanvas(w, h);
function cut(f) {
  if (cell[f]) return cell[f]; const i = idx[f]; if (i === undefined || !atlas) return null;
  const c = mk(32, 32); c.getContext('2d').drawImage(atlas, (i % D.cols) * 32, Math.floor(i / D.cols) * 32, 32, 32, 0, 0, 32, 32); return (cell[f] = c);
}
const im = new Image();
im.onload = async () => {
  await Promise.all(referenceReady.concat(looseReady));
  atlas = mk(im.naturalWidth, im.naturalHeight);
  atlas.getContext('2d').drawImage(im, 0, 0);
  heroFrames.clear();
  SP.heroWeaponsReady = true;
  if (SP.HD) {
    SP.clearCaches();
    SP.dcssReady = true;
  }
  if (RV._ui) RV._ui.redrawIcons();
};
im.src = D.img;
if (!SP.HD) return;

// para que lado o desenho olha: o lado onde fica a "cabeça" (mais pixels na metade de cima)
const faceL = {};
function olhaEsq(f) {
  if (f in faceL) return faceL[f]; const c = cut(f); if (!c) return false; const d = c.getContext('2d').getImageData(0, 0, 32, 16).data; let sx = 0, n = 0;
  for (let y = 0; y < 16; y++) for (let x = 0; x < 32; x++) if (d[(y * 32 + x) * 4 + 3] > 128) { sx += x; n++; }
  return (faceL[f] = n > 8 && sx / n < 14.5);
}

// ------------------------------------------------------------------ cenário e magia
// As variações de um mesmo chão têm brilho e cor um pouco diferentes no pacote original, o que deixava
// um "tabuleiro" visível. Cada variação é corrigida para a cor média do conjunto todo.
const meanCache = {}, normCache = {};
// chão que no pacote original é escuro demais para uma área aberta: cor média desejada (o relevo é mantido)
const LIFT = { road: [132, 116, 94] };
// chão granulado demais no pacote original (pontinhos que "chiam" na tela): mistura cada pixel com os vizinhos
const SMOOTH = { dirt: 0.55, cave: 0.35, mud: 0.4 };
function suaviza(d, k) {
  const src = d.slice(); const at = (x, y, j) => src[(((y + 32) % 32) * 32 + ((x + 32) % 32)) * 4 + j];
  for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) for (let j = 0; j < 3; j++) {
    const avg = (at(x - 1, y, j) + at(x + 1, y, j) + at(x, y - 1, j) + at(x, y + 1, j) + at(x, y, j) * 2) / 6;
    d[(y * 32 + x) * 4 + j] = at(x, y, j) * (1 - k) + avg * k;
  }
}
function meanOf(c) { const d = c.getContext('2d').getImageData(0, 0, 32, 32).data; let r = 0, g = 0, b = 0, n = 0; for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 200) { r += d[i]; g += d[i + 1]; b += d[i + 2]; n++; } return n ? [r / n, g / n, b / n] : [0, 0, 0]; }
function normTile(k, file, mirror) {
  const ck = file + (mirror ? '|m' : ''); if (normCache[ck]) return normCache[ck]; const src = cut(file); if (!src) return null;
  if (!meanCache[k]) { const ms = D.chao[k].map((f) => cut(f)).filter(Boolean).map(meanOf); meanCache[k] = [0, 1, 2].map((j) => ms.reduce((a, m) => a + m[j], 0) / ms.length); }
  const want = LIFT[k] || meanCache[k], have = meanOf(src); const mul = !!LIFT[k]; const c = mk(32, 32), x = c.getContext('2d'); if (mirror) { x.translate(32, 0); x.scale(-1, 1); } x.drawImage(src, 0, 0); x.setTransform(1, 0, 0, 1, 0, 0);
  const id = x.getImageData(0, 0, 32, 32), d = id.data; for (let i = 0; i < d.length; i += 4) for (let j = 0; j < 3; j++) d[i + j] = mul ? d[i + j] * want[j] / Math.max(1, have[j]) : d[i + j] + (want[j] - have[j]) * 0.85;
  if (SMOOTH[k]) suaviza(d, SMOOTH[k]);
  x.putImageData(id, 0, 0); return (normCache[ck] = c);
}
SP.groundArt = (k, variant, frame) => {
  const tiles = D.chao[k];
  if (!tiles || !atlas) return null;
  const index = RV.GROUNDS[RV.G[k]].anim ? Math.floor(frame / 2) + variant : variant;
  // chão natural: metade das casas usa o desenho espelhado, para não repetir a mesma flor ou pedra no mesmo ponto
  const pat = RV.GROUNDS[RV.G[k]].pat; return normTile(k, tiles[index % tiles.length], !pat && variant >= 4 && tiles.length < 8);
};
// Paredes: escolhas.paredes[k] pode ser um desenho (texto) ou uma lista de variações.
const wallFiles = (k) => [].concat(D.paredes[k] || []);
// Índice da variação para uma casa: sorteio estável pela posição (0 se há só um desenho).
SP.wallArtIndex = (k, x = 0, y = 0) => {
  const count = wallFiles(k).length;
  return count > 1 ? SP.hash2(x * 5 + 9, y * 11 + 3) % count : 0;
};
SP.wallArt = (k, x = 0, y = 0) => {
  const files = wallFiles(k);
  return files.length ? cut(files[SP.wallArtIndex(k, x, y)]) : null;
};

const originalObj = SP.obj, originalOffset = SP.objOffset, objectCache = {};
function biomeTree(kind, variant) {
  const b = new SP.Buf(64, 64);
  SP._u.seed(RV.hashStr(kind) + variant);
  if (kind === 'pine') {
    b.line(33, 60, 33, 18, '#614531', 7);
    b.line(31, 59, 31, 40, '#936846', 2);
    for (const [top, w] of [[30, 20], [20, 17], [11, 13], [4, 9]]) {
      const col = variant === 1 ? '#355d50' : '#2e6456';
      b.tri(32 + variant * 2, top, 32 - w, top + 23, 33 + w, top + 22, col);
      for (let i = 0; i < 7; i++) {
        const x = 25 + SP._u.rnd() * 14, y = top + 10 + SP._u.rnd() * 10;
        b.line(x, y, x + (i % 2 ? 3 : -3), y + 3, i % 2 ? '#66877c' : '#22443f');
      }
    }
  } else {
    b.line(37, 60, 34, 41, '#76523a', 8);
    b.line(34, 43, 26, 22, '#9a6a47', 7);
    for (let i = 0; i < 6; i++) b.line(26 + i * 1.8, 24 + i * 5, 30 + i * 1.7, 23 + i * 5, '#d4a266', 2);
    const tips = [[6, 14], [10, 34], [18, 8], [37, 6], [53, 12], [57, 30], [40, 35]];
    tips.forEach(([tx, ty], i) => {
      const x = tx + variant * (i % 2 ? 2 : -1), midX = (26 + x) / 2, midY = (22 + ty) / 2 - 5;
      const col = i % 2 ? '#487c38' : '#629649';
      b.tri(26, 23, midX, midY - 5, x, ty, col);
      b.tri(26, 23, x, ty, midX + 3, midY + 5, '#3e6e37');
      b.line(26, 22, midX, midY, '#8eaa56');
      b.line(midX, midY, x, ty, '#8eaa56');
    });
    b.ell(26, 23, 4, 3, '#725132');
  }
  return b.outline(0.35).canvas();
}
// objetos cujos desenhos são quadros de animação (ms por quadro); os demais escolhem uma variação por casa
const ANIMATED = { fountain: 300, torch: 140, brazier: 140 };
// 1.88: objetos dos lugares secretos, desenhados em 32x32
const segCache = {}, r_ = (g) => (cor, ...a) => { g.fillStyle = cor; g.fillRect(...a); };
const alav = (c, c2) => (r) => { r('#0004', 6, 27, 20, 3); r('#1a1614', 7, 19, 18, 10); r('#6a645e', 8, 20, 16, 8); r('#8a847c', 8, 20, 16, 2); r('#2a2624', 13, 21, 6, 5); for (let i = 0; i < 11; i++) r('#1a1614', 14 - i * 0.6, 20 - i, 4, 2); for (let i = 0; i < 11; i++) r('#b0a89c', 15 - i * 0.6, 20 - i, 2, 1); r('#1a1614', 5, 5, 8, 8); r(c, 6, 6, 6, 6); r(c2, 7, 7, 2, 2); };
const SEG_ARTE = {
  mato: (r) => { const n = RV.rng(77); for (let i = 0; i < 70; i++) { const x = n() * 30, y = 6 + n() * 25, h = 6 + n() * 9, t = n(); r(t < 0.35 ? '#12380e' : t < 0.7 ? '#1f5a18' : '#357f26', x, y - h, 2, h); if (t > 0.8) r('#6aac3c', x, y - h, 1, 3); } r('#0c260a', 0, 29, 32, 3); },
  monte: (r) => { r('#0004', 3, 25, 27, 5); const w = [6, 12, 17, 21, 24, 26, 27, 27, 26]; w.forEach((q, i) => { const y = 11 + i * 2, x = 16 - q / 2; r('#2a1a0e', x - 1, y, q + 2, 2); r(i < 3 ? '#8a6238' : i < 6 ? '#74502c' : '#5c3e22', x, y, q, 2); r('#a87c4a', x + 2, y, q * 0.35, 1); }); const n = RV.rng(5); for (let i = 0; i < 16; i++) r(n() < 0.5 ? '#3a2614' : '#b08a58', 7 + n() * 18, 15 + n() * 12, 2, 1); r('#8a8a90', 21, 4, 2, 12); r('#6a4a28', 20, 2, 4, 3); },
  cova: (r) => { r('#5c3e22', 3, 7, 26, 21); r('#7a5632', 5, 5, 22, 25); r('#2a1a0e', 6, 9, 20, 17); r('#0a0604', 8, 11, 16, 14); r('#000', 10, 14, 12, 10); r('#a87c4a', 5, 5, 14, 2); r('#c8a060', 15, 2, 2, 16); r('#8a6a38', 15, 4, 2, 1); r('#8a6a38', 15, 9, 2, 1); r('#8a6a38', 15, 14, 2, 1); },
  ponto_corda: (r) => { r('#ffffff18', 8, 4, 16, 26); r('#ffffff22', 11, 2, 10, 28); r('#3a3632', 11, 2, 10, 3); r('#9a948c', 13, 4, 6, 2); r('#c8a060', 15, 6, 2, 21); for (let i = 7; i < 27; i += 3) r('#8a6a38', 15, i, 2, 1); r('#c8a060', 13, 26, 6, 2); r('#c8a060', 12, 28, 3, 2); },
  grade: (r) => { r('#0006', 0, 28, 32, 4); r('#16161a', 0, 1, 32, 28); for (let x = 2; x < 32; x += 6) { r('#4a4c56', x, 0, 4, 31); r('#8a8e9c', x, 0, 1, 31); } for (const y of [5, 15, 25]) { r('#2e3038', 0, y, 32, 4); r('#7a7e8c', 0, y, 32, 1); } },
  porta_chave: (r) => { r('#120c08', 0, 0, 32, 32); r('#6a4422', 2, 1, 28, 30); for (let x = 2; x < 30; x += 7) { r('#8a5c30', x, 1, 6, 30); r('#a87440', x, 1, 1, 30); } for (const y of [5, 22]) { r('#3a3a42', 1, y, 30, 5); r('#7a7a86', 1, y, 30, 1); } r('#d8a830', 19, 13, 8, 8); r('#fff0a0', 19, 13, 8, 1); r('#1a1208', 22, 15, 2, 4); },
  porta_nivel: (r) => { r('#2a2430', 0, 0, 32, 32); r('#5a4e66', 1, 1, 30, 3); r('#5a4e66', 1, 1, 3, 30); r('#5a4e66', 28, 1, 3, 30); r('#c88a20', 5, 5, 22, 27); r('#ffd860', 7, 7, 18, 25); r('#fff4c0', 11, 10, 10, 22); r('#ffffff', 14, 13, 4, 19); r('#8a5a10', 13, 16, 6, 2); r('#8a5a10', 15, 14, 2, 9); },
  alav_azul: alav('#3a70e0', '#a0c8ff'), alav_vermelha: alav('#d03828', '#ffb0a0'), alav_verde: alav('#38a848', '#b0f0b0'),
  arca: (r) => { r('#0005', 3, 26, 27, 4); r('#1a0e06', 3, 7, 26, 21); r('#5a2a5a', 4, 8, 24, 8); r('#7a3a7a', 4, 8, 24, 2); r('#4a1f4a', 4, 17, 24, 10); for (const x of [4, 14, 25]) { r('#d8a830', x, 8, 3, 19); r('#fff0a0', x, 8, 1, 19); } r('#d8a830', 4, 15, 24, 2); r('#ffe070', 13, 13, 5, 7); r('#1a0e06', 15, 15, 1, 3); },
};
const FERR_ARTE = {
  corda: (r) => { for (const [a, b, c, d] of [[7, 8, 18, 4], [5, 12, 22, 4], [5, 16, 22, 4], [7, 20, 18, 4]]) { r('#2a1a0a', a - 1, b - 1, c + 2, d + 2); r('#c8a060', a, b, c, d); r('#e8c890', a, b, c, 1); for (let i = 2; i < c; i += 4) r('#8a6a38', a + i, b + 1, 1, 3); } r('#2a1a0a', 21, 23, 5, 7); r('#c8a060', 22, 23, 3, 6); r('#8a6a38', 22, 27, 3, 1); },
  pa: (r) => { for (let i = 0; i < 15; i++) { r('#1a0e06', 23 - i, 4 + i, 4, 4); } for (let i = 0; i < 15; i++) { r('#8a5a30', 24 - i, 5 + i, 2, 2); r('#b88048', 24 - i, 5 + i, 1, 1); } r('#1a0e06', 21, 2, 8, 6); r('#8a5a30', 22, 3, 6, 4); r('#1a1a20', 4, 17, 11, 12); r('#8a8a96', 5, 18, 9, 9); r('#c8c8d4', 5, 18, 2, 8); r('#5a5a66', 6, 27, 7, 1); },
};
function segArte(k) { if (segCache[k]) return segCache[k]; const c = mk(32, 32), g = c.getContext('2d'); SEG_ARTE[k](r_(g)); return (segCache[k] = c); }
// 1.87: cadeira e tapete, desenhados aqui; o vaso ganha um pote
const movelCache = {};
function movelArte(k) {
  if (movelCache[k]) return movelCache[k]; const c = mk(32, 32), g = c.getContext('2d'), r = (cor, ...a) => { g.fillStyle = cor; g.fillRect(...a); };
  if (k === 'chair') { r('#0004', 7, 26, 19, 3); r('#1a100a', 8, 3, 16, 25); r('#7a4a24', 9, 4, 14, 13); r('#a06a38', 9, 4, 14, 2); r('#5a3418', 11, 7, 2, 9); r('#5a3418', 15, 7, 2, 9); r('#5a3418', 19, 7, 2, 9); r('#8a5a2e', 9, 17, 14, 5); r('#b07a44', 9, 17, 14, 1); r('#5a3418', 9, 22, 3, 5); r('#5a3418', 20, 22, 3, 5); r('#1a100a', 12, 23, 8, 5); g.clearRect(12, 23, 8, 5); }
  else { r('#3a0e16', 0, 0, 32, 32); r('#8a2432', 1, 1, 30, 30); r('#d8a040', 3, 3, 26, 26); r('#a03040', 4, 4, 24, 24); r('#d8a040', 9, 9, 14, 14); r('#6a1a2a', 10, 10, 12, 12); r('#e0b858', 14, 12, 4, 8); r('#e0b858', 12, 14, 8, 4); for (let i = 1; i < 31; i += 3) { r('#c8a878', i, 0, 1, 1); r('#c8a878', i, 31, 1, 1); } }
  return (movelCache[k] = c);
}
SP.obj = (k, x = 0, y = 0, time = 0, facade = false) => {
  if (k === 'pine' || k === 'palm') {
    const variant = ((x * 13 + y * 31) & 3) % 3, key = k + ':' + variant;
    if (!objectCache[key]) objectCache[key] = biomeTree(k, variant);
    return objectCache[key];
  }
  if (SEG_ARTE[k]) return segArte(k);
  if (k === 'chair' || k === 'rug') return movelArte(k);
  const rocha = !facade && SP.rochaTopo && SP.rochaTopo(k, x, y); if (rocha) return rocha;
  const tiles = D.objetos[k];
  if (!atlas || !tiles) return originalObj(k, x, y, time, facade);
  const index = ANIMATED[k] ? Math.floor(time / ANIMATED[k]) + SP.hash2(x, y) : SP.hash2(x, y);
  const file = tiles[index % tiles.length];
  if (loose[file]) return loose[file]; // arte própria de 64x64 (tenda)
  const sprite = cut(file);
  if (!sprite) return originalObj(k, x, y, time, facade);
  if (!RV.OBJECTS[RV.O[k]].big) return sprite;
  if (!objectCache[file]) {
    const canvas = mk(64, 64), ctx = canvas.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(sprite, 0, 0, 64, 64);
    objectCache[file] = canvas;
  }
  return objectCache[file];
};
SP.objOffset = (k) => (k === 'pine' || k === 'palm' || (atlas && D.objetos[k])) && RV.OBJECTS[RV.O[k]].big ? [-16, -32] : originalOffset(k);

const originalFx = SP.fx, fxCache = {};
SP.fx = (type, frame) => {
  const frames = D.efeitos[type];
  if (!atlas || !frames) return originalFx(type, frame);
  const key = type + ':' + frame;
  if (!fxCache[key]) {
    const progress = frame / (SP.fxFrames - 1);
    const sprite = cut(frames[Math.round(progress * (frames.length - 1))]);
    if (!sprite) return originalFx(type, frame);
    const canvas = mk(32, 32), ctx = canvas.getContext('2d');
    const size = Math.round(18 + progress * 14), offset = Math.floor((32 - size) / 2);
    ctx.imageSmoothingEnabled = false;
    ctx.globalAlpha = 1 - progress * 0.85;
    ctx.drawImage(sprite, offset, offset, size, size);
    fxCache[key] = canvas;
  }
  return fxCache[key];
};

// ------------------------------------------------------------------ itens
const _item = SP.item; const iCache = {};
const OUTLINE_COLOR = [14, 10, 20, 215];
// Contorno escuro de 1 px em volta do desenho (os ícones procedurais já têm), só onde falta:
// se a maior parte da borda já é escura, o desenho original traz o próprio contorno.
function outlinedIcon(src) {
  const ctx = src.getContext('2d'), data = ctx.getImageData(0, 0, 32, 32).data;
  const solid = (x, y) => x >= 0 && y >= 0 && x < 32 && y < 32 && data[(y * 32 + x) * 4 + 3] > 128;
  const near = (x, y) => solid(x - 1, y) || solid(x + 1, y) || solid(x, y - 1) || solid(x, y + 1);
  const edge = [], ring = [];
  for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) {
    if (solid(x, y)) { if (!(solid(x - 1, y) && solid(x + 1, y) && solid(x, y - 1) && solid(x, y + 1))) edge.push((y * 32 + x) * 4); }
    else if (near(x, y)) ring.push((y * 32 + x) * 4);
  }
  const dark = edge.filter((i) => data[i] + data[i + 1] + data[i + 2] < 150).length;
  if (!ring.length || dark > edge.length * .6) return src;
  const out = mk(32, 32), octx = out.getContext('2d'), image = octx.createImageData(32, 32);
  image.data.set(data);
  for (const i of ring) image.data.set(OUTLINE_COLOR, i);
  octx.putImageData(image, 0, 0);
  return out;
}
SP.item = (k) => {
  if (FERR_ARTE[k]) { if (!iCache[k]) { iCache[k] = mk(32, 32); FERR_ARTE[k](r_(iCache[k].getContext('2d'))); } return iCache[k]; }
  if (RV.ITEMS[k]?.movel) { if (iCache[k]) return iCache[k]; const o = SP.obj(RV.ITEMS[k].movel, 0, 0, 0); if (o && atlas) { const c = mk(32, 32), g = c.getContext('2d'); g.imageSmoothingEnabled = false; g.drawImage(o, 0, 0, 32, 32); return (iCache[k] = c); } }
  if (!atlas || !D.itens[k]) return _item(k);
  if (iCache[k]) return iCache[k];
  const sprite = cut(D.itens[k]);
  const it = RV.ITEMS[k]; let pintado = sprite;
  if (sprite && it && ((it.slot === 'back' && it.cap) || it.use === 'bolsa')) { pintado = mk(32, 32); const g = pintado.getContext('2d'); g.drawImage(sprite, 0, 0); g.globalCompositeOperation = 'color'; g.fillStyle = it.spr.c; g.fillRect(0, 0, 32, 32); g.globalCompositeOperation = 'destination-in'; g.drawImage(sprite, 0, 0); } // mochilas maiores: mesma bolsa, outra cor
  return (iCache[k] = pintado ? outlinedIcon(pintado) : _item(k));
};

// ------------------------------------------------------------------ criaturas e heróis
const _creature = SP.creature, _size = SP.creatureSize, _off = SP.creatureOffset;
const cCache = {};

// Os desenhos originais olham para a frente. Daqui saem as quatro vistas:
//  - sul: o desenho original;
//  - norte: de costas (espelhado e na sombra; no herói, o cabelo cobre o rosto);
//  - leste/oeste: de perfil (corpo mais estreito, virado para onde anda).
// No passo, as pernas se alternam: uma sobe enquanto a outra apoia (de frente e de costas)
// ou uma vai à frente enquanto a outra fica atrás (de perfil).
const viewCache = new WeakMap();
function vista(src, dir, esq, biped, back) {
  let m = viewCache.get(src); if (!m) viewCache.set(src, (m = {})); const k = dir + (back ? 'b' : '');
  if (m[k]) return m[k];
  const c = mk(32, 32), x = c.getContext('2d'); x.imageSmoothingEnabled = false;
  if (dir === 0) {
    x.translate(32, 0); x.scale(-1, 1); x.drawImage(back || src, 0, 0);
    if (!back) { x.setTransform(1, 0, 0, 1, 0, 0); x.globalCompositeOperation = 'source-atop'; x.fillStyle = biped ? 'rgba(18,12,28,0.26)' : 'rgba(18,12,28,0.14)'; x.fillRect(0, 0, 32, 32); }
  } else if (dir === 1 || dir === 3) {
    const flip = (dir === 3 && !esq) || (dir === 1 && esq);
    if (flip) { x.translate(32, 0); x.scale(-1, 1); }
    if (biped) x.drawImage(src, 3, 0, 26, 32); else x.drawImage(src, 0, 0);
  } else x.drawImage(src, 0, 0);
  return (m[k] = c);
}
// desenha a vista com o passo do quadro (0 parado, 1–4 andando) em x, num quadro de lado "size"
function passo(x, img, dir, frame, biped, size, ox = 0, oy = 0) {
  const s = size / 32, st = [0, -1, 0, 1, 0][frame] || 0, seam = 22;
  if (!st || !biped) { x.drawImage(img, ox, oy - (st ? s : 0), size, size); return; }
  x.drawImage(img, 0, 0, 32, seam, ox, oy - s, size, seam * s);
  const lh = 32 - seam;
  if (dir === 1 || dir === 3) {
    // de perfil: uma perna à frente, outra atrás
    x.drawImage(img, 0, seam, 16, lh, ox + st * s, oy + (seam - 1) * s, 16 * s, (lh + 1) * s);
    x.drawImage(img, 16, seam, 16, lh, ox + 16 * s - st * s, oy + (seam - 1) * s, 16 * s, (lh + 1) * s);
  } else {
    // de frente ou de costas: a perna que avança sobe um pixel, a outra apoia
    const up = (left) => (st < 0) === left ? -s : 0;
    x.drawImage(img, 0, seam, 16, lh, ox, oy + (seam - 1) * s + up(true), 16 * s, (lh + 1) * s);
    x.drawImage(img, 16, seam, 16, lh, ox + 16 * s, oy + (seam - 1) * s + up(false), 16 * s, (lh + 1) * s);
  }
}
const elementColors = {
  fire: [223, 88, 42], ice: [111, 204, 245], energy: [179, 132, 243],
  earth: [111, 171, 83], death: [194, 104, 170], holy: [255, 205, 80],
};
// Força da tintura por elemento: 0 = desenho original, 1 = só a cor do elemento (o brilho do desenho sempre é mantido).
const TINT_STRENGTH = 0.62, TINT_MIN_LIGHT = 25, HUE_SPREAD = 24, LIGHT_SPREAD = .07;
const luma = (r, g, b) => .299 * r + .587 * g + .114 * b;
// Quantas criaturas usam cada desenho (só as que compartilham ganham variação de matiz).
const drawingUses = {};
for (const key in D.criaturas) drawingUses[D.criaturas[key]] = (drawingUses[D.criaturas[key]] || 0) + 1;
// Matiz e brilho estáveis por chave (hash), em graus e fator.
function variationOf(key) {
  const h = RV.hashStr(key) >>> 0;
  return { hue: ((h % 1000) / 999 * 2 - 1) * HUE_SPREAD, light: 1 + (((h >>> 10) % 100) / 99 * 2 - 1) * LIGHT_SPREAD };
}
// Gira o matiz no espaço YIQ, mantendo o brilho aproximado.
function rotateHue(pixels, degrees, light) {
  const angle = degrees * Math.PI / 180, cos = Math.cos(angle), sin = Math.sin(angle);
  for (let i = 0; i < pixels.length; i += 4) {
    if (!pixels[i + 3]) continue;
    const r = pixels[i], g = pixels[i + 1], b = pixels[i + 2];
    const y = luma(r, g, b), iq = .596 * r - .274 * g - .322 * b, qq = .211 * r - .523 * g + .312 * b;
    const ni = iq * cos - qq * sin, nq = iq * sin + qq * cos;
    pixels[i] = Math.max(0, Math.min(255, (y + .956 * ni + .621 * nq) * light));
    pixels[i + 1] = Math.max(0, Math.min(255, (y - .272 * ni - .647 * nq) * light));
    pixels[i + 2] = Math.max(0, Math.min(255, (y - 1.106 * ni + 1.703 * nq) * light));
  }
}
// Tintura por elemento que preserva a luz do desenho: troca o tom pelo do elemento, sem apagar os detalhes.
function tintElement(pixels, color) {
  const scale = 1 / luma(...color);
  for (let i = 0; i < pixels.length; i += 4) {
    const light = luma(pixels[i], pixels[i + 1], pixels[i + 2]);
    if (!pixels[i + 3] || light < TINT_MIN_LIGHT) continue;
    for (let c = 0; c < 3; c++) {
      const target = Math.min(255, color[c] * scale * light * 1.05);
      pixels[i + c] = pixels[i + c] * (1 - TINT_STRENGTH) + target * TINT_STRENGTH;
    }
  }
}
const variants = {};
// Cor final do monstro: variação por criatura (se o desenho é compartilhado) e tintura do elemento.
function monsterColor(sprite, element, file, key, frameTag = '') {
  const color = elementColors[element], shared = drawingUses[file] > 1;
  if (!color && !shared) return sprite;
  const id = key + ':' + element + frameTag; // frameTag: quadro da tira (passo e golpe da arte própria)
  if (variants[id]) return variants[id];
  const canvas = mk(32, 32), ctx = canvas.getContext('2d');
  ctx.drawImage(sprite, 0, 0);
  const image = ctx.getImageData(0, 0, 32, 32);
  if (shared) { const v = variationOf(key); rotateHue(image.data, v.hue, v.light); }
  if (color) tintElement(image.data, color);
  ctx.putImageData(image, 0, 0);
  return (variants[id] = canvas);
}

// ---- halo de chefe (modo Detalhado): silhueta dilatada na cor do elemento, atrás do desenho
const auraCache = new WeakMap();
const AURA_COLORS = { ...elementColors, phys: [255, 214, 120] };
const AURA_RADIUS = 3.5;
function bossAuraCanvas(img, element) {
  const color = AURA_COLORS[element] || AURA_COLORS.phys, w = img.width, h = img.height;
  const scale = w / 32, reach = Math.ceil(AURA_RADIUS * scale);
  const src = img.getContext('2d').getImageData(0, 0, w, h).data;
  const out = mk(w, h), ctx = out.getContext('2d'), image = ctx.createImageData(w, h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (src[(y * w + x) * 4 + 3] > 40) continue;
    let nearest = reach + 1;
    for (let dy = -reach; dy <= reach; dy++) for (let dx = -reach; dx <= reach; dx++) {
      const sx = x + dx, sy = y + dy;
      if (sx < 0 || sy < 0 || sx >= w || sy >= h || src[(sy * w + sx) * 4 + 3] < 150) continue;
      nearest = Math.min(nearest, Math.hypot(dx, dy));
    }
    if (nearest > reach) continue;
    const i = (y * w + x) * 4, fade = 1 - (nearest - 1) / (reach + 1);
    image.data[i] = color[0]; image.data[i + 1] = color[1]; image.data[i + 2] = color[2];
    image.data[i + 3] = Math.round(255 * Math.pow(fade, 1.4));
  }
  ctx.putImageData(image, 0, 0);
  return out;
}
// Respiração: sobe 1 px (2 em sprites grandes) por um instante, a cada ~2,5 s, com fase própria por criatura.
SP.breath = (height, seed, now) => (Math.sin(now / 400 + seed * 1.7) > .55 ? (height > 40 ? 2 : 1) : 0);
// Halo de um chefe a partir do sprite já pronto (cacheado por sprite); nulo para quem não é chefe.
SP.bossAura = (look, img) => {
  const monster = look.startsWith('m:') && RV.MONSTERS[look.slice(2)];
  if (!monster?.boss || !img?.getContext) return null;
  let aura = auraCache.get(img);
  if (!aura) auraCache.set(img, (aura = bossAuraCanvas(img, monster.el)));
  return aura;
};
const bossPalettes = {
  'm:boss_oco': ['#9d756e', '#f3a55e', '#ffe4a0'],
  'm:boss_akhet': ['#8e77b7', '#c4a4ec', '#f0d7ff'],
  'm:boss_hjalmor': ['#5488ad', '#8fdbf5', '#e3faff'],
  'm:boss_ixquema': ['#486b3f', '#a8d75c', '#eff2a7'],
  'm:boss_nhalzur': ['#70474e', '#f28142', '#fff0af'],
  'm:boss_morvena': ['#3b5752', '#66cbb6', '#d2f6d5'],
};
SP.bossSequence = (look) => !!bossPalettes[look];

function bossPose(ctx, src, look, frame, size, element) {
  const scale = size / 64;
  const [stone, glow, shine] = bossPalettes[look];
  const raised = frame === 12, impact = frame === 13, recover = frame === 14;
  const height = raised ? 63 : impact ? 57 : recover ? 58 : 54;
  const width = raised ? 58 : impact ? 67 : 64;
  ctx.drawImage(src, (64 - width) * scale / 2, (64 - height) * scale, width * scale, height * scale);

  const b = new SP.Buf(64, 64);
  SP._u.seed(RV.hashStr(look) + frame);
  if (look === 'm:boss_oco') {
    // O guardião ergue os fragmentos e os derruba contra o chão.
    const floats = raised ? [[10, 14], [53, 12], [33, 5]] : [
      [10, impact ? 53 : recover ? 58 : 38], [53, impact ? 49 : recover ? 58 : 34], [34, impact ? 57 : recover ? 61 : 17],
    ];
    for (const [x, y] of floats) {
      b.tri(x - 5, y + 3, x + 1, y - 6, x + 6, y + 2, stone);
      b.tri(x - 5, y + 3, x + 6, y + 2, x + 1, y + 6, '#51414b');
      b.line(x - 3, y + 1, x + 1, y - 2, glow, 2);
    }
    if (impact) {
      b.line(5, 58, 21, 54, shine, 2);
      b.line(42, 55, 59, 59, shine, 2);
    }
  } else if (look === 'm:boss_akhet') {
    // Os selos se aproximam da coroa, rompem e caem ao redor do rei.
    const points = raised ? [[15, 13], [49, 13], [32, 6]] : impact ? [[7, 45], [55, 44], [31, 57]] : [[11, 33], [53, 30], [32, recover ? 56 : 13]];
    for (const [x, y] of points) {
      b.line(x - 4, y, x, y - 5, glow, 2);
      b.line(x, y - 5, x + 4, y, glow, 2);
      b.line(x + 4, y, x, y + 5, stone);
      b.line(x, y + 5, x - 4, y, stone);
      if (!recover) b.px(x, y, shine);
    }
    if (impact) {
      b.line(7, 49, 17, 54, glow, 2);
      b.line(45, 54, 57, 48, glow, 2);
    }
  } else if (look === 'm:boss_ixquema') {
    // A serpente se ergue, chicoteia o chão e recolhe a cauda.
    const tip = raised ? [48, 10] : impact ? [59, 49] : recover ? [42, 56] : [45, 37];
    const bend = raised ? [39, 21] : [43, 46];
    b.line(30, 52, ...bend, stone, 6);
    b.line(...bend, ...tip, glow, 4);
    b.tri(tip[0] - 4, tip[1] + 4, tip[0], tip[1] - 3, tip[0] + 4, tip[1] + 1, glow);
    if (impact) {
      for (let i = 0; i < 5; i++) {
        const x = 25 + i * 7, y = 55 + i % 2 * 4;
        b.ell(x, y, 2.5, 1.5, glow);
        b.px(x, y - 2, shine);
      }
    }
  } else if (look === 'm:boss_morvena') {
    // Bolhas se erguem e rompem quando a invocadora chama suas crias.
    const points = raised ? [[17, 13], [32, 7], [47, 13]]
      : impact ? [[8, 46], [54, 46], [32, 58]] : [[15, 47], [48, 50], [29, 55]];
    for (const [x, y] of points) {
      const radius = raised ? 5 : recover ? 2 : 4;
      b.ell(x, y, radius + 1, radius, stone);
      b.ell(x - 1, y - 1, radius - 1, radius - 1, glow);
      b.px(x - 2, y - 2, shine);
      if (impact) {
        b.line(x - 6, y + 4, x - 9, y + 1, glow);
        b.line(x + 5, y + 3, x + 8, y - 1, glow);
      }
    }
  } else if (look === 'm:boss_nhalzur') {
    const death = element === 'death';
    const color = death ? '#b293ef' : glow, core = death ? '#f0d7ff' : shine;
    const origin = raised ? [45, 16] : impact ? [53, 38] : recover ? [48, 34] : [44, 25];
    const radius = raised ? 8 : impact ? 6 : recover ? 2 : 4;
    b.ell(...origin, radius, radius, color);
    b.ell(origin[0] + 1, origin[1] - 1, radius / 2, radius / 2, core);
    for (const [x, y] of [[11,48], [22,55], [47,54], [58,47]]) {
      if (death) {
        const r = impact ? 5 : 3;
        b.line(x - r, y, x + r, y, color, 1);
        b.line(x, y - r, x, y + r, core, 1);
      } else {
        const h = impact ? 12 : raised ? 7 : 4;
        b.tri(x - 3, y, x + 1, y - h, x + 4, y, color);
      }
    }
  } else {
    // O Jarl levanta o martelo, atinge a frente e recolhe a arma.
    const [hx, hy] = raised ? [46, 10] : impact ? [53, 51] : recover ? [43, 46] : [44, 24];
    b.line(36, 34, hx, hy, '#253b50', 5);
    b.line(36, 34, hx, hy, '#a08a6d', 2);
    b.rect(hx - 6, hy - 4, 12, 8, stone);
    b.line(hx - 5, hy - 3, hx + 5, hy - 3, glow, 2);
    b.px(hx + 3, hy - 4, shine);
    if (impact) {
      b.tri(41, 58, 54, 41, 50, 59, glow);
      b.tri(52, 59, 61, 43, 59, 59, shine);
    }
  }
  ctx.drawImage(b.canvas(), 0, 0, size, size);
}

function fonte(look) {
  const k = look.slice(look.indexOf(':') + 1);
  if (look.startsWith('m:')) return D.criaturas[k]; if (look.startsWith('n:')) return D.npcs[k]; if (look.startsWith('mt:')) return D.montarias[k]; return null;
}
SP.creature = (look, dir, frame, q, element) => {
  if (look.startsWith('p:') || !atlas) return _creature(look, dir, frame, q);
  const lk = look;
  const bossElement = lk === 'm:boss_nhalzur' && frame >= 11 && element === 'death' ? 'death' : '';
  const key = look + '|' + dir + '|' + frame + '|' + (q ?? SP.Q) + bossElement;
  if (cCache[key]) return cCache[key];
  let src = null, esq = false;
  const file = fonte(lk);
  const frames = file && D.criaturasQuadros[file];
  if (file) {
    // arte própria em tira: passo nos quadros 1 e 3, golpe nos ataques; o desenho já anda, sem o truque das pernas
    const pose = frames ? (frame === 1 || frame === 3 ? 1 : frame >= 5 ? 2 : 0) : 0;
    src = cut(frames ? frames[pose] : file); esq = olhaEsq(file);
    const monster = lk.startsWith('m:') && RV.MONSTERS[lk.slice(2)];
    if (src && monster?.tier) src = monsterColor(src, monster.el, file, lk, pose ? ':' + pose : ''); // só as geradas do Abismo
  }
  if (!src) return (cCache[key] = _creature(lk, dir, frame === 11 ? 0 : frame, q));
  const big = !lk.startsWith('n:') && _size(lk) >= 64;
  const width = big ? 64 : 32, height = width;
  const c = mk(width, height); const x = c.getContext('2d'); x.imageSmoothingEnabled = false;
  // virado para onde anda: para a esquerda quando vai para oeste, para a direita quando vai para leste
  const flip = (dir === 3 && !esq) || (dir === 1 && esq);
  const type = lk.startsWith('m:') ? RV.MONSTERS[lk.slice(2)]?.spr.t : null;
  const stride = frames ? 0 : [0, -1, 0, 1, 0][frame] || 0;
  const scale = width / 32;
  const biped = lk.startsWith('n:') || ['hum', 'skel', 'golem', 'ent'].includes(type);
  if (frame <= 4 && !['rat', 'quad', 'spider', 'crab'].includes(type)) {
    // quatro vistas e passo de pernas alternadas (veja vista() e passo())
    const view = vista(src, dir, esq, biped);
    if (type === 'ghost' || type === 'wing') { const rise = stride ? scale * 3 : 0; x.drawImage(view, 0, -rise, width, height); }
    else passo(x, view, dir, frame, biped, width);
    c._q = 1; c._off = big ? [-16, -34] : [0, -3]; return (cCache[key] = c);
  }
  if (flip) { x.translate(width, 0); x.scale(-1, 1); }
  if (frame >= 11 && SP.bossSequence(lk)) {
    bossPose(x, src, lk, frame, width, bossElement);
  } else if (frame === 11) {
    // Comprime o corpo ao iniciar uma carga, mantendo os pés junto ao chão.
    x.drawImage(src, -scale, 4 * scale, width + 2 * scale, height - 4 * scale);
  } else if (stride && ['rat', 'quad', 'spider', 'crab'].includes(type)) {
    const seam = 23;
    const shift = stride * scale;
    x.drawImage(src, 0, 0, 32, seam, 0, -scale, width, seam * scale);
    x.drawImage(src, 0, seam, 16, 32 - seam, shift, (seam - 1) * scale, width / 2, (33 - seam) * scale);
    x.drawImage(src, 16, seam, 16, 32 - seam, width / 2 - shift, (seam - 1) * scale, width / 2, (33 - seam) * scale);
  } else {
    const rise = stride ? scale * (type === 'ghost' || type === 'wing' ? 3 : 1) : 0;
    x.drawImage(src, stride * scale, -rise, width, height);
  }
  c._q = 1; c._off = big ? [-16, -34] : [0, -3]; return (cCache[key] = c);
};
SP.creatureSize = (look) => { const bar = look.indexOf('|'); return _size(bar < 0 ? look : look.slice(0, bar)); };
SP.creatureOffset = (img) => img._off || _off(img);

// objetos naturais (árvores, pedras, arbustos, flores, cogumelos...) aparecem espelhados em metade das casas
const MIRROR = new Set(['tree', 'pine', 'palm', 'deadtree', 'bush', 'boulder', 'rock', 'cactus', 'crystal', 'stalagmite', 'icicle', 'lavarock', 'mushroom', 'flowers', 'tuft', 'reed', 'bones', 'coral', 'moonflower', 'skullpile']);
const objBase = SP.obj, mirCache = new WeakMap();
SP.obj = (k, x = 0, y = 0, time = 0, facade = false) => {
  const img = objBase(k, x, y, time, facade);
  if (!MIRROR.has(k) || !img || !(SP.hash2(x, y) & 16)) return img;
  let m = mirCache.get(img); if (m) return m;
  m = mk(img.width, img.height); const c = m.getContext('2d'); c.translate(img.width, 0); c.scale(-1, 1); c.drawImage(img, 0, 0); m._q = img._q; mirCache.set(img, m); return m;
};
// Funções puras expostas só para os testes em Node (tests/arte-dcss.test.js).
SP._test = { heroGear, rotateHue, tintElement, variationOf, luma, fittingScale, elementColors };
})();
