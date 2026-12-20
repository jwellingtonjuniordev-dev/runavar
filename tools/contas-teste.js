#!/usr/bin/env node
// Cria três contas de TESTE num servidor LOCAL com comandos de teste ligados ({"testCommands": true}):
//   iniciante (nível 1, Guardião, só o equipamento inicial)
//   casual    (nível 35, Batedor, ouro e poções de quem joga de vez em quando)
//   pro       (nível 200, Arcanista, equipamento da faixa t4 (nível 200), fragmentos e muito ouro)
// Uso:   node tools/contas-teste.js [http://localhost:7199]
// As senhas são geradas na hora e gravadas em contas-teste.json, na pasta atual (fora do Git).
// Recusa servidores que não sejam localhost: nunca rode isto contra o servidor dos jogadores.
const fs = require('fs'), crypto = require('crypto');
const base = (process.argv[2] || 'http://localhost:7199').replace(/\/$/, '');
const host = new URL(base).hostname;
if (!['localhost', '127.0.0.1', '[::1]'].includes(host)) { console.error('Só para servidor de teste local (localhost).'); process.exit(1); }

const PERFIS = [
  { tipo: 'iniciante', nome: 'Teste Iniciante', voc: 'guardiao', cmds: [] },
  { tipo: 'casual', nome: 'Teste Casual', voc: 'batedor', cmds: ['/nivel 35', '/ouro 20000', '/item pocao_vida 30', '/item pocao_mana 20', '/item arco_longo 1', '/item gibao_rastreador 1', '/item botas_rastreador 1'] },
  { tipo: 'pro', nome: 'Teste Pro', voc: 'arcanista', cmds: ['/nivel 200', '/ouro 500000', '/fragmentos', '/item t4_varinha 1', '/item t4_manto 1', '/item t4_capuz 1', '/item t4_grevas 1', '/item t4_botas 1', '/item pocao_vida_suprema 100', '/item pocao_mana_suprema 100'] },
];

function sessao(p, pass) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(base.replace(/^http/, 'ws') + '/ws'); const t = setTimeout(() => { ws.close(); reject(new Error('sem resposta do servidor')); }, 15000);
    let dentro = false;
    ws.onopen = () => ws.send(JSON.stringify({ t: 'login', name: p.nome, pass, create: { voc: p.voc, email: `${p.tipo}@exemplo.test` } }));
    ws.onerror = (e) => { clearTimeout(t); reject(new Error('falha na conexão: ' + (e.message || 'WebSocket'))); };
    ws.onmessage = async (ev) => {
      let m; try { m = JSON.parse(ev.data); } catch (e) { return; }
      if (m.t === 'loginErr') { clearTimeout(t); ws.close(); return reject(new Error(m.msg)); }
      if (!dentro && (m.t === 'init' || m.t === 'welcome' || m.t === 'enter' || m.t === 'map' || m.t === 'state')) {
        dentro = true;
        for (const c of p.cmds) { ws.send(JSON.stringify({ t: 'say', ch: 'local', text: c })); await new Promise((r) => setTimeout(r, 250)); }
        ws.send(JSON.stringify({ t: 'autopts', v: true })); // distribui os pontos de atributo do nível ganho
        setTimeout(() => { clearTimeout(t); ws.send(JSON.stringify({ t: 'logout' })); setTimeout(() => { ws.close(); resolve(); }, 500); }, 800);
      }
    };
  });
}

(async () => {
  const st = await fetch(base + '/api/status').then((r) => r.json()).catch(() => null);
  if (!st) { console.error('Servidor não respondeu em ' + base); process.exit(1); }
  const out = [];
  for (const p of PERFIS) {
    const pass = 'teste-' + crypto.randomBytes(6).toString('hex');
    try { await sessao(p, pass); out.push({ perfil: p.tipo, personagem: p.nome, senha: pass, vocacao: p.voc }); console.log(`ok: ${p.tipo} → ${p.nome}`); }
    catch (e) { console.error(`falhou: ${p.tipo} → ${e.message}`); }
  }
  fs.writeFileSync('contas-teste.json', JSON.stringify({ servidor: base, criadas: new Date().toISOString(), contas: out }, null, 2));
  console.log('Gravado em contas-teste.json (não envie este arquivo ao Git).');
})();
