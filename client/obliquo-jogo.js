// RUNAVAR — liga a arte oblíqua (client/obliquo.js) ao jogo (3.0): heróis, NPCs, criaturas, montarias, objetos, paredes, pisos e magias.
// Para comparar com a arte anterior: localStorage rv_arte = 'antiga' (o modo Clássico também não usa este arquivo).
(function () {
const RV = globalThis.RV, SP = RV && RV.SP; if (!SP || !SP.FABRICA || typeof document === 'undefined' || !SP.HD) return;
try { if (localStorage.getItem('rv_arte') === 'antiga') return; } catch (e) {}
SP.obliquo = true;
const A = SP.FABRICA(), { nz, h2 } = A, lim = (v, a, b) => (v < a ? a : v > b ? b : v), T = 32;
const cor = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)), hash = (s) => RV.hashStr(s) >>> 0;

// ---------------------------------------------------------------- fábrica em segundo plano, com fila e memória limitada
const feitos = new Map(), fila = [], pedidos = new Set(); let peso = 0, operario = null, ocupado = 0;
try { operario = new Worker(URL.createObjectURL(new Blob([`const A=(${SP.FABRICA.toString()})();onmessage=(e)=>{const [k,s]=e.data;let r=null;try{r=A.pinta(s)}catch(x){}postMessage([k,r],r?[r.rgba.buffer]:[])}`], { type: 'text/javascript' }))); operario.onmessage = (e) => { ocupado--; const [k, r] = e.data; pedidos.delete(k); if (r) guarda(k, r, 1); manda(); }; operario.onerror = () => { operario = null; ocupado = 0; }; } catch (e) { operario = null; }
function guarda(k, r, pronto) {
  // a tela só é criada quando o desenho aparece pela primeira vez
  const o = { _c: null, get cv() { if (this._c) return this._c; const c = SP.mkCanvas(r.w, r.h), g = c.getContext('2d'); g.putImageData(new ImageData(r.rgba, r.w, r.h), 0, 0); c._q = 1; r.rgba = null; return (this._c = c); }, ox: r.ox, oy: r.oy, topo: r.topo, pronto, a: r.w * r.h };
  const v = feitos.get(k); if (v) { peso -= v.a; feitos.delete(k); } feitos.set(k, o); peso += o.a; while (peso > 14e6 && feitos.size > 50) { const [q, w] = feitos.entries().next().value; feitos.delete(q); peso -= w.a; } return o;
}
function manda() { while (operario && ocupado < 2 && fila.length) { const q = fila.pop(); if (feitos.get(q[0])?.pronto) { pedidos.delete(q[0]); continue; } ocupado++; operario.postMessage(q); } }
// sem Worker, a fila anda um pouco a cada quadro
SP.fabricaTick = () => { if (operario || !fila.length) return; const t = performance.now(); while (fila.length && performance.now() - t < 7) { const [k, s] = fila.pop(); pedidos.delete(k); if (!feitos.get(k)?.pronto) guarda(k, A.pinta(s), 1); } };
function pede(k, s, urgente) { if (pedidos.has(k)) return; pedidos.add(k); if (urgente) fila.push([k, s]); else fila.unshift([k, s]); if (fila.length > 900) { const q = fila.shift(); pedidos.delete(q[0]); } manda(); }
// devolve já um desenho (rápido, se ainda não houver o bom) e pede o definitivo
function pega(k, faz, outro) { let o = feitos.get(k); if (o) { feitos.delete(k); feitos.set(k, o); if (!o.pronto) pede(k, faz(), 1); return o; } const s = faz(); pede(k, s, 1); const q = outro && feitos.get(outro); if (q) return q; return guarda(k, A.pinta({ ...s, ss: 1 }), 0); }
let gasto = 0, desde = 0; // telas de lista: o que couber em 60 ms sai na qualidade final
function agora(k, faz) { const o = feitos.get(k); if (o && o.pronto) return o; const t = performance.now(); if (t - desde > 400) { desde = t; gasto = 0; } if (gasto > 30) return pega(k, faz); const r = guarda(k, A.pinta(faz()), 1); gasto += performance.now() - t; return r; }

