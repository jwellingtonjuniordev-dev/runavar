// 3.0: arte oblíqua gerada por código (client/obliquo.js)
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('fs'), path = require('path');
const { RV } = require('./helpers.js');
const A = require('../client/obliquo.js')(), ler = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
const conta = (r) => { let n = 0; const tons = new Set(); for (let i = 0; i < r.rgba.length; i += 4) if (r.rgba[i + 3]) { n++; tons.add((r.rgba[i] << 16) | (r.rgba[i + 1] << 8) | r.rgba[i + 2]); } return [n, tons.size]; };
test('toda família de criatura do jogo tem desenho, com volume, nas quatro direções', () => {
  const familias = new Map(); for (const m of Object.values(RV.MONSTERS)) if (!familias.has(m.spr.t)) familias.set(m.spr.t, m.spr);
  for (const [t, spr] of familias) { if (t === 'hum' || t === 'skel') continue; assert.ok(A.BICHO.includes(t), t); for (let dir = 0; dir < 4; dir++) for (const pose of [0, 21, 6]) { const [n, c] = conta(A.pinta({ t, e: spr, dir, pose, tam: t === 'dragon' ? 'grande' : 'normal', ss: 1 })); assert.ok(n > 80 && c >= 8, `${t} ${dir} ${pose}: ${n} pontos, ${c} tons`); } }
});
test('gente: arma, elmo, montaria e cada direção mudam o desenho', () => {
  const e = { pele: '#e0a880', cabelo: 'curto', tronco: { k: 'gibao', c: '#8a5a2a' } }, f = (x, dir = 2, pose = 0) => Buffer.from(A.pinta({ t: 'hum', e: { ...e, ...x }, dir, pose, tam: 'alto', ss: 1 }).rgba.buffer).toString('base64');
  const base = f({}), outros = [f({ arma: { k: 'sword' } }), f({ arma: { k: 'bow' } }), f({ cabeca: { k: 'elmo', c: '#a0a0a8' } }), f({ escudo: { k: 'shield' } }), f({ mont: { t: 'quad', c: '#96643c', b: '#3a2418', e: 'round' } }), f({}, 0), f({}, 1), f({}, 3), f({}, 2, 21), f({}, 2, 6)]; assert.equal(new Set([base, ...outros]).size, outros.length + 1); assert.equal(f({}), base, 'sempre igual');
});
test('toda animação de magia e todo projétil usados têm desenho próprio', () => {
  const usados = new Set(Object.values(RV.SPELLS).map((s) => s.fx).filter(Boolean)); for (const k of usados) assert.ok(A.FX.includes(k), k);
  for (const k of A.FX) { const q = new Set(); for (let i = 0; i < 9; i++) q.add(Buffer.from(A.pinta({ t: 'fx', k, i, tam: 'fx', ss: 1 }).rgba.buffer).toString('base64')); assert.ok(q.size >= 5, k + ' anima'); }
  for (const k of A.TIRO) assert.ok(conta(A.pinta({ t: 'tiro', k, i: 0, ang: 1, ss: 1 }))[0] > 12, k);
});
test('objetos do cenário têm volume e cabem no quadro', () => { for (const k of A.OBJ) for (let v = 0; v < 4; v++) { const r = A.pinta({ t: 'obj', k, v, tam: 'alto', o: { lig: 'nlso' }, ss: 1 }), [n, c] = conta(r); assert.ok(n > 30 && c >= 5, `${k} ${v}: ${n} ${c}`); assert.ok(r.w < 112 && r.h < 112, k); } });
test('jogo e site carregam a arte oblíqua depois das peças', () => { for (const f of ['build.js', 'server/server.js']) { const s = ler(f); assert.ok(s.indexOf("'client/pecas.js'") > 0 && s.indexOf("'client/pecas.js'") < s.indexOf("'client/obliquo.js'") && s.indexOf("'client/obliquo.js'") < s.indexOf("'client/obliquo-jogo.js'"), f); } });
