// 1.82 a 1.85: visão, runas, campos, vigor, presas do dia, treino, marcas, mochilas e carga
const test = require('node:test'), assert = require('node:assert');
const { RV, world, player, put, openSpot, clearMonsters } = require('./helpers.js');
const mi = RV.MAP_INDEX.bosque_sussurrante;
function cena(voc = 'arcanista', level = 60) { const w = world(), p = player(w, 'Runista', { level, voc }); clearMonsters(w, mi); const [x, y] = openSpot(w, 'bosque_sussurrante'); w.changeMap(p, mi, x, y); p.ml = 40; w.recalc(p); p.hp = p.maxHp; p.mp = p.maxMp; const e = w.spawnMonster(mi, { m: 'lobo', x: x + 1, y, summon: 1 }); e.maxHp = e.hp = 1e6; return { w, p, e }; }
const usa = (w, p, k) => w.handle(p, { t: 'useInv', i: p.bp.findIndex((s) => s.k === k) });

test('1.82: a linha da criatura é a mesma para quem vê, e o jogador recebe até 11 casas de lado', () => {
  const { w, p, e } = cena(); w.step(); assert.deepEqual(RV.VISTA, [11, 10]);
  const snap = p.inbox.filter((o) => o.t === 's' && o.a).flatMap((o) => o.a); assert.ok(snap.some((r) => r[0] === e.id));
});
test('1.82: saída por posição acompanha mudanças na lista', () => { const m = world().maps[mi], n = m.exits.length, ex = m.exits[0]; assert.equal(m.exitAt(ex.x, ex.y), ex); m.exits.push({ x: 7, y: 7 }); assert.ok(m.exitAt(7, 7)); m.exits.length = n; assert.equal(m.exitAt(7, 7), undefined); });

