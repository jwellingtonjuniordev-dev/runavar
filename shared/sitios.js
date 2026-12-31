// RUNAVAR — lugares nas regiões abertas (2.6): rios com ponte, muralhas antigas, ruínas, casas com interior e acampamentos
// Roda depois de o mapa ficar pronto, com sorteio próprio: saídas, moradores, baús, segredos e criaturas não mudam de lugar.
// Cada lugar é desfeito se tirar o caminho de qualquer casa que antes se alcançava a pé.
(function () {
const RV = (globalThis.RV = globalThis.RV || {});
const hash = (s) => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0; return h; };
const G = () => RV.G, O = () => RV.O, V4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];
// aparência por tipo de chão: parede da ruína, parede e piso da casa, entulho, enfeite
const TEMA = {
  grass: { ruina: 'w_ruin', casa: 'w_wood', piso: 'wood', chao: 'stone', solto: ['rock', 'tuft', 'flowers'] },
  swamp: { ruina: 'w_ruin', casa: 'w_wood', piso: 'wood', chao: 'stone', solto: ['mushroom', 'reed', 'bones'] },
  sand: { ruina: 'w_sand', casa: 'w_sand', piso: 'sandstone', chao: 'sandstone', solto: ['rock', 'bones', 'tuft'] },
  snow: { ruina: 'w_ruin', casa: 'w_wood', piso: 'wood', chao: 'stone', solto: ['rock', 'bones'] },
  jungle: { ruina: 'w_jungle', casa: 'w_wood', piso: 'wood', chao: 'stone', solto: ['mushroom', 'tuft', 'flowers'] },
  ash: { ruina: 'w_obsidian', casa: 'w_stone', piso: 'darkstone', chao: 'darkstone', solto: ['bones', 'rock'] },
  moon: { ruina: 'w_ruin', casa: 'w_stone', piso: 'stone', chao: 'marble', solto: ['moonflower', 'mushroom', 'rock'] },
};
RV.SITIOS = { rio: 'Rio', muralha: 'Muralha do Velho Reino', capela: 'Capela Esquecida', casa: 'Cabana da estrada', torre: 'Posto de guarda', campo: 'Acampamento de caçadores' };

