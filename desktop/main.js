// Aplicativo desktop de Runavar (Electron): tela inicial com três modos
//  - Jogar offline (o mundo roda dentro do aplicativo)
//  - Conectar a um servidor online (abre http(s)://servidor/jogar)
//  - Hospedar um servidor na rede local (usa o mesmo server.js do servidor dedicado)
const { app, BrowserWindow, ipcMain, Menu, shell } = require('electron');
const path = require('path'), fs = require('fs');

const RES = app.isPackaged ? path.join(process.resourcesPath, 'runavar') : path.join(__dirname, '..');
const USER = () => app.getPath('userData');
const cfgPath = () => path.join(USER(), 'lancador.json');
const loadCfg = () => { try { return Object.assign({ server: '', port: 7171 }, JSON.parse(fs.readFileSync(cfgPath(), 'utf8'))); } catch (e) { return { server: '', port: 7171 }; } };
const saveCfg = (c) => { try { fs.mkdirSync(USER(), { recursive: true }); fs.writeFileSync(cfgPath(), JSON.stringify(c, null, 2)); } catch (e) {} };

let win = null, hosted = null, hostInfo = null;

function createWindow() {
  win = new BrowserWindow({ width: 1280, height: 820, minWidth: 960, minHeight: 640, backgroundColor: '#141414', title: 'Runavar', icon: path.join(__dirname, 'build', 'icon.png'),
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false, sandbox: true } });
  win.webContents.setWindowOpenHandler(({ url }) => { if (/^https?:\/\//.test(url)) shell.openExternal(url); return { action: 'deny' }; });
  win.webContents.on('will-navigate', (ev, url) => { const ok = url.startsWith('file:') || url.startsWith(currentOrigin || '\u0000'); if (!ok) { ev.preventDefault(); if (/^https?:\/\//.test(url)) shell.openExternal(url); } });
  home();
}
let currentOrigin = null;
const home = () => { currentOrigin = null; win.loadFile(path.join(__dirname, 'launcher.html')); win.setTitle('Runavar'); };

function normalize(addr) {
  addr = String(addr || '').trim(); if (!addr) throw new Error('Digite o endereço do servidor.');
  if (!/^https?:\/\//i.test(addr)) addr = (/^(localhost|\d+\.\d+\.\d+\.\d+)(:\d+)?$/i.test(addr) || /:\d+$/.test(addr) ? 'http://' : 'https://') + addr;
  const u = new URL(addr); u.pathname = '/jogar'; u.search = ''; u.hash = ''; return u;
}

ipcMain.handle('cfg', () => ({ ...loadCfg(), version: app.getVersion(), hosting: hostInfo }));
ipcMain.handle('play-offline', () => { currentOrigin = null; win.loadFile(path.join(RES, 'dist', 'index.html')); win.setTitle('Runavar (offline)'); return true; });
ipcMain.handle('play-online', async (_e, addr) => {
  const u = normalize(addr); const res = await fetch(new URL('/status', u), { signal: AbortSignal.timeout(6000) }).catch(() => null);
  if (!res || !res.ok) throw new Error('Não encontrei um servidor de Runavar em ' + u.host + '. Confira o endereço e se o servidor está ligado.');
  const c = loadCfg(); c.server = addr; saveCfg(c); currentOrigin = u.origin; win.loadURL(u.href); win.setTitle('Runavar · ' + u.host); return true;
});
ipcMain.handle('host-start', async (_e, port) => {
  if (!hosted) {
    port = Math.max(1024, Math.min(65535, parseInt(port, 10) || 7171));
    const dir = path.join(USER(), 'servidor'); fs.mkdirSync(dir, { recursive: true });
    const cfgFile = path.join(dir, 'config.json'); if (!fs.existsSync(cfgFile)) { const base = JSON.parse(fs.readFileSync(path.join(RES, 'server', 'config.json'), 'utf8')); base.testCommands = false; fs.writeFileSync(cfgFile, JSON.stringify(base, null, 2)); }
    const { start } = require(path.join(RES, 'server', 'server.js'));
    hosted = start({ root: RES, port, dataDir: path.join(dir, 'jogadores'), configFile: cfgFile, quiet: true });
    try { hostInfo = await hosted.ready; hostInfo.dataDir = dir; } catch (e) { hosted = null; throw new Error('Não foi possível abrir a porta ' + port + '. Talvez outro programa já a use.'); }
    const c = loadCfg(); c.port = port; saveCfg(c);
  }
  return hostInfo;
});
ipcMain.handle('host-play', () => { if (!hostInfo) return false; currentOrigin = `http://localhost:${hostInfo.port}`; win.loadURL(`${currentOrigin}/jogar`); win.setTitle('Runavar · hospedando na porta ' + hostInfo.port); return true; });
ipcMain.handle('host-stop', async () => { if (hosted) { await hosted.close(); hosted = null; hostInfo = null; } return true; });
ipcMain.handle('open-external', (_e, url) => { if (/^https?:\/\//.test(url)) shell.openExternal(url); });
ipcMain.handle('open-folder', () => { if (hostInfo) shell.openPath(hostInfo.dataDir); });

function menu() {
  Menu.setApplicationMenu(Menu.buildFromTemplate([
    ...(process.platform === 'darwin' ? [{ role: 'appMenu' }] : []),
    { label: 'Jogo', submenu: [
      { label: 'Tela inicial', accelerator: 'CmdOrCtrl+H', click: () => home() },
      { label: 'Recarregar', accelerator: 'CmdOrCtrl+R', click: () => win.reload() },
      { type: 'separator' },
      { label: 'Tela cheia', accelerator: 'F11', click: () => win.setFullScreen(!win.isFullScreen()) },
      { label: 'Aumentar', accelerator: 'CmdOrCtrl+=', role: 'zoomIn' }, { label: 'Diminuir', accelerator: 'CmdOrCtrl+-', role: 'zoomOut' }, { label: 'Tamanho normal', accelerator: 'CmdOrCtrl+0', role: 'resetZoom' },
      { type: 'separator' }, { label: 'Sair', role: 'quit' } ] },
    { label: 'Ajuda', submenu: [
      { label: 'Site e cadastro', click: () => { const s = loadCfg().server; if (s) shell.openExternal(normalize(s).origin); } },
      { label: 'Código-fonte', click: () => shell.openExternal('https://github.com/jwellingtonjuniordev-dev/runavar') },
      { label: 'Ferramentas de desenvolvedor', accelerator: 'CmdOrCtrl+Shift+I', click: () => win.webContents.toggleDevTools() } ] },
  ]));
}

app.whenReady().then(() => { menu(); createWindow(); app.on('activate', () => { if (!BrowserWindow.getAllWindows().length) createWindow(); }); });
let quitting = false;
app.on('before-quit', (e) => { if (hosted && !quitting) { e.preventDefault(); quitting = true; hosted.close().finally(() => app.quit()); } });
app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
