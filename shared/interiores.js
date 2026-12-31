// RUNAVAR — cidades e masmorras mais ricas (2.8): templo, depósito, lojas e casas mobiliados, feira, poços e jardins; salas com tema
// Como em sitios.js: roda com o mapa pronto e sorteio próprio, e cada mudança é desfeita se prender alguém ou alguma coisa.
(function () {
const RV = (globalThis.RV = globalThis.RV || {});
const hash = (s) => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0; return h; };
function oficina(m, sal) {
  const r = RV.rng(hash(m.id + sal)), g = RV.G, o = RV.O, ri = (a, b) => a + Math.floor(r() * (b - a + 1)), um = (l) => l[Math.floor(r() * l.length)];
  const vivo = new Uint8Array(m.w * m.h), marca = (x, y, d) => { for (let b = -d; b <= d; b++) for (let a = -d; a <= d; a++) if (m.inb(x + a, y + b)) vivo[m.i(x + a, y + b)] = 1; };
  for (const s of m.spawns) marca(s.x, s.y, 0); for (const [x, y] of m.spots || []) marca(x, y, 1); for (const n of m.npcs || []) marca(n.x, n.y, 0); for (const e of m.exits) marca(e.x, e.y, m.flags[m.i(e.x, e.y)] & 4 ? 1 : 2); for (const c of m.chests || []) marca(c.x, c.y, 1); marca(m.temple[0], m.temple[1], 1); if (m.anvil) marca(m.anvil[0], m.anvil[1], 1); if (m.segredo) marca(m.segredo.x, m.segredo.y, 2);
  let antes = RV.alcanceDe(m);
  const T = { r, ri, um, g, o, vivo, usa: [],
    // põe se a casa está livre; o que bloqueia nunca cai em nascimento, morador, saída ou ponto de caça
    poe(x, y, k) { if (!m.inb(x, y) || m.o(x, y) || RV.GROUNDS[m.g(x, y)].block) return false; if (RV.OBJECTS[o[k]].b && vivo[m.i(x, y)]) return false; m.setO(x, y, o[k]); return true; },
    tenta(tipo, faz) { const og = m.ground.slice(), oo = m.obj.slice(), sg = { ...m.signs }, desfaz = () => { m.ground.set(og); m.obj.set(oo); m.signs = sg; return false; }; const q = faz(); if (!q) return desfaz(); const agora = RV.alcanceDe(m);
      for (let i = 0; i < antes.length; i++) if (antes[i] && !agora[i] && m.walkable(i % m.w, (i / m.w) | 0)) return desfaz(); /* `poe` já protege as casas de vivo; parede refeita pode ocupar a dela */ antes = agora; (m.lugares = m.lugares || []).push({ tipo, x0: q[0], y0: q[1], x1: q[2], y1: q[3] }); return true; },
    luz() { m.lights = []; for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) { const od = RV.OBJECTS[m.o(x, y)]; if (od && od.light) m.lights.push([x, y, od.light, od.lc]); if (RV.GROUNDS[m.g(x, y)].k === 'lava' && (x + y) % 3 === 0) m.lights.push([x, y, 2, '#ff6020']); } } };
  return T;
}

