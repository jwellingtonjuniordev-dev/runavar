// RUNAVAR — trajes com acessórios e montarias (1.91)
// ------------------------------------------------------------------------------------------------
// Só mudam a aparência (o traje não dá força a ninguém) e, na montaria, a velocidade de andar.
// Traje: p.trajes = { id: 1 traje | 2 acessório de cabeça | 4 acessório das costas }; p.outfit.t e p.outfit.a = o que está em uso.
// Montaria: p.mounts = [ids]; p.mount = a que está em uso. Apanhar de outro jogador derruba do animal.
(function () {
const RV = (globalThis.RV = globalThis.RV || {});
const own = (o, k) => (o && Object.hasOwn(o, k) ? o[k] : undefined);
// c: cores do peito, das pernas e dos pés; d: cor do detalhe; pad: desenho do tecido; cab/cos: acessórios
const T = (id, voc, nome, c, d, pad, cab, cos, desc, pede, p1, p2) => ({ id, voc, nome, c, d, pad, cab, cos, desc, pede: [pede, p1, p2] });
RV.TRAJES = [
  T('muralha', 'guardiao', 'Vigia da Muralha', [15, 4, 5], 8, 'faixa', 'penacho', 'estandarte', 'Quem guardou o portão de Vila de Brasa na noite do Eclipse.', { nv: 20, mata: [['goblin', 'goblin_arqueiro', 'gnoll_guerreiro'], 80], itens: { presa: 10 }, ouro: 5000 }, { itens: { presa: 30 }, ouro: 10000 }, { itens: { seda_aranha: 25 }, ouro: 15000 }),
  T('escama', 'guardiao', 'Quebra-Escamas', [19, 22, 5], 7, 'escamas', 'chifres', 'escudao', 'Feito com o couro das serpentes do litoral.', { nv: 45, mata: [['serpente_marinha', 'salamandra', 'dragao_jovem'], 150], itens: { escama: 40 }, ouro: 30000 }, { itens: { presa: 80 }, ouro: 40000 }, { itens: { escama: 120 }, ouro: 60000 }),
  T('sentinela', 'guardiao', 'Sentinela da Cinza', [4, 4, 3], 10, 'barrado', 'coroa_brasa', 'asas_cinza', 'O último turno de quem já viu Cinis de perto.', { nv: 90, mata: [['cavaleiro_caido', 'arauto', 'dragao'], 300], itens: { essencia: 10 }, ouro: 150000 }, { itens: { rubi: 40, essencia: 10 }, ouro: 200000 }, { itens: { fragmento_abissal: 10, essencia: 20 }, ouro: 300000 }),
  T('trilheiro', 'batedor', 'Andarilho das Trilhas', [21, 5, 6], 7, 'xadrez', 'chapeu_pena', 'mochilao', 'Roupa de quem dorme onde a noite alcança.', { nv: 20, mata: [['lobo', 'javali', 'urso'], 80], itens: { pele_lobo: 10 }, ouro: 5000 }, { itens: { pele_lobo: 25 }, ouro: 10000 }, { itens: { seda_aranha: 25 }, ouro: 15000 }),
  T('sombra', 'batedor', 'Sombra do Vale', [14, 4, 4], 18, 'diagonal', 'mascara', 'laminas', 'No Vale Lunar, quem faz barulho não volta.', { nv: 45, mata: [['lobo_lunar', 'fada_sombria', 'aranha_cristal'], 150], itens: { seda_aranha: 40 }, ouro: 30000 }, { itens: { seda_aranha: 80 }, ouro: 40000 }, { itens: { ametista: 30 }, ouro: 60000 }),
  T('falcoeiro', 'batedor', 'Falcoeiro do Sol', [8, 6, 5], 10, 'ombro', 'elmo_falcao', 'asas_falcao', 'Os grifos dos Picos reconhecem estas penas.', { nv: 90, mata: [['grifo', 'harpia', 'dragao'], 300], itens: { rubi: 25 }, ouro: 150000 }, { itens: { rubi: 40, essencia: 10 }, ouro: 200000 }, { itens: { fragmento_abissal: 10, essencia: 20 }, ouro: 300000 }),
  T('torre', 'arcanista', 'Estudioso da Torre', [11, 11, 5], 8, 'barrado', 'chapeu', 'tomos', 'Tinta nas mangas e poeira nos joelhos.', { nv: 20, mata: [['esqueleto', 'sentinela_ossea', 'zumbi'], 80], itens: { osso: 15 }, ouro: 5000 }, { itens: { osso: 40 }, ouro: 10000 }, { itens: { seda_aranha: 25 }, ouro: 15000 }),
  T('geada', 'arcanista', 'Geômetra do Gelo', [1, 17, 16], 16, 'diagonal', 'tiara_gelo', 'cristais', 'Cada dobra do tecido segue uma conta que só ele entende.', { nv: 45, mata: [['elemental_gelo', 'guerreiro_gelo', 'brutamontes'], 150], itens: { cristal_gelo: 40 }, ouro: 30000 }, { itens: { cristal_gelo: 80 }, ouro: 40000 }, { itens: { ametista: 30 }, ouro: 60000 }),
  T('eclipse', 'arcanista', 'Voz do Eclipse', [4, 14, 4], 13, 'faixa', 'halo', 'orbes', 'Fala pouco. Quando fala, a luz diminui.', { nv: 90, mata: [['cinzento', 'arauto', 'elemental_fogo'], 300], itens: { essencia: 10 }, ouro: 150000 }, { itens: { ametista: 40, essencia: 10 }, ouro: 200000 }, { itens: { fragmento_abissal: 10, essencia: 20 }, ouro: 300000 }),
  T('jardim', 'ritualista', 'Jardim da Selva', [20, 21, 5], 12, 'ombro', 'flores', 'cesto', 'As ervas mais teimosas crescem na barra desta túnica.', { nv: 20, mata: [['ent_jovem', 'cobra_venenosa', 'sapo'], 80], itens: { seda_aranha: 10 }, ouro: 5000 }, { itens: { seda_aranha: 25 }, ouro: 10000 }, { itens: { pele_lobo: 25 }, ouro: 15000 }),
  T('ossario', 'ritualista', 'Guarda do Ossário', [2, 3, 4], 1, 'costelas', 'galhada', 'ossos', 'Os mortos do Vale de Ossos têm quem fale por eles.', { nv: 45, mata: [['mumia', 'guardiao_tumba', 'espectro', 'necromante'], 150], itens: { osso: 60 }, ouro: 30000 }, { itens: { osso: 120 }, ouro: 40000 }, { itens: { esmeralda: 30 }, ouro: 60000 }),
  T('aurora', 'ritualista', 'Coro da Aurora', [12, 1, 8], 8, 'barrado', 'halo', 'asas_luz', 'Canta antes do sol, para ele não se atrasar.', { nv: 90, mata: [['ent_anciao', 'arauto', 'dragao'], 300], itens: { esmeralda: 25 }, ouro: 150000 }, { itens: { esmeralda: 40, essencia: 10 }, ouro: 200000 }, { itens: { fragmento_abissal: 10, essencia: 20 }, ouro: 300000 }),
  T('marujo', '', 'Marujo do Porto', [1, 15, 5], 15, 'listras', 'lenco', 'mochilao', 'Cheira a sal mesmo longe do mar.', { nv: 25, mata: [['pirata', 'pirata_atirador', 'tritao'], 100], itens: { escama: 10 }, ouro: 8000 }, { itens: { perola: 5 }, ouro: 12000 }, { itens: { escama: 30 }, ouro: 18000 }),
  T('colheita', '', 'Festa da Colheita', [9, 5, 5], 8, 'metade', 'chapeu_pena', 'lanterna', 'Roupa de festa, remendada com orgulho.', { nv: 30, ach: 'cacador_1000', itens: { carne: 50 }, ouro: 10000 }, { itens: { carne: 100 }, ouro: 15000 }, { itens: { rubi: 5 }, ouro: 25000 }),
  T('abismo', '', 'Passo do Abismo', [4, 18, 4], 18, 'escamas', 'chifres', 'cristais', 'Só veste quem desceu até o andar 25 e contou os degraus na volta.', { nv: 60, fundo: 25, itens: { ametista: 20 }, ouro: 80000 }, { fundo: 40, itens: { ametista: 30 }, ouro: 120000 }, { fundo: 60, itens: { fragmento_abissal: 10 }, ouro: 200000 }),
];
const POR = Object.fromEntries(RV.TRAJES.map((t, i) => [t.id, i + 1]));
RV.trajeDe = (n) => RV.TRAJES[(n | 0) - 1] || null;
RV.trajeServe = (t, voc) => !!t && (!t.voc || t.voc === voc);
// pedaço do visual que vai na rede: cores . traje . acessórios
RV.trajeLook = (o, voc) => { const n = own(POR, o && o.t) || 0; return n && RV.trajeServe(RV.TRAJES[n - 1], voc) ? `${n}.${(o.a | 0) & 6}` : ''; };
const lookOf = RV.lookOf;
RV.lookOf = (voc, o) => { const t = RV.trajeLook(o, voc), base = lookOf(voc, o); if (!t) return base; const p = base.split(':'); return p.slice(0, 3).join(':') + ':' + RV.coresDoTraje(o.cores).join('.') + '.' + t; };

// ---------------------------------------------------------------- montarias: onde cada uma se consegue
if (RV.MOUNTS) {
  const m = RV.MOUNTS, add = (k, speed, desc, pede) => { if (m[k]) Object.assign(m[k], { speed, desc, pede }); };
  if (!m.montaria_cavalo) { m.montaria_cavalo = { name: 'Cavalo Castanho', speed: 16, look: { t: 'quad', c: '#96643c', b: '#3a2418', e: 'round' } }; RV.ITEMS.montaria_cavalo = { name: 'Cavalo Castanho', mount: 'montaria_cavalo', sell: 0, spr: { k: 'gem', c: '#96643c', c2: '#3a2418' } }; }
  add('montaria_cavalo', 16, 'Manso, paciente e com fome o dia inteiro.', { nv: 20, itens: { presa: 5 }, ouro: 25000 });
  add('montaria_lobo', 18, 'Cresceu na estrebaria, mas ainda uiva.', { nv: 30, mata: [['lobo', 'lobo_gelido', 'lobo_lunar'], 200], itens: { carne: 60, pele_lobo: 20 }, ouro: 40000 });
  add('montaria_javali', 18, 'Só para quando quer.', { nv: 40, mata: [['javali', 'urso'], 200], itens: { presa: 60 }, ouro: 50000 });
  add('montaria_lagarto', 20, 'Dorme ao sol e corre na areia quente.', { nv: 50, mata: [['escorpiao', 'escaravelho', 'verme_areia', 'crocodilo'], 250], itens: { escama: 60 }, ouro: 80000 });
  add('montaria_urso', 20, 'A placa foi ideia dele.', { nv: 60, ach: 'cacador_1000', itens: { barra_ferro: 30, carne: 100 }, ouro: 100000 });
  add('montaria_rena', 22, 'Só aparece no inverno e só segue quem traz sinos.', { nv: 10, itens: { sino_prata: 10 }, ouro: 0 });
  add('montaria_draco', 26, 'Nasceu no covil e escolheu ir embora.', { nv: 100, mata: [['dragao_jovem', 'dragao'], 500], itens: { escama: 200, rubi: 50 }, ouro: 400000 });
  add('montaria_abissal', 30, 'Não deixa pegadas. Às vezes, nem sombra.', { nv: 80, fundo: 50, itens: { fragmento_abissal: 20, essencia: 30 }, ouro: 500000 });
  if (RV.ITEMS.sino_prata) RV.ITEMS.sino_prata.desc = 'Juvenal, o Estribeiro, troca dez sinos pela Rena da Geada.';
}
if (RV.NPCS) Object.assign(RV.NPCS, {
  alfaiate: { name: 'Odila, a Alfaiate', traje: 'p:ritualista:#8a5a7a,#a04aa8,#5a3490,#2a1a2a,f:13.14.0', look: { skin: '#c89068', hk: 'hair', head: '#8a5a7a', body: '#a04aa8', legs: '#5a3490', feet: '#2a1a2a' }, greet: 'Linha, agulha e uma boa história, {name}: é só disso que um traje precisa. Quer ver os {trajes}?',
    keys: { história: 'Cada traje conta por onde você andou. Por isso não vendo pronto: você me traz a prova e o material, eu costuro.' } },
  estribeiro: { name: 'Juvenal, o Estribeiro', traje: 'p:batedor:#5a4a3a,#7a4a2a,#5a3a1a,#2a1a1a:5.6.5', look: { skin: '#b07848', hk: 'hat', head: '#5a4a3a', body: '#7a4a2a', legs: '#5a3a1a', feet: '#2a1a1a' }, greet: 'Cuidado onde pisa, {name}. Veio ver as {montarias}?',
    keys: { cuidado: 'Bicho nenhum gosta de guerra: se outro Marcado acertar você, ele foge e só volta quando a briga acabar.' } },
});

const W = RV.World && RV.World.prototype; if (!W) return;
const cheb = (a, b) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));
// linhas do pedido: [texto, tem, precisa]
W.pedidoLinhas = function (p, q) {
  const l = []; if (q.nv) l.push(['nv', '', p.level, q.nv]); if (q.mata) l.push(['mata', q.mata[0].map((k) => RV.MONSTERS[k].name).join(', '), q.mata[0].reduce((a, k) => a + ((p.bestiary || {})[k] | 0), 0), q.mata[1]]);
  if (q.fundo) l.push(['fundo', '', p.depth || 0, q.fundo]); if (q.ach) l.push(['ach', (RV.ACHIEVEMENTS.find((a) => a.id === q.ach) || {}).nome || q.ach, (p.ach || {})[q.ach] ? 1 : 0, 1]);
  for (const k in q.itens || {}) l.push(['item', k, this.count(p, k), q.itens[k]]); if (q.ouro) l.push(['ouro', '', p.gold, q.ouro]); return l;
};
W.pedidoOk = function (p, q) { return this.pedidoLinhas(p, q).every((x) => x[2] >= x[3]); };
W.pedidoPaga = function (p, q) { for (const k in q.itens || {}) this.removeItem(p, k, q.itens[k]); p.gold -= q.ouro || 0; p.dirty.inv = 1; p.dirty.stats = 1; };
const perto = (w, p, key) => [...w.entsOn(p.map)].some((e) => e.kind === 'npc' && e.key === key && cheb(e, p) <= 4);
W.trajesManda = function (p, abre) {
  this.sendTo(p, { t: 'trajes', abre: abre | 0, tem: p.trajes || {}, t1: (p.outfit || {}).t || '', a: ((p.outfit || {}).a | 0) & 6, mounts: p.mounts || [], mount: p.mount || '', perto: [perto(this, p, 'alfaiate') ? 1 : 0, perto(this, p, 'estribeiro') ? 1 : 0],
    tr: RV.TRAJES.filter((t) => RV.trajeServe(t, p.voc)).map((t) => { const b = (p.trajes || {})[t.id] | 0, i = !(b & 1) ? 0 : !(b & 2) ? 1 : !(b & 4) ? 2 : -1; return [t.id, b, i, i < 0 ? [] : this.pedidoLinhas(p, t.pede[i])]; }),
    mt: Object.keys(RV.MOUNTS).filter((k) => RV.MOUNTS[k].pede).sort((a, b) => RV.MOUNTS[a].speed - RV.MOUNTS[b].speed || RV.MOUNTS[a].pede.nv - RV.MOUNTS[b].pede.nv).map((k) => [k, (p.mounts || []).includes(k) ? 1 : 0, (p.mounts || []).includes(k) ? [] : this.pedidoLinhas(p, RV.MOUNTS[k].pede)]) });
};
W.trajeEntrega = function (p, id) {
  const n = own(POR, String(id)), t = n && RV.TRAJES[n - 1], diz = (x) => this.msg(p, 'log', x); if (!RV.trajeServe(t, p.voc)) return; if (!perto(this, p, 'alfaiate')) return diz('Fale com Odila, a Alfaiate, em qualquer cidade.');
  p.trajes = p.trajes || {}; const b = p.trajes[t.id] | 0, i = !(b & 1) ? 0 : !(b & 2) ? 1 : !(b & 4) ? 2 : -1; if (i < 0) return; if (!this.pedidoOk(p, t.pede[i])) return diz('Ainda falta alguma coisa para esse traje.');
  this.pedidoPaga(p, t.pede[i]); p.trajes[t.id] = b | (1 << i); const a = i ? (((p.outfit || {}).t === t.id ? p.outfit.a | 0 : 0) | (1 << i)) & 6 : 0; p.outfit = Object.assign({}, p.outfit, { t: t.id, a }); this.fx(p.map, p.x, p.y, 'holy');
  diz(i ? `Novo acessório: ${t.nome}.` : `Novo traje: ${t.nome}.`); if (this.checkAch) this.checkAch(p); if (this.onSave) this.onSave(p); this.trajesManda(p);
};
W.learnMount = function (p, k) { p.mounts = p.mounts || []; if (!RV.MOUNTS[k] || p.mounts.includes(k)) return false; p.mounts.push(k); this.msg(p, 'log', `Nova montaria: ${RV.MOUNTS[k].name}. Use o botão Montar, ao lado do seu equipamento.`); if (this.checkAch) this.checkAch(p); if (this.onSave) this.onSave(p); return true; };
W.montariaEntrega = function (p, k) {
  const m = own(RV.MOUNTS, String(k)), diz = (x) => this.msg(p, 'log', x); if (!m || !m.pede || (p.mounts || []).includes(k)) return; if (!perto(this, p, 'estribeiro')) return diz('Fale com Juvenal, o Estribeiro, em qualquer cidade.');
  if (!this.pedidoOk(p, m.pede)) return diz('Ainda falta alguma coisa para essa montaria.'); this.pedidoPaga(p, m.pede); this.learnMount(p, k); this.toggleMount(p, k); this.trajesManda(p);
};
W.apeia = function (p, motivo) { if (!p.mount) return; p.ultMount = p.mount; p.mount = ''; this.recalc(p); p.dirty.stats = 1; if (motivo) this.msg(p, 'log', motivo); };
// sem k: monta na última usada ou desce
W.toggleMount = function (p, k) {
  const diz = (x) => this.msg(p, 'log', x); if (this.now < (p.montaT || 0)) return; p.montaT = this.now + 800;
  if (p.mount && (!k || p.mount === k)) return this.apeia(p, 'Você desceu da montaria.');
  k = k || ((p.mounts || []).includes(p.ultMount) ? p.ultMount : (p.mounts || [])[0]); if (!k) return diz('Você ainda não tem montaria. Procure Juvenal, o Estribeiro, em qualquer cidade.');
  if (!own(RV.MOUNTS, k) || !(p.mounts || []).includes(k)) return diz('Você não tem essa montaria.'); if (p.pzLock > this.now) return diz('Você não consegue montar no meio de uma luta entre jogadores.');
  p.mount = p.ultMount = k; this.recalc(p); p.dirty.stats = 1; diz(`Você montou: ${RV.MOUNTS[k].name}.`);
};
W.usaMontaria = function (p, i, k) { if ((p.mounts || []).includes(k)) return this.msg(p, 'log', 'Você já tem essa montaria.'); p.bp.splice(i, 1); p.dirty.inv = 1; this.learnMount(p, k); };
// quem entra: confere o que está salvo
W.trajesEntra = function (p) {
  p.mounts = (Array.isArray(p.mounts) ? p.mounts : []).filter((k, i, a) => own(RV.MOUNTS, k) && a.indexOf(k) === i); p.trajes = p.trajes && typeof p.trajes === 'object' ? p.trajes : {}; p.ultMount = p.mounts.includes(p.ultMount) ? p.ultMount : '';
  const o = p.outfit || {}, b = own(p.trajes, o.t) | 0; if (o.t && (!(b & 1) || !own(POR, o.t))) p.outfit = Object.assign({}, o, { t: '', a: 0 }); else if (o.a) p.outfit = Object.assign({}, o, { a: o.a & b & 6 });
};
W.handleTrajes = function (p, m) {
  switch (m.t) {
    case 'trajes': if (this.now >= (p.trVerT || 0)) { p.trVerT = this.now + 300; this.trajesManda(p, m.v === 2 ? 2 : 1); } return true;
    case 'trajeEntrega': this.trajeEntrega(p, m.id); return true;
    case 'montaEntrega': this.montariaEntrega(p, m.k); return true;
    case 'monta': this.toggleMount(p, typeof m.k === 'string' ? m.k : ''); return true;
    case 'traje': { if (this.now < (p.trajeT || 0)) return true; p.trajeT = this.now + 1000; const o = { cores: RV.coresDoTraje(m.c) };
      if (m.id !== undefined) { const id = String(m.id || ''), b = own(p.trajes, id) | 0, n = own(POR, id); if (!id) Object.assign(o, { t: '', a: 0 }); else if (n && b & 1 && RV.trajeServe(RV.TRAJES[n - 1], p.voc)) Object.assign(o, { t: id, a: (m.a | 0) & b & 6 }); }
      p.outfit = Object.assign({}, p.outfit, o); return true; }
  } return false;
};
if (RV.ACHIEVEMENTS) RV.ACHIEVEMENTS.push(
  { id: 'montaria', nome: 'Boa Companhia', titulo: 'Cavaleiro', desc: 'Tenha uma montaria.', ok: (p) => (p.mounts || []).length >= 1 },
  { id: 'estrebaria', nome: 'Estrebaria Cheia', titulo: 'Senhor da Estrebaria', desc: 'Tenha cinco montarias.', ok: (p) => (p.mounts || []).length >= 5 },
  { id: 'guarda_roupa', nome: 'Guarda-Roupa', titulo: 'Bem-Vestido', desc: 'Ganhe três trajes.', ok: (p) => Object.values(p.trajes || {}).filter((b) => b & 1).length >= 3 });
})();
