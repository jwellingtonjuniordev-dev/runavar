// RUNAVAR — mecânicas clássicas de MMORPG com a cara do Runavar (1.83 a 1.85)
// ------------------------------------------------------------------------------------------------
// 1. Runas: pedras gravadas de uso manual, à venda com Yara ou gravadas por quem domina a magia.
// 2. Campos: brasa, musgo e raio que ficam no chão e ferem quem pisa.
// 3. Fôlego (campo "vigor"; na tela o nome é Fôlego, porque Vigor já é um atributo): descansado rende mais experiência; exausto rende metade. Vale para a caça manual e a automática.
// 4. Presas do dia: quatro criaturas por dia, uma por faixa de nível, com mais experiência e saque.
// 5. Treino longe do jogo: a habilidade escolhida melhora um pouco enquanto o herói descansa.
// 6. Estudo do bestiário e Marcas de Caçador: vantagens contra criaturas já estudadas.
// 7. Mochilas maiores e capacidade de carga.
(function () {
const RV = (globalThis.RV = globalThis.RV || {});
const own = (o, k) => (o && Object.hasOwn(o, k) ? o[k] : undefined);
// ---------------------------------------------------------------- dados
const R = (name, lvl, tipo, el, c, extra) => Object.assign({ name, lvl, stack: 1, use: 'runa', spr: { k: 'gem', c } }, extra, { runa: Object.assign({ tipo, el }, extra.runa) });
Object.assign(RV.ITEMS, {
  runa_branca: { name: 'Runa em Branco', stack: 1, spr: { k: 'gem', c: '#a8a49c' }, buy: 20 },
  runa_fagulha: R('Runa da Fagulha', 10, 'alvo', 'fire', '#ff8040', { buy: 40, runa: { f: [0.9, 8, 1.5, 16], mana: 90, n: 5 } }),
  runa_alento: R('Runa do Alento', 15, 'cura', 'heal', '#7af0a0', { buy: 90, runa: { f: [2.2, 40, 3.4, 70], mana: 140, n: 3 } }),
  runa_campo_brasa: R('Runa do Campo de Brasa', 18, 'campo', 'fire', '#e05020', { buy: 60, runa: { f: [0.35, 6, 0.6, 12], r: 1, dur: 20, mana: 160, n: 3 } }),
  runa_campo_musgo: R('Runa do Campo de Musgo', 18, 'campo', 'earth', '#60a040', { buy: 60, runa: { f: [0.25, 5, 0.45, 9], r: 1, dur: 30, mana: 160, n: 3 } }),
  runa_campo_raio: R('Runa do Campo de Raio', 25, 'campo', 'energy', '#9070e0', { buy: 80, runa: { f: [0.3, 5, 0.5, 10], r: 1, dur: 20, mana: 200, n: 3 } }),
  runa_clarao: R('Runa do Clarão', 30, 'area', 'fire', '#ffc040', { buy: 150, runa: { f: [1.2, 10, 2, 20], r: 2, mana: 260, n: 3 } }),
  runa_raiz: R('Runa da Raiz', 35, 'alvo', 'earth', '#408040', { buy: 130, runa: { f: [0.5, 5, 0.8, 9], slow: 6000, mana: 240, n: 3 } }),
  runa_ocaso: R('Runa do Ocaso', 45, 'alvo', 'death', '#6a3a8a', { buy: 220, runa: { f: [1.5, 14, 2.4, 28], mana: 320, n: 3 } }),
  runa_geada: R('Runa da Geada', 60, 'area', 'ice', '#80d0ff', { buy: 260, runa: { f: [1.6, 14, 2.6, 28], r: 2, mana: 420, n: 3 } }),
  mochila_viajante: { name: 'Mochila do Viajante', slot: 'back', cap: 8, lvl: 20, spr: { k: 'backpack', c: '#3a6a8a', c2: '#204050' }, buy: 8000, sell: 800 },
  mochila_cacador: { name: 'Mochila do Caçador', slot: 'back', cap: 16, lvl: 50, spr: { k: 'backpack', c: '#4a7a3a', c2: '#2a4a20' }, sell: 4000 },
  mochila_explorador: { name: 'Mochila do Explorador', slot: 'back', cap: 24, lvl: 90, spr: { k: 'backpack', c: '#8a3a3a', c2: '#501a1a' }, sell: 12000 },
});
RV.RUNAS = Object.keys(RV.ITEMS).filter((k) => RV.ITEMS[k].runa);
RV.RUNA_DUELO = 0.4; // entre jogadores a runa é um apoio, não decide o duelo
RV.RUNA_VOCS = ['arcanista', 'ritualista']; // quem sabe gravar; usar, todos usam
{ const y = RV.NPCS.yara.shop.buy; for (const k of ['runa_branca', ...RV.RUNAS]) if (!y.includes(k)) y.push(k); const m = RV.NPCS.mirela.shop.buy; if (!m.includes('mochila_viajante')) m.splice(m.indexOf('mochila') + 1, 0, 'mochila_viajante'); }
// quanto a runa faz para este herói (nível + domínio da magia; quem luta com armas aproveita metade da perícia)
RV.runaDano = (p, runa) => { const base = Math.max(p.ml + (p.bonusMl || 0), (p.skills?.melee?.lv || 0) / 2, (p.skills?.dist?.lv || 0) / 2), f = runa.f, l = p.level / 5; return [Math.floor(l + base * f[0] + f[1]), Math.floor(l + base * f[2] + f[3])]; };

// --- fôlego, em minutos
RV.VIGOR = { max: 42 * 60, descansado: 39 * 60, cansado: 14 * 60, bonus: 1.2, pena: 0.5, folga: 2 };
RV.vigorMult = (v) => (v == null || v > RV.VIGOR.descansado ? RV.VIGOR.bonus : v > RV.VIGOR.cansado ? 1 : RV.VIGOR.pena);

// --- presas do dia
RV.PRESA = { xp: 1.5, saque: 1.5, faixas: [[1, 16], [17, 49], [50, 109], [110, 999]] };
RV.nivelCriatura = (k) => { const md = RV.MONSTERS[k]; return md.lvl || Math.max(1, Math.round(Math.pow(md.xp, 0.62))); };
let candidatas = null, presaDia = '', presas = [];
RV.presasDoDia = (agora) => {
  const dia = new Date(agora || Date.now()).toISOString().slice(0, 10); if (dia === presaDia) return presas;
  if (!candidatas) { const ks = new Set(); for (const d of RV.MAPS) if (!d.evento && !d.throne && ['outdoor', 'cave', 'dungeon'].includes(d.kind) && !(d.abyss > 20) && !d.segredo) for (const [k] of d.mons || []) { const md = RV.MONSTERS[k]; if (md && !md.boss && !md.passive && md.xp > 0) ks.add(k); } candidatas = RV.PRESA.faixas.map(([a, b]) => [...ks].filter((k) => { const l = RV.nivelCriatura(k); return l >= a && l <= b; }).sort()); }
  let h = 2166136261; for (const c of 'runavar' + dia) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0;
  presaDia = dia; presas = candidatas.map((l, i) => { const r = RV.rng ? RV.rng((h ^ (i * 7919)) >>> 0) : Math.random; r(); r(); return l[Math.floor(r() * l.length)]; }).filter(Boolean); return presas;
};
RV.mapasDaCriatura = (k) => RV.MAPS.filter((d) => !d.evento && !d.segredo && (d.mons || []).some((x) => x[0] === k));

// --- estudo do bestiário
RV.ESTUDO = { comum: [25, 150, 500], chefe: [1, 5, 15] };
RV.estudo = (k, n) => { const l = RV.ESTUDO[RV.MONSTERS[k]?.boss ? 'chefe' : 'comum']; return n >= l[2] ? 3 : n >= l[1] ? 2 : n >= l[0] ? 1 : 0; };
RV.estudoPontos = (k) => { const l = RV.nivelCriatura(k); return (l < 10 ? 2 : l < 30 ? 5 : l < 60 ? 8 : l < 100 ? 12 : l < 150 ? 16 : 20) * (RV.MONSTERS[k].boss ? 2 : 1); };
RV.pontosDeEstudo = (best) => { let t = 0; for (const k in best || {}) if (own(RV.MONSTERS, k) && RV.estudo(k, best[k]) === 3) t += RV.estudoPontos(k); return t; };
RV.MARCAS = {
  brasa: { nome: 'Marca da Brasa', custo: 20, el: 'fire', cor: '#ff8040', d: 'Seus ataques têm 8% de chance de queimar 5% da vida máxima da criatura.' },
  geada: { nome: 'Marca da Geada', custo: 20, el: 'ice', cor: '#80d0ff', d: 'Seus ataques têm 8% de chance de congelar 5% da vida máxima da criatura.' },
  trovao: { nome: 'Marca do Trovão', custo: 20, el: 'energy', cor: '#b090ff', d: 'Seus ataques têm 8% de chance de descarregar 5% da vida máxima da criatura.' },
  ocaso: { nome: 'Marca do Ocaso', custo: 30, el: 'death', cor: '#a070c0', d: 'Seus ataques têm 8% de chance de ceifar 5% da vida máxima da criatura.' },
  esquiva: { nome: 'Marca da Esquiva', custo: 40, cor: '#e0e0e0', d: '10% de chance de escapar por completo de um golpe da criatura.' },
  espinho: { nome: 'Marca do Espinho', custo: 25, cor: '#80c060', d: '10% de chance de devolver à criatura o dano que ela causou.' },
  fartura: { nome: 'Marca da Fartura', custo: 50, cor: '#ffd040', d: 'A criatura deixa itens com 15% mais frequência.' },
  saber: { nome: 'Marca do Saber', custo: 50, cor: '#f0f0ff', d: 'A criatura dá 10% mais experiência.' },
  alento: { nome: 'Marca do Alento', custo: 40, cor: '#7af0a0', d: 'Seus ataques têm 8% de chance de devolver 5% da sua vida.' },
};
RV.marcasPagas = (ids) => (ids || []).reduce((a, id) => a + (own(RV.MARCAS, id) ? RV.MARCAS[id].custo : 0), 0);

// --- mochila e carga
RV.bpCap = (p) => { const b = p && p.eq && p.eq.back && RV.ITEMS[p.eq.back.k]; return ((RV.CONFIG && RV.CONFIG.bpSlots) || 40) + ((b && b.cap) || 0); };
const PESO = { rhand: 40, lhand: 50, body: 90, legs: 45, head: 25, feet: 18, back: 15, neck: 3, ring: 1, ammo: 0.3 };
RV.peso = (k) => { const it = own(RV.ITEMS, k); if (!it || it.quest) return 0; return it.slot ? PESO[it.slot] ?? 10 : it.runa || k === 'runa_branca' ? 0.6 : ['heal', 'mana'].includes(it.use) ? 0.8 : 0.5; };
RV.cargaDe = (bp) => (bp || []).reduce((a, s) => a + (s ? RV.peso(s.k) * s.n : 0), 0);
RV.cargaTotal = (p) => RV.cargaDe(p.bp) + (p.bolsas || []).reduce((a, b) => a + RV.cargaDe(b.itens), 0);
RV.CARGA = { guardiao: [600, 28], batedor: [550, 22], arcanista: [500, 16], ritualista: [500, 16] };
RV.cargaMax = (p) => { const [a, b] = RV.CARGA[p.voc] || [500, 16]; return Math.round(a + b * (p.level - 1) + 10 * ((p.attrs || {}).forca || 0)); };

// --- moradores (1.86): gente que passeia pelas cidades e dá dicas
Object.assign(RV.NPCS, {
  padeira: { name: 'Marta, a Padeira', anda: 1, traje: 'p:batedor:#8a5a2a,#c8a878,#7a5a3a,#3a2a1a,f:7.6.5', look: { skin: '#e8c0a0', hk: 'hair', head: '#8a5a2a', body: '#c8a878', legs: '#7a5a3a', feet: '#3a2a1a' }, greet: 'Bom dia, {name}! O forno acabou de abrir. Quer uma dica sobre {fôlego} ou {mochila}?',
    keys: { 'fôlego': 'Quem caça descansado aprende mais. Durma bem, ou fique um pouco aqui na cidade: seu fôlego volta aos poucos.', mochila: 'Mirela vende a Mochila do Viajante, com oito espaços a mais. As maiores a gente faz na bigorna.' } },
  pescador: { name: 'Nilo, o Pescador', anda: 1, traje: 'p:batedor:#8a7a4a,#3a5a6a,#4a4a3a,#2a2a1a:17.6.5', look: { skin: '#d0a070', hk: 'hat', head: '#8a7a4a', body: '#3a5a6a', legs: '#4a4a3a', feet: '#2a2a1a' }, greet: 'Eh, {name}. Os peixes hoje estão quietos. Conhece as {presas} do dia? E a {pesca}?',
    keys: { presas: 'Todo dia quatro criaturas rendem mais. O nome delas brilha em dourado. Abra Eventos para ver quais são.', pesca: 'Leve uma Vara de Pesca na mochila e toque na água. Peixe assado devolve vida.' } },
  guarda: { name: 'Guarda Edric', anda: 1, traje: 'p:guardiao:#a0a0a8,#5a5a6a,#4a4a50,#2a2a30:15.0.0', look: { skin: '#d8a878', hk: 'helm', head: '#a0a0a8', body: '#5a5a6a', legs: '#4a4a50', feet: '#2a2a30' }, greet: 'Ande em paz, {name}. Dentro da cidade ninguém fere ninguém. Posso falar das {runas} ou do {bestiário}.',
    keys: { runas: 'Pedra gravada não pede dom: qualquer vocação usa. Fale com Yara das Runas.', 'bestiário': 'Estude bem uma criatura e você aprende uma marca contra ela. Está tudo no Bestiário.' } },
  andarilha: { name: 'Lia, a Andarilha', anda: 1, traje: 'p:arcanista:#6a3a5a,#7a4a6a,#4a3a4a,#2a1a2a,f:18.18.0', look: { skin: '#b07848', hk: 'hood', head: '#6a3a5a', body: '#7a4a6a', legs: '#4a3a4a', feet: '#2a1a2a' }, greet: 'Já andei Runavar inteira, {name}. Quer saber de {trajes} ou de {grupo}?',
    keys: { trajes: 'Cansou das suas roupas? Toque em Traje, ao lado do seu equipamento, e escolha as cores que quiser.', grupo: 'Em Eventos há missões que só dois ou mais conseguem abrir. O prêmio compensa a companhia.' } },
});
const W = RV.World && RV.World.prototype; if (!W) return;
// receitas das mochilas (bigorna)
if (RV.RECIPES) RV.RECIPES.push({ k: 'mochila_cacador', n: 1, need: [['pele_lobo', 40], ['seda_aranha', 25], ['escama', 20]], gold: 30000, lvl: 3 }, { k: 'mochila_explorador', n: 1, need: [['mochila_cacador', 1], ['escama', 60], ['essencia', 5]], gold: 150000, lvl: 6 });
// criaturas que lançam magia às vezes carregam runas do próprio elemento
{ const POR = { fire: ['runa_fagulha', 'runa_campo_brasa', 'runa_clarao'], ice: ['runa_alento', 'runa_geada', 'runa_geada'], energy: ['runa_campo_raio', 'runa_campo_raio', 'runa_campo_raio'], death: ['runa_ocaso', 'runa_ocaso', 'runa_ocaso'], earth: ['runa_campo_musgo', 'runa_raiz', 'runa_raiz'], poison: ['runa_campo_musgo', 'runa_raiz', 'runa_raiz'] };
  for (const k in RV.MONSTERS) { const md = RV.MONSTERS[k], s = (md.spells || []).find((x) => POR[x.el]); if (!s || !md.loot || md.semPremio) continue; const l = RV.nivelCriatura(k), r = POR[s.el][l < 25 ? 0 : l < 60 ? 1 : 2]; if (!md.loot.some((x) => x[0] === r)) md.loot.push([r, md.boss ? 0.6 : 0.04, md.boss ? 8 : 2]); } }

const rnd = (a, b) => a + Math.floor(Math.random() * (b - a + 1)), cheb = (a, b) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));
const FX = { fire: 'fire', ice: 'ice', energy: 'energy', death: 'death', earth: 'poison', heal: 'heal' }, PJ = { fire: 'fire', ice: 'ice', energy: 'energy', death: 'death', earth: 'poison' };
const MIN = 60e3;

