// RUNAVAR — ilustrações do modo "Gráficos Detalhados" (carregado depois de arte-hd.js)
// ------------------------------------------------------------------------------------------------
// Itens, monstros, NPCs e montarias usam ilustrações do Dungeon Crawl Stone Soup
// (veja assets/dcss/CREDITOS.txt). O herói tem um desenho próprio com equipamento em camadas.
(function () {
const RV = globalThis.RV, SP = RV && RV.SP, D = RV && RV.DCSS;
if (!SP || !SP.HD || !D || typeof Image === 'undefined' || !globalThis.document) return;
const idx = {}; D.files.forEach((f, i) => { idx[f] = i; });
let atlas = null; const cell = {};
const mk = (w, h) => SP.mkCanvas(w, h);
function cut(f) {
  if (cell[f]) return cell[f]; const i = idx[f]; if (i === undefined || !atlas) return null;
  const c = mk(32, 32); c.getContext('2d').drawImage(atlas, (i % D.cols) * 32, Math.floor(i / D.cols) * 32, 32, 32, 0, 0, 32, 32); return (cell[f] = c);
}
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
function meanOf(c) { const d = c.getContext('2d').getImageData(0, 0, 32, 32).data; let r = 0, g = 0, b = 0, n = 0; for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 200) { r += d[i]; g += d[i + 1]; b += d[i + 2]; n++; } return n ? [r / n, g / n, b / n] : [0, 0, 0]; }
function normTile(k, file, mirror) {
  const ck = file + (mirror ? '|m' : ''); if (normCache[ck]) return normCache[ck]; const src = cut(file); if (!src) return null;
  if (!meanCache[k]) { const ms = D.chao[k].map((f) => cut(f)).filter(Boolean).map(meanOf); meanCache[k] = [0, 1, 2].map((j) => ms.reduce((a, m) => a + m[j], 0) / ms.length); }
  const want = LIFT[k] || meanCache[k], have = meanOf(src); const mul = !!LIFT[k]; const c = mk(32, 32), x = c.getContext('2d'); if (mirror) { x.translate(32, 0); x.scale(-1, 1); } x.drawImage(src, 0, 0); x.setTransform(1, 0, 0, 1, 0, 0);
  const id = x.getImageData(0, 0, 32, 32), d = id.data; for (let i = 0; i < d.length; i += 4) for (let j = 0; j < 3; j++) d[i + j] = mul ? d[i + j] * want[j] / Math.max(1, have[j]) : d[i + j] + (want[j] - have[j]) * 0.85;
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
const _creature = SP.creature, _size = SP.creatureSize, _off = SP.creatureOffset; const cCache = {}, heroCache = new Map();
const vocationColors = {
  guardiao: ['#9ca8af', '#ae4734'],
  batedor: ['#898354', '#426944'],
  arcanista: ['#665297', '#975fd0'],
  ritualista: ['#456d98', '#5cabbd'],
};
const skinColors = ['#e1aa7d', '#b77b51', '#79513b'];
const hairColors = ['#2b2428', '#613c2c', '#9c4a31', '#d2ab56', '#c5c5ce'];
const heroMotion = {
  guardiao: { stride: 0.8, lift: 1, casting: 0, mantle: 6 },
  batedor: { stride: 1.48, lift: 2, casting: 1, mantle: 0 },
  arcanista: { stride: 0.8, lift: 1, casting: -2, mantle: 9 },
  ritualista: { stride: 1, lift: 0, casting: 4, mantle: 12 },
};
const metal = ['#221e24', '#edbf78'];
const silhouette = '#211c26';

// Desenho do Runavar em 48 × 52, com uma âncora fixa sob os pés.
function boneco(look, eq, dir, frame) {
  const [, voc, appearance] = look.split(':');
  const [hairTint, coatTint, pantsTint, bootTint, sex, skinIndex, hairIndex, beard] = appearance.split(',');
  const equipment = (eq || '').split('.').map((key) => RV.ITEMS[key]);
  const [helm, armor, legs, boots, weapon, shield] = equipment.map(item => item?.spr);
  const shieldKey = (eq || '').split('.')[5] || '';
  const [armorTint, emblem] = vocationColors[voc] || vocationColors.guardiao;
  const skin = skinColors[Number(skinIndex)] || skinColors[0];
  const hair = hairColors[Number(hairIndex) - 1] || hairTint || hairColors[1];
  const coat = armor?.c || coatTint || armorTint, trim = armor?.c2 || emblem;
  const pants = legs?.c || pantsTint || '#524454', shoes = boots?.c || bootTint || '#614634';
  const hood = helm?.c || coat;
  const robe = armor ? armor.k === 'robe' : voc === 'arcanista' || voc === 'ritualista';
  const back = dir === 0, side = dir === 1 || dir === 3;
  const motion = heroMotion[voc] || heroMotion.guardiao;
  const gait = [0, -3, -1, 3, 1][frame] || 0;
  const step = Math.round(gait * motion.stride);
  const release = frame === 6 || frame === 8 || frame === 10;
  const sword = frame === 5 || frame === 6;
  const bow = frame === 7 || frame === 8;
  const magic = frame === 9 || frame === 10;
  const lift = Math.abs(gait) === 3 ? motion.lift : 0;
  const lean = release && side ? 2 : 0;
  const b = new SP.Buf(48, 52);
  SP._u.seed(RV.hashStr(look));
  const rect = (x, y, w, h, color) => b.rect(x, y, w, h, color, { flat: 1 });
  const shade = SP.shadeHex;
  const plate = (x, y, w, h, color) => {
    b.rect(x, y, w, h, color);
    b.line(x, y + h - 1, x + w - 1, y + h - 1, shade(color, 0.62));
    b.px(x + 1, y + 1, shade(color, 1.32));
  };
  const leg = (x, stride, far) => {
    const toe = side ? Math.sign(stride) * 2 + 2 : 0;
    const foot = 45 + (side ? -Math.max(0, stride) : stride);
    const color = far ? shade(pants, 0.75) : pants;
    b.line(x, 32, x + toe, foot - 5, silhouette, 8);
    b.line(x, 32, x + toe, foot - 5, color, 6);
    plate(x + toe - 3, foot - 5, side ? 8 : 7, 6, far ? shade(shoes, 0.77) : shoes);
    if (legs) rect(x + toe - 2, foot - 9, 4, 2, legs.c2 || shade(color, 1.3));
  };

  leg(side ? 21 : 20, step, true);
  leg(side ? 26 : 28, -step, false);

  const cx = 24 + lean + (side && voc === 'batedor' && gait ? 1 : 0);
  const shoulder = 21 - lift;
  const arm = (x, y, hx, hy, far = false) => {
    const color = far ? shade(coat, 0.74) : coat;
    b.line(x, y, hx, hy, silhouette, 7);
    b.line(x, y, hx, hy, color, 5);
    plate(x - 3, y - 2, 6, 5, color);
    plate(hx - 2, hy - 2, 4, 4, far ? shade(skin, 0.78) : skin);
  };
  const farHand = [side ? cx + 7 : cx - 10, shoulder + 10 - step];
  const frontHand = [side ? cx + 4 : cx + 10, shoulder + 10 + step];
  if (sword) {
    frontHand[0] += release ? (side ? 9 : 4) : -4;
    frontHand[1] += release ? (side || back ? -3 : 1) : -12;
  } else if (bow) {
    frontHand[0] += side ? 8 : 3;
    frontHand[1] -= side || back ? 8 : 3;
    farHand[0] = frontHand[0] - (release ? 2 : 7);
    farHand[1] = frontHand[1] + 1;
  } else if (magic) {
    frontHand[0] += release ? 7 : 3;
    frontHand[1] -= (release ? 6 : 12) + motion.casting;
    farHand[0] -= voc === 'ritualista' ? 3 : 0;
    farHand[1] -= voc === 'ritualista' ? 13 : 7;
  }
  arm(cx + (side ? 3 : -7), shoulder, ...farHand, true);

  const width = side ? 11 : sex === 'f' ? 14 : 16;
  const left = cx - (width >> 1);
  if (robe || (back && motion.mantle)) {
    const hem = shoulder + 11 + (robe ? Math.max(9, motion.mantle) : motion.mantle);
    b.tri(left, shoulder, left - 3, hem, cx + 3 + step, hem + 1, shade(coat, 0.82));
    b.tri(cx + 4, shoulder, cx + 10, hem - 1, left - 3, hem, coat);
    b.line(left - 2, hem - 1, cx + 9, hem - 1, trim);
  }
  plate(left, shoulder - 2, width, 15, coat);
  rect(left, shoulder + 10, width, 2, shade(shoes, 0.72));
  if (back) {
    b.line(left + 3, shoulder - 1, left + 3, shoulder + 9, trim, 2);
    b.line(left + width - 3, shoulder - 1, left + width - 3, shoulder + 9, shade(coat, 0.64), 2);
    b.tri(cx - 4, shoulder + 3, cx + 4, shoulder + 3, cx, shoulder + 9, emblem);
    b.px(cx, shoulder + 5, shade(emblem, 1.5));
  } else {
    b.line(left + 1, shoulder + 1, left + width - 2, shoulder + 1, shade(coat, 1.23));
    b.line(left + 2, shoulder + 3, cx, shoulder + 7, trim);
    b.line(cx, shoulder + 6, left + width - 2, shoulder + 3, emblem, 2);
    rect(cx - 2, shoulder + 10, 4, 2, metal[1]);
  }

  const headX = cx + (side ? 2 : 0), headY = shoulder - 8;
  b.ell(headX, headY, side ? 5 : 6, 7, skin);
  if (helm) {
    b.ell(headX, headY - 2, side ? 6 : 7, 6, hood);
    const brim = helm.k === 'hat' || helm.k === 'crown' ? 8 : 6;
    if (helm.k === 'hat') b.tri(headX - 5, headY - 4, headX - 2, headY - 13, headX + 5, headY - 4, hood);
    if (back) plate(headX - 5, headY - 1, 10, 7, hood);
    b.line(headX - brim, headY - 2, headX + brim, headY - 2, helm.c2 || shade(hood, 0.67), 2);
  } else {
    b.ell(headX - (side ? 1 : 0), headY - 3, side ? 5 : 6, 5, hair);
    if (back || sex === 'f') plate(headX - 5, headY - 1, back ? 10 : 3, back ? 8 : 6, hair);
  }
  if (!back) {
    const eye = headX + (side ? 3 : -3);
    b.px(eye, headY, silhouette);
    if (!side) b.px(headX + 2, headY, silhouette);
    if (side) b.px(headX + 5, headY + 1, skin);
    const beardLength = Number(beard) || 0;
    if (beardLength) plate(headX - (side ? 0 : 3), headY + 3, side ? 4 : 7, beardLength, hair);
  }

  const paintShield = (x, y) => {
    const rim = shield.c2 || metal[1], w = side ? 4 : 6;
    if (shieldKey === 'escudo_torre' || equipment[5]?.tier >= 5) {
      b.rect(x - w, y - 8, 2 * w, 12, rim);
      b.tri(x - w, y + 3, x + w, y + 3, x, y + 9, rim);
      b.rect(x - w + 1, y - 7, 2 * w - 2, 10, shield.c);
      b.tri(x - w + 1, y + 2, x + w - 1, y + 2, x, y + 7, shield.c);
      b.line(x, y - 5, x, y + 4, shade(rim, 1.3));
    } else {
      b.ell(x, y, w, 7, rim);
      b.ell(x, y, w - 1, 6, shield.c);
      plate(x - 1, y - 2, 3, 3, rim);
    }
  };
  if (shield && side) paintShield(farHand[0], farHand[1] + 1);
  arm(cx + (side ? -3 : 7), shoulder, ...frontHand);
  if (shield && !side) paintShield(farHand[0], farHand[1] + 1);
  if (weapon) {
    const [x, y] = frontHand;
    const dx = side ? 1 : back ? -1 : 1;
    const kind = weapon.k;
    if ((kind === 'bow' || kind === 'xbow') && bow && !side) {
      const sign = back ? -1 : 1;
      const draw = release ? 0 : -5 * sign;
      b.line(x - 9, y, x, y + 3 * sign, weapon.c, 2);
      b.line(x, y + 3 * sign, x + 7, y, weapon.c, 2);
      b.line(x - 9, y, x, y + draw, '#e1d7bc');
      b.line(x, y + draw, x + 7, y, '#e1d7bc');
      b.line(x, y + draw, x, y + sign * (release ? 11 : 7), '#e5c785');
    } else if (kind === 'bow' || kind === 'xbow') {
      b.line(x, y - 8, x + 5 * dx, y, weapon.c, 2);
      b.line(x + 5 * dx, y, x, y + 8, weapon.c, 2);
      const pull = bow && !release ? -5 : 0;
      b.line(x, y - 8, x + pull * dx, y, '#e1d7bc');
      b.line(x + pull * dx, y, x, y + 8, '#e1d7bc');
      if (bow) b.line(x + pull * dx, y, Math.min(46, x + 9 * dx), y, '#e5c785');
    } else {
      const staff = kind === 'wand' || kind === 'rod';
      const reach = staff || kind === 'spear' ? 13 : 10;
      const tipX = Math.max(3, Math.min(44, x + (release ? reach : 4) * dx));
      const tipY = y + (release && !side && !back ? 10 : -(release && side ? 2 : reach));
      const shaft = staff || kind === 'axe' || kind === 'club' || kind === 'spear';
      b.line(x - dx, y + 3, tipX, tipY, metal[0], 5);
      b.line(x, y + 2, tipX, tipY, shaft ? (weapon.c2 || shoes) : weapon.c, 3);
      if (staff || kind === 'axe' || kind === 'club') b.ell(tipX, tipY, kind === 'axe' ? 4 : 3, 3, staff ? (weapon.c2 || trim) : weapon.c);
      else b.line(x + dx, y - 2, tipX, tipY, shade(weapon.c, 1.35));
      b.line(x - 2, y - 1, x + 2, y - 1, shaft ? shoes : (weapon.c2 || metal[1]), 2);
    }
  }
  if (magic) {
    const [x, y] = frontHand;
    const glow = release ? 4 : 2;
    const focus = equipment[4]?.tier >= 4 ? weapon?.c2 || emblem : emblem;
    if (voc === 'ritualista') {
      b.line(x - glow, y - 4, x, y - 8, focus, 2);
      b.line(x, y - 8, x + glow, y - 4, focus, 2);
      b.line(farHand[0] - 2, farHand[1] - 4, farHand[0] + 2, farHand[1] - 4, '#b8ecde', 2);
      b.px(x, y - 5, '#fff3ce');
    } else {
      b.ell(x + 2, y - 4, glow, glow, focus, { flat: 1 });
      b.px(x + 2, y - 4, '#fff3ce');
      b.px(x - 2, y - 8, emblem);
    }
  }
  if (dir === 3) b.flipX();
  const canvas = b.outline(0.35).canvas();
  canvas._q = 1;
  canvas._off = [-8, -23];
  return canvas;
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
  'm:boss_morvena': ['#3b5752', '#66cbb6', '#d2f6d5'],
};
SP.bossSequence = (look) => !!bossPalettes[look];

function bossPose(ctx, src, look, frame, size) {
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
SP.creature = (look, dir, frame, q) => {
  const bar = look.indexOf('|'); const lk = bar < 0 ? look : look.slice(0, bar); const eq = bar < 0 ? '' : look.slice(bar + 1);
  if (!atlas) return _creature(lk, dir, frame, q);
  const key = look + '|' + dir + '|' + frame + '|' + (q ?? SP.Q); if (cCache[key]) return cCache[key];
  if (lk.startsWith('p:')) {
    if (heroCache.has(key)) return heroCache.get(key);
    if (heroCache.size >= 640) heroCache.delete(heroCache.keys().next().value);
    const sprite = boneco(lk, eq, dir, frame);
    heroCache.set(key, sprite);
    return sprite;
  }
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
  if (flip) { x.translate(width, 0); x.scale(-1, 1); }
  if (frame >= 11 && SP.bossSequence(lk)) {
    bossPose(x, src, lk, frame, width);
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

const im = new Image();
// objetos naturais (árvores, pedras, arbustos, flores, cogumelos...) aparecem espelhados em metade das casas
const MIRROR = new Set(['tree', 'pine', 'palm', 'deadtree', 'bush', 'boulder', 'rock', 'cactus', 'crystal', 'stalagmite', 'icicle', 'lavarock', 'mushroom', 'flowers', 'tuft', 'reed', 'bones', 'coral', 'moonflower', 'skullpile']);
const objBase = SP.obj, mirCache = new WeakMap();
SP.obj = (k, x = 0, y = 0, time = 0, facade = false) => {
  const img = objBase(k, x, y, time, facade);
  if (!MIRROR.has(k) || !img || !(SP.hash2(x, y) & 16)) return img;
  let m = mirCache.get(img); if (m) return m;
  m = mk(img.width, img.height); const c = m.getContext('2d'); c.translate(img.width, 0); c.scale(-1, 1); c.drawImage(img, 0, 0); m._q = img._q; mirCache.set(img, m); return m;
};
im.onload = () => {
  const c = mk(im.naturalWidth, im.naturalHeight); c.getContext('2d').drawImage(im, 0, 0); atlas = c;
  SP.clearCaches();
  SP.dcssReady = true;
  SP.directionalHeroes = true;
  if (RV._ui) RV._ui.redrawIcons();
};
im.src = D.img;
})();