function alcance(m) {
  const D = new Uint8Array(m.w * m.h), f = [m.i(...m.temple)]; D[f[0]] = 1;
  while (f.length) { const j = f.pop(), x = j % m.w, y = (j / m.w) | 0; for (const [a, b] of V4) { const k = m.i(x + a, y + b); if (m.walkable(x + a, y + b) && !D[k]) { D[k] = 1; f.push(k); } } } return D;
}
function semeia(m) {
  const def = m.def, t = TEMA[def.base]; if (!t) return; const r = RV.rng(hash(m.id + ':sitios')), ri = (a, b) => a + Math.floor(r() * (b - a + 1)), g = G(), o = O(); m.sitios = [];
  // casas que ninguém pode tapar: nascimento e centro dos grupos de criaturas
  const vivo = new Uint8Array(m.w * m.h); for (const s of m.spawns) vivo[m.i(s.x, s.y)] = 1; for (const [x, y] of m.spots || []) for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) if (m.inb(x + a, y + b)) vivo[m.i(x + a, y + b)] = 1;
  const pontos = [[m.temple, 6], ...m.exits.map((e) => [[e.x, e.y], 5]), ...(m.npcs || []).map((n) => [[n.x, n.y], 5]), ...(m.chests || []).map((c) => [[c.x, c.y], 3])]; if (m.segredo) pontos.push([[m.segredo.x, m.segredo.y], 8]);
  const usa = []; // retângulos já ocupados
  const casaOk = (x, y, agua) => { if (x < 7 || y < 7 || x >= m.w - 7 || y >= m.h - 7) return false; const i = m.i(x, y), ob = RV.OBJECTS[m.obj[i]]; if ((m.flags[i] & 5) || (ob && (ob.w || ob.exit || ob.use || (ob.light && ob.b && !ob.nat) || ob.k === 'door'))) return false; if (!agua && RV.GROUNDS[m.ground[i]].block) return false; return pontos.every(([[a, b], d]) => Math.max(Math.abs(a - x), Math.abs(b - y)) > d); };
  const livre = (x0, y0, w, h) => { if (usa.some((q) => x0 <= q[2] + 3 && x0 + w >= q[0] - 3 && y0 <= q[3] + 3 && y0 + h >= q[1] - 3)) return false; for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) if (!casaOk(x, y)) return false; return true; };
  let antes = alcance(m);
  // desenha com volta atrás
  const tenta = (tipo, faz, ilha) => {
    const og = m.ground.slice(), oo = m.obj.slice(), of = m.flags.slice(), nb = (m.buildings || []).length, sg = { ...m.signs }; const desfaz = () => { m.ground.set(og); m.obj.set(oo); m.flags.set(of); if (m.buildings) m.buildings.length = nb; m.signs = sg; return false; };
    const ret = faz(); if (!ret) return desfaz(); const agora = alcance(m), soltas = []; for (let i = 0; i < antes.length; i++) if (antes[i] && !agora[i]) { if (vivo[i]) return desfaz(); if (m.walkable(i % m.w, (i / m.w) | 0)) soltas.push(i); }
    if (soltas.length) { if (!ilha || soltas.length > 14) return desfaz(); for (const i of soltas) { m.ground[i] = ilha; m.obj[i] = 0; } }
    antes = agora; usa.push(ret); m.sitios.push({ tipo, x0: ret[0], y0: ret[1], x1: ret[2], y1: ret[3] }); return true;
  };
  const poe = (x, y, k) => { const i = m.i(x, y), od = RV.OBJECTS[o[k]]; if (od.b && vivo[i]) return false; m.obj[i] = o[k]; return true; };
  const limpa = (x0, y0, x1, y1) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const od = RV.OBJECTS[m.o(x, y)]; if (od && od.b) m.setO(x, y, 0); } };
  const placa = (x, y, tipo) => { if (m.walkable(x, y) && !m.o(x, y) && !vivo[m.i(x, y)] && !m.exitAt(x, y)) { m.setO(x, y, o.sign); m.signs[x + ',' + y] = RV.SITIOS[tipo]; } };
  const entulho = (x, y, ch) => { if (!m.o(x, y) && r() < ch) poe(x, y, t.solto[ri(0, t.solto.length - 1)]); };

  const F = {
    // casa ou posto com telhado e móveis; só entra pela porta
    casa: (tipo) => { const torre = tipo === 'torre', w = torre ? 7 : ri(7, 9), h = torre ? 7 : ri(6, 7), x = ri(8, m.w - w - 9), y = ri(8, m.h - h - 10); if (!livre(x - 1, y - 1, w + 2, h + 3)) return false; for (let b = 0; b < h; b++) for (let a = 0; a < w; a++) if (vivo[m.i(x + a, y + b)]) return false;
      return tenta(tipo, () => { limpa(x - 1, y - 1, x + w, y + h + 1); RV.predio(m, x, y, w, h, torre ? 'w_stone' : t.casa, torre ? 'stone' : t.piso, 's'); const L = x + 1, D = x + w - 2, C = y + 1, B = y + h - 2, mx = x + (w >> 1), my = y + (h >> 1);
        if (torre) { poe(L, C, 'bed'); poe(D, C, 'bed'); poe(mx, C, 'banner'); poe(L, B, 'barrel'); poe(D, B, 'crate'); poe(mx, my, 'table'); poe(mx - 1, my, 'chair'); poe(D, my, 'torch'); }
        else { poe(L, C, 'bed'); poe(L + 1, C, 'bookshelf'); poe(D, C, 'torch'); if (w > 7) poe(D - 1, C, 'crate'); poe(mx, my, 'rug'); poe(D, my, 'table'); poe(D - 1, my, 'chair'); poe(L, B, r() < 0.5 ? 'plant' : 'barrel'); if (r() < 0.6) poe(D, B, 'barrel'); }
        m.setG(mx, y + h, g[t.chao]); m.setG(mx, y + h + 1, g[t.chao]); if (r() < 0.7) poe(x - 1, y + h - 1, 'barrel'); placa(mx + 1, y + h, tipo); return [x, y, x + w - 1, y + h]; }); },
    // capela sem teto: paredes quebradas, duas fileiras de colunas, estátua e braseiros
    capela: () => { const w = ri(9, 11) | 1, h = ri(9, 12), x = ri(8, m.w - w - 9), y = ri(8, m.h - h - 9); if (!livre(x, y, w, h)) return false;
      return tenta('capela', () => { limpa(x, y, x + w - 1, y + h - 1); const mx = x + (w >> 1);
        for (let b = 0; b < h; b++) for (let a = 0; a < w; a++) { const X = x + a, Y = y + b, borda = !a || !b || a === w - 1 || b === h - 1, canto = (!a || a === w - 1) && (!b || b === h - 1); if (!borda) m.setO(X, Y, 0); if (borda || r() < 0.86) m.setG(X, Y, g[!borda && t.chao === 'stone' ? 'marble' : t.chao]); if (borda && Math.abs(X - mx) > 1 | b !== h - 1 && (canto || r() < 0.74)) poe(X, Y, t.ruina); }
        for (let b = 3; b < h - 2; b += 2) for (const X of [x + 2, x + w - 3]) if (r() < 0.8) poe(X, y + b, 'column'); poe(mx, y + 2, 'statue'); poe(mx - 2, y + 1, 'brazier'); poe(mx + 2, y + 1, 'brazier');
        for (let b = 1; b < h - 1; b++) for (let a = 1; a < w - 1; a++) entulho(x + a, y + b, 0.09); placa(mx + 2, y + h, 'capela'); return [x, y, x + w - 1, y + h - 1]; }); },
    // trecho de muralha com portão, torreões nas pontas e brechas
    muralha: () => { const v = r() < 0.5, n = ri(17, 25), w = v ? 5 : n, h = v ? n : 5, x = ri(8, m.w - w - 9), y = ri(8, m.h - h - 9); if (x < 8 || y < 8 || !livre(x, y, w, h)) return false;
      return tenta('muralha', () => { const meio = n >> 1, P = (a, b) => (v ? [x + b, y + a] : [x + a, y + b]);
        for (let a = 0; a < n; a++) { const d = Math.abs(a - meio); for (const b of [1, 2, 3]) { const [X, Y] = P(a, b), od = RV.OBJECTS[m.o(X, Y)]; if (od && od.b) m.setO(X, Y, 0); if (d <= 1 || b === 2) m.setG(X, Y, g[t.chao]); }
          if (d > 1) { const [X, Y] = P(a, 2); if (d === 2 || r() < 0.86) poe(X, Y, t.ruina); else entulho(X, Y, 0.7); } }
        for (const a of [0, n - 1]) for (const b of [1, 3]) { const [X, Y] = P(a, b); m.setG(X, Y, g[t.chao]); poe(X, Y, t.ruina); const [X2, Y2] = P(a ? a - 1 : 1, b); poe(X2, Y2, t.ruina); }
        for (const s of [-2, 2]) for (const b of [1, 3]) { const [X, Y] = P(meio + s, b); poe(X, Y, b === 1 ? 'torch' : 'banner'); } { const [X, Y] = P(meio + 3, 3); placa(X, Y, 'muralha'); } for (let a = 1; a < n - 1; a++) for (const b of [1, 3]) entulho(...P(a, b), 0.12); return [x, y, x + w - 1, y + h - 1]; }); },
    campo: () => { const x = ri(8, m.w - 16), y = ri(8, m.h - 15); if (!livre(x, y, 8, 6)) return false;
      return tenta('campo', () => { limpa(x + 1, y + 1, x + 6, y + 4); poe(x + 1, y + 2, 'tent'); poe(x + 6, y + 2, 'tent'); poe(x + 4, y + 3, 'brazier'); poe(x + 3, y + 4, 'crate'); poe(x + 5, y + 5, 'barrel'); for (let b = 1; b < 6; b++) for (let a = 1; a < 7; a++) entulho(x + a, y + b, 0.08); placa(x + 2, y + 5, 'campo'); return [x, y, x + 7, y + 5]; }); },
    // rio sinuoso que sai de um lago (ou nasce num), com pontes
    rio: () => { const fluido = def.lava ? g.lava : g.water, n = ri(22, 40); let A = null; for (let k = 0; k < 60 && !A; k++) { const x = ri(9, m.w - 10), y = ri(9, m.h - 10); if (casaOk(x, y, 1) && (k > 45 || m.g(x, y) === fluido)) A = [x, y]; } if (!A) return false;
      const ang = r() * 6.283, h = Math.abs(Math.cos(ang)) > Math.abs(Math.sin(ang)), curva = 0.35 + r() * 0.5, fase = r() * 6, linha = []; for (let k = 0, x = A[0], y = A[1]; k < n; k++) { const s = ang + Math.sin(k / 5 + fase) * curva; x += Math.cos(s); y += Math.sin(s); linha.push([Math.round(x), Math.round(y)]); }
      const faixa = new Set(), larg = (k) => (k < 3 || k > n - 4 ? 1 : 1 + (Math.sin(k / 3 + fase) > 0.2 ? 1 : 0)); linha.forEach(([x, y], k) => { for (let b = 0; b <= larg(k); b++) for (let a = 0; a <= larg(k); a++) faixa.add(m.w * (y + b) + x + a); }); const [fx, fy] = linha[n - 1]; for (let b = -2; b <= 3; b++) for (let a = -2; a <= 3; a++) if (Math.hypot(a - 0.5, b - 0.5) < 2.9) faixa.add(m.w * (fy + b) + fx + a);
      let x0 = 1e9, y0 = 1e9, x1 = 0, y1 = 0; for (const i of faixa) { const x = i % m.w, y = (i / m.w) | 0; if (!casaOk(x, y, 1) || vivo[i] || usa.some((q) => x >= q[0] - 2 && x <= q[2] + 2 && y >= q[1] - 2 && y <= q[3] + 2)) return false; x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
      return tenta('rio', () => { const novo = new Set(); for (const i of faixa) if (!RV.GROUNDS[m.ground[i]].block) { novo.add(i); m.ground[i] = fluido; m.obj[i] = 0; } if (novo.size < 30) return null; let pontes = 0; const piso = def.lava ? g.darkstone : g.wood;
        for (const f of [0.3, 0.68]) { const [cx, cy] = linha[Math.floor(n * f)], e = h ? [0, 1] : [1, 0], l = h ? [1, 0] : [0, 1], casas = []; let ok = true; // atravessa o rio; duas casas de largura
          for (const q of [0, 1]) for (const s of [-1, 1]) { let k = s < 0 ? -1 : 0, passos = 0; for (; passos < 7; passos++, k += s) { const X = cx + l[0] * q + e[0] * k, Y = cy + l[1] * q + e[1] * k; if (!RV.GROUNDS[m.g(X, Y)].block) { const od = RV.OBJECTS[m.o(X, Y)]; if (od && od.b) { if (od.nat) m.setO(X, Y, 0); else ok = false; } break; } casas.push([X, Y]); } if (passos >= 7) ok = false; }
          if (!ok || casas.length < 4) continue; for (const [X, Y] of casas) { m.setG(X, Y, piso); m.setO(X, Y, 0); } for (const q of [-1, 2]) for (const [X, Y] of casas) { const a = h ? cx + q : X, b = h ? Y : cy + q; if (RV.GROUNDS[m.g(a, b)].block && !m.o(a, b)) m.setO(a, b, o.corrimao); } pontes++; }
        return pontes ? [x0, y0, x1, y1] : null; }, fluido); },
  };
  const area = (m.w * m.h) / 5000, pede = [['rio', def.water === 0 && !def.lava || def.coast === 'all' ? 0 : area * 1.1, 260], ['muralha', area * 0.8, 160], ['capela', area * (def.ruins ? 0.6 : 1), 160], ['torre', area * 0.5, 160], ['casa', area * (def.coast === 'all' ? 0.5 : 1), 200], ['campo', area * 0.8, 160]];
  const luz = () => { m.lights = []; for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) { const od = RV.OBJECTS[m.o(x, y)]; if (od && od.light) m.lights.push([x, y, od.light, od.lc]); if (RV.GROUNDS[m.g(x, y)].k === 'lava' && (x + y) % 3 === 0) m.lights.push([x, y, 2, '#ff6020']); } };
  for (const [k, q, v] of pede) { const alvo = Math.max(q > 0 ? 1 : 0, Math.round(q)); for (let feito = 0, c = 0; feito < alvo && c < v; c++) if ((k === 'casa' || k === 'torre' ? F.casa(k) : F[k]())) feito++; }
  luz();
}
RV.alcanceDe = alcance; const gera = RV.generateMap; RV.generateMap = function (idx) { const m = gera(idx); if (RV.comSitios !== false && m.def.kind === 'outdoor' && !m.def.sobre && !m.def.evento && !m.def.segredo) semeia(m); return m; };
})();
