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
function drawHeroWeapon(ctx, weapon, x, y, dir, frame) {
  if (!atlas) return;
  const kind = RV.ITEMS[weapon].spr.k;
  let grip = weaponGrips.get(weapon);
  if (!grip) {
    const held = D.boneco?.item?.[weapon];
    let tile = held && cut('player/' + held);
    // Algumas peças do atlas só têm a metade inferior do cajado.
    const pixels = (img) => img.getContext('2d').getImageData(0, 0, 32, 32).data;
    const row = (data, y) => Array.from({ length: 32 }, (_, x) => x).filter((x) => data[(y * 32 + x) * 4 + 3] > 128);
    const heldGripRow = 17;
    const heldPixels = tile && pixels(tile);
    const upperRow = heldPixels && row(heldPixels, 15);
    let pivot;
    if (!upperRow?.length) {
      tile = cut(D.itens[weapon]);
      if (!tile && RV.ITEMS[weapon]?.set) {
        const icon = SP.item(weapon);
        tile = SP.mkCanvas(32, 32);
        const context = tile.getContext('2d');
        context.imageSmoothingEnabled = false;
        context.drawImage(icon, 0, 0, 32, 32);
      }
      if (!tile) return;
      const data = pixels(tile);
      const curved = kind === 'bow' || kind === 'xbow';
      const rows = Array.from({ length: 32 }, (_, y) => row(data, y));
      const first = rows.findIndex((r) => r.length);
      const last = rows.findLastIndex((r) => r.length);
      if (first < 0) return;
      const y = Math.round(first + (last - first) * (curved || kind === 'rod' ? .55 : .8));
      pivot = rows[y];
      if (!pivot.length) pivot = rows.find((r, i) => i >= y && r.length);
      grip = { tile, x: pivot[Math.floor(pivot.length / 2)], y, angle: curved ? 0 : -Math.PI / 4 };
    } else {
      const gripRow = row(heldPixels, heldGripRow);
      pivot = gripRow.length ? gripRow : upperRow;
      grip = { tile, x: pivot[Math.floor(pivot.length / 2)], y: heldGripRow + .5, angle: 0 };
    }
    weaponGrips.set(weapon, grip);
  }
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(x > 60 ? -2.35 : 2.35, 2.35);
  const tilt = dir === 2 ? 0 : dir === 0 ? -.23 : -.32;
  const swing = combatPoses[frame]?.[2] || 0;
  const angle = kind === 'rod' ? swing * .45 : tilt + swing;
  ctx.rotate(grip.angle + angle);
  ctx.drawImage(grip.tile, -grip.x, -grip.y);
  ctx.restore();
}

SP.creature = (look, dir, frame, q) => {
  if (!look.startsWith('p:')) return fallbackCreature(look, dir, frame, q);
  const [base, equipment] = look.split('|');
  const [, voc, appearance = ''] = base.split(':');
  const sex = appearance.split(',')[4] === 'f' ? 'f' : 'm';
  const costume = voc + '_' + sex;
  const inWorld = equipment !== undefined;
  const source = (inWorld && referenceHeroes[costume + '-world']) || referenceHeroes[costume];
  if (!source) return fallbackCreature(base, dir, frame, q);
  dir &= 3;

  const item = equipment?.split('.')[4];
  const weapon = RV.ITEMS[item]?.slot === 'rhand' ? item : '';
  const top = dir * 108;
  const key = [costume, inWorld, dir, frame, weapon].join(':');
  if (heroFrames.has(key)) return heroFrames.get(key);
  const c = SP.mkCanvas(120, 108), ctx = c.getContext('2d');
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
  const wield = () => drawHeroWeapon(ctx, weapon, hx, hy - (stride ? 3 : 0), dir, frame);
  if (weapon && dir === 0) wield();
  if (stride) {
    const seam = 83;
    const side = dir === 1 || dir === 3;
    ctx.drawImage(source, 0, top, 120, seam, 0, -3, 120, seam);
    for (const [leg, offset] of [[0, stride], [60, -stride]]) {
      ctx.drawImage(source, leg, top + seam, 60, 108 - seam,
        leg + (side ? offset : 0), seam - 3 + offset, 60, 108 - seam);
    }
  } else {
    ctx.drawImage(source, 0, top, 120, 108, 0, 0, 120, 108);
  }
  if (weapon && dir !== 0) {
    wield();
    // Recoloca os dedos originais à frente do cabo, com a mesma transformação da pose.
    const handX = hx - 2, handY = hy - 2;
    ctx.drawImage(source, handX, top + handY, 5, 5, handX, handY - (stride ? 3 : 0), 5, 5);
  }
  c._q = 3; c._off = [-4, -7];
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
  await Promise.all(referenceReady);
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
SP.wallArt = (k) => cut(D.paredes[k]);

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
SP.obj = (k, x = 0, y = 0, time = 0, facade = false) => {
  if (k === 'pine' || k === 'palm') {
    const variant = ((x * 13 + y * 31) & 3) % 3, key = k + ':' + variant;
    if (!objectCache[key]) objectCache[key] = biomeTree(k, variant);
    return objectCache[key];
  }
  const tiles = D.objetos[k];
  if (!atlas || !tiles) return originalObj(k, x, y, time, facade);
  const index = k === 'fountain' ? Math.floor(time / 300) : SP.hash2(x, y);
  const file = tiles[index % tiles.length], sprite = cut(file);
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
SP.item = (k) => { if (!atlas || !D.itens[k]) return _item(k); if (iCache[k]) return iCache[k]; const c = cut(D.itens[k]); return (iCache[k] = c || _item(k)); };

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
  earth: [111, 171, 83], death: [194, 104, 170], holy: [243, 220, 137],
};
const variants = {};
function monsterColor(sprite, element, file) {
  const color = elementColors[element];
  if (!color) return sprite;
  const key = file + ':' + element;
  if (variants[key]) return variants[key];
  const canvas = mk(32, 32), ctx = canvas.getContext('2d');
  ctx.drawImage(sprite, 0, 0);
  const image = ctx.getImageData(0, 0, 32, 32), pixels = image.data;
  for (let i = 0; i < pixels.length; i += 4) {
    const light = (pixels[i] + pixels[i + 1] + pixels[i + 2]) / 3;
    if (!pixels[i + 3] || light < 25) continue;
    for (let c = 0; c < 3; c++) {
      pixels[i + c] = pixels[i + c] * 0.68 + color[c] * (light / 180) * 0.32;
    }
  }
  ctx.putImageData(image, 0, 0);
  return (variants[key] = canvas);
}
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
  if (file) {
    src = cut(file); esq = olhaEsq(file);
    const monster = lk.startsWith('m:') && RV.MONSTERS[lk.slice(2)];
    if (src && monster?.tier) src = monsterColor(src, monster.el, file);
  }
  if (!src) return (cCache[key] = _creature(lk, dir, frame === 11 ? 0 : frame, q));
  const big = !lk.startsWith('n:') && _size(lk) >= 64;
  const width = big ? 64 : 32, height = width;
  const c = mk(width, height); const x = c.getContext('2d'); x.imageSmoothingEnabled = false;
  // virado para onde anda: para a esquerda quando vai para oeste, para a direita quando vai para leste
  const flip = (dir === 3 && !esq) || (dir === 1 && esq);
  const type = lk.startsWith('m:') ? RV.MONSTERS[lk.slice(2)]?.spr.t : null;
  const stride = [0, -1, 0, 1, 0][frame] || 0;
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
})();
