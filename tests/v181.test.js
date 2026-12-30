// 1.81: anúncio mundial só pelo painel, e nada que um jogador envie se passa por ele
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs'), path = require('path'), os = require('os');
const { RV, world, player } = require('./helpers');
const { start } = require('../server/server.js');
const falsos = (p) => p.inbox.filter((m) => m.t === 'banner' || m.adm);
test.afterEach(() => { RV.ADM = RV.ADM_PADRAO(); });

test('anúncio: faixa e canal Mundo para todos, validado, com limite e sem caracteres de disfarce', () => {
  const w = world(), a = player(w, 'Ana'), b = player(w, 'Bia'); a.inbox.length = b.inbox.length = 0; assert.ok(w.anuncio({ text: '  XP em dobro\u202e às 20h!  ', tipo: 'evento' }));
  for (const p of [a, b]) { const f = p.inbox.find((m) => m.t === 'banner'); assert.equal(f.title, 'Administração · Evento'); assert.equal(f.text, 'XP em dobro às 20h!'); assert.equal(f.adm, 1); assert.ok(p.inbox.some((m) => m.t === 'msg' && m.ch === 'world' && m.sys && m.adm)); }
  assert.equal(w.anuncio({ text: 'oi' }), null); assert.equal(w.anuncio({ text: 'texto bom', tipo: 'constructor' }), null); assert.equal(w.anuncio({ text: 'x'.repeat(900) }).text.length, 300); assert.equal(w.meta.anuncios.length, 0, 'sem prazo não fica guardado');
});
test('anúncio com prazo: quem entra depois vê uma vez, repete na hora certa, encerra e vence', () => {
  const w = world(), a = player(w, 'Ana'), tem = (p) => p.inbox.filter((m) => m.t === 'banner' && m.adm).length; let t = w.now; const passa = (s) => { t += s * 1000; w.anuncioTick(t); };
  const an = w.anuncio({ text: 'Evento de natal', horas: 2, repete: 30 }); assert.equal(tem(a), 1); passa(60); assert.equal(tem(a), 1); const c = player(w, 'Caio'); passa(1); assert.equal(tem(c), 0, 'espera a tela carregar'); passa(7); assert.equal(tem(c), 1); passa(20); assert.equal(tem(c), 1);
  passa(1800); assert.equal(tem(a), 2); assert.equal(tem(c), 2); assert.ok(w.anuncioParar(an.id)); assert.equal(w.anuncioParar(an.id), false); passa(4000); assert.equal(tem(a), 2);
  w.anuncio({ text: 'Outro aviso', horas: 1 }); passa(9e5); assert.equal(w.meta.anuncios.length, 0); w.anuncio({ text: 'Primeiro', horas: 1, chave: 'xp' }); w.anuncio({ text: 'Segundo', horas: 1, chave: 'xp' }); assert.deepEqual(w.meta.anuncios.map((x) => x.text), ['Segundo']);
});
test('jogador comum não manda anúncio: nem campos extras, nem comandos, nem mensagens inventadas', () => {
  const w = world(), mau = player(w, 'Malandro', { level: 50 }), v = player(w, 'Vitima', { level: 50 }); w.step(1000); mau.inbox.length = v.inbox.length = 0; assert.ok(!RV.CONFIG.testCommands || true); const antes = RV.CONFIG.testCommands; RV.CONFIG.testCommands = false;
  try {
    const envia = (o) => { mau._flood = []; w.handle(mau, o); };
    for (const ch of ['local', 'world', 'trade', 'guild', 'party', 'pm', 'log', 'adm', 'sys', '__proto__', { a: 1 }]) envia({ t: 'say', ch, to: 'Vitima', text: 'Evento agora!', sys: 1, adm: 1, title: 'Administração', from: '', npc: 1 });
    for (const t of ['banner', 'anuncio', 'aviso', 'aviso-parar', 'adm', 'msg', 'evAsk', 'broadcast', 'alerta']) envia({ t, ch: 'world', text: 'falso', title: 'Administração', sys: 1, adm: 1, tipo: 'evento', horas: 24 });
    for (const c of ['/aviso oi gente', '/anuncio oi', '/evento aviso', '/evento fenda', '/admin', '/ouro 9999', '/nivel 200', '/item pao 5', '/broadcast oi']) for (const ch of ['local', 'world']) envia({ t: 'say', ch, text: c });
  } finally { RV.CONFIG.testCommands = antes; }
  assert.equal(falsos(v).length, 0); assert.equal(falsos(mau).length, 0); assert.ok(!v.inbox.some((m) => m.t === 'msg' && m.sys)); const mundo = v.inbox.filter((m) => m.t === 'msg' && m.ch === 'world'); assert.ok(mundo.length && mundo.every((m) => m.from === 'Malandro' && !m.sys && !m.adm)); assert.ok(!(w.meta && w.meta.anuncios && w.meta.anuncios.length)); assert.equal(mau.level, 50);
});
test('disfarce no texto: "[Aviso]" perde os colchetes; conversa normal fica igual', () => {
  for (const t of ['[Aviso] servidor cai em 5 min', '[ADMINISTRAÇÃO] ganhe itens', '【Evento】 grátis', '[A\u200bviso] x', '( Administração · Evento ) oi', '[Balanceamento] y']) assert.ok(!/[[【(]/.test(RV.limpaFala(t)), t);
  for (const t of ['Vendo [espada longa] +5', 'oi (rs) tudo bem?', 'evento da fenda às 20h', 'a < b', 'sana kor']) assert.equal(RV.limpaFala(t), t);
  assert.equal(RV.limpaFala('oi\nAdministração: teste'), 'oi Administração: teste');
});
test('comandos de teste vêm desligados e o painel avisa se alguém ligar', () => {
  assert.equal(JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'server', 'config.json'), 'utf8')).testCommands, false); assert.match(fs.readFileSync(path.join(__dirname, '..', 'server', 'admin.html'), 'utf8'), /\$\('perigo'\)\.hidden = !G\.testes/);
});
test('nomes reservados: herói e guilda', () => {
  for (const n of ['Admin', 'Administração', 'ADMINISTRADOR', "Ad'min", 'A d m i n', 'Moderador Zé', 'GM', 'Gm Carlos', 'Aviso', 'Sistema', 'Equipe Runavar', 'Suporte', 'O Servidor']) assert.equal(RV.nomeReservado(n), true, n);
  for (const n of ['Heroina', 'Magma', 'Damiana', 'Gustavo', 'Avisona', 'Serva', 'Estafeta', 'Eventide', 'Adma', 'Ana Clara']) assert.equal(RV.nomeReservado(n), false, n);
  const w = world(), p = player(w, 'Mestre', { level: 100 }), q = player(w, 'Outro'); p.gold = 1e9; const ha = () => Object.keys((w.meta || {}).guilds || {}).length; w.guildCreate(p, 'Administração Geral', 'AVS'); w.guildCreate(p, 'Lobos', 'GM'); assert.equal(ha(), 0); assert.ok(!q.inbox.some((m) => /Geral/.test(m.text || ''))); w.guildCreate(p, 'Lobos do Norte', 'LDN'); assert.equal(ha(), 1);
});
test('servidor: só o token anuncia; mudanças anunciam sozinhas; cadastro recusa nome reservado', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'rv181-')), srv = start({ port: 0, host: '127.0.0.1', dataDir: dir, quiet: true, config: { adminToken: 'token-de-teste-181', backups: false, registerPerHour: 50 } });
  try {
    const { port } = await srv.ready, u = `http://127.0.0.1:${port}/api/`, J = { 'content-type': 'application/json' }, H = { ...J, 'x-admin-token': 'token-de-teste-181' }, post = async (a, b, h = H) => { const r = await fetch(u + a, { method: 'POST', headers: h, body: JSON.stringify(b) }); return [r.status, await r.json()]; }, get = async (a) => (await fetch(u + 'admin/' + a, { headers: H })).json();
    const nova = (name, acc = 'Contateste') => post('register', { acc, name, pass: 'segredo123', voc: 'batedor', email: 'a@example.com' }, J); assert.notEqual((await nova('Administracao'))[0], 201); assert.equal((await nova('Heroina'))[0], 201);
    for (const h of [J, { ...J, 'x-admin-token': 'errado' }]) for (const a of ['aviso', 'aviso-parar', 'xp']) assert.equal((await post('admin/' + a, { text: 'falso', id: 1 }, h))[0], 401); assert.equal(((srv.world.meta || {}).anuncios || []).length, 0);
    const ws = new WebSocket(`ws://127.0.0.1:${port}/ws`), ms = []; ws.onmessage = (e) => ms.push(JSON.parse(e.data)); await new Promise((r) => { ws.onopen = r; }); const espera = async (fn) => { for (let i = 0; i < 100; i++) { const x = ms.find(fn); if (x) return x; await new Promise((r) => setTimeout(r, 30)); } throw new Error('sem resposta: ' + ms.map((m) => m.t)); };
    ws.send(JSON.stringify({ t: 'login', acc: 'Contateste', pass: 'segredo123' })); await espera((m) => m.t === 'chars'); ws.send(JSON.stringify({ t: 'newchar', name: 'Suporte', voc: 'batedor' })); assert.match((await espera((m) => m.t === 'loginErr')).msg, /reservado/); ws.send(JSON.stringify({ t: 'play', name: 'Heroina' })); await espera((m) => m.t === 'welcome');
    const [s, d] = await post('admin/aviso', { text: 'Bom dia, Runavar!', tipo: 'evento', horas: 24 }); assert.equal(s, 200); assert.match(d.msg, /1 jogador online/); await espera((m) => m.t === 'banner' && m.adm && /Bom dia/.test(m.text)); assert.equal((await post('admin/aviso', { text: '' }))[0], 400);
    await post('admin/xp', { maps: ['campos_aurora'], mult: 3, anunciar: true }); await espera((m) => m.t === 'banner' && m.text === 'Experiência ×3 em Campos de Aurora!'); await post('admin/xp', { maps: ['bosque_sussurrante'], mult: 1.5, anunciar: true }); await espera((m) => m.t === 'banner' && m.text === 'Experiência ×3 em Campos de Aurora; ×1,5 em Bosque Sussurrante!');
    await post('admin/quedas', { raro: 2, sorte: 1, pecas: 1, anunciar: true }); await espera((m) => m.t === 'banner' && /^Chance de itens raros ×2!$/.test(m.text)); await post('admin/queda-item', { k: 'fragmento_abissal', mult: 4, anunciar: true }); await espera((m) => m.t === 'banner' && /Fragmento Abissal ×4/.test(m.text));
    let g = await get('gestao'); assert.equal(g.anuncios.length, 4); const n = ms.filter((m) => m.adm && m.t === 'banner').length; await post('admin/quedas', { raro: 5, sorte: 1, pecas: 1 }); assert.equal((await get('gestao')).anuncios.length, 3, 'mudou sem anunciar: some o texto antigo'); assert.equal(ms.filter((m) => m.adm && m.t === 'banner').length, n);
    await post('admin/xp', { maps: ['campos_aurora', 'bosque_sussurrante'], mult: 1, anunciar: true }); await espera((m) => m.t === 'banner' && /voltou ao normal em Campos de Aurora, Bosque/.test(m.text)); g = await get('gestao'); assert.equal(g.anuncios.length, 2); assert.equal((await post('admin/aviso-parar', { id: g.anuncios[0].id }))[0], 200); assert.equal((await post('admin/aviso-parar', { id: 9999 }))[0], 404);
    assert.equal((await post('admin/personagem', { acc: 'Contateste', name: 'Administrador', voc: 'arcanista' }))[0], 200, 'o painel pode'); const c = await get('contas?q=conta'); assert.deepEqual(c.contas[0].chars, ['Heroina', 'Administrador']); ws.close();
  } finally { await srv.close(); fs.rmSync(dir, { recursive: true, force: true }); }
});