// ---------------------------------------------------------------- entrada, saída e relógio
W.classicoEntra = function (p) {
  const agora = this.now || Date.now(), fora = p.saiu ? Math.max(0, (agora - p.saiu) / MIN) : 0;
  p.vigor = Math.max(0, Math.min(RV.VIGOR.max, (p.vigor ?? RV.VIGOR.max) + fora / RV.VIGOR.folga)); p.vigorAt = 0; p.marcas = p.marcas || {}; p.marcasOk = p.marcasOk || [];
  const nomes = RV.presasDoDia(agora).map((k) => RV.MONSTERS[k].name).join(', '); this.msg(p, 'log', `Presas do dia: ${nomes}. Dão 50% mais experiência e saque.`);
  if (p.treino && fora >= 10) this.treinoFora(p, Math.min(720, fora));
};
W.treinoFora = function (p, min) {
  const nome = { melee: 'Combate', dist: 'Distância', shield: 'Escudo', magia: 'Nível Mágico' }[p.treino]; if (!nome) return;
  const antes = p.treino === 'magia' ? p.ml : p.skills[p.treino].lv;
  if (p.treino === 'magia') { let m = Math.floor(min * (6 + p.level / 4)); const mp = p.mp; while (m > 0) { const q = Math.min(200, m); this.spendMana(p, q); m -= q; } p.mp = mp; }
  else for (let i = Math.floor(min * 3); i > 0; i--) this.skillTry(p, p.treino);
  const depois = p.treino === 'magia' ? p.ml : p.skills[p.treino].lv;
  this.msg(p, 'log', `Treino longe do jogo: ${Math.floor(min / 60)} h ${Math.floor(min % 60)} min de ${nome}${depois > antes ? `, de ${antes} para ${depois}` : ''}.`); this.recalc(p);
};
W.classicoTick = function (now) {
  if (this.campos) this.camposTick(now);
  this.moradoresTick(now);
  if (now < (this._vigT || 0)) return; const dt = this._vigT ? 5000 : 0; this._vigT = now + 5000;
  for (const p of this.players.values()) if (p.vigor < RV.VIGOR.max && this.maps[p.map].isPZ(p.x, p.y)) { p.vigor = Math.min(RV.VIGOR.max, p.vigor + dt / MIN / RV.VIGOR.folga); p.dirty.stats = 1; }
};
// experiência de caça: vigor, presa do dia e Marca do Saber. O vigor só gasta o tempo em que se está caçando.
W.xpDaCaca = function (p, k) {
  const now = this.now, gasto = Math.min(MIN, now - (p.vigorAt || now)); p.vigorAt = now; const v = p.vigor ?? RV.VIGOR.max, mult = RV.vigorMult(v);
  p.vigor = Math.max(0, v - gasto / MIN); if (RV.vigorMult(p.vigor) < mult && mult === 1) this.msg(p, 'log', 'Seu herói está exausto: a caça rende metade da experiência até ele descansar numa cidade ou fora do jogo.');
  return mult * (RV.presasDoDia(now).includes(k) ? RV.PRESA.xp : 1) * (p.marcas && p.marcas.saber === k ? 1.1 : 1);
};
W.saqueDaCaca = function (killer, k) { return (RV.presasDoDia(this.now).includes(k) ? RV.PRESA.saque : 1) * (killer && killer.marcas && killer.marcas.fartura === k ? 1.15 : 1); };

