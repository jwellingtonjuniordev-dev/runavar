// RUNAVAR — arrastar itens, empurrar, bolsas e mira de runa (1.89)
// Bolsas ficam presas à mochila (até 4). Cada uma tem espaços próprios e pode receber sozinha um tipo de item.
// p.bolsas = [{ k, tipo, itens: [{k,n,r}] }]. Contam na carga, nas receitas e nos materiais de missão.
(function () {
const RV = (globalThis.RV = globalThis.RV || {});
const own = (o, k) => (o && Object.hasOwn(o, k) ? o[k] : undefined);
Object.assign(RV.ITEMS, {
  bolsa_couro: { name: 'Bolsa de Couro', use: 'bolsa', esp: 12, spr: { k: 'backpack', c: '#8a5a30', c2: '#5a3418' }, buy: 3000, sell: 300 },
  bolsa_seda: { name: 'Bolsa de Seda', use: 'bolsa', esp: 16, spr: { k: 'backpack', c: '#b0a0d0', c2: '#6a5a8a' }, sell: 1500 },
  bolsa_runica: { name: 'Bolsa Rúnica', use: 'bolsa', esp: 20, spr: { k: 'backpack', c: '#4a6ac0', c2: '#2a3a7a' }, buy: 40000, sell: 4000 },
});
RV.BOLSAS = { max: 4, tipos: { '': 'Só o que eu guardar', mat: 'Materiais', runa: 'Runas', eq: 'Equipamentos', uso: 'Poções e comida' } };
RV.tipoItem = (k) => { const it = own(RV.ITEMS, k) || {}; return it.slot ? 'eq' : it.runa || k === 'runa_branca' ? 'runa' : it.use ? 'uso' : 'mat'; };
{ const m = RV.NPCS.mirela.shop.buy; if (!m.includes('bolsa_couro')) m.splice(m.indexOf('mochila') + 1, 0, 'bolsa_couro'); const y = RV.NPCS.yara.shop.buy; if (!y.includes('bolsa_runica')) y.push('bolsa_runica'); }
const W = RV.World && RV.World.prototype; if (!W) return;
if (RV.RECIPES) RV.RECIPES.push({ k: 'bolsa_seda', n: 1, need: [['seda_aranha', 40], ['pele_lobo', 10]], gold: 8000, lvl: 2 });
const cheb = (a, b) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y)), SEMPRE = 8e15;
const esp = (b) => RV.ITEMS[b.k].esp;
RV.itensDasBolsas = (p) => (p.bolsas || []).flatMap((b) => b.itens);
// bolsa que recebe sozinha este item (do tipo escolhido, com pilha igual ou espaço)
W.bolsaPara = function (p, k, r) { for (const b of p.bolsas || []) if (b.tipo && b.tipo === RV.tipoItem(k) && !own(RV.ITEMS, k)?.quest && (RV.backpackStack(b.itens, k, r) || b.itens.length < esp(b))) return b; return null; };
W.bolsaAbre = function (p, i) { p.bolsas = p.bolsas || []; if (p.bolsas.length >= RV.BOLSAS.max) return this.msg(p, 'log', 'Sua mochila já leva quatro bolsas.'); const s = p.bp[i]; p.bolsas.push({ k: s.k, tipo: '', itens: [] }); s.n--; if (s.n <= 0) p.bp.splice(i, 1); p.dirty.inv = 1; this.msg(p, 'log', `${RV.ITEMS[s.k].name} presa à mochila. Abra-a no topo da janela Mochila.`); };
W.bolsaAcao = function (p, m) {
  const a = String(m.a || ''), b = (p.bolsas || [])[m.b | 0]; if (!b) return; const tira = (l, i, n) => { const s = l[i]; if (!s) return null; const q = n == null ? s.n : n; if (!Number.isSafeInteger(q) || q < 1 || q > s.n) return null; const it = { ...s, n: q }; s.n -= q; if (!s.n) l.splice(i, 1); return it; };
  if (a === 'guardar') { const s = p.bp[m.i | 0]; if (!s) return; if (own(RV.ITEMS, s.k)?.use === 'bolsa') return this.msg(p, 'log', 'Uma bolsa não cabe dentro de outra bolsa presa.'); if (!RV.backpackStack(b.itens, s.k, s.r) && b.itens.length >= esp(b)) return this.msg(p, 'log', 'Esta bolsa está cheia.'); const it = tira(p.bp, m.i | 0, m.n); if (it) RV.mergeBackpackItem(b.itens, it); }
  else if (a === 'tirar') { const s = b.itens[m.i | 0]; if (!s) return; if (!RV.backpackStack(p.bp, s.k, s.r) && p.bp.length >= RV.bpCap(p)) return this.msg(p, 'log', 'Mochila cheia.'); const it = tira(b.itens, m.i | 0, m.n); if (it) RV.mergeBackpackItem(p.bp, it); }
  else if (a === 'tipo') { b.tipo = own(RV.BOLSAS.tipos, String(m.v)) ? String(m.v) : ''; if (b.tipo) for (let i = p.bp.length - 1; i >= 0; i--) { const s = p.bp[i]; if (RV.tipoItem(s.k) === b.tipo && !own(RV.ITEMS, s.k)?.quest && own(RV.ITEMS, s.k)?.use !== 'bolsa' && (RV.backpackStack(b.itens, s.k, s.r) || b.itens.length < esp(b))) { RV.mergeBackpackItem(b.itens, s); p.bp.splice(i, 1); } } }
  else if (a === 'soltar') { if (b.itens.length) return this.msg(p, 'log', 'Esvazie a bolsa antes de soltá-la.'); if (!this.canAdd(p, b.k, 1, 0, false)) return this.msg(p, 'log', 'Mochila cheia.'); p.bolsas.splice(m.b | 0, 1); this.addItem(p, b.k, 1, false, 0, false); }
  p.dirty.inv = 1;
};
// posição na mochila; se só existir numa bolsa, traz a pilha para a mochila
W.achaItem = function (p, k) { const i = p.bp.findIndex((s) => s.k === k); if (i >= 0 || !p.bolsas) return i; for (const b of p.bolsas) { const j = b.itens.findIndex((s) => s.k === k); if (j >= 0) { p.bp.push(b.itens.splice(j, 1)[0]); p.dirty.inv = 1; return p.bp.length - 1; } } return -1; };
// tira k de bolsas (depois de esgotar a mochila)
W.tiraDasBolsas = function (p, k, n) { for (const b of p.bolsas || []) for (let i = b.itens.length - 1; i >= 0 && n > 0; i--) { const s = b.itens[i]; if (s.k !== k) continue; const t = Math.min(n, s.n); s.n -= t; n -= t; if (!s.n) b.itens.splice(i, 1); } p.dirty.inv = 1; return n; };
// ---------------------------------------------------------------- arrastar
W.alcanca = function (p, x, y, d) { const m = this.maps[p.map]; return m.inb(x, y) && cheb(p, { x, y }) <= d && (cheb(p, { x, y }) <= 1 || this.los(p.map, p, { x, y })); };
W.chaoPode = function (p, x, y) { const m = this.maps[p.map]; if (!m.walkable(x, y) || m.exitAt(x, y)) return false; if (!m.casas) return true; const c = this.casaEm(p.map, x, y); return !c || (this.casaPode(p, c) && this.casaEm(p.map, p.x, p.y) === c && !(x === c.door[0] && y === c.door[1])); };
W.jogaItem = function (p, i, n, x, y) {
  const s = p.bp[i]; if (!s) return; const it = RV.ITEMS[s.k] || {}, diz = (t) => this.msg(p, 'log', t); if (x === p.x && y === p.y) return this.dropInv(p, i, n); if (it.preso) return diz('Este item pertence só a você: não dá para largar no chão. Guarde no baú.');
  if (!this.alcanca(p, x, y, 6) || !this.chaoPode(p, x, y)) return diz('Não dá para jogar aí.'); const item = this.takeBackpackAmount(p, i, n); if (!item) return; this.poeNoChao(p.map, x, y, { items: [item], gold: 0, loose: 1 }); diz(`Você largou ${item.n}x ${RV.itemName(item)}.`);
};
W.poeNoChao = function (mi, x, y, c) {
  const casa = this.maps[mi].casas && this.casaEm(mi, x, y), key = x + ',' + y, arr = this.ground[mi].get(key) || []; c.expire = casa ? SEMPRE : Math.max(this.now + RV.CONFIG.corpseMs, c.expire && c.expire < SEMPRE ? c.expire : 0); c.id = c.id || this.nextId++; const top = arr[arr.length - 1];
  if (c.loose && top && top.loose && !top.owner && top.items.length < 8) c.items.forEach((q) => RV.mergeBackpackItem(top.items, q)); else { arr.push(c); if (arr.length > 8 && !casa) arr.shift(); } if (top && top.loose) top.expire = Math.max(top.expire, c.expire); this.ground[mi].set(key, arr); if (casa) this.casaSalvaChao(mi, x, y);
};
// arrasta o que está por cima de uma casa vizinha: para outra casa ou para a mochila
W.arrastaChao = function (p, m) {
  const x = m.x | 0, y = m.y | 0, diz = (t) => this.msg(p, 'log', t); if (!this.alcanca(p, x, y, 1)) return diz('Chegue mais perto.'); const g = this.ground[p.map], key = x + ',' + y, arr = g.get(key); if (!arr || !arr.length) return; const casa = this.maps[p.map].casas && this.casaEm(p.map, x, y); if (casa && !this.casaPode(p, casa)) return;
  const c = arr[arr.length - 1]; if (this.lootLocked(p, c)) return diz('Você ainda não pode saquear este corpo.'); const fim = () => { const l = arr.filter((q) => !(q.loose && !q.items.length)); if (l.length) g.set(key, l); else g.delete(key); if (casa) this.casaSalvaChao(p.map, x, y); };
  if (m.bolsa) { const it = c.items[c.items.length - 1]; if (!it) return this.useTile(p, x, y); if (!this.canAdd(p, it.k, it.n, it.r)) return diz('Mochila cheia.'); c.items.pop(); this.addItem(p, it.k, it.n, false, it.r); diz(`Você pegou ${it.n}x ${RV.itemName(it)}.`); return fim(); }
  const X = m.x2 | 0, Y = m.y2 | 0; if (X === x && Y === y) return; if (!this.alcanca(p, X, Y, 6) || !this.chaoPode(p, X, Y)) return diz('Não dá para jogar aí.'); if (!c.loose && this.maps[p.map].casas) return;
  arr.pop(); fim(); this.poeNoChao(p.map, X, Y, c);
};
W.empurra = function (p, m) {
  const e = this.ents.get(m.id | 0), diz = (t) => this.msg(p, 'log', t); if (!e || e === p || e.dead || e.map !== p.map || cheb(p, e) > 1) return diz('Chegue mais perto.'); if (this.now < (p.empurraAt || 0)) return;
  const mp = this.maps[p.map]; if (e.kind === 'npc' && !e.anda) return diz('Não dá para empurrar.'); if (e.kind === 'mon' && (RV.MONSTERS[e.key].boss || e.spawn?.guarda || e.maxHp > p.maxHp * 12)) return diz('Pesado demais para empurrar.'); if (e.kind === 'player' && !mp.isPZ(e.x, e.y) && mp.def.kind !== 'town') return diz('Heróis só podem ser empurrados nas cidades.');
  let x = m.x, y = m.y; if (x == null || y == null) { x = e.x + Math.sign(e.x - p.x); y = e.y + Math.sign(e.y - p.y); } x |= 0; y |= 0; if (cheb(e, { x, y }) !== 1) return;
  if (!this.free(p.map, x, y) || mp.exitAt(x, y) || (e.kind === 'mon' && mp.isPZ(x, y)) || (mp.casas && this.casaEm(p.map, x, y) !== this.casaEm(p.map, e.x, e.y))) return diz('Não há espaço para empurrar.');
  p.empurraAt = this.now + 1500; const ms = 350; this.place(e, e.map, x, y); e.lastStep = ms; e.nextMove = this.now + 700; if (e.kind === 'player') { this.explore(e); this.setTravel(e, { v: 0 }); this.sendTo(e, { t: 'warp', x, y }); }
};
W.handleBolsas = function (p, m) {
  switch (m.t) {
    case 'bolsa': this.bolsaAcao(p, m); return true;
    case 'joga': this.jogaItem(p, m.i | 0, m.n, m.x | 0, m.y | 0); return true;
    case 'arrasta': this.arrastaChao(p, m); return true;
    case 'empurra': this.empurra(p, m); return true;
    case 'mira': { const i = this.achaItem(p, String(m.k)), it = i >= 0 && RV.ITEMS[p.bp[i].k]; if (it && it.runa) this.usaRuna(p, i, it, { x: m.x | 0, y: m.y | 0 }); else this.msg(p, 'log', 'Você não tem esse item.'); return true; }
  }
  return false;
};
})();