// ---------------------------------------------------------------- de visual do jogo para receita de desenho
const PELES = ['#e6b48c', '#c08a5c', '#7a4c34'], CAB = ['', '#26232a', '#6a4024', '#c0542a', '#dcb050', '#dcdce0'], item = (k) => (k && RV.own ? RV.own(RV.ITEMS, k) : RV.ITEMS[k]) || null, tc = (i) => RV.TRAJE_CORES[i] || '';
const METALICO = /malha|placas|couraca|grevas|guardiao|ferro|bastiao|alvorecer|draconica|divino/, ehMetal = (k) => METALICO.test(k) || /^t\d_(couraca|grevas|elmo)/.test(k);
const CABECA_TRAJE = { penacho: (c, d) => ({ k: 'elmo', c: '#98a2ae', c2: 'ouro', penacho: d }), chifres: () => ({ k: 'chifres', c: '#6a5a4c', c2: '#8a7a64' }), coroa_brasa: () => ({ k: 'coroa', c: 'fogo', c2: '#ffd060' }), chapeu_pena: (c, d) => ({ k: 'aba', c, c2: d, pena: 'branco' }), chapeu: (c, d) => ({ k: 'chapeu', c, c2: d }), mascara: (c, d) => ({ k: 'bandana', c: d, c2: c }), elmo_falcao: () => ({ k: 'elmo', c: '#d8a838', c2: '#f4ecd8', chifre2: '#f4ecd8' }), tiara_gelo: () => ({ k: 'coroa', c: 'gelo', c2: '#ffffff' }), halo: (c, d) => ({ k: 'halo', c, c2: d }), flores: (c, d) => ({ k: 'flores', c, c2: d }), galhada: () => ({ k: 'galhada', c: 'madeira' }), lenco: (c, d) => ({ k: 'bandana', c: d, c2: c }) };
function heroi(look) {
  const [base, resto = ''] = look.split('|'), [, voc = 'guardiao', ap = '', cores = ''] = base.split(':'), [eqs, mt] = resto.split('@'), q = eqs.split('.'), p = ap.split(','), seg = cores.split('.').map(Number), dye = RV.coresDoTraje ? RV.coresDoTraje(seg) : [0, 0, 0], tj = (RV.trajeDe && RV.trajeDe(seg[3])) || null, ace = tj ? seg[4] & 6 : 0;
  const fem = p[4] === 'f', mago = voc === 'arcanista' || voc === 'ritualista', [iC, iT, iP, iB, iA, iE] = q.map((k) => [k, item(k)]), hx = (v, d) => (/^#[0-9a-f]{6}$/i.test(v) ? v : d), bd = hx(p[1], '#5a5a66'), lg = hx(p[2], '#4a3a2a'), ft = hx(p[3], '#3a2a1a');
  const e = { fem: fem ? 1 : 0, pele: PELES[+p[5] || 0] || PELES[0], corCabelo: CAB[+p[6] || 0] || { guardiao: '#6a4024', batedor: '#a05a2c', arcanista: '#2c2630', ritualista: '#b89058' }[voc], cabelo: fem ? (voc === 'batedor' ? 'preso' : 'longo') : voc === 'arcanista' ? 'espetado' : 'curto', barba: fem ? 0 : Math.max(0, (+p[7] || 0) - 1) };
  if (tj) { const c = tj.c.map((i, n) => tc(dye[n] || i)), d = tc(tj.d); e.tronco = { k: mago || tj.voc === 'arcanista' || tj.voc === 'ritualista' ? 'manto' : 'gibao', c: c[0], c2: d, pad: tj.pad }; e.pernas = { c: c[1] }; e.pes = { c: c[2], c2: d }; if (ace & 2) e.cabeca = (CABECA_TRAJE[tj.cab] || (() => null))(c[0], d); if (ace & 4) e.cos = { k: tj.cos, c: c[0], c2: d }; }
  else {
    // a roupa de couro do começo não esconde a vocação: mago continua de manto e de cabeça descoberta
    const t = iT && !(mago && iT[0] === 'armadura_couro') && iT[1], c0 = tc(dye[0]); e.tronco = t ? { k: t.spr.k === 'robe' ? 'manto' : iT[0] === 'cota_malha' ? 'malha' : ehMetal(iT[0]) ? 'placas' : 'gibao', c: c0 || t.spr.c, c2: t.spr.c2 } : { k: mago ? 'manto' : 'gibao', c: c0 || bd, c2: mago ? 'ouro' : 'couro' }; if (e.tronco.k === 'malha') e.tronco.manga = e.tronco.c;
    const l = iP && iP[1]; e.pernas = l ? { k: ehMetal(iP[0]) ? 'metal' : '', c: tc(dye[1]) || l.spr.c, c2: l.spr.c2 } : { c: tc(dye[1]) || lg }; const b = iB && iB[1]; e.pes = b ? { c: tc(dye[2]) || b.spr.c, c2: b.spr.c2 } : { c: tc(dye[2]) || ft };
    const h = iC && !(iC[0] === 'elmo_couro' && voc !== 'batedor') && iC[1]; if (h) { const k = h.spr.k; e.cabeca = k === 'hat' ? { k: 'chapeu', c: h.spr.c, c2: h.spr.c2 } : k === 'crown' ? { k: /tiara/.test(iC[0]) ? 'tiara' : 'coroa', c: h.spr.c, c2: h.spr.c2 } : /capuz|couro|batedor/.test(iC[0]) ? { k: 'capuz', c: h.spr.c, c2: h.spr.c2 } : { k: 'elmo', c: h.spr.c, c2: h.spr.c2, penacho: (h.lvl || 0) >= 20 ? h.spr.c2 : 0 }; }
    if (voc === 'guardiao') e.capa = { c: c0 || '#9a2a2a', c2: 'ouro' };
  }
  const w = iA && iA[1]; if (w) e.arma = { k: w.spr.k, c: w.spr.k === 'bow' || w.spr.k === 'xbow' || !/^#[89a-f]/i.test(w.spr.c) || w.lvl >= 30 ? w.spr.c : 'aco', c2: w.spr.c2, s: Math.min(1.15, w.spr.s || 1) }; const s = iE && iE[1]; if (s) e.escudo = { k: s.spr.k, c: s.spr.c, c2: s.spr.c2 };
  const M = mt && RV.MOUNTS[mt]; if (M) { e.mont = { ...M.look, sela: '#8a3430' }; if (e.capa) e.capa = null; }
  return { t: 'hum', e, tam: M ? 'alto' : 'normal', cont: (eqs.match(/divino_/g) || []).length >= 3 ? [240, 190, 60] : null };
}
const FEM = new Set(['mirela', 'yara', 'lucena', 'padeira', 'caçadora', 'alfaiate', 'andarilha']), DE_MANTO = new Set(['teodric', 'yara', 'oraculo', 'lucena', 'ermitao', 'mercador']);
const BRILHO = { fire: '#ff8030', ice: '#a0e0ff', energy: '#c090ff', earth: '#a0e060', death: '#e060b0', holy: '#ffe880' };
const HK = { hood: 'capuz', helm: 'elmo', horns: 'chifres', witch: 'chapeu', wizard: 'chapeu', bandana: 'bandana', hat: 'aba', fin: 'barbatana', turban: 'turbante', wrap: 'faixas', feather: 'penas', cobra: 'capelo', crown: 'coroa', circlet: 'tiara', pharao: 'nemes', pharaoh: 'nemes' };
const MAIOR = { quad: 1.75, rat: 2, golem: 1.6, dragon: 1.3, snake: 1.9, spider: 1.8, scorp: 1.8, crab: 1.8, wing: 1.7, ghost: 1.6, hum: 1.6, skel: 1.6, ent: 1.45, blob: 1.9 }, COMUM = { quad: 1.14, golem: 1.08, ent: 1.02, rat: 1.1, blob: 1.05, wing: 1.05 };
function pessoa(l, chave, md) {
  const h = hash(chave), hk = l.hk, fem = md ? hk === 'witch' : FEM.has(chave), manto = md ? hk === 'witch' || l.wpn === 'staff' || l.robe : DE_MANTO.has(chave), e = { fem: fem ? 1 : 0, pele: l.skin, corCabelo: hk === 'hair' ? l.head : ['#3a2a20', '#6a4024', '#26232a', '#8a8078'][h % 4], cabelo: hk === 'hair' || (!md && hk === 'hat') ? (fem ? ['longo', 'preso'][h & 1] : 'curto') : hk === 'none' ? (h & 1 ? 'curto' : 'careca') : hk === 'ears' ? 'careca' : fem ? 'longo' : 'curto', barba: l.beard ? 2 : 0 };
  if (hk === 'ears') e.orelhas = e.nariz = 1; if (HK[hk]) e.cabeca = { k: HK[hk], c: l.head || l.body, c2: hk === 'helm' || hk === 'crown' ? 'ouro' : hk === 'horns' ? '#3a3430' : l.cape || 'ouro', penacho: hk === 'helm' && (h & 2) ? l.body : 0, pena: !md && hk === 'hat' ? 'branco' : 0 };
  e.tronco = hk === 'wrap' ? { k: 'camisa', c: l.skin, manga: l.skin } : { k: manto ? 'manto' : hk === 'helm' ? 'placas' : hk === 'none' && md && (h & 2) ? 'nu' : ['gibao', 'camisa'][h & 1], c: l.robe || l.body || l.skin, c2: l.cape || (h & 4 ? 'ouro' : 'couro') }; if (hk === 'wrap') e.luvas = l.skin;
  e.pernas = { k: hk === 'helm' ? 'metal' : e.tronco.k === 'nu' ? 'tanga' : '', c: hk === 'wrap' ? l.skin : l.legs || '#4a3a2a' }; e.pes = { c: hk === 'wrap' ? l.skin : l.feet || '#3a2a1a', c2: 'couro' };
  if (l.wpn) e.arma = { k: l.wpn === 'staff' ? 'rod' : l.wpn, c: l.wpn === 'bow' || l.wpn === 'staff' ? 'madeira' : 'aco', c2: l.wpn === 'staff' ? BRILHO[md && md.el] || '#80e0ff' : 'couro' }; if (l.shield) e.escudo = { k: 'shield', c: l.shield }; if (l.cape) e.capa = { c: l.cape }; return e;
}
function marca(key, md) { if (!/^ab\d/.test(key)) return null; let h = hash(key + ':marcas'); const b = (n) => { const v = h % n; h = (Math.floor(h / n) ^ (h << 7)) >>> 0; return v; }; return { pad: b(4), topo: b(4), osso: ['osso', '#3c323c', '#c83c28', '#f0c85a'][b(4)] }; }
function criatura(k) {
  const md = RV.MONSTERS[k]; if (!md) return null; const s = md.spr, grande = SP.monsterSize(k) >= 64, t = s.t, olho = /^ab\d/.test(k) || md.boss ? BRILHO[md.el] : 0, r = { tam: grande ? 'grande' : 'normal', zoom: grande ? MAIOR[t] * (md.boss && t === 'dragon' ? 1.14 : 1) : s.small ? 0.8 : COMUM[t] || 1, alfa: md.ghost || t === 'ghost' ? 225 : 255 };
  if (t === 'hum') return { t: 'hum', e: { ...pessoa(s, k, md), olho }, ...r };
  if (t === 'skel') { const h = hash(k); return { t: 'hum', e: { osso: 1, olho: olho || '#ff5030', tronco: { k: s.robe ? 'manto' : 'osso', c: s.robe || s.c, c2: 'ouro' }, pernas: { c: 'osso' }, pes: { c: 'osso' }, cabeca: s.crown ? { k: 'coroa', c: 'ouro', c2: '#c03040' } : h % 3 === 1 ? { k: 'elmo', c: '#6a6460', c2: '#8a6a4a' } : null, arma: s.wpn ? { k: s.wpn === 'staff' ? 'rod' : s.wpn, c: s.wpn === 'staff' ? 'madeira' : 'aco', c2: BRILHO[md.el] || '#a0ff80' } : null, escudo: s.wpn === 'sword' ? { k: 'shield', c: '#6a5a4a', c2: '#8a8078' } : null }, ...r }; }
  const e = { ...s, mk: marca(k, md) }; if (olho) e.olho = olho; return { t, e, ...r };
}
const receitas = new Map();
function receita(look) {
  let r = receitas.get(look); if (r !== undefined) return r; const k = look.slice(look.indexOf(':') + 1); r = look.startsWith('p:') ? heroi(look) : look.startsWith('m:') ? criatura(k) : look.startsWith('n:') ? RV.NPCS[k] && (RV.NPCS[k].traje ? heroi(RV.NPCS[k].traje) : { t: 'hum', e: pessoa(RV.NPCS[k].look, k), alfa: RV.NPCS[k].ghost ? 200 : 255 }) : look.startsWith('mt:') && RV.MOUNTS[k] ? { t: RV.MOUNTS[k].look.t, e: { ...RV.MOUNTS[k].look, sela: '#8a3430' } } : null;
  if (receitas.size > 1500) receitas.clear(); receitas.set(look, r); return r;
}
const POSE_BICHO = { 11: 5, 12: 5, 13: 6, 14: 7 }; // chefes: preparação, golpe e recuperação
const poseDe = (look, f) => { if (!look.startsWith('p:') && POSE_BICHO[f]) return POSE_BICHO[f]; if (f >= 1 && f <= 4) return 20 + (f - 1) * 2; return f; };
const chaveDe = (look, dir, p) => look + '~' + dir + '~' + p, monta = (r, dir, p) => ({ t: r.t, e: r.e, tam: r.tam, zoom: r.zoom, alfa: r.alfa, cont: r.cont, dir, pose: p });
const vistos = new Set();
function prepara(look, r) { if (vistos.has(look)) return; if (vistos.size > 260) vistos.clear(); vistos.add(look); for (const p of [25, 23, 21, 27, 26, 24, 22, 20, 0]) for (const d of [0, 1, 3, 2]) pede(chaveDe(look, d, p), monta(r, d, p), 0); }
const criaturaAntiga = SP.worldCreature, imagemAntiga = SP.creature;
// pose: 0 parado (0 a 3 respiram), 20 a 27 andando, 5 a 14 golpes
SP.worldCreature = (look, dir, frame, mounted, element) => {
  const r = receita(look); if (!r) return criaturaAntiga(look, dir, frame, mounted, element); dir &= 3; const p = poseDe(look, frame), o = pega(chaveDe(look, dir, p), () => monta(r, dir, p), chaveDe(look, dir, 0)); if (!vistos.has(look)) prepara(look, r);
  const g = r.tam === 'grande', dx = 16 - o.ox + (g ? 9 : 4), dy = 16 - o.oy + (g ? 11 : 7); return { img: o.cv, w: o.cv.width, h: o.cv.height, dx, dy, top: dy + o.topo, foot: 24, shadow: 0, lx: g ? -12 : -6 };
};
// retratos e listas: o mesmo desenho, recortado em volta do corpo
const retratos = new Map();
function retrato(look, dir, frame, larg, alt, q) {
  const r = receita(look); if (!r) return null; const p = poseDe(look, frame), k = chaveDe(look, dir & 3, p), o = agora(k, () => monta(r, dir & 3, p)), id = k + larg + o.pronto; let c = retratos.get(id); if (c) return c;
  const W = o.cv.width, H = o.cv.height, d = o.cv.getContext('2d').getImageData(0, 0, W, H).data; let a = W, b = 0, e = H, f = 0; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (d[(y * W + x) * 4 + 3]) { if (x < a) a = x; if (x > b) b = x; if (y < e) e = y; if (y > f) f = y; }
  c = SP.mkCanvas(larg, alt); const g = c.getContext('2d'), s = Math.min(q, Math.floor(Math.min(larg / (b - a + 1), alt / (f - e + 1)) * 2) / 2) || Math.min(larg / (b - a + 1), alt / (f - e + 1)); g.imageSmoothingEnabled = false; const w = Math.round((b - a + 1) * s), h = Math.round((f - e + 1) * s); g.drawImage(o.cv, a, e, b - a + 1, f - e + 1, Math.round((larg - w) / 2), Math.round((alt - h) / 2), w, h); c._q = q; c._look = look;
  if (retratos.size > 400) retratos.clear(); retratos.set(id, c); return c;
}
SP.creature = (look, dir, frame, q, element) => (look.startsWith('p:') ? retrato(look, dir, frame, 120, 130, 3) : SP.monsterSize(look.slice(2)) >= 64 && look.startsWith('m:') ? retrato(look, dir, frame, 64, 64, 1) : retrato(look, dir, frame, 40, 40, 1)) || imagemAntiga(look, dir, frame, q, element);
SP.montado = (h, k, dir) => (h && h._look && RV.MOUNTS[k] ? retrato(h._look.split('@')[0] + (h._look.includes('|') ? '' : '|') + '@' + k, dir, 0, 156, 150, 3) : null);
SP.montaria = (k, dir = 1) => retrato('mt:' + k, dir, 0, 64, 64, 2); SP.montariaIcone = (k) => SP.montaria(k, 2); SP.directionalHeroes = true; SP.breath = () => 0; SP.bossAura = () => null;
document.addEventListener('runavar-art-ready', () => { retratos.clear(); });
// corpo no chão
const mortos = {}; SP.corpse = (look) => {
  const l = look === 'player' ? 'p:guardiao:#6a6a6a,#5a5a5a,#4a4a4a,#3a3a3a' : look, k = 'morto~' + l, r = receita(l); if (!r) return SP.mkCanvas(32, 32); const o = pega(k, () => ({ ...monta(r, 1, 0), morto: r.t === 'hum' ? 1 : 2, tam: 'normal', zoom: Math.min(1, r.zoom || 1), alfa: 255 })); o.cv._ox = 16 - o.ox + 3; o.cv._oy = 16 - o.oy + 5; return (mortos[look] = o.cv);
};
const desenhaAntigo = SP.draw; SP.draw = (g, im, x, y) => (im._ox === undefined ? desenhaAntigo(g, im, x, y) : g.drawImage(im, x + im._ox, y + im._oy));

// ---------------------------------------------------------------- objetos do cenário
const ALTOS = new Set(['tree', 'pine', 'palm', 'deadtree', 'tent', 'barraca']), UMA = new Set(['torch', 'lamp', 'brazier', 'barrel', 'crate', 'chest', 'depot', 'arca', 'table', 'chair', 'banco', 'balcao', 'bed', 'prateleira', 'armeiro', 'anvil', 'tacho', 'poco', 'column', 'tomb', 'altar', 'sign', 'banner', 'dummy', 'tent', 'cova', 'monte', 'alav_azul', 'alav_vermelha', 'alav_verde', 'cerca', 'statue', 'skullpile']);
const objeto = (k, v, q = 0, o) => { const id = 'obj~' + k + v + ':' + q + (o ? JSON.stringify(o) : ''); return pega(id, () => ({ t: 'obj', k, v, q, o, tam: ALTOS.has(k) ? 'alto' : 'objeto', dir: 2 })); };
const poe = (g, o, px, py) => g.drawImage(o.cv, px + 17 - o.ox, py + 18 - o.oy);
if (!SP.peca) SP.peca = {};
for (const k of A.OBJ) { if (k === 'porta' || k === 'cerca' || k === 'veio') continue; SP.peca[k] = (g, px, py, x = 0, y = 0, ms = 0) => { const nat = ALTOS.has(k) && k !== 'tent' && k !== 'barraca', h = SP.hash2(x * 7 + 3, y * 5 + 1); poe(g, objeto(k, UMA.has(k) ? 0 : k === 'barraca' ? ((x >> 1) + y) & 3 : SP.hash2(x, y) & 3, k === 'fountain' ? Math.floor(ms / 180) % 4 : 0), px + (nat ? (h & 7) - 3 : 0), py + (nat ? ((h >> 3) & 3) - 2 : 0)); }; }
SP.peca.cerca = (g, px, py, x, y, ms, ig = () => false) => { let l = ''; for (const [k, a, b] of [['n', 0, -1], ['l', 1, 0], ['s', 0, 1], ['o', -1, 0]]) if (ig(a, b)) l += k; poe(g, objeto('cerca', 0, 0, { lig: l }), px, py); };
SP.peca.door = (g, px, py, x, y, ms, ig, m) => { const par = (a, b) => m && m.inb(x + a, y + b) && RV.OBJECTS[m.o(x + a, y + b)], e = par(-1, 0), d = par(1, 0), n = par(0, -1), vert = !((e && e.w) || (d && d.w)) && n && n.w, w = (e && e.w && e) || (d && d.w && d) || n, c = w && w.c ? w.c[0] : 'madeira'; poe(g, objeto('porta', 0, 0, { c, vert: vert ? 1 : 0 }), px, py); };
SP.veioMinerio = (g, px, py, x, y) => poe(g, objeto('veio', SP.hash2(x, y) % 6), px, py);
// onde a chama aparece em cada luz (no alto do objeto, que fica para cima e para a esquerda)
SP.chamaPos = (k) => (k === 'torch' ? [0, -6] : [4, -1]);
const retrObj = {}, objAntigo = SP.obj, desvAntigo = SP.objOffset;
SP.obj = function (k, ...r) { if (!SP.peca[k] || k === 'door') return objAntigo.call(this, k, ...r); if (!retrObj[k]) { const c = SP.mkCanvas(64, 64); SP.peca[k](c.getContext('2d'), 24, 26, 1, 1, 0, () => false); if (feitos.size) retrObj[k] = c; } return retrObj[k]; };
SP.objOffset = (k) => (SP.peca[k] && k !== 'door' ? [-24, -26] : desvAntigo(k));

// ---------------------------------------------------------------- pisos: um desenho contínuo de 6x6 casas por tipo, com nuvens de tom e poucos detalhes
const N = 6, S = N * T, pisos = {}, cortes = {}, per = (x, y, n, s) => { const f = n / S, X = x * f, Y = y * f, a = Math.floor(X), b = Math.floor(Y), u = X - a, v = Y - b, p = u * u * (3 - 2 * u), q = v * v * (3 - 2 * v), m = (i, j) => h2((((a + i) % n) + n) % n, (((b + j) % n) + n) % n, s); return (m(0, 0) * (1 - p) + m(1, 0) * p) * (1 - q) + (m(0, 1) * (1 - p) + m(1, 1) * p) * q; };
const TOM = { stone: ['#55565a', '#74757a', '#8e8f94', '#a6a7ab'], marble: ['#96928a', '#b4b0a6', '#cac6bc', '#dedad0'], darkstone: ['#24222a', '#35323c', '#454250', '#575364'], sandstone: ['#87683e', '#a88454', '#c09a66', '#d6b582'], void: ['#150e1e', '#22172e', '#30213f', '#45305a'], crystal: ['#2a2450', '#3c3470', '#50468c', '#6e62b4'], grass: ['#264a1c', '#356526', '#427830', '#54903c'], jungle: ['#183c1a', '#225024', '#2c622c', '#3c7a38'], dirt: ['#4a3420', '#644a2e', '#7a5c3a', '#91704a'], sand: ['#a68a58', '#bfa26c', '#d0b57e', '#e2cb98'], snow: ['#b4c4d4', '#d0dce8', '#e4ecf4', '#f8fbfd'], ice: ['#6a9cc0', '#8cbcdc', '#a8d2ea', '#cceafa'], swamp: ['#2c361a', '#3c4824', '#4a582c', '#5c6c38'], cave: ['#2a2522', '#3a332e', '#48403a', '#5a5048'], ash: ['#262322', '#353130', '#423d3b', '#544e4a'], mud: ['#34271a', '#483624', '#5a452e', '#6e573c'], moon: ['#1e3442', '#2b4757', '#37576a', '#4a7086'] };
const LAJE = new Set(['stone', 'marble', 'darkstone', 'sandstone', 'void', 'crystal']);
function piso(k) {
  if (pisos[k]) return pisos[k]; const p = TOM[k].map(cor), s = hash(k) % 900, d = new Uint8ClampedArray(S * S * 4), t = new Float32Array(S * S), laje = LAJE.has(k);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { let v = per(x, y, 7, s) * 0.42 + per(x, y, 19, s + 1) * 0.33 + per(x, y, 60, s + 2) * 0.25; v = 0.5 + (v - 0.5) * (laje ? 1.35 : 1.5); if (laje) { const a = x % T, b = y % T; v += (h2(x >> 5, y >> 5, s) - 0.5) * 0.14; if (!a || !b) v = 0.04; else if (a === 1 || b === 1) v += 0.24; else if (a === 31 || b === 31) v -= 0.22; } t[y * S + x] = v; }
  const por = (x, y, v) => { t[(((y % S) + S) % S) * S + (((x % S) + S) % S)] = v; }, mexe = (x, y, v) => { const i = (((y % S) + S) % S) * S + (((x % S) + S) % S); t[i] += v; }, r = RV.rng(s + 77), n = (q) => Math.floor(r() * q);
  if (laje) for (let i = 0; i < 9; i++) { let x = n(S), y = n(S), a = r() * 6.3; for (let j = 0; j < 7 + r() * 9; j++) { mexe(Math.round(x), Math.round(y), -0.34); a += (r() - 0.5) * 1.3; x += Math.cos(a); y += Math.sin(a); } }
  else if (['grass', 'jungle', 'swamp', 'moon'].includes(k)) for (let i = 0; i < 520; i++) { const x = n(S), y = n(S), h = 2 + n(3), q = r() < 0.5 ? 1 : 0; for (let j = 0; j < h; j++) { mexe(x - (j * q), y - j, j === h - 1 ? 0.3 : 0.14); mexe(x - (j * q) + 1, y - j, -0.2); } }
  else if (k === 'sand' || k === 'snow') for (let i = 0; i < 46; i++) { const x = n(S), y = n(S), w = 7 + n(12); for (let j = 0; j < w; j++) { const o = Math.round(Math.sin((j / w) * 3.1) * -2); mexe(x + j, y + o, 0.2); mexe(x + j, y + o + 1, -0.24); } }
  else if (k === 'ice') for (let i = 0; i < 26; i++) { let x = n(S), y = n(S); for (let j = 0; j < 12 + n(12); j++) { mexe(x + j, y - j, 0.3); if (j & 1) mexe(x + j + 1, y - j, 0.16); } }
  if (['dirt', 'cave', 'ash', 'mud', 'sand', 'swamp'].includes(k)) for (let i = 0; i < (k === 'sand' ? 26 : 90); i++) { const x = n(S), y = n(S), q = r() < 0.3 ? 2 : 1; for (let b = -q; b <= q; b++) for (let a = -q; a <= q; a++) if (a * a + b * b <= q * q + 0.5) por(x + a, y + b, a + b < 0 ? 0.98 : a + b > q * 0.6 ? 0.28 : 0.72); for (let a = -q + 1; a <= q + 1; a++) mexe(x + a, y + q + 1, -0.34); }
  const grao = laje ? 0.15 : k === 'snow' || k === 'ice' ? 0.09 : 0.2; // grão de pixel: o chão deixa de parecer borrado
  for (let i = 0; i < t.length; i++) { const X = i % S, Y = (i / S) | 0; t[i] += (h2(X, Y, s) - 0.5) * grao + (h2(X >> 1, Y >> 1, s + 1) - 0.5) * grao * 0.8; const v = lim(Math.round(lim(t[i], 0, 1) * 12) / 12, 0, 1) * 3, a = Math.min(2, Math.floor(v)), f = v - a; for (let j = 0; j < 3; j++) d[i * 4 + j] = p[a][j] + (p[a + 1][j] - p[a][j]) * f; d[i * 4 + 3] = 255; }
  return (pisos[k] = d);
}
const faz = (w, h, d) => { const c = SP.mkCanvas(w, h), g = c.getContext('2d'), m = g.createImageData(w, h); m.data.set(d); g.putImageData(m, 0, 0); c._q = 1; return c; }, mod = (v) => ((v % N) + N) % N;
const ponto = (D, tx, ty, x, y) => ((mod(ty) * T + y) * S + mod(tx) * T + x) * 4, kDe = (gi) => { const g = RV.GROUNDS[gi]; return g && TOM[g.k] ? g.k : ''; };
const chaoAntigo = SP.ground, bordaAntiga = SP.border, cantoAntigo = SP.corner;
SP.ground = (gi, x, y, t) => { const k = kDe(gi); if (!k) return chaoAntigo(gi, x, y, t); const id = k + mod(x) + mod(y); if (cortes[id]) return cortes[id]; const D = piso(k), d = new Uint8ClampedArray(T * T * 4); for (let b = 0; b < T; b++) { const i = ponto(D, x, y, 0, b); d.set(D.subarray(i, i + T * 4), b * T * 4); } return (cortes[id] = faz(T, T, d)); };
function recorte(k, tx, ty, teste) { const D = piso(k), d = new Uint8ClampedArray(T * T * 4); for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) { const m = teste(x + 0.5, y + 0.5); if (!(m > 0)) continue; const i = (y * T + x) * 4, j = ponto(D, tx, ty, x, y); if (m > 0.7) { const f = m > 1.8 ? 1 : 0.66; d[i] = D[j] * f; d[i + 1] = D[j + 1] * f; d[i + 2] = D[j + 2] * f; d[i + 3] = 255; } else d[i + 3] = 80; } return faz(T, T, d); }
SP.border = (gi, side, tx = 0, ty = 0) => { const k = kDe(gi); if (!k || !SP.edgeMask) return bordaAntiga(gi, side, tx, ty); const v = SP.groundVariant(tx, ty), id = 'b' + gi + side + v + mod(tx) + mod(ty); if (cortes[id]) return cortes[id]; const dep = SP.edgeMask(gi * 31 + v * 97 + side.charCodeAt(0)); return (cortes[id] = recorte(k, tx, ty, (x, y) => { const [i, dd] = side === 'n' ? [x, y] : side === 's' ? [x, 32 - y] : side === 'w' ? [y, x] : [y, 32 - x]; return dep(i) - dd + 0.5; })); };
SP.corner = (gi, c, inner, tx = 0, ty = 0) => { const k = kDe(gi); if (!k || !SP.edgeMask) return cantoAntigo(gi, c, inner, tx, ty); const v = SP.groundVariant(tx, ty), id = 'c' + gi + c + inner + v + mod(tx) + mod(ty); if (cortes[id]) return cortes[id]; const cx = c[1] === 'w' ? 0 : 32, cy = c[0] === 'n' ? 0 : 32, R = (inner ? 9.5 : 5.2) + ((v % 3) - 1) * 0.4; return (cortes[id] = recorte(k, tx, ty, (x, y) => { const a = Math.abs(x - cx), b = Math.abs(y - cy); if (!inner) return R - Math.hypot(a, b) + 0.5; if (a >= R || b >= R) return 0; return Math.hypot(a - R, b - R) - R + 0.5; })); };

// ---------------------------------------------------------------- paredes: blocos com alto, frente e lateral; o alto fica 12 pontos acima e à esquerda
const A2 = 12, LADO = T + A2, BLOCO = { w_stone: ['#26262b', '#4a4b52', '#70727a', '#989aa2', '#c2c4ca'], w_wood: ['#24140c', '#4a2c18', '#744a2a', '#9c6c3e', '#c4945a'], w_brick: ['#2c100c', '#5c261c', '#8c4230', '#b05c44', '#d08466'], w_sand: ['#463216', '#7a5a30', '#a88350', '#caa670', '#ecd09a'], w_ruin: ['#202022', '#3e3e3e', '#62625e', '#86867e', '#b0b0a4'], w_cave: ['#14100d', '#2a221c', '#463a30', '#665646', '#8e7c66'], w_obsidian: ['#08070c', '#17131e', '#2a2434', '#443a54', '#6c5e84'], w_ice: ['#1c3c64', '#3c6c9c', '#6a9cca', '#a0cce8', '#e4f6ff'], w_crystal: ['#170f34', '#30245e', '#503e92', '#7c66c4', '#b8a4f4'], w_jungle: ['#0b200c', '#1c3c1a', '#305a28', '#4c7c3a', '#7aa85a'], w_hedge: ['#0c200a', '#1c3e16', '#2e6024', '#468434', '#72ac50'] };
const RAMP = Object.fromEntries(Object.entries(BLOCO).map(([k, v]) => [k, v.map(cor)])), FEITA = new Set(['w_stone', 'w_wood', 'w_brick', 'w_sand', 'w_ruin']), paredes = new Map(), LUZ = ['#7a3c0c', '#d88a24', '#ffc850', '#ffe898', '#fffbe0'].map(cor), VERDE = ['#14280e', '#26461a', '#3c6a28', '#5a9038', '#86ba5c'].map(cor), TORA = BLOCO.w_wood.map(cor), PEDRA = BLOCO.w_stone.map(cor);
const tijolo = (a, b, w, h, s) => { const j = Math.floor(b / h), q = a + (j & 1 ? w / 2 : 0), i = Math.floor(q / w), f = q - i * w, g = b - j * h; return f < 1 || g < 1 ? -1.5 : (h2(i, j, s) - 0.5) * 0.9 + (g < 2 || f < 2 ? 0.45 : g >= h - 1 ? -0.35 : 0); };
SP.parede = (g, k, px, py, x, y, viz, fachada) => {
  const R = RAMP[k]; if (!R) return false; const v = (a, b) => !!viz(a, b), sul = !v(0, 1), lst = !v(1, 0), nor = !v(0, -1), oes = !v(-1, 0), no = !v(-1, -1), X = mod(x), Y = mod(y), feita = FEITA.has(k), jan = fachada && feita && sul && v(-1, 0) && v(1, 0) ? Math.floor(h2(x, y, 21) * 3) : 0, id = k + [sul, lst, nor, oes, no].map(Number).join('') + jan + X + Y; let c = paredes.get(id);
  if (!c) {
    const d = new Uint8ClampedArray(LADO * LADO * 4), wx = X * T, wy = Y * T, rug = (a, b, s) => (feita ? 0 : (per(a, b, 11, s) - 0.5) * 2.2 + (per(a, b, 34, s + 1) - 0.5) * 1.3 + (Math.abs(per(a + 9, b, 15, s + 2) - 0.5) < 0.035 ? -0.9 : 0)), des = feita ? () => 0 : (q, s) => Math.round(per(q, s * 9, 40, 5) * 4);
    for (let b = -A2; b < T; b++) for (let a = -A2; a < T; a++) { let t = null, P = R; const ta = a + A2, tb = b + A2, W = wx + ta, H = wy + tb;
      if (ta < T && tb < T) { const dn = tb - des(W, 1), dw = ta - des(H, 2), dl = T - 1 - ta, ds = T - 1 - tb; if ((nor && dn < 0) || (oes && dw < 0)) continue;
        if (k === 'w_wood') t = 2.5 + ((((H % 8) + 8) % 8) === 0 ? -1.6 : (((H % 8) + 8) % 8) === 1 ? 0.5 : 0) + (per(W, H * 5, 40, 3) - 0.5) * 1.4; else if (k === 'w_sand') t = 2.8 + (per(W, H, 30, 4) - 0.5) * 1.3; else if (feita) { t = 2.5 + tijolo(W, H, 16, 16, 3) + (per(W, H, 50, 2) - 0.5) * 0.9; if (k === 'w_brick') P = PEDRA; if (k === 'w_ruin' && per(W, H, 16, 8) > 0.63) { P = VERDE; t = 1.3 + per(W, H, 7, 3) * 1.7; } } else t = 1.5 + rug(W, H, 11);
        if (nor && dn < 3) t += dn === 0 ? 1.3 : 0.5; if (oes && dw < 3) t += dw === 0 ? 1.3 : 0.5; if (sul && ds < 2) t += ds === 0 ? -1.6 : 0.9; else if (lst && dl < 2) t += dl === 0 ? -1.6 : 0.5; if ((nor && dn === 0) || (oes && dw === 0)) t = -1; }
      else { const ps = b >= T - A2 ? 2 * (T - 1 - b) : -1, as = a + ps / 2, pl = a >= T - A2 ? 2 * (T - 1 - a) : -1, bl = b + pl / 2; const frente = ps >= 0 && as >= 0 && as < T && as >= 0 && (T - 1 - b) <= (T - 1 - a) + 0.01; const z = frente ? ps : pl, u = frente ? as : bl; if (!(z >= 0 && u >= 0 && u < T)) continue; if (frente ? !sul : !lst) continue; const q = frente ? wx + u : wy + u + 500, base = frente ? 2 : 1.1, al = 24 - z;
        if (!feita) t = base + 0.1 + rug(q * 1.3, al * 3 + 40, 15) * 0.9 - al * 0.03; else if (k === 'w_wood') { const e = ((q % 6) + 6) % 6; t = base + 0.3 + (e < 1 ? -1.5 : e < 2 ? 0.4 : 0) + (per(q * 4, al * 2, 30, 6) - 0.5); } else if (k === 'w_sand') t = base + 0.5 + (per(q, al * 3, 40, 7) - 0.5) * 1.2; else { t = base + 0.3 + tijolo(q, al, k === 'w_brick' ? 8 : 12, k === 'w_brick' ? 5 : 8, 9); if (k === 'w_ruin' && per(q, al, 24, 12) > 0.6) { P = VERDE; t = base; } }
        if (feita && z > 21) { P = k === 'w_stone' || k === 'w_ruin' ? PEDRA : TORA; t = base + 0.9; } if (z < 2) t -= 0.9;
        if (jan && frente && u > 10 && u < 22 && z > 4 && z < 18) { const m = u < 12 || u > 20 || z < 7 || z > 15; P = m ? TORA : jan === 1 ? LUZ : RAMP.w_ice; t = m ? 2.8 : Math.abs(u - 16) < 0.8 ? 0.4 : 3; } }
      { const topo = ta < T && tb < T, q = topo ? W : b - a + 900; t += (h2(W, H, 31) - 0.5) * 0.75 + (topo ? (h2(W >> 1, H >> 1, 32) - 0.5) * 0.7 : (h2(q >> 1, (a + b) >> 3, X * 7 + Y + 33) - 0.5) * 0.9); } t = lim(Math.round(t * 3) / 3, 0, 4); const e = Math.min(3, Math.floor(t)), f = t - e, i = ((b + A2) * LADO + a + A2) * 4; for (let j = 0; j < 3; j++) d[i + j] = P[e][j] + (P[e + 1][j] - P[e][j]) * f; d[i + 3] = 255; }
    // contorno escuro em volta da parte livre
    const C = faz(LADO, LADO, d), o = C.getContext('2d'); o.fillStyle = 'rgba(10,7,8,0.85)'; if (sul) o.fillRect(A2, LADO - 1, T, 1); if (lst) o.fillRect(LADO - 1, A2, 1, T); if (paredes.size > 1800) paredes.clear(); paredes.set(id, (c = C));
  }
  g.drawImage(c, px - A2, py - A2); return true;
};
SP.telhadoDesvio = -A2; SP.rochaTopo = null;

// ---------------------------------------------------------------- magias e projéteis
const QN = 9, MS = 78; SP.efeitoMs = QN * MS; const temFx = new Set(A.FX), temTiro = new Set(A.TIRO);
// cada casa usa uma de três viradas do mesmo desenho, com um pequeno atraso: área grande não vira grade
const FIXO = new Set(['death', 'estrela', 'flechas', 'heal', 'mana', 'teleport', 'block', 'levelup']), fxSpec = (t, i, v) => ({ t: 'fx', k: t, i, tam: 'fx', dir: 2, ...(v ? { ang: v * 2.1 } : {}) }), fx = (t, i, v) => pega('fx~' + t + i + ':' + v, () => fxSpec(t, i, v));
SP.desenhaEfeito = (g, t, ms, x, y, a = 0, b = 0) => { if (!temFx.has(t)) return false; const h = a || b ? SP.hash2(a, b) : 0, o = fx(t, lim(Math.floor((ms - (h >> 4 & 3) * 26) / MS), 0, QN - 1), FIXO.has(t) ? 0 : h % 3); g.drawImage(o.cv, x + 17 - o.ox, y + 19 - o.oy); return true; };
SP.aqueceEfeitos = () => { for (const t of ['blood', 'hit', 'puff', 'block', 'heal', 'fire', 'energy', 'ice', 'corte', 'terra', 'holy', 'poison', 'death', 'brasa', 'teleport', 'mana']) for (let i = 0; i < QN; i++) for (let v = 0; v < (FIXO.has(t) ? 1 : 3); v++) pede('fx~' + t + i + ':' + v, fxSpec(t, i, v), 0); };
SP.desenhaProjetil = (g, p, now, px) => { if (!temTiro.has(p.t)) return false; const q = Math.floor(now / 60) % 3, dx = p.x1 - p.x0, dy = p.y1 - p.y0, r = ((Math.round((Math.atan2(-dx, dy) / Math.PI) * 8) % 16) + 16) % 16, o = pega('tiro~' + p.t + q + ':' + r, () => ({ t: 'tiro', k: p.t, i: q, ang: (r / 8) * Math.PI, tam: 'normal' })), t = (now - p.s) / p.d, [x, y] = px(p.x0 + dx * t, p.y0 + dy * t); g.drawImage(o.cv, Math.round(x) - o.ox - 2, Math.round(y) - o.oy); return true; };
SP._obl = { receita, pega, feitos, fila, A, pedidos };
})();