// ---------------------------------------------------------------- runas
W.usaRuna = function (p, i, it, mira) { // mira: casa escolhida pelo jogador (1.89)
  const r = it.runa, m = this.maps[p.map], now = this.now;
  if (p.level < it.lvl) { this.msg(p, 'log', `Requer nível ${it.lvl}.`); return; }
  if (now < (p.itemCd.runa || 0)) { this.msg(p, 'log', 'Você está exausto.'); return; }
  if (mira && (!m.inb(mira.x, mira.y) || cheb(p, mira) > 7 || !this.los(p.map, p, mira))) { this.msg(p, 'log', 'Longe demais ou atrás de uma parede.'); return; }
  const alvo = mira ? this.at(p.map, mira.x, mira.y) : this.ents.get(p.target), [mn, mx] = RV.runaDano(p, r), roll = (v) => Math.ceil(rnd(mn, mx) * (v && v.kind === 'player' ? RV.RUNA_DUELO : 1)); let jogador = false;
  if (r.tipo === 'cura') { const a = alvo && alvo.kind === 'player' && this.sameParty(p, alvo) && !alvo.dead && alvo.map === p.map && cheb(p, alvo) <= 7 ? alvo : p; this.heal(a, roll()); }
  else {
    if (m.isPZ(p.x, p.y)) { this.msg(p, 'log', 'Magias ofensivas não funcionam em zona de proteção.'); return; }
    const bom = alvo && !alvo.dead && alvo.map === p.map && cheb(p, alvo) <= 7 && this.los(p.map, p, alvo) && this.canAttack(p, alvo, true) ? alvo : null;
    if (bom && bom.kind === 'player' && now < p.pvpCd) { this.msg(p, 'log', 'Você está exausto.'); return; }
    if (!bom && r.tipo !== 'campo' && !(mira && r.tipo === 'area')) { this.msg(p, 'log', 'Escolha um alvo ao alcance.'); return; }
    let c = bom || (mira && r.tipo !== 'alvo' ? mira : null); if (!c) { const d = p.dir & 3; c = { x: p.x + [0, 1, 0, -1][d] * 2, y: p.y + [-1, 0, 1, 0][d] * 2 }; if (!m.inb(c.x, c.y) || !this.los(p.map, p, c)) { this.msg(p, 'log', 'Não há espaço à sua frente.'); return; } }
    this.proj(p.map, p, c, PJ[r.el]);
    if (r.tipo === 'alvo') { jogador = c.kind === 'player'; const hp = c.hp, d = this.damage(p, c, roll(c), r.el, { manualSpell: true }); if (r.slow && d < hp) c.slowUntil = Math.max(c.slowUntil || 0, now + (jogador ? r.slow / 2 : r.slow)); }
    else {
      const cx = c.x, cy = c.y, R2 = r.r * r.r + 1;
      for (let dy = -r.r; dy <= r.r; dy++) for (let dx = -r.r; dx <= r.r; dx++) { const x = cx + dx, y = cy + dy; if (!m.inb(x, y) || !m.walkable(x, y) || m.isPZ(x, y)) continue;
        if (r.tipo === 'campo') { this.poeCampo(p.map, x, y, { el: r.el, d: [mn, mx], until: now + r.dur * 1000, dono: p.id }); continue; }
        if (dx * dx + dy * dy > R2) continue; const e = this.at(p.map, x, y);
        if (e && e !== p && e.kind !== 'npc' && this.canAttack(p, e, true) && !(e.kind === 'player' && now < p.pvpCd)) { if (e.kind === 'player') jogador = true; this.damage(p, e, roll(e), r.el, { manualSpell: true }); } else this.fx(p.map, x, y, FX[r.el], 'area'); }
    }
    if (jogador) { p.pvpCd = now + RV.CONFIG.pvpSpellMs; p.pzLock = Math.max(p.pzLock, now + RV.CONFIG.pzLockMs); }
  }
  this.event(p.map, p.x, p.y, ['cs', p.id, r.el, p.dir, 'magic']);
  p.itemCd.runa = now + 2000; this.sendTo(p, { t: 'cooldown', item: 'runa', duration: 2000 });
  const s = p.bp[i]; s.n--; if (s.n <= 0) p.bp.splice(i, 1); p.dirty.inv = 1; p.dirty.stats = 1;
};
W.gravaRuna = function (p, k) {
  const it = own(RV.ITEMS, k), r = it && it.runa; if (!r) return;
  if (!RV.RUNA_VOCS.includes(p.voc)) return this.msg(p, 'log', 'Só Arcanistas e Ritualistas sabem gravar runas. Yara das Runas vende todas.');
  if (p.level < it.lvl) return this.msg(p, 'log', `Requer nível ${it.lvl}.`);
  if (p.mp < r.mana) return this.msg(p, 'log', 'Mana insuficiente.');
  if (this.count(p, 'runa_branca') < 1) return this.msg(p, 'log', 'Você precisa de uma Runa em Branco. Yara das Runas vende.');
  if (!this.canAdd(p, k, r.n)) return this.msg(p, 'log', 'Sua mochila está cheia.');
  this.removeItem(p, 'runa_branca', 1); this.spendMana(p, r.mana); this.addItem(p, k, r.n); p.dirty.inv = 1; this.fx(p.map, p.x, p.y, 'mana');
  this.msg(p, 'log', `Você gravou ${r.n}x ${it.name}.`);
};