// ------------------------------------------------------------------ cidades
const LOJA = { borin: 'ferreiro', mirela: 'mercearia', yara: 'alquimia', caçadora: 'caca' };
function cidade(m) {
  const T = oficina(m, ':interior'), { r, ri, um, g, poe } = T, def = m.def, piso = g[def.floor] ?? g.wood, rua = new Set([g.road, g.darkstone]);
  const [tp, dp, ...resto] = m.buildings, noTelhado = (b) => [b.x0, b.y0, b.x0 + b.w - 1, b.y0 + b.h - 1], porta = (x, y) => m.buildings.some((b) => Math.abs(b.door[0] - x) + Math.abs(b.door[1] - y) <= 1);
  // ruas antigas abriam paredes ao meio (Porto Salgado, Vila de Brasa): refaz parede e piso
  for (const b of m.buildings) T.tenta('parede', () => { let n = 0; for (let y = b.y0; y < b.y0 + b.h; y++) for (let x = b.x0; x < b.x0 + b.w; x++) { const borda = x === b.x0 || y === b.y0 || x === b.x0 + b.w - 1 || y === b.y0 + b.h - 1; if (borda && !m.o(x, y) && !(b.door[0] === x && b.door[1] === y)) { m.setO(x, y, RV.O[b.wall]); n++; } if (m.g(x, y) === g.road) { m.setG(x, y, b === tp ? g.marble : piso); n++; } } return n ? noTelhado(b) : null; });
  const P = (x, y, k) => !porta(x, y) && poe(x, y, k);
  // templo: passadeira até o altar, colunas, bancos dos fiéis e estátuas
  T.tenta('templo', () => { const x = tp.cx, y0 = tp.y0, y1 = y0 + tp.h - 1; for (let y = y0 + 4; y < y1; y++) poe(x, y, 'rug'); for (const s of [-1, 1]) { P(x + s * 4, y0 + 1, 'statue'); P(x + s * 4, y0 + 4, 'column'); P(x + s * 3, y0 + 1, 'banner'); for (const y of [y0 + 5, y0 + 6]) { if (y < y1 - 1 || tp.h > 8) { P(x + s * 2, y, 'banco'); P(x + s * 3, y, 'banco'); } } } return noTelhado(tp); });
  T.tenta('deposito', () => { const { x0, y0, w, h, cx } = dp; P(x0 + 1, y0 + h - 2, 'crate'); P(x0 + 1, y0 + h - 3, 'barrel'); P(x0 + w - 2, y0 + h - 2, 'crate'); P(x0 + w - 2, y0 + h - 3, 'crate'); P(cx, y0 + 4, 'rug'); P(cx - 2, y0 + h - 2, 'plant'); P(cx + 2, y0 + h - 2, 'lamp'); return noTelhado(dp); });
  let c = 0; for (const b of resto) { const { x0, y0, w, h, cx } = b, x1 = x0 + w - 1, y1 = y0 + h - 1, dono = (m.npcs || []).find((n) => n.x > x0 && n.x < x1 && n.y > y0 && n.y < y1), sul = b.lado === 's', fundo = sul ? y0 + 1 : y1 - 1, d = sul ? 1 : -1; // d: do fundo para a porta
    const vazia = (mesa) => { for (let y = y0 + 1; y < y1; y++) for (let x = x0 + 1; x < x1; x++) { const od = RV.OBJECTS[m.o(x, y)]; if (od && !od.use && ['table', 'barrel', 'crate', 'bookshelf', 'bed'].includes(od.k)) m.setO(x, y, 0); } }, fila = (l, y = fundo, a = x0 + 1) => l.forEach((k, i) => k && a + i < x1 && P(a + i, y, k));
    if (w >= 9) { const tema = dono ? LOJA[dono.key] || 'mercearia' : ['taverna', 'biblioteca', 'taverna'][c++ % 3], F = {
      ferreiro() { fila(['armeiro', 'armeiro', 'brazier', 0, 'armeiro', 'armeiro', 'crate']); fila(['balcao', 'balcao', 0, 0, 0, 'balcao', 'balcao'], fundo + 3 * d); P(x0 + 1, fundo + d, 'barrel'); P(x1 - 1, fundo + d, 'crate'); },
      mercearia() { fila(['prateleira', 'prateleira', 'prateleira', 0, 'prateleira', 'prateleira', 'barrel']); fila(['balcao', 'balcao', 0, 0, 0, 'balcao', 'balcao'], fundo + 3 * d); P(x0 + 1, fundo + 4 * d, 'crate'); P(x1 - 1, fundo + 4 * d, 'plant'); P(x1 - 1, fundo + d, 'crate'); },
      alquimia() { fila(['bookshelf', 'prateleira', 'prateleira', 0, 'tacho', 0, 'bookshelf']); fila(['balcao', 'balcao', 0, 0, 0, 'balcao', 'balcao'], fundo + 3 * d); P(x0 + 1, fundo + 4 * d, 'plant'); P(x1 - 1, fundo + d, 'crystal'); },
      caca() { fila(['armeiro', 'crate', 'banner', 0, 'banner', 'armeiro', 'barrel']); fila(['balcao', 'balcao', 0, 0, 0, 'balcao', 'balcao'], fundo + 3 * d); P(x0 + 1, fundo + 4 * d, 'skullpile'); P(cx, fundo + 4 * d, 'rug'); },
      taverna() { fila(['prateleira', 'barrel', 'barrel', 0, 'prateleira', 'brazier', 'barrel']); for (const a of [x0 + 2, x1 - 2]) { P(a, fundo + 2 * d, 'table'); P(a - 1, fundo + 2 * d, 'chair'); P(a + 1, fundo + 2 * d, 'chair'); P(a, fundo + 4 * d, 'table'); P(a - 1, fundo + 4 * d, 'chair'); P(a + 1, fundo + 4 * d, 'chair'); } P(cx, fundo + 2 * d, 'rug'); },
      biblioteca() { fila(['bookshelf', 'bookshelf', 'bookshelf', 0, 'bookshelf', 'bookshelf', 'bookshelf']); P(x0 + 1, fundo + 2 * d, 'bookshelf'); P(x1 - 1, fundo + 2 * d, 'bookshelf'); P(cx, fundo + 2 * d, 'table'); P(cx - 1, fundo + 2 * d, 'chair'); P(cx + 1, fundo + 2 * d, 'chair'); P(x0 + 1, fundo + 4 * d, 'plant'); P(x1 - 1, fundo + 4 * d, 'lamp'); },
    }; T.tenta(tema, () => { vazia(); F[tema](); return noTelhado(b); }); continue; }
    T.tenta('casa', () => { vazia(); const a = x0 + 1, z = x1 - 1; [
      () => { P(a, fundo, 'bed'); P(z, fundo, 'bookshelf'); P(a, fundo + 2 * d, 'crate'); P(cx, fundo + d, 'rug'); },
      () => { P(z, fundo, 'bed'); P(a, fundo, 'tacho'); P(a, fundo + d, 'table'); P(z, fundo + 2 * d, 'plant'); },
      () => { P(a, fundo, 'bed'); P(a + 1, fundo, 'bed'); P(z, fundo, 'prateleira'); P(z, fundo + 2 * d, 'barrel'); P(cx, fundo + d, 'rug'); },
      () => { P(a, fundo, 'bookshelf'); P(z, fundo, 'bed'); P(a, fundo + 2 * d, 'table'); P(z, fundo + 2 * d, 'lamp'); },
    ][c++ % 4](); return noTelhado(b); });
  }
  // praças: feira, jardins e poços em terreno livre, fora da rua
  const [cx, cy] = m._townCenter || [m.w >> 1, m.h >> 1], ok = (x, y) => { if (!m.inb(x, y) || x < 4 || y < 4 || x > m.w - 5 || y > m.h - 5) return false; const od = RV.OBJECTS[m.o(x, y)]; return !(m.flags[m.i(x, y)] & 5) && !RV.GROUNDS[m.g(x, y)].block && !(def.base === 'darkstone' ? Math.abs(x - cx) < 3 || Math.abs(y - cy) < 3 || (Math.abs(x - cx) < 7 && Math.abs(y - cy) < 6) : rua.has(m.g(x, y))) && !T.vivo[m.i(x, y)] && !(od && (od.w || od.use || od.big || od.light || od.k === 'door' || od.k === 'fountain')); };
  const acha = (w, h, perto) => { let best = null, bd = 1e9; for (let y = 4; y < m.h - h - 4; y++) for (let x = 4; x < m.w - w - 4; x++) { if (T.usa.some((q) => x <= q[2] + 1 && x + w > q[0] - 1 && y <= q[3] + 1 && y + h > q[1] - 1)) continue; let s = true; for (let b = 0; b < h && s; b++) for (let a = 0; a < w && s; a++) s = ok(x + a, y + b); if (!s) continue; const d = Math.abs(x + w / 2 - perto[0]) + Math.abs(y + h / 2 - perto[1]) + r() * 3; if (d < bd) { bd = d; best = [x, y]; } } return best; };
  const lugar = (tipo, w, h, perto, faz) => { const q = acha(w, h, perto); if (!q) return false; const [x, y] = q; if (!T.tenta(tipo, () => { for (let b = 0; b < h; b++) for (let a = 0; a < w; a++) m.setO(x + a, y + b, 0); faz(x, y); return [x, y, x + w - 1, y + h - 1]; })) { T.usa.push([x, y, x, y]); return false; } T.usa.push([x, y, x + w - 1, y + h - 1]); return true; };
  const flor = { sand: ['cactus', 'tuft'], darkstone: ['bush', 'mushroom'] }[def.base] || ['flowers', 'flowers'];
  const jardim = (x, y) => { for (let a = 0; a < 7; a++) for (const b of [0, 4]) if (a !== 3) poe(x + a, y + b, 'cerca'); for (const a of [0, 6]) for (let b = 1; b < 4; b++) poe(x + a, y + b, 'cerca'); poe(x + 3, y + 1, 'statue'); poe(x + 1, y + 1, 'bush'); poe(x + 5, y + 1, 'bush'); poe(x + 1, y + 3, 'banco'); poe(x + 5, y + 3, 'banco'); for (const [a, b] of [[2, 1], [4, 1], [1, 2], [5, 2], [2, 2], [4, 2]]) poe(x + a, y + b, um(flor)); };
  const feira = (x, y) => { for (let a = 0; a < 6; a++) for (let b = 0; b < 4; b++) if (r() < 0.8) m.setG(x + a, y + b, g.dirt); for (const a of [0, 2, 4]) poe(x + a, y + 1, 'barraca'); poe(x + 1, y + 1, 'crate'); poe(x + 5, y + 1, 'barrel'); poe(x + 5, y + 3, 'crate'); };
  if (!lugar('feira', 6, 4, [cx, cy], feira)) lugar('feira', 6, 4, [cx, cy + 8], feira); lugar('jardim', 7, 5, [cx + 10, cy], jardim); lugar('jardim', 7, 5, [cx - 12, cy + 4], jardim);
  const poco = (x, y) => { for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) m.setG(x + a, y + b, g.stone); poe(x + 1, y + 1, 'poco'); poe(x, y + 2, 'barrel'); }; for (const p of [[cx - 10, cy - 4], [cx + 10, cy + 12]]) lugar('poco', 3, 3, p, poco);
  T.luz();
}

