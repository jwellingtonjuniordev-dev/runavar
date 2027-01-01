// Gera dist/index.html (arquivo único, sem dependências) a partir de client/ e shared/
const fs = require('fs'), path = require('path');
const R = (p) => fs.readFileSync(path.join(__dirname, p), 'utf8');
const { artScript, dcssScript } = require('./client/assets-build.js');
const scripts = ['shared/data.js', 'shared/eventos-dados.js', 'shared/bestiario.js', 'shared/historia.js', 'shared/mapgen.js', 'shared/engine.js', 'shared/sistemas.js', 'shared/temporadas.js', 'shared/social.js', 'shared/eventos.js', 'shared/classico.js', 'shared/casas.js', 'shared/segredos.js', 'shared/bolsas.js', 'shared/trajes.js', 'shared/continente.js', 'shared/sitios.js', 'shared/interiores.js', 'shared/borda.js', 'shared/segundo.js', 'client/lang-en.js', 'client/i18n.js', 'client/sprites.js', 'client/arte-hd.js', '@dcss', 'client/arte-dcss.js', 'client/montarias.js', 'client/efeitos.js', 'client/pincel.js', 'client/pecas.js', 'client/obliquo.js', 'client/obliquo-jogo.js', 'client/audio.js'].map((f) => (f === '@dcss' ? dcssScript(__dirname) : `/* ${f} */\n` + R(f))).join('\n') + '\n' + artScript(__dirname) + '\n/* client/client.js */\n' + R('client/client.js');
if (/<\/script/i.test(scripts)) throw new Error('script contém </script>');
const html = R('client/index.html').replace('/*STYLE*/', () => R('client/style.css')).replace('/*SCRIPTS*/', () => scripts);
fs.mkdirSync(path.join(__dirname, 'dist'), { recursive: true });
fs.writeFileSync(path.join(__dirname, 'dist/index.html'), html);
console.log('dist/index.html gerado:', (html.length / 1024).toFixed(0), 'KB');