// ---------------------------------------------------------------- campos no chão
W.poeCampo = function (mi, x, y, c) { const g = ((this.campos ||= new Map()).get(mi)) || new Map(); this.campos.set(mi, g); if (g.size >= 400 && !g.has(x + ',' + y)) return; g.set(x + ',' + y, Object.assign({ x, y, next: 0 }, c)); this._camposV = (this._camposV | 0) + 1; };
W.camposTick = function (now) {
  if (now < (this._campoT || 0)) return; this._campoT = now + 250;
  for (const [mi, g] of this.campos) { for (const [k, c] of g) {
    if (now >= c.until) { g.delete(k); this._camposV++; continue; }
    if (now < c.next) continue; const e = this.at(mi, c.x, c.y); if (!e || e.dead || e.kind === 'npc') continue;
    const dono = c.dono ? this.ents.get(c.dono) : null; if (c.dono && (!dono || dono.map !== mi)) continue; // o campo só fere enquanto quem o fez está no mapa
    if (dono) { if (e === dono || (e.kind === 'player' && !this.canAttack(dono, e, true))) continue; } else if (e.kind !== 'player') continue;
    c.next = now + 1500; if (this.maps[mi].isPZ(e.x, e.y)) continue;
    const d = this.damage(dono, e, rnd(c.d[0], c.d[1]), c.el, { manualSpell: true, campo: 1 });
    if (d > 0 && !e.dead && c.el === 'energy') e.slowUntil = Math.max(e.slowUntil || 0, now + 1500);
    if (d > 0 && !e.dead && c.el === 'earth' && e.cond && !e.cond.poison) e.cond.poison = { dmg: Math.max(1, Math.floor(c.d[0] / 4)), left: 4, next: now + 2000 };
  } if (!g.size) this.campos.delete(mi); }
};
W.camposDe = function (p) { const g = this.campos && this.campos.get(p.map), o = []; if (g) for (const c of g.values()) if (Math.abs(c.x - p.x) <= RV.VISTA[0] && Math.abs(c.y - p.y) <= RV.VISTA[1]) o.push([c.x, c.y, c.el]); return o; };
// golpes preparados dos chefes deixam o chão ferindo por alguns segundos
W.campoDoChefe = function (e, tiles, el, d) { const cor = { fire: 'fire', energy: 'energy', earth: 'earth', poison: 'earth' }[el]; if (!cor) return; const m = this.maps[e.map]; for (const [x, y] of tiles) if (m.inb(x, y) && m.walkable(x, y) && !m.isPZ(x, y)) this.poeCampo(e.map, x, y, { el: cor, d: [Math.ceil(d[0] * 0.08), Math.ceil(d[1] * 0.12)], until: this.now + 4000, dono: 0, next: this.now + 1000 }); };

