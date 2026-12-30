// RUNAVAR — casas de jogador, casas de guilda, móveis e bênçãos (1.87)
// ------------------------------------------------------------------------------------------------
// O Bairro das Lareiras fica ao sul da Vila de Brasa. Cada casa tem dono, convidados, aluguel semanal e móveis.
// Estado em world.meta.casas[id] = { dono, acc, guilda, ate, conv, moveis, chao }. O que sobra de quem perde a casa vai
// para world.meta.guardaCasa[nome] e chega ao baú quando o jogador entra.
(function () {
const RV = (globalThis.RV = globalThis.RV || {});
const own = (o, k) => (o && Object.hasOwn(o, k) ? o[k] : undefined), low = (s) => String(s || '').toLowerCase();
RV.CASA = { nivel: 20, porCasa: 1500, aluguel: 0.05, semana: 7 * 864e5, tolerancia: 7 * 864e5, adiantado: 4, convidados: 20 };
RV.BAIRRO = 'bairro_lareiras';
const M = (name, movel, buy, c, extra) => Object.assign({ name, movel, use: 'movel', buy, sell: Math.floor(buy / 10), spr: { k: 'gem', c } }, extra);
Object.assign(RV.ITEMS, {
  movel_cadeira: M('Cadeira', 'chair', 400, '#a87040'), movel_mesa: M('Mesa Posta', 'table', 900, '#a87040'), movel_cama: M('Cama', 'bed', 2500, '#c04040'),
  movel_tapete: M('Tapete', 'rug', 1200, '#a03040'), movel_vaso: M('Vaso de Planta', 'plant', 700, '#50a040'), movel_estante: M('Estante de Livros', 'bookshelf', 3000, '#8a5a30'),
  movel_barril: M('Barril', 'barrel', 500, '#8a5a30'), movel_lampiao: M('Lampião de Pé', 'lamp', 3500, '#ffd060'), movel_estandarte: M('Estandarte', 'banner', 5000, '#c04030'),
  movel_estatua: M('Estátua Antiga', 'statue', 25000, '#a0a0a0'), movel_bigorna: M('Bigorna Própria', 'anvil', 60000, '#606070'), movel_bau: M('Baú de Casa', 'depot', 80000, '#b08040'),
  movel_boneco: M('Boneco de Treino', 'dummy', 120000, '#c8a060'),
});
RV.MOVEIS = Object.keys(RV.ITEMS).filter((k) => RV.ITEMS[k].movel);
RV.NPCS.corretor = { name: 'Baltazar, o Corretor', traje: 'p:arcanista:#5a5a5a,#7a4a2a,#4a3a2a,#2a1a1a:5.4.4', look: { skin: '#d8a878', hk: 'hat', head: '#4a3a2a', body: '#7a4a2a', legs: '#4a3a2a', feet: '#2a1a1a' },
  greet: 'Bem-vindo ao Bairro das Lareiras, {name}. Quer ver as {casas}? Também vendo móveis: diga {trocar}. Posso explicar o {aluguel}.',
  shop: { buy: RV.MOVEIS.slice(), sell: RV.MOVEIS.slice() },
  keys: { aluguel: 'A casa já vem com duas semanas pagas. Depois, o aluguel sai do seu bolso toda semana, quando você está no jogo. Dá para pagar até quatro semanas adiantado na porta. Com sete dias de atraso a casa volta para mim, e suas coisas vão para o seu baú.' } };
RV.casaPreco = (c) => c.area * RV.CASA.porCasa * (c.guilda ? 2 : 1);
RV.casaAluguel = (c) => Math.round(RV.casaPreco(c) * RV.CASA.aluguel);
// --- bênçãos: uma por templo; cada uma tira 1 ponto da perda de experiência e 20% da chance de perder itens
RV.BENCAOS = { vila_brasa: 'Bênção da Chama', porto_salgado: 'Bênção da Maré', oasis_ammar: 'Bênção da Areia', cidadela_pedra: 'Bênção da Pedra', bosque_sussurrante: 'Bênção da Raiz' };
RV.bencaoPreco = (lv) => Math.max(400, lv * 40);
RV.bencaosDe = (p) => (p.blessed ? 5 : (p.bencaos || []).length);
RV.NPCS.ermitao.bless = 1; RV.NPCS.lucena.bless = 1; RV.NPCS.teodric.bless = 1;
RV.NPCS.teodric.keys['bênção'] = 'Cada templo guarda uma bênção: Vila de Brasa, Porto Salgado, Oásis de Ammar, Cidadela de Pedra e o Ermitão do Bosque. Cada uma alivia a morte um pouco mais; com as cinco você não perde itens. Diga {abençoar}. Irmã Lucena dá as cinco de uma vez, por um preço maior.';

const W = RV.World && RV.World.prototype; if (!W) return;
const cheb = (a, b) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y)), SEMPRE = 8e15;
const estado = (w) => { const m = (w.meta = w.meta || {}); m.casas = m.casas || {}; m.guardaCasa = m.guardaCasa || {}; return m; };
const touch = (w) => { w.metaDirty = 1; };
const bairro = (w) => w.maps[RV.MAP_INDEX[RV.BAIRRO]];

