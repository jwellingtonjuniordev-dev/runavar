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

// ------------------------------------------------------------------ itens
const _item = SP.item; const iCache = {};
SP.item = (k) => { if (!atlas || !D.itens[k]) return _item(k); if (iCache[k]) return iCache[k]; const c = cut(D.itens[k]); return (iCache[k] = c || _item(k)); };

// ------------------------------------------------------------------ criaturas e heróis
const _creature = SP.creature, _size = SP.creatureSize, _off = SP.creatureOffset; const cCache = {};
const nu = D.boneco.nu, base = D.boneco.base, cabelo = D.boneco.cabelo, BI = D.boneco.item;
const hashS = (s) => { let h = 7; for (const ch of s) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return h; };
// camadas do herói, na ordem do Dungeon Crawl: capa, corpo, botas, pernas, roupa, cabelo, elmo, arma, escudo
function boneco(look, eq) {
  const m = /^p:([^:]+):(.*)$/.exec(look); if (!m) return null; const voc = m[1]; const parts = m[2].split(','); const sex = parts[4] === 'f' ? 'f' : 'm';
  const [eHead, eBody, eLegs, eFeet, eR, eL] = (eq || '').split('.'); const v = nu[voc] || nu.guardiao;
  const hairs = cabelo[sex]; const hair = 'player/hair/' + hairs[hashS(parts[0] || '') % hairs.length];
  const L = [base[sex], 'player/boots/' + v.feet, 'player/legs/' + v.legs, 'player/body/' + v.body];
  if (BI[eFeet]) L[1] = 'player/' + BI[eFeet]; if (BI[eLegs]) L[2] = 'player/' + BI[eLegs]; if (BI[eBody]) L[3] = 'player/' + BI[eBody];
  L.push(hair); if (BI[eHead]) L.push('player/' + BI[eHead]); if (BI[eR]) L.push('player/' + BI[eR]); if (BI[eL]) L.push('player/' + BI[eL]);
  const c = mk(32, 32); const x = c.getContext('2d'); for (const f of L) { const t = cut(f); if (t) x.drawImage(t, 0, 0); }
  return { c, f: L[0] };
}
function fonte(look) {
  const k = look.slice(look.indexOf(':') + 1);
  if (look.startsWith('m:')) return D.criaturas[k]; if (look.startsWith('n:')) return D.npcs[k]; if (look.startsWith('mt:')) return D.montarias[k]; return null;
}
SP.creature = (look, dir, frame, q) => {
  const bar = look.indexOf('|'); const lk = bar < 0 ? look : look.slice(0, bar); const eq = bar < 0 ? '' : look.slice(bar + 1);
  if (!atlas) return _creature(lk, dir, frame, q);
  const key = look + '|' + dir + '|' + frame; if (cCache[key]) return cCache[key];
  let src = null, esq = false;
  if (lk.startsWith('p:')) { const b = boneco(lk, eq); if (b) { src = b.c; esq = false; } }
  else { const f = fonte(lk); if (f) { src = cut(f); esq = olhaEsq(f); } }
  if (!src) return (cCache[key] = _creature(lk, dir, frame, q));
  const big = !lk.startsWith('p:') && !lk.startsWith('n:') && _size(lk) >= 64; const S = big ? 64 : 32;
  const c = mk(S, S); const x = c.getContext('2d'); x.imageSmoothingEnabled = false;
  // virado para onde anda: para a esquerda quando vai para oeste, para a direita quando vai para leste
  const flip = (dir === 3 && !esq) || (dir === 1 && esq);
  // passo: o corpo sobe um pixel e balança de leve a cada passo
  const up = frame === 1 || frame === 3 ? 1 : 0; const lean = frame === 1 ? -1 : frame === 3 ? 1 : 0;
  x.save(); if (flip) { x.translate(S, 0); x.scale(-1, 1); }
  x.drawImage(src, lean, -up * (big ? 2 : 1), S, S); x.restore();
  c._q = 1; c._off = big ? [-16, -34] : [0, -3]; return (cCache[key] = c);
};
SP.creatureSize = (look) => { const bar = look.indexOf('|'); return _size(bar < 0 ? look : look.slice(0, bar)); };
SP.creatureOffset = (img) => img._off || _off(img);

const im = new Image();
im.onload = () => {
  const c = mk(im.naturalWidth, im.naturalHeight); c.getContext('2d').drawImage(im, 0, 0); atlas = c;
  if (SP.clearCaches) SP.clearCaches(); if (RV._ui && RV._ui.redrawIcons) RV._ui.redrawIcons();
};
im.src = D.img;
})();