// ------------------------------------------------------------------ masmorras (salas com tema)
const TEMAS = {
  prisao(m, T, q) { const { x, y, w } = q; if (w < 7 || q.h < 6) return false; for (let a = 0; a < w; a++) { if (a % 3 === 2) { for (const b of [0, 1]) T.poe(x + a, y + b, 'barras'); T.poe(x + a, y + 2, 'barras'); } else if (a % 3 === 0) T.poe(x + a, y + 2, 'barras'); } for (let a = 0; a < w; a += 3) { T.poe(x + a, y, T.um(['bones', 'skullpile', 'bed'])); if (T.r() < 0.5) T.poe(x + a + 1, y, 'web'); } T.poe(x + w - 1, y + q.h - 1, 'table'); return true; },
  biblioteca(m, T, q) { const { x, y, w, h } = q; if (w < 7 || h < 5) return false; for (let a = 0; a < w; a++) if (a !== w >> 1) T.poe(x + a, y, 'bookshelf'); for (let b = 2; b < h - 1; b += 2) for (let a = 1; a < w - 1; a++) if (Math.abs(a - (w >> 1)) > 1) T.poe(x + a, y + b, 'bookshelf'); for (let b = 1; b < h; b++) T.poe(x + (w >> 1), y + b, 'rug'); T.poe(x, y + h - 1, 'lamp'); T.poe(x + w - 1, y + h - 1, 'table'); return true; },
  santuario(m, T, q) { const { x, y, w, h } = q, c = x + (w >> 1); if (w < 7) return false; T.poe(c, y, 'statue'); T.poe(c - 1, y, 'brazier'); T.poe(c + 1, y, 'brazier'); for (let b = 1; b < h; b++) T.poe(c, y + b, 'rug'); for (let b = 1; b < h - 1; b += 2) for (const s of [-2, 2]) T.poe(c + s, y + b, 'column'); T.poe(x, y, 'banner'); T.poe(x + w - 1, y, 'banner'); return true; },
  jazigo(m, T, q) { const { x, y, w, h } = q; for (let b = 0; b < h; b += 2) for (let a = 1; a < w; a += 2) T.poe(x + a, y + b, T.r() < 0.85 ? 'tomb' : 'skullpile'); T.poe(x, y, 'web'); T.poe(x + w - 1, y, 'web'); for (let k = 0; k < 4; k++) T.poe(x + T.ri(0, w - 1), y + T.ri(0, h - 1), 'bones'); return true; },
  arsenal(m, T, q) { const { x, y, w, h } = q; for (let a = 0; a < w; a++) T.poe(x + a, y, a % 3 === 1 ? 'banner' : 'armeiro'); for (const a of [0, w - 1]) for (let b = 2; b < h; b += 2) T.poe(x + a, y + b, T.um(['crate', 'barrel', 'armeiro'])); T.poe(x + (w >> 1), y + (h >> 1), 'table'); return true; },
  abismo(m, T, q) { const { x, y, w, h } = q; if (w < 8 || h < 6) return false; const c = x + (w >> 1); let n = 0; for (let b = 1; b < h - 1; b++) for (let a = 1; a < w - 1; a++) { if (x + a === c || x + a === c - 1) { m.setO(x + a, y + b, 0); m.setG(x + a, y + b, T.g.wood); continue; } m.setO(x + a, y + b, 0); if (T.poe(x + a, y + b, 'fosso')) n++; } return n >= 8; },
  laboratorio(m, T, q) { const { x, y, w, h } = q; for (let a = 0; a < w; a++) T.poe(x + a, y, T.um(['prateleira', 'prateleira', 'bookshelf'])); T.poe(x + 1, y + 2, 'tacho'); T.poe(x + w - 2, y + 2, 'tacho'); T.poe(x + (w >> 1), y + 2, 'table'); T.poe(x, y + h - 1, 'crystal'); T.poe(x + w - 1, y + h - 1, 'skullpile'); return true; },
};
RV.LUGARES_MASMORRA = Object.keys(TEMAS);
function masmorra(m) {
  const T = oficina(m, ':salas'), l = Object.keys(TEMAS); for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(T.r() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; }
  if (m.def.lava) l.splice(l.indexOf('abismo'), 1); let n = 0;
  for (const q of m._rooms || []) { if (q.w * q.h < 36) continue; if (m.exits.some((e) => e.x >= q.x - 1 && e.x <= q.x + q.w && e.y >= q.y - 1 && e.y <= q.y + q.h) || (m.temple[0] >= q.x && m.temple[0] < q.x + q.w && m.temple[1] >= q.y && m.temple[1] < q.y + q.h)) continue;
    for (let k = 0; k < l.length; k++) if (T.tenta(l[(n + k) % l.length], () => (TEMAS[l[(n + k) % l.length]](m, T, q) ? [q.x, q.y, q.x + q.w - 1, q.y + q.h - 1] : null))) { n += k + 1; break; } }
  T.luz();
}
// grutas: clareiras com cogumelos, cristais, ninho, acampamento de mineiros ou poça
function gruta(m) {
  const T = oficina(m, ':grutas'), { poe, ri, r } = T, F = {
    cogumelos: (x, y) => { for (let k = 0; k < 9; k++) poe(x + ri(-3, 3), y + ri(-3, 3), 'mushroom'); poe(x, y - 1, 'moonflower'); poe(x + 2, y + 1, 'moonflower'); },
    cristais: (x, y) => { for (const [a, b] of [[-2, -1], [-1, -2], [1, -2], [2, 0], [-2, 1]]) if (r() < 0.8) poe(x + a, y + b, 'crystal'); },
    ninho: (x, y) => { for (let k = 0; k < 6; k++) poe(x + ri(-3, 3), y + ri(-3, 3), 'web'); for (let k = 0; k < 4; k++) poe(x + ri(-2, 2), y + ri(-2, 2), 'bones'); poe(x + 1, y - 2, 'skullpile'); },
    mineiros: (x, y) => { poe(x - 2, y - 1, 'tent'); poe(x + 2, y - 1, 'crate'); poe(x + 2, y, 'barrel'); poe(x, y - 2, 'lamp'); poe(x + 1, y + 1, 'brazier'); poe(x - 1, y + 2, 'table'); poe(x - 2, y + 2, 'chair'); },
  }, l = Object.keys(F).filter((k) => k !== 'cristais' || (m.def.deco || []).includes('crystal')); let n = Math.floor(r() * 4);
  for (let t = 0, feitos = 0; t < 900 && feitos < 7; t++) { const x = ri(5, m.w - 6), y = ri(5, m.h - 6); if (T.usa.some(([a, b]) => Math.abs(a - x) + Math.abs(b - y) < 13)) continue; let ok = true; for (let b = -2; b <= 2 && ok; b++) for (let a = -2; a <= 2 && ok; a++) ok = m.walkable(x + a, y + b) && !m.exitAt(x + a, y + b); if (!ok) continue; const k = l[n % l.length]; if (T.tenta(k, () => { F[k](x, y); return [x - 3, y - 3, x + 3, y + 3]; })) { T.usa.push([x, y]); feitos++; n++; } }
  T.luz();
}
const gera = RV.generateMap; RV.generateMap = function (idx) { const m = gera(idx), d = m.def; if (RV.comSitios === false || d.evento || d.segredo || d.sobre) return m; if (d.kind === 'town' && !m.casas && (m.buildings || []).length > 2) cidade(m); else if (d.kind === 'dungeon') masmorra(m); else if (d.kind === 'cave') gruta(m); return m; };
})();
