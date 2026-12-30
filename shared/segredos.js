// RUNAVAR — lugares secretos: pá, facão, corda, alavancas, chaves e portas de nível (1.88)
// Os mapas e enigmas estão em shared/eventos-dados.js (RV.SEGREDOS); o desenho das salas, em shared/mapgen.js.
(function () {
const RV = (globalThis.RV = globalThis.RV || {});
const own = (o, k) => (o && Object.hasOwn(o, k) ? o[k] : undefined);
RV.SEG = { cova: 120e3, mato: 180e3, grade: 90e3 };
// prêmio da arca: uma peça épica da vocação, perto do nível do lugar
RV.segPremio = (voc, L, nome) => { const h = [...String(nome)].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, L), fora = (k, it) => !it.slot || it.divino || it.preso || it.quest || /^(quest|divino)_/.test(k) || ['back', 'ammo', 'ring', 'neck'].includes(it.slot) || !RV.canUse(voc, k); for (const folga of [6, 14, 30, 99]) { const l = Object.keys(RV.ITEMS).filter((k) => { const it = RV.ITEMS[k], n = it.lvl || 1; return !fora(k, it) && RV.canRarity(k) && n <= L + 4 && n >= L - folga; }).sort(); if (l.length) return { k: l[h % l.length], n: 1, r: 3 }; } return { k: 'pocao_vida_forte', n: 20 }; };
if (RV.SIDEQUESTS) RV.SIDEQUESTS.push(
  { id: 'mapa_rasgado', npc: 'ermitao', name: 'O Mapa Rasgado', lvl: 8, type: 'steps', xp: 6000, gold: 900, item: ['anel_vigor', 2], desc: 'Achei metade de um mapa num ninho. Marca um monte de terra cercado de mato, aqui no Bosque. Leve um Facão, uma Pá e uma Corda; Mirela vende os três.', done: 'Então era verdade... Guarde a corda, {name}. Há outros montes de terra por aí.',
    steps: [{ t: 'reach', map: 'segredo_raizes', d: 'Corte o mato com o Facão, cave com a Pá e desça.' }, { t: 'kill', m: 'ent_jovem', n: 1, map: 'segredo_raizes', d: 'Derrote o Guardião da Chave e abra a arca.' }, { t: 'talk', d: 'Volte ao Ermitão Hollis.' }] },
  { id: 'rota_contrabando', npc: 'capitao', name: 'A Rota do Contrabando', lvl: 16, type: 'steps', xp: 22000, gold: 2000, item: ['amuleto_guarda', 3], desc: 'Minhas cargas somem na Costa dos Naufrágios. Dizem que há uma gruta debaixo da terra. Leve Pá e Corda.', done: 'Uma gruta com alavancas! Esses ratos têm mais juízo do que eu pensava. Tome, {name}.',
    steps: [{ t: 'reach', map: 'segredo_mares', d: 'Ache a terra remexida, cave com a Pá e desça.' }, { t: 'kill', m: 'pirata', n: 8, map: 'segredo_mares', d: 'Derrote 8 Piratas Corsários na gruta.' }, { t: 'talk', d: 'Volte à Capitã Ondina em Porto Salgado.' }] },
  { id: 'cofre_jarl', npc: 'caçadora', name: 'O Cofre do Jarl', lvl: 40, type: 'steps', xp: 120000, gold: 6000, item: ['anel_vento', 4], desc: 'O Jarl enterrou um cofre nos Picos de Gelo. A porta de luz só deixa passar quem já provou o bastante. Leve Pá e Corda.', done: 'Você abriu o Cofre do Jarl. Vou contar essa por muitos invernos, {name}.',
    steps: [{ t: 'reach', map: 'segredo_neve', d: 'Ache a terra remexida nos Picos de Gelo, cave e desça.' }, { t: 'kill', m: 'guerreiro_gelo', n: 6, map: 'segredo_neve', d: 'Derrote 6 Guerreiros Glaciais no cofre.' }, { t: 'talk', d: 'Volte a Kaia, a Caçadora.' }] });
if (RV.NPCS.pescador) { RV.NPCS.pescador.greet = 'Eh, {name}. Os peixes hoje estão quietos. Conhece as {presas} do dia? E a {pesca}? Se quiser, conto uns {rumores}.'; RV.NPCS.pescador.keys.rumores = 'Terra remexida longe da estrada nunca é à toa: cave com uma Pá. Dizem que há sete lugares assim: no Bosque, na Costa, no Deserto, nos Picos, na Selva, nos Ermos e na Floresta Lunar. E leve Corda para sair.'; }
const W = RV.World && RV.World.prototype; if (!W) return;
const cheb = (a, b) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y)), tem = (p, k) => p.bp.some((s) => s.k === k) || (p.bolsas || []).some((b) => b.itens.some((s) => s.k === k));
// ---------------------------------------------------------------- casas do mapa que mudam por um tempo
W.mudaTile = function (mi, x, y, k, ms) {
  const m = this.maps[mi], T = (this.tiles ||= new Map()), g = T.get(mi) || new Map(); T.set(mi, g); const key = x + ',' + y, a = g.get(key), o = k ? RV.O[k] : 0; g.set(key, { x, y, orig: a ? a.orig : m.o(x, y), ate: this.now + ms }); m.setO(x, y, o);
  for (const p of this.players.values()) if (p.map === mi) this.sendTo(p, { t: 'tiles', map: mi, l: [[x, y, o]] });
};
W.tilesManda = function (p) { const g = this.tiles && this.tiles.get(p.map); this.sendTo(p, { t: 'tiles', map: p.map, tudo: 1, l: g ? [...g.values()].map((q) => [q.x, q.y, this.maps[p.map].o(q.x, q.y)]) : [] }); };
W.tilesTick = function (now) {
  if (!this.tiles || now < (this._tilT || 0)) return; this._tilT = now + 500;
  for (const [mi, g] of this.tiles) { for (const [k, q] of g) { if (now < q.ate) continue; if (RV.OBJECTS[q.orig]?.b && this.at(mi, q.x, q.y)) { q.ate = now + 1000; continue; } g.delete(k); this.maps[mi].setO(q.x, q.y, q.orig); for (const p of this.players.values()) if (p.map === mi) this.sendTo(p, { t: 'tiles', map: mi, l: [[q.x, q.y, q.orig]] }); } if (!g.size) this.tiles.delete(mi); }
};
// ---------------------------------------------------------------- usar
W.usaSegredo = function (p, x, y, od) {
  const m = this.maps[p.map], diz = (t) => this.msg(p, 'log', t), S = m.def.segredo;
  if (od.k === 'mato') { if (!tem(p, 'facao')) return diz('Mato fechado. Leve um Facão de Mato (Mirela vende).'); this.mudaTile(p.map, x, y, '', RV.SEG.mato); this.fx(p.map, x, y, 'hit'); return diz('Você abre caminho no mato.'); }
  if (od.k === 'monte') { if (!tem(p, 'pa')) return diz('A terra aqui foi remexida. Leve uma Pá (Mirela vende).'); const d = m.segredo && RV.MAPS[RV.MAP_INDEX[m.segredo.to]]; if (!d) return; if (!tem(p, 'corda')) diz('Cuidado: sem uma Corda você não consegue subir de volta.'); this.mudaTile(p.map, x, y, 'cova', RV.SEG.cova); this.fx(p.map, x, y, 'puff'); return diz('Você cavou um buraco. Pise nele para descer; ele se fecha em dois minutos.'); }
  if (od.k === 'ponto_corda') { if (!tem(p, 'corda')) return diz('Você precisa de uma Corda para subir. Pelo Atlas também dá para voltar a uma cidade.'); if (!S) return; const mi = RV.MAP_INDEX[S.regiao], s = this.maps[mi].segredo, [a, b] = this.findFree(mi, s.x, s.y); if (S && this.maps[mi].segredo && RV.OBJECTS[this.maps[mi].o(s.x, s.y)]?.k === 'monte') this.mudaTile(mi, s.x, s.y, 'cova', 15e3); for (const [dx, dy] of [[0, 1], [0, 2]]) if (RV.OBJECTS[this.maps[mi].o(s.x + dx, s.y + dy)]?.k === 'mato') this.mudaTile(mi, s.x + dx, s.y + dy, '', RV.SEG.mato); return this.changeMap(p, mi, ...this.findFree(mi, s.x, s.y + 1)); }
  if (od.k.startsWith('alav_')) return this.puxaAlavanca(p, x, y, od.k.slice(5));
  if (od.k === 'arca') {
    p.quests.segredos = p.quests.segredos || {}; const id = m.id; if (!S) return; if (p.quests.segredos[id]) return diz('A arca está vazia. Você já levou o que havia aqui.');
    const it = RV.segPremio(p.voc, S.L, p.name), ouro = S.L * 400; if (!this.canAdd(p, it.k, it.n, it.r, false)) return diz('Mochila cheia.'); p.quests.segredos[id] = 1; this.addItem(p, it.k, it.n, false, it.r, false); p.gold += ouro; p.dirty.inv = 1; p.dirty.stats = 1; this.fx(p.map, x, y, 'holy'); this.gainExp(p, Math.floor((RV.expForLevel(S.L + 1) - RV.expForLevel(S.L)) * 0.5));
    diz(`Você abriu a arca: ${RV.itemName(it)} e ${ouro} moedas.`); const n = Object.keys(p.quests.segredos).length; this.sendTo(p, { t: 'banner', title: 'Lugar secreto', text: `${m.name} (${n}/${RV.SEGREDOS.length})` }); if (n === RV.SEGREDOS.length) this.broadcast({ t: 'msg', ch: 'world', sys: 1, text: `${p.name} descobriu todos os lugares secretos de Runavar!` }); this.onSave(this.serialize(p));
  }
};
W.puxaAlavanca = function (p, x, y, cor) {
  const m = this.maps[p.map], ord = m.alavancas, st = ((this.segEst ||= {})[p.map] ||= { passo: 0, t: 0 }), tr = m.trancas.find((q) => q.tipo === 'alavancas'); if (!ord || !tr) return; if (this.now < st.t) return; st.t = this.now + 600; this.fx(p.map, x, y, 'hit');
  if (!m.o(tr.x, tr.y)) return this.msg(p, 'log', 'A grade já está aberta.');
  if (ord[st.passo] !== cor) { st.passo = 0; this.msg(p, 'log', 'Um estalo, e tudo volta ao começo. A placa deve dizer a ordem.'); this.damage(null, p, Math.ceil(p.maxHp * 0.05), 'energy', { pierce: 1 }); return; }
  st.passo++; if (st.passo < ord.length) return this.msg(p, 'log', `A alavanca ${cor} trava no lugar (${st.passo}/${ord.length}).`); st.passo = 0; this.mudaTile(p.map, tr.x, tr.y, '', RV.SEG.grade); for (const q of this.playersOn(p.map)) if (q.map === p.map) this.msg(q, 'log', 'A grade sobe com um rangido. Ela desce em um minuto e meio.');
};
W.chaveCai = function (t, credited) { const id = this.maps[t.map].id; credited.forEach((p) => { p.quests.chaves = p.quests.chaves || {}; if (p.quests.chaves[id]) return; p.quests.chaves[id] = 1; this.msg(p, 'log', 'O guardião deixou cair uma chave velha. A porta trancada agora se abre para você.'); this.sendTo(p, { t: 'banner', title: 'Chave encontrada', text: this.maps[t.map].name }); }); };
// true = a porta não deixa passar
W.portaBarra = function (p, x, y) {
  const m = this.maps[p.map], od = m.inb(x, y) && RV.OBJECTS[m.o(x, y)]; if (!od || !od.porta) return false; const S = m.def.segredo || {}, diz = (t) => { if (this.now >= (p.portaAviso || 0)) { p.portaAviso = this.now + 1500; this.msg(p, 'log', t); } return true; };
  if (od.k === 'porta_nivel') { const n = (S.L || 1) + 4; return p.level >= n ? false : diz(`A porta de luz só deixa passar heróis do nível ${n} em diante.`); }
  return own((p.quests || {}).chaves, m.id) ? false : diz('Trancada. Algum guardião deste lugar carrega a chave.');
};
W.pisaCova = function (p) { const m = this.maps[p.map]; if (!m.segredo || p.x !== m.segredo.x || p.y !== m.segredo.y || RV.OBJECTS[m.o(p.x, p.y)]?.k !== 'cova') return; const mi = RV.MAP_INDEX[m.segredo.to], need = RV.mapLevel(mi); if (p.level < need) { const [x, y] = this.findFree(p.map, p.x, p.y + 1); this.place(p, p.map, x, y); this.sendTo(p, { t: 'warp', x, y }); return this.msg(p, 'log', `Este buraco pede nível ${need}.`); } this.ensureMap(mi); this.changeMap(p, mi, ...this.findFree(mi, ...this.maps[mi].temple)); };
})();