// ---------------------------------------------------------------- Marcas de Caçador
W.marcaAtaque = function (p, t, dano) {
  const mk = p.marcas; if (!mk) return;
  for (const id of ['brasa', 'geada', 'trovao', 'ocaso']) if (mk[id] === t.key && Math.random() < 0.08) { this.damage(p, t, Math.max(1, Math.round(t.maxHp * 0.05)), RV.MARCAS[id].el, { marca: 1 }); if (t.dead || t.hp <= 0) return; }
  if (mk.alento === t.key && Math.random() < 0.08 && p.hp < p.maxHp) this.heal(p, Math.round(p.maxHp * 0.05));
};
W.marcaDefesa = function (m, p, dano) { // devolve true se o golpe foi evitado
  const mk = p.marcas; if (!mk || !m.key) return false; // explosões não têm criatura (key): sem isto, marca vazia contava como igual
  if (mk.esquiva === m.key && Math.random() < 0.1) { this.fx(p.map, p.x, p.y, 'puff'); this.text(p.map, p.x, p.y, 'esquivou', '#e0e0e0'); return true; }
  if (mk.espinho === m.key && Math.random() < 0.1) this.damage(p, m, dano, 'phys', { marca: 1, pierce: 1 });
  return false;
};
W.usaMarca = function (p, id, k) {
  const mk = own(RV.MARCAS, id); if (!mk) return; p.marcas = p.marcas || {}; p.marcasOk = p.marcasOk || [];
  if (!p.marcasOk.includes(id)) {
    const livres = RV.pontosDeEstudo(p.bestiary) - RV.marcasPagas(p.marcasOk); if (livres < mk.custo) return this.msg(p, 'log', `Faltam pontos de estudo: ${mk.nome} custa ${mk.custo} e você tem ${livres}.`);
    p.marcasOk.push(id); this.msg(p, 'log', `Você aprendeu a ${mk.nome}. Escolha a criatura que vai recebê-la.`); this.fx(p.map, p.x, p.y, 'holy');
  } else if (!k) { if (p.marcas[id]) { delete p.marcas[id]; this.msg(p, 'log', `${mk.nome} retirada.`); } }
  else {
    const md = own(RV.MONSTERS, k); if (!md || md.boss || RV.estudo(k, (p.bestiary || {})[k] | 0) < 3) return this.msg(p, 'log', 'Só criaturas comuns com o estudo completo recebem marcas.');
    if (Object.entries(p.marcas).some(([i, c]) => c === k && i !== id)) return this.msg(p, 'log', 'Essa criatura já tem uma marca sua.');
    const custo = p.marcas[id] ? p.level * 50 : 0; if (p.gold < custo) return this.msg(p, 'log', `Trocar a criatura custa ${custo} moedas.`);
    p.gold -= custo; p.marcas[id] = k; p.dirty.inv = 1; this.msg(p, 'log', `${mk.nome} agora age contra ${md.name}.`);
  }
  this.sendTo(p, this.bestiarioMsg(p));
};
W.bestiarioMsg = function (p) { return { t: 'bestiary', b: p.bestiary || {}, mk: p.marcas || {}, ok: p.marcasOk || [] }; };