W.casaEm = function (mi, x, y) { const m = this.maps[mi]; if (!m || !m.casas) return null; for (const c of m.casas) if (x >= c.x0 && x < c.x0 + c.w && y >= c.y0 && y < c.y0 + c.h) return c; return null; };
W.casaPode = function (p, c) { const e = estado(this).casas[c.id]; if (!e) return false; return e.guilda ? !!p.guild && p.guild === e.guilda : e.dono === p.name || (e.conv || []).includes(low(p.name)); };
W.casaManda = function (p, c) { const e = estado(this).casas[c.id]; if (!e) return false; if (e.guilda) { const g = this.guildOf(p); return !!g && g.id === e.guilda && g.members[p.name] >= 1; } return e.dono === p.name; };
// true = não pode pisar ali (e mostra a placa da casa)
W.casaBarra = function (p, x, y) { const c = this.casaEm(p.map, x, y); if (!c || this.casaPode(p, c)) return false; if (this.now >= (p.casaAviso || 0)) { p.casaAviso = this.now + 1500; this.casaMostra(p, c); } return true; };
W.casaMostra = function (p, c) {
  const e = estado(this).casas[c.id], g = e && e.guilda && this.meta.guilds && this.meta.guilds[e.guilda];
  this.sendTo(p, { t: 'casa', c: { id: c.id, n: c.n, area: c.area, guilda: c.guilda ? 1 : 0, preco: RV.casaPreco(c), aluguel: RV.casaAluguel(c), dono: e ? (g ? g.name : e.dono) : '', ate: e ? e.ate : 0, agora: this.now, manda: this.casaManda(p, c) ? 1 : 0, entra: this.casaPode(p, c) ? 1 : 0,
    conv: e && this.casaManda(p, c) ? e.conv || [] : [], moveis: e && this.casaManda(p, c) ? Object.entries(e.moveis || {}).map(([k, v]) => [k, v]) : [], max: Math.floor(c.area / 2) } });
};
W.casaLista = function (p) { const m = bairro(this), S = estado(this).casas; this.sendTo(p, { t: 'casas', l: m.casas.map((c) => { const e = S[c.id], g = e && e.guilda && (this.meta.guilds || {})[e.guilda]; return [c.id, c.n, c.area, c.guilda ? 1 : 0, RV.casaPreco(c), RV.casaAluguel(c), e ? (g ? g.name : e.dono) : '', c.door[0], c.door[1]]; }) }); };
// móveis e placas para quem está no bairro
W.casaManda1 = function (p) { const m = this.maps[p.map]; if (!m.casas) return; const S = estado(this).casas, l = [], d = []; for (const c of m.casas) { const e = S[c.id]; d.push([c.id, e ? (e.guilda ? (((this.meta.guilds || {})[e.guilda]) || {}).name || '?' : e.dono) : '']); if (e) for (const [k, v] of Object.entries(e.moveis || {})) l.push([...k.split(',').map(Number), RV.ITEMS[v].movel]); } this.sendTo(p, { t: 'moveis', map: p.map, l, d }); };
W.casaTodos = function () { const mi = RV.MAP_INDEX[RV.BAIRRO]; for (const p of this.players.values()) if (p.map === mi) this.casaManda1(p); };
W.casaEntrou = function (p) { const m = this.maps[p.map]; if (!m || !m.casas) return; this.casasPronto(); const c = this.casaEm(p.map, p.x, p.y); if (c && !this.casaPode(p, c)) this.casaPoeFora(p, c); this.casaManda1(p); };
W.casaPoeFora = function (p, c) { const [x, y] = this.findFree(p.map, c.door[0], c.door[1] + (c.lado === 'n' ? -1 : 1)); this.place(p, p.map, x, y); p.nextMove = this.now + 300; p.open = null; this.sendTo(p, { t: 'cont', close: 1 }); this.sendTo(p, { t: 'warp', x, y }); this.resetView(p); };
// aplica no mapa o que está salvo (móveis e itens no chão); roda de novo se os dados do mundo forem trocados na subida do servidor
W.casasPronto = function () {
  const S = estado(this); if (this._casasDe === S.casas) return; this._casasDe = S.casas; const m = bairro(this), mi = m.idx;
  for (const c of m.casas) { const e = S.casas[c.id]; if (!e) continue; for (const [k, v] of Object.entries(e.moveis || {})) { const [x, y] = k.split(',').map(Number); if (own(RV.ITEMS, v)?.movel) m.setO(x, y, RV.O[RV.ITEMS[v].movel]); else delete e.moveis[k]; }
    for (const [x, y, k, n, r] of e.chao || []) if (own(RV.ITEMS, k)) { const it = r ? { k, n, r } : { k, n }, key = x + ',' + y, arr = this.ground[mi].get(key) || []; arr.push({ items: [it], gold: 0, loose: 1, expire: SEMPRE, id: this.nextId++, casa: c.id }); this.ground[mi].set(key, arr); } }
};
// guarda nos dados do mundo o que está no chão da casa
W.casaSalvaChao = function (mi, x, y) { const c = this.casaEm(mi, x, y), e = c && estado(this).casas[c.id]; if (!e) return; const l = []; for (const [k, arr] of this.ground[mi]) { const [a, b] = k.split(',').map(Number); if (this.casaEm(mi, a, b) !== c) continue; for (const q of arr) for (const it of q.items) l.push([a, b, it.k, it.n, it.r | 0]); } e.chao = l; touch(this); };
W.casaLarga = function (p, item) { // largar item dentro de casa: fica guardado. false = não é casa dele
  const c = this.casaEm(p.map, p.x, p.y); if (!c || !this.casaPode(p, c)) return false; const mi = p.map, key = p.x + ',' + p.y, arr = this.ground[mi].get(key) || [];
  if (p.x === c.door[0] && p.y === c.door[1]) return null; if (arr.reduce((a, q) => a + q.items.length, 0) >= 8) return null;
  if (arr.length) RV.mergeBackpackItem(arr[arr.length - 1].items, item); else arr.push({ items: [item], gold: 0, loose: 1, expire: SEMPRE, id: this.nextId++, casa: c.id }); this.ground[mi].set(key, arr); this.casaSalvaChao(mi, p.x, p.y); return true;
};
const devolve = (w, nome, itens, ouro) => { const G = estado(w).guardaCasa, k = low(nome), v = (G[k] = G[k] || { itens: [], ouro: 0 }); v.itens.push(...itens); v.ouro += ouro || 0; const p = w.findOnline(nome); if (p) w.casaRecebe(p); touch(w); };
W.casaRecebe = function (p) { const G = estado(this).guardaCasa, v = own(G, low(p.name)); if (!v) return; delete G[low(p.name)]; for (const it of v.itens) RV.mergeBackpackItem(p.depot, it); p.gold += v.ouro; p.dirty.inv = 1; touch(this); if (v.itens.length || v.ouro) this.msg(p, 'log', `Da sua antiga casa: ${v.itens.length} item(ns) foram para o seu baú${v.ouro ? ` e ${v.ouro} moedas para você` : ''}.`); this.onSave(this.serialize(p)); };
W.casaLibera = function (c, ouro) {
  const S = estado(this), e = S.casas[c.id]; if (!e) return; const m = bairro(this), mi = m.idx, itens = [];
  for (const [k, v] of Object.entries(e.moveis || {})) { const [x, y] = k.split(',').map(Number); m.setO(x, y, 0); itens.push({ k: v, n: 1 }); }
  for (const [k, arr] of [...this.ground[mi]]) { const [a, b] = k.split(',').map(Number); if (this.casaEm(mi, a, b) !== c) continue; arr.forEach((q) => itens.push(...q.items)); this.ground[mi].delete(k); }
  delete S.casas[c.id]; touch(this); for (const p of this.players.values()) if (p.map === mi && this.casaEm(mi, p.x, p.y) === c) this.casaPoeFora(p, c);
  devolve(this, e.dono, itens, ouro); this.casaTodos();
};
W.casaAcao = function (p, m) {
  const mp = bairro(this), S = estado(this), a = String(m.a || ''), D = RV.CASA; this.casasPronto(); if (a === 'lista') return this.casaLista(p);
  const c = mp.casas.find((x) => x.id === String(m.id)); if (!c) return; const e = S.casas[c.id], longe = p.map !== mp.idx || (this.casaEm(p.map, p.x, p.y) !== c && cheb(p, { x: c.door[0], y: c.door[1] }) > 2);
  const diz = (t) => this.msg(p, 'log', t); if (a === 'ver') return this.casaMostra(p, c); if (longe) return diz('Vá até a porta da casa.');
  if (a === 'comprar') {
    if (e) return diz('Esta casa já tem dono.'); if (p.level < D.nivel) return diz(`Para ter uma casa é preciso nível ${D.nivel}.`); let guilda = 0;
    if (c.guilda) { const g = this.guildOf(p); if (!g || g.members[p.name] !== 2) return diz('Só o líder de uma guilda compra uma casa de guilda.'); guilda = g.id; if (Object.values(S.casas).some((x) => x.guilda === g.id)) return diz('Sua guilda já tem uma casa.'); }
    else if (Object.values(S.casas).some((x) => !x.guilda && (x.dono === p.name || (p.acc && x.acc === p.acc)))) return diz('Você já tem uma casa nesta conta.');
    const custo = RV.casaPreco(c); if (p.gold < custo) return diz(`Esta casa custa ${custo} moedas.`);
    p.gold -= custo; p.dirty.inv = 1; S.casas[c.id] = { dono: p.name, acc: p.acc || '', guilda, ate: this.now + 2 * D.semana, conv: [], moveis: {}, chao: [] }; touch(this); this.fx(p.map, p.x, p.y, 'holy'); diz(`${c.n} agora é sua. Duas semanas já estão pagas.`); if (this.metric) this.metric('casa', p); this.casaTodos(); this.onSave(this.serialize(p)); return this.casaMostra(p, c);
  }
  if (!e || !this.casaPode(p, c)) return;
  if (a === 'pagar') { const v = RV.casaAluguel(c); if (e.ate - this.now > (D.adiantado - 1) * D.semana) return diz('O aluguel já está pago por quatro semanas.'); if (p.gold < v) return diz(`O aluguel custa ${v} moedas.`); p.gold -= v; e.ate = Math.max(e.ate, this.now - D.tolerancia) + D.semana; p.dirty.inv = 1; touch(this); this.onSave(this.serialize(p)); diz('Aluguel pago por mais uma semana.'); return this.casaMostra(p, c); }
  if (!this.casaManda(p, c)) return diz('Só o dono da casa pode fazer isso.');
  if (a === 'convidar' && !e.guilda) { const n = String(m.nome || '').trim().slice(0, 18); if (!/^[A-Za-zÀ-ÿ][A-Za-zÀ-ÿ' ]{1,17}$/.test(n)) return diz('Escreva o nome do herói.'); e.conv = e.conv || []; if (!e.conv.includes(low(n))) { if (e.conv.length >= D.convidados) return diz('A lista de convidados está cheia.'); e.conv.push(low(n)); } touch(this); const t = this.findOnline(n); if (t) this.msg(t, 'log', `${p.name} deixou você entrar em ${c.n}, no Bairro das Lareiras.`); return this.casaMostra(p, c); }
  if (a === 'tirar') { e.conv = (e.conv || []).filter((x) => x !== low(m.nome)); touch(this); const t = this.findOnline(String(m.nome || '')); if (t && this.casaEm(t.map, t.x, t.y) === c) this.casaPoeFora(t, c); return this.casaMostra(p, c); }
  if (a === 'recolher') { const k = String(m.k), v = own(e.moveis, k); if (!v) return; if (!this.canAdd(p, v, 1, 0, false)) return diz('Mochila cheia.'); const [x, y] = k.split(',').map(Number); delete e.moveis[k]; mp.setO(x, y, 0); this.addItem(p, v, 1, false, 0, false); touch(this); this.casaTodos(); return this.casaMostra(p, c); }
  if (a === 'sair') { if (e.guilda && (this.guildOf(p) || { members: {} }).members[p.name] !== 2) return diz('Só o líder devolve a casa da guilda.'); this.casaLibera(c, 0); p.gold += Math.floor(RV.casaPreco(c) / 2); p.dirty.inv = 1; diz(`Casa devolvida. Você recebeu ${Math.floor(RV.casaPreco(c) / 2)} moedas; móveis e itens estão no seu baú.`); this.onSave(this.serialize(p)); }
};
W.casaMobilia = function (p, i, it) {
  const mp = this.maps[p.map], c = this.casaEm(p.map, p.x, p.y), diz = (t) => this.msg(p, 'log', t); if (!c || !this.casaManda(p, c)) return diz('Móveis só podem ser colocados dentro da sua casa.');
  const e = estado(this).casas[c.id], d = p.dir & 3, x = p.x + [0, 1, 0, -1][d], y = p.y + [-1, 0, 1, 0][d], dentro = c.door[1] + (c.lado === 'n' ? 1 : -1);
  if (!(mp.flags[mp.i(x, y)] & 4) || this.casaEm(p.map, x, y) !== c || mp.o(x, y) || this.at(p.map, x, y)) return diz('Não cabe aí. Vire-se para um espaço livre.'); if (x === c.door[0] && y === dentro && RV.OBJECTS[RV.O[it.movel]].b) return diz('Isso fecharia a porta.');
  if (Object.keys(e.moveis = e.moveis || {}).length >= Math.floor(c.area / 2)) return diz('A casa já está cheia de móveis.'); const s = p.bp[i];
  e.moveis[x + ',' + y] = s.k; mp.setO(x, y, RV.O[it.movel]); s.n--; if (s.n <= 0) p.bp.splice(i, 1); p.dirty.inv = 1; touch(this); this.casaTodos(); this.onSave(this.serialize(p));
};
// aluguel: conferido a cada minuto. Quem está no jogo paga sozinho; sete dias de atraso devolvem a casa.
W.casasTick = function (now) {
  if (now < (this._casaT || 0)) return; this._casaT = now + 60e3; this.casasPronto(); const S = estado(this);
  for (const c of bairro(this).casas) { const e = S.casas[c.id]; if (!e) continue; if (e.guilda && !(this.meta.guilds || {})[e.guilda]) { this.casaLibera(c, 0); continue; } if (now < e.ate) continue; const v = RV.casaAluguel(c), p = this.findOnline(e.dono);
    if (p && p.gold >= v) { p.gold -= v; e.ate = Math.max(e.ate, now - RV.CASA.tolerancia) + RV.CASA.semana; p.dirty.inv = 1; touch(this); this.msg(p, 'log', `Aluguel de ${c.n} pago: ${v} moedas.`); }
    else if (now > e.ate + RV.CASA.tolerancia) { if (p) this.msg(p, 'log', `Você perdeu ${c.n} por falta de pagamento.`); this.casaLibera(c, 0); }
    else if (p && now >= (p.casaCobra || 0)) { p.casaCobra = now + 3600e3; this.msg(p, 'log', `O aluguel de ${c.n} venceu: ${v} moedas. Sem pagamento, ela será perdida em ${Math.ceil((e.ate + RV.CASA.tolerancia - now) / 864e5)} dia(s).`); } }
};
// boneco de treino: enquanto o herói fica ao lado, a habilidade da arma melhora como numa caça
W.treinaBoneco = function (p, x, y) { if (p.treina) { p.treina = null; this.msg(p, 'log', 'Você parou de treinar.'); return; } p.treina = { x, y, px: p.x, py: p.y, next: this.now + 1000 }; p.autoHunt = false; this.msg(p, 'log', 'Você começa a treinar. Ande para parar.'); };
W.treinaTick = function (p, now) {
  const t = p.treina; if (now < t.next) return; if (p.x !== t.px || p.y !== t.py) { p.treina = null; return; } const od = RV.OBJECTS[this.maps[p.map].o(t.x, t.y)]; if (!od || od.use !== 'boneco') { p.treina = null; return; }
  t.next = now + RV.CONFIG.attackMs; const wk = p.eq.rhand && RV.ITEMS[p.eq.rhand.k]?.wk; if (wk === 'wand') { const q = Math.ceil(p.maxMp * 0.02) + 5; if (p.mp >= q) this.spendMana(p, q); else return; } else this.skillTry(p, wk === 'dist' ? 'dist' : 'melee'); if (Math.random() < 0.5) this.skillTry(p, 'shield');
  p.dir = Math.abs(t.x - p.x) >= Math.abs(t.y - p.y) && t.x !== p.x ? (t.x > p.x ? 1 : 3) : t.y > p.y ? 2 : 0; this.event(p.map, p.x, p.y, ['sw', p.id, t.x, t.y, p.eq.rhand ? p.eq.rhand.k : '']); this.fx(p.map, t.x, t.y, 'hit');
};
// ---------------------------------------------------------------- bênçãos
W.abencoa = function (p, npc) {
  if (p.blessed) { p.bencaos = Object.keys(RV.BENCAOS); p.blessed = false; } p.bencaos = p.bencaos || []; const id = RV.MAPS[p.map].id, un = RV.bencaoPreco(p.level), diz = (t) => this.npcSay(npc, p, t), falta = Object.keys(RV.BENCAOS).filter((b) => !p.bencaos.includes(b));
  if (!falta.length) return diz('Você já carrega as cinco bênçãos.'); let quais, custo;
  if (npc.key === 'lucena') { quais = falta; custo = Math.round(un * falta.length * 1.5); } else { if (!own(RV.BENCAOS, id)) return diz('Aqui não há bênção.'); if (p.bencaos.includes(id)) return diz(`Você já tem a ${RV.BENCAOS[id]}. Faltam: ${falta.map((b) => RV.BENCAOS[b]).join(', ')}.`); quais = [id]; custo = un; }
  if (p.gold < custo) return diz(`Custa ${custo} moedas. Você não tem o suficiente.`); p.gold -= custo; p.bencaos.push(...quais); p.dirty.inv = 1; p.dirty.stats = 1; this.fx(p.map, p.x, p.y, 'holy');
  return diz(p.bencaos.length >= 5 ? 'As cinco bênçãos estão com você. Na próxima morte, nenhum item se perde.' : `${RV.BENCAOS[quais[0]]} recebida. Você tem ${p.bencaos.length} de 5.`);
};
})();
