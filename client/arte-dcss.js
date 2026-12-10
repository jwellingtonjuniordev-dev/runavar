// RUNAVAR — ilustrações do modo "Gráficos Detalhados" (carregado depois de arte-hd.js)
// ------------------------------------------------------------------------------------------------
// Itens, monstros, NPCs, montarias e heróis desenhados à mão, do pacote de ilustrações do
// Dungeon Crawl Stone Soup (domínio público, CC0 — veja assets/dcss/CREDITOS.txt).
// O herói é montado em camadas (corpo, cabelo, roupa, botas, elmo, arma e escudo) e mostra o que
// está equipado. O que não tiver desenho aqui continua com o desenho próprio do jogo.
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
SP.groundArt = (k, variant, frame) => {
  const tiles = D.chao[k];
  if (!tiles) return null;
  const index = RV.GROUNDS[RV.G[k]].anim ? Math.floor(frame / 2) + variant : variant;
  return cut(tiles[index % tiles.length]);
};
SP.wallArt = (k) => cut(D.paredes[k]);

const originalObj = SP.obj, originalOffset = SP.objOffset, objectCache = {};
SP.obj = (k, x = 0, y = 0, time = 0) => {
  const tiles = D.objetos[k];
  if (!atlas || !tiles) return originalObj(k);
  const index = k === 'fountain' ? Math.floor(time / 300) : ((x * 73856093) ^ (y * 19349663)) >>> 0;
  const file = tiles[index % tiles.length], sprite = cut(file);
  if (!sprite) return originalObj(k);
  if (!RV.OBJECTS[RV.O[k]].big) return sprite;
  if (!objectCache[file]) {
    const canvas = mk(64, 64), ctx = canvas.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(sprite, 0, 0, 64, 64);
    objectCache[file] = canvas;
  }
  return objectCache[file];
};
SP.objOffset = (k) => atlas && D.objetos[k] && RV.OBJECTS[RV.O[k]].big ? [-16, -32] : originalOffset(k);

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
const _creature = SP.creature, _size = SP.creatureSize, _off = SP.creatureOffset; const cCache = {};
const nu = D.boneco.nu, base = D.boneco.base, cabelo = D.boneco.cabelo, BI = D.boneco.item;
const hashS = (s) => { let h = 7; for (const ch of s) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return h; };
// camadas do herói, na ordem do Dungeon Crawl: capa, corpo, botas, pernas, roupa, cabelo, elmo, arma, escudo
function boneco(look, eq, frame) {
  const m = /^p:([^:]+):(.*)$/.exec(look); if (!m) return null; const voc = m[1]; const parts = m[2].split(','); const sex = parts[4] === 'f' ? 'f' : 'm';
  const [eHead, eBody, eLegs, eFeet, eR, eL] = (eq || '').split('.'); const v = nu[voc] || nu.guardiao;
  const hairs = cabelo[sex], hairIndex = Number(parts[6] || 0);
  const hair = 'player/hair/' + (hairs[hairIndex - 1] || hairs[hashS(parts[0] || '') % hairs.length]);
  const skin = Number(parts[5] || 0), beard = Number(parts[7] || 0);
  const L = [base[sex], 'player/boots/' + v.feet, 'player/legs/' + v.legs, 'player/body/' + v.body];
  if (BI[eFeet]) L[1] = 'player/' + BI[eFeet]; if (BI[eLegs]) L[2] = 'player/' + BI[eLegs]; if (BI[eBody]) L[3] = 'player/' + BI[eBody];
  L.push(hair, BI[eHead] && 'player/' + BI[eHead], BI[eR] && 'player/' + BI[eR], BI[eL] && 'player/' + BI[eL]);
  const canvas = mk(32, 32), ctx = canvas.getContext('2d');
  const step = frame === 1 ? -1 : frame === 3 ? 1 : 0;
  L.forEach((file, i) => {
    const tile = file && cut(file);
    if (!tile) return;
    if (i === 0 && skin) {
      ctx.drawImage(tile, 0, 0);
      const image = ctx.getImageData(0, 0, 32, 32), pixels = image.data;
      const tone = skin === 1 ? [0.83, 0.72, 0.63] : [0.55, 0.43, 0.36];
      for (let i = 0; i < pixels.length; i += 4) {
        if (pixels[i + 3] && pixels[i] > pixels[i + 1] + 15) {
          for (let channel = 0; channel < 3; channel++) pixels[i + channel] *= tone[channel];
        }
      }
      ctx.putImageData(image, 0, 0);
    } else if (i === 1 && step) {
      ctx.drawImage(tile, 0, 0, 16, 32, -1, step, 16, 32);
      ctx.drawImage(tile, 16, 0, 16, 32, 17, -step, 16, 32);
    } else {
      const windup = frame === 5, strike = frame === 6;
      const arm = i === 6 ? (windup ? -3 : strike ? 4 : step) : i === 7 ? -step : 0;
      ctx.drawImage(tile, arm, i === 6 && (windup || strike) ? -3 : 0);
    }
    if (i === 4 && beard) {
      ctx.fillStyle = '#633c28';
      if (beard === 1) {
        ctx.fillRect(14, 7, 1, 1);
        ctx.fillRect(16, 7, 1, 1);
      } else {
        ctx.fillRect(14, 7, 4, 2);
        if (beard === 3) ctx.fillRect(15, 9, 2, 2);
        ctx.fillStyle = '#9b6442';
        ctx.fillRect(15, 8, 2, 1);
      }
    }
  });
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
function fonte(look) {
  const k = look.slice(look.indexOf(':') + 1);
  if (look.startsWith('m:')) return D.criaturas[k]; if (look.startsWith('n:')) return D.npcs[k]; if (look.startsWith('mt:')) return D.montarias[k]; return null;
}
SP.creature = (look, dir, frame, q) => {
  const bar = look.indexOf('|'); const lk = bar < 0 ? look : look.slice(0, bar); const eq = bar < 0 ? '' : look.slice(bar + 1);
  if (!atlas) return _creature(lk, dir, frame, q);
  const key = look + '|' + dir + '|' + frame + '|' + (q ?? SP.Q); if (cCache[key]) return cCache[key];
  let src = null, esq = false;
  const hero = lk.startsWith('p:');
  if (hero) src = boneco(lk, eq, frame);
  else {
    const file = fonte(lk);
    if (file) {
      src = cut(file); esq = olhaEsq(file);
      const monster = lk.startsWith('m:') && RV.MONSTERS[lk.slice(2)];
      if (src && monster?.tier) src = monsterColor(src, monster.el, file);
    }
  }
  if (!src) return (cCache[key] = _creature(lk, dir, frame, q));
  const big = !hero && !lk.startsWith('n:') && _size(lk) >= 64;
  const width = big ? 64 : hero ? 40 : 32, height = hero ? 48 : width;
  const c = mk(width, height); const x = c.getContext('2d'); x.imageSmoothingEnabled = false;
  // virado para onde anda: para a esquerda quando vai para oeste, para a direita quando vai para leste
  const flip = (dir === 3 && !esq) || (dir === 1 && esq);
  // passo: o corpo sobe um pixel e balança de leve a cada passo
  const up = frame === 1 || frame === 3 ? 1 : 0; const lean = frame === 1 ? -1 : frame === 3 ? 1 : 0;
  if (flip) { x.translate(width, 0); x.scale(-1, 1); }
  if (hero) x.drawImage(src, lean + 1, 2 - up, 38, 45);
  else {
    const stretch = up * (big ? 2 : 1);
    x.drawImage(src, lean + stretch, -stretch, width - stretch * 2, height + stretch);
  }
  c._q = 1; c._off = big ? [-16, -34] : hero ? [-4, -18] : [0, -3]; return (cCache[key] = c);
};
SP.creatureSize = (look) => { const bar = look.indexOf('|'); return _size(bar < 0 ? look : look.slice(0, bar)); };
SP.creatureOffset = (img) => img._off || _off(img);

const im = new Image();
im.onload = () => {
  const c = mk(im.naturalWidth, im.naturalHeight); c.getContext('2d').drawImage(im, 0, 0); atlas = c;
  SP.clearCaches();
  SP.dcssReady = true;
  if (RV._ui) RV._ui.redrawIcons();
};
im.src = D.img;
})();