test('runas: ferem o alvo, gastam uma, têm recarga própria e respeitam nível', () => {
  const { w, p, e } = cena(); w.addItem(p, 'runa_fagulha', 3); w.handle(p, { t: 'attack', id: e.id }); const h = e.hp; usa(w, p, 'runa_fagulha');
  assert.ok(e.hp < h); assert.equal(w.count(p, 'runa_fagulha'), 2); usa(w, p, 'runa_fagulha'); assert.equal(w.count(p, 'runa_fagulha'), 2, 'ainda em recarga');
  p.level = 5; p.itemCd = {}; usa(w, p, 'runa_fagulha'); assert.match(p.last(), /Requer nível/);
});
test('runas: sem alvo não gasta; em zona de proteção não funciona; cura funciona em qualquer lugar', () => {
  const { w, p } = cena(); w.addItem(p, 'runa_clarao', 1); w.addItem(p, 'runa_alento', 1); p.target = 0; usa(w, p, 'runa_clarao'); assert.equal(w.count(p, 'runa_clarao'), 1);
  put(w, p, 'vila_brasa', ...w.maps[RV.MAP_INDEX.vila_brasa].temple); p.dir = 0; usa(w, p, 'runa_clarao'); assert.equal(w.count(p, 'runa_clarao'), 1);
  p.hp = 10; usa(w, p, 'runa_alento'); assert.ok(p.hp > 10); assert.equal(w.count(p, 'runa_alento'), 0);
});
test('gravar runas: gasta a branca e a mana; guerreiros não gravam', () => {
  const { w, p } = cena(); w.addItem(p, 'runa_branca', 1); p.mp = 500; w.handle(p, { t: 'runaFaz', k: 'runa_clarao' }); assert.equal(w.count(p, 'runa_clarao'), 3); assert.equal(w.count(p, 'runa_branca'), 0); assert.equal(p.mp, 500 - 260);
  w.handle(p, { t: 'runaFaz', k: 'runa_clarao' }); assert.equal(w.count(p, 'runa_clarao'), 3); w.handle(p, { t: 'runaFaz', k: '__proto__' });
  const g = cena('guardiao'); g.w.addItem(g.p, 'runa_branca', 1); g.w.handle(g.p, { t: 'runaFaz', k: 'runa_fagulha' }); assert.equal(g.w.count(g.p, 'runa_fagulha'), 0);
});
test('campos: ferem a criatura que fica em cima, somem no tempo e não ferem o dono nem quem não pode ser atacado', () => {
  const { w, p, e } = cena(); w.addItem(p, 'runa_campo_brasa', 1); w.handle(p, { t: 'attack', id: e.id }); usa(w, p, 'runa_campo_brasa'); assert.ok(w.campos.get(mi).size > 1); assert.ok(w.camposDe(p).length > 1);
  const b = player(w, 'Vizinho', { level: 60 }); w.removeEnt(e); const [k, c] = [...w.campos.get(mi)][0]; w.place(b, mi, c.x, c.y); const hb = b.hp; w.place(p, mi, ...[...w.campos.get(mi)][1][1] && [[...w.campos.get(mi)][1][1].x, [...w.campos.get(mi)][1][1].y]); const hp = p.hp; b.hp = hb; p.nextRegen = b.nextRegen = 1e15;
  w.run(2000); assert.equal(b.hp, hb); assert.equal(p.hp, hp);
  const e2 = w.spawnMonster(mi, { m: 'lobo', x: c.x, y: c.y, summon: 1 }); w.place(b, mi, ...w.findFree(mi, c.x + 5, c.y)); w.place(e2, mi, c.x, c.y); e2.maxHp = e2.hp = 1e6; w.run(400); assert.ok(e2.hp < 1e6, 'queimou ' + k);
  w.run(21000); assert.ok(!w.campos.get(mi) || !w.campos.get(mi).size, 'apagou');
});
test('vigor: gasta caçando, rende metade exausto, recupera fora do jogo e na cidade', () => {
  const { w, p } = cena(); assert.equal(p.vigor, RV.VIGOR.max); w.xpDaCaca(p, 'lobo'); w._t += 30e3; w.tick(w._t); w.xpDaCaca(p, 'lobo'); assert.ok(Math.abs(RV.VIGOR.max - p.vigor - 0.5) < 0.05);
  w._t += 3600e3; w.tick(w._t); const v = p.vigor; w.xpDaCaca(p, 'lobo'); assert.ok(v - p.vigor <= 1.001, 'uma pausa longa conta no máximo 1 minuto');
  p.vigor = 100; assert.equal(w.xpDaCaca(p, 'lobo'), 0.5);
  const save = w.serialize(p); save.saiu = Date.now() - 120 * 60e3; const w2 = world(); const q = w2.addPlayer(save, () => {}); assert.ok(q.vigor >= 159 && q.vigor <= 161, 'duas horas fora = uma hora de vigor: ' + q.vigor);
  put(w, p, 'vila_brasa', ...w.maps[RV.MAP_INDEX.vila_brasa].temple); const v2 = p.vigor; w.run(60e3); assert.ok(p.vigor > v2);
});
test('presas do dia: quatro, uma por faixa, iguais o dia todo, comuns e existentes no mundo', () => {
  const t = Date.UTC(2026, 11, 30), a = RV.presasDoDia(t), b = RV.presasDoDia(t + 23 * 3600e3); assert.deepEqual(a, b); assert.equal(a.length, 4); const outras = new Set();
  for (let d = 0; d < 60; d++) RV.presasDoDia(t + d * 864e5).forEach((k, i) => { const l = RV.nivelCriatura(k); assert.ok(!RV.MONSTERS[k].boss && RV.mapasDaCriatura(k).length); assert.ok(l >= RV.PRESA.faixas[i][0] && l <= RV.PRESA.faixas[i][1]); outras.add(k); });
  assert.ok(outras.size > 60, 'variam: ' + outras.size); const { w, p } = cena(), k = RV.presasDoDia(w.now)[0]; RV.PRESA.xp = 1.5; try { assert.equal(w.xpDaCaca(p, k), 1.5); } finally { RV.PRESA.xp = 1; }
});
test('treino longe do jogo: melhora a habilidade escolhida, com teto de 12 h', () => {
  const { w, p } = cena('guardiao'); w.handle(p, { t: 'treino', v: 'melee' }); p.skills.melee = { lv: 30, t: 0 }; const s = w.serialize(p); s.saiu = Date.now() - 600 * 60e3; const s3 = JSON.parse(JSON.stringify(s)); const w2 = world(), q = w2.addPlayer(s, () => {}); assert.ok(q.skills.melee.lv > 30);
  s3.name = 'Outro'; s3.saiu -= 1e10; const r = world().addPlayer(s3, () => {}); assert.ok(r.skills.melee.lv - q.skills.melee.lv <= 1); w.handle(p, { t: 'treino', v: 'ouro' }); assert.equal(p.treino, '');
});
test('estudo e marcas: pontos contam o que já foi caçado, marca custa pontos, só vale em criatura comum estudada', () => {
  const { w, p, e } = cena(); w.handle(p, { t: 'marca', id: 'brasa' }); assert.deepEqual(p.marcasOk, []);
  p.bestiary = {}; for (const k of Object.keys(RV.MONSTERS).filter((k) => !RV.MONSTERS[k].boss).slice(0, 60)) p.bestiary[k] = 500; p.bestiary.boss_grakk = 99; p.bestiary.lobo = 500;
  w.handle(p, { t: 'marca', id: 'brasa' }); assert.deepEqual(p.marcasOk, ['brasa']); w.handle(p, { t: 'marca', id: 'brasa', k: 'boss_grakk' }); assert.equal(p.marcas.brasa, undefined); w.handle(p, { t: 'marca', id: 'brasa', k: 'lobo' }); assert.equal(p.marcas.brasa, 'lobo');
  w.handle(p, { t: 'marca', id: 'esquiva' }); w.handle(p, { t: 'marca', id: 'esquiva', k: 'lobo' }); assert.equal(p.marcas.esquiva, undefined, 'uma marca por criatura');
  const r = Math.random; try { Math.random = () => 0.01; const h = e.hp; w.marcaAtaque(p, e, 10); assert.ok(h - e.hp >= e.maxHp * 0.04); p.marcas = { esquiva: 'lobo' }; const v = p.hp; assert.equal(w.damage(e, p, 50, 'fire'), 0); assert.equal(p.hp, v); } finally { Math.random = r; }
  assert.equal(w.serialize(p).marcasOk.length, 2); w.handle(p, { t: 'marca', id: 'constructor' });
});
test('mochilas: a maior dá mais espaços, e não dá para trocar por uma onde as coisas não cabem', () => {
  const { w, p } = cena(); assert.equal(RV.bpCap(p), 40); w.addItem(p, 'mochila_cacador', 1); usa(w, p, 'mochila_cacador'); assert.equal(RV.bpCap(p), 56); assert.ok(p.bp.some((s) => s.k === 'mochila'));
  p.bp = p.bp.filter((s) => s.k === 'mochila'); for (let i = 0; i < 45; i++) p.bp.push({ k: 'faca', n: 1, r: 1 }); usa(w, p, 'mochila'); assert.equal(p.eq.back.k, 'mochila_cacador');
});
test('carga: excesso de peso barra a compra e a coleta, mas não a troca de equipamento', () => {
  const { w, p } = cena('ritualista', 10); const max = RV.cargaMax(p); p.bp = [{ k: 'pocao_mana', n: Math.floor(max / RV.peso('pocao_mana')) }]; assert.equal(w.canAdd(p, 'armadura_placas', 1), false); assert.equal(w.canAdd(p, 'armadura_placas', 1, 0, false), true);
  const antes = p.eq.body.k; w.handle(p, { t: 'useEq', slot: 'body' }); assert.ok(!p.eq.body && p.bp.some((s) => s.k === antes)); assert.ok(RV.cargaMax(p) > 400);
});
test('sem marcas não há esquiva: explosão sem criatura acerta sempre', () => { const { w, p } = cena(); const r = Math.random; try { Math.random = () => 0.01; assert.equal(w.marcaDefesa({ kind: 'mon', name: 'Explosão', id: -1 }, p, 10), false); } finally { Math.random = r; } });
