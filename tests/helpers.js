// Utilitários compartilhados pelos testes
const path = require('path');
for (const f of ['data', 'eventos-dados', 'bestiario', 'historia', 'mapgen', 'engine', 'sistemas', 'temporadas', 'social', 'eventos', 'classico', 'casas', 'segredos', 'bolsas', 'trajes', 'continente', 'sitios', 'interiores', 'borda', 'segundo']) require(path.join(__dirname, '..', 'shared', f + '.js'));
globalThis.RV.CONFIG.nightXp = 1; // testes não dependem da hora do dia
globalThis.RV.VIGOR.bonus = 1; globalThis.RV.PRESA.xp = globalThis.RV.PRESA.saque = 1; // nem do descanso ou das presas do dia
const RV = globalThis.RV;

function world() { const w = new RV.World({}); w._t = Date.now(); w.step = (ms = 100) => { w._t += ms; w.tick(w._t); }; w.run = (ms) => { for (let i = 0; i < ms / 100; i++) w.step(100); }; return w; }
function player(w, name, opts = {}) {
  const c = RV.newCharacter(name, opts.voc || 'guardiao');
  if (opts.level) { c.level = opts.level; c.exp = RV.expForLevel(opts.level); }
  const inbox = [];
  const p = w.addPlayer(c, (o) => inbox.push(o)); p.inbox = inbox;
  p.logs = () => inbox.filter((o) => o.t === 'msg').map((o) => o.text);
  p.last = () => { const l = p.logs(); return l[l.length - 1] || ''; };
  w.recalc(p); p.hp = p.maxHp; p.mp = p.maxMp;
  return p;
}
function put(w, p, mapId, x, y) { const mi = RV.MAP_INDEX[mapId]; const [fx, fy] = w.findFree(mi, x, y); w.changeMap(p, mi, fx, fy); return [fx, fy]; }
// encontra dois tiles livres, adjacentes, fora de zona de proteção
function openSpot(w, mapId, near) {
  const mi = RV.MAP_INDEX[mapId], m = w.maps[mi]; const [sx, sy] = near || [m.w >> 1, m.h >> 1];
  for (let r = 0; r < 40; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) { const x = sx + dx, y = sy + dy;
    if (w.free(mi, x, y) && w.free(mi, x + 1, y) && !m.isPZ(x, y) && !m.isPZ(x + 1, y) && !m.exitAt(x, y) && !m.exitAt(x + 1, y)) return [x, y]; }
  throw new Error('sem espaço livre em ' + mapId);
}
function pair(w, a, b, mapId) { const mi = RV.MAP_INDEX[mapId]; const [x, y] = openSpot(w, mapId); w.changeMap(a, mi, x, y); w.changeMap(b, mi, x + 1, y); }
function clearMonsters(w, mi) { for (const e of [...w.ents.values()]) if (e.kind === 'mon' && e.map === mi) w.removeEnt(e); w.respawnQ = []; }
module.exports = { RV, world, player, put, pair, openSpot, clearMonsters };
