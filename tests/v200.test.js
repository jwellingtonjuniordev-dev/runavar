// 2.0: mundo contínuo e andares
const test = require('node:test'), assert = require('node:assert'), { RV, world, player, clearMonsters } = require('./helpers.js');
const andar = (w, p, d) => { w.step(1200); w.handle(p, { t: 'move', d, s: p.seq + 1 }); };
test('as regiões se encaixam: chão e objetos iguais nas quatro fileiras em comum, sem uma cair em cima da outra', () => {
  const G = {}, g = (i) => G[i] || (G[i] = RV.generateMap(i)); let n = 0;
  RV.MAPS.forEach((d, i) => { for (const c of RV.costurasDe(d.id)) { n++; const a = g(i), b = g(c.to), e = a.exits.find((x) => x.side === c.lado), v = c.lado === 'n' || c.lado === 's'; assert.deepEqual([e.x, e.y], RV.bordaPos(d.id, c.lado)); const volta = RV.costurasDe(c.id).find((x) => x.to === i); assert.deepEqual([volta.ox, volta.oy], [-c.ox, -c.oy]);
    let dif = 0; for (let t = 6; t < (v ? a.w : a.h) - 6; t++) for (let k = 0; k < 4; k++) { const f = c.lado === 's' ? a.h - 1 - k : c.lado === 'e' ? a.w - 1 - k : k, x = v ? t : f, y = v ? f : t; if (!b.inb(x + c.ox, y + c.oy) || (v ? x + c.ox < 6 || x + c.ox > b.w - 7 : y + c.oy < 6 || y + c.oy > b.h - 7)) continue; if (a.g(x, y) !== b.g(x + c.ox, y + c.oy) || a.o(x, y) !== b.o(x + c.ox, y + c.oy)) dif++; } assert.ok(dif <= 12, `${d.id} ${c.lado}: ${dif}`); } });
  assert.ok(n >= 22); const P = [...RV.continenteDe(0)].map(([i, p]) => ({ ...p, w: RV.MAPS[i].w, h: RV.MAPS[i].h, id: RV.MAPS[i].id })); assert.ok(P.length >= 12);
  for (const a of P) for (const b of P) if (a !== b) { const w = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x), h = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y); if (w > 0 && h > 0) assert.ok(Math.min(w, h) <= 4, a.id + ' ' + b.id); }
});
test('atravessar a borda: mesma casa do mundo, sem aviso de teleporte, e dá para voltar; por fora da estrada também', () => {
  const w = world(), p = player(w, 'Viajante', { level: 60 }), vi = 0, ca = RV.MAP_INDEX.campos_aurora; clearMonsters(w, ca); const c = RV.costurasDe('vila_brasa').find((x) => x.to === ca);
  for (const y of [26, 14]) { w.changeMap(p, vi, 2, y); p.inbox.length = 0; andar(w, p, 3); assert.equal(p.map, ca); assert.deepEqual([p.x, p.y], [1 + c.ox, y + c.oy]); const m = p.inbox.find((o) => o.t === 'map'); assert.equal(m.c, 1); assert.ok(!p.outbox.some((e) => e[0] === 'fx' && e[3] === 'teleport')); andar(w, p, 1); assert.equal(p.map, vi); assert.deepEqual([p.x, p.y], [2, y]); }
});
test('quem está do outro lado da borda aparece, nas coordenadas de cá, e a fala chega', () => {
  const w = world(), a = player(w, 'Aqui', { level: 60 }), b = player(w, 'Ali', { level: 60 }), ca = RV.MAP_INDEX.campos_aurora, c = RV.costurasDe('vila_brasa').find((x) => x.to === ca); w.changeMap(a, 0, 4, 26); w.changeMap(b, ca, -2 + c.ox, 26 + c.oy); a.inbox.length = 0; w.step(100); w.step(100);
  const r = a.inbox.filter((o) => o.t === 's').flatMap((o) => o.va || []).find((q) => q[2] === 'Ali'); assert.ok(r); assert.deepEqual([r[3], r[4], r[13]], [-2, 26, 1]); assert.equal(w.canAttack(a, b, true), false); w.handle(b, { t: 'say', ch: 'local', text: 'opa' }); assert.ok(a.inbox.some((o) => o.t === 'msg' && o.text === 'opa' && o.x === -2));
  w.changeMap(b, ca, 20, 20); a.inbox.length = 0; w.step(100); w.step(100); assert.ok(a.inbox.some((o) => o.t === 's' && (o.vr || []).includes(b.id)));
});
test('nível: quem não pode entrar na região fica do lado de cá', () => {
  const w = world(), p = player(w, 'Novato', { level: 1 }); let ok = 0; RV.MAPS.forEach((d, i) => { for (const c of RV.costurasDe(d.id)) if (RV.mapLevel(c.to) > 1) { const m = w.maps[i], e = m.exits.find((x) => x.side === c.lado); clearMonsters(w, i); w.place(p, i, e.x, e.y); w.useExit(p, e); assert.equal(p.map, i, d.id); assert.ok(!m.exitAt(p.x, p.y)); ok++; } }); assert.ok(ok > 3);
});
test('telhados e torres: sobe, anda pela prancha, abre o baú uma vez, vê a região inteira e desce', () => {
  const w = world(), p = player(w, 'Alpinista', { level: 60 }), m = w.maps[0], a = m.altos[0]; w.changeMap(p, 0, a.x + 1, a.y); w.useExit(p, m.exitAt(a.x, a.y)); assert.equal(RV.MAPS[p.map].id, 'alto_vila_brasa'); assert.equal(RV.mapZ(p.map), 1); assert.ok(Math.max(Math.abs(p.x - a.x), Math.abs(p.y - a.y)) <= 1);
  const t = w.maps[p.map]; let pr = 0; for (const g of t.ground) if (RV.GROUNDS[g].k === 'prancha') pr++; assert.ok(pr > 10); assert.equal(t.walkable(1, 1, true), false, 'céu'); w.useExit(p, t.exitAt(a.x, a.y)); assert.equal(p.map, 0);
  for (const [id, , L] of RV.TORRES) { const mi = RV.MAP_INDEX[id], b = w.maps[mi], e = b.exits.find((x) => x.side === 'sobe'); assert.ok(e, id); clearMonsters(w, mi); p.level = 100; w.changeMap(p, mi, ...w.findFree(mi, e.x, e.y + 1)); w.useExit(p, e); const m1 = w.maps[p.map], s = m1.exits.find((x) => x.side === 'sobe'); assert.ok(s); w.useExit(p, s); assert.equal(RV.mapZ(p.map), 2); assert.ok(p.explored[id]); const c = w.maps[p.map].chests[0], ouro = p.gold; w.place(p, p.map, c.x + 1, c.y); w.step(700); w.handle(p, { t: 'use', x: c.x, y: c.y }); assert.equal(p.gold, ouro + L * 150); w.step(700); w.handle(p, { t: 'use', x: c.x, y: c.y }); assert.equal(p.gold, ouro + L * 150); }
  assert.ok(p.ach.mirantes); const s = JSON.parse(JSON.stringify(w.serialize(p))), q = world().addPlayer(s, () => {}); assert.equal(q.map, p.map);
});
test('ninguém nasce nem aparece dentro da mata da borda', () => { const w = world(); for (const m of w.maps) for (const s of m.spawns) assert.ok(m.walkable(s.x, s.y) && !m.exitAt(s.x, s.y), m.id); for (const e of w.ents.values()) if (e.kind === 'npc') assert.ok(!w.maps[e.map].exitAt(e.x, e.y), e.key); });
test('caça automática acha o caminho até qualquer spot, mesmo do outro lado do mapa', () => {
  const w = world(), p = player(w, 'Batedora', { level: 60 }); for (const id of ['campos_aurora', 'ermos_cinza', 'caldeirao']) { const mi = RV.MAP_INDEX[id], m = w.maps[mi]; clearMonsters(w, mi); m.spots.forEach((s, k) => { w.changeMap(p, mi, ...w.findFree(mi, ...m.temple)); let n = 0; while (Math.max(Math.abs(p.x - s[0]), Math.abs(p.y - s[1])) > 2 && n++ < 300) { const d = w.spotStep(p, m, k, s); assert.ok(d >= 0, `${id} ${s} em ${p.x},${p.y}`); w.place(p, mi, p.x + RV.DX[d], p.y + RV.DY[d]); } assert.ok(n < 300, `${id} ${s}`); }); }
});
