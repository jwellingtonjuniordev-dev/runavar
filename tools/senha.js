// Troca a senha de um personagem (o servidor pode estar ligado; o personagem deve estar offline).
// Uso: node tools/senha.js "Nome do Personagem" novaSenha [pasta-dos-dados]
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const [name, pass, dir] = process.argv.slice(2);
if (!name || !pass || pass.length < 6) { console.log('Uso: node tools/senha.js "Nome" novaSenha(6+ caracteres) [pasta]'); process.exit(1); }
const DATA = dir || process.env.RUNAVAR_DATA || path.join(__dirname, '..', 'data', 'players');
const f = path.join(DATA, encodeURIComponent(name.toLowerCase()) + '.json');
if (!fs.existsSync(f)) { console.log('Personagem não encontrado em', DATA); process.exit(1); }
const s = JSON.parse(fs.readFileSync(f, 'utf8')); s.salt = crypto.randomBytes(12).toString('hex'); s.pass = crypto.scryptSync(pass, s.salt, 32).toString('hex');
fs.writeFileSync(f + '.tmp', JSON.stringify(s)); fs.renameSync(f + '.tmp', f); console.log('Senha de', s.name, 'alterada.');