// ---------------------------------------------------------------- moradores
W.poeMoradores = function (m) {
  if (m.def.kind !== 'town') return; const r = RV.rng(m.w * 977 + m.idx * 131 + 7), cx = m.w >> 1, cy = m.h >> 1;
  ['padeira', 'pescador', 'guarda', 'andarilha', 'alfaiate', 'estribeiro'].filter((k) => RV.NPCS[k]).forEach((key) => { for (let t = 0; t < 200; t++) { const x = cx - 9 + Math.floor(r() * 19), y = cy - 7 + Math.floor(r() * 15); if (!this.moradorPode(m, x, y)) continue; this.addEnt({ kind: 'npc', key, name: RV.NPCS[key].name, map: m.idx, x, y, dir: 2, hp: 100, maxHp: 100, speed: 160, home: [x, y], anda: key === 'alfaiate' || key === 'estribeiro' ? 0 : 1 }); break; } });
};
W.moradorPode = function (m, x, y) { return this.free(m.idx, x, y) && !m.exitAt(x, y) && !(m.flags[m.i(x, y)] & 5) && (m.buildings || []).every((b) => Math.max(Math.abs(b.door[0] - x), Math.abs(b.door[1] - y)) > 1) && m.exits.every((e) => Math.max(Math.abs(e.x - x), Math.abs(e.y - y)) > 2); };
W.moradoresTick = function (now) {
  if (now < (this._morT || 0)) return; this._morT = now + 500;
  if (!this._mor) this._mor = [...this.ents.values()].filter((e) => e.anda);
  for (const e of this._mor) {
    if (now < (e.nextPasso || 0)) continue; const ps = this.playersOn(e.map); let perto = false, alguem = false; for (const p of ps) { if (p.map !== e.map) continue; alguem = true; if (p.talk === e.id && cheb(p, e) <= 4) perto = true; }
    e.nextPasso = now + 1500 + Math.random() * 3500; if (!alguem || perto) continue;
    const d = Math.floor(Math.random() * 4), x = e.x + [0, 1, 0, -1][d], y = e.y + [-1, 0, 1, 0][d]; e.dir = d; if (Math.abs(x - e.home[0]) > 7 || Math.abs(y - e.home[1]) > 7 || !this.moradorPode(this.maps[e.map], x, y)) continue;
    this.place(e, e.map, x, y); e.lastStep = 650;
  }
};
// ---------------------------------------------------------------- pedidos do jogador
W.handleClassico = function (p, m) {
  switch (m.t) {
    case 'runaFaz': this.gravaRuna(p, String(m.k)); return true;
    case 'marca': this.usaMarca(p, String(m.id), m.k ? String(m.k) : ''); return true;
    case 'traje': if (this.now < (p.trajeT || 0)) return true; p.trajeT = this.now + 1000; p.outfit = Object.assign({}, p.outfit, { cores: RV.coresDoTraje(m.c) }); return true;
    case 'treino': p.treino = ['melee', 'dist', 'shield', 'magia'].includes(m.v) ? m.v : ''; p.dirty.stats = 1; return true;
  }
  return false;
};
RV.cabemPeso = (p, k) => { const u = RV.peso(k); return u > 0 ? Math.max(0, Math.floor((RV.cargaMax(p) - RV.cargaTotal(p)) / u + 1e-9)) : 1e6; };
W.cabePeso = function (p, k, n) { return RV.cargaTotal(p) + RV.peso(k) * n <= RV.cargaMax(p); };
})();
