// Ponte segura entre a tela inicial e o processo principal
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('runavar', {
  desktop: true,
  cfg: () => ipcRenderer.invoke('cfg'),
  playOffline: () => ipcRenderer.invoke('play-offline'),
  playOnline: (addr) => ipcRenderer.invoke('play-online', addr),
  hostStart: (port) => ipcRenderer.invoke('host-start', port),
  hostPlay: () => ipcRenderer.invoke('host-play'),
  hostStop: () => ipcRenderer.invoke('host-stop'),
  openExternal: (url) => ipcRenderer.invoke('open-external', url),
  openFolder: () => ipcRenderer.invoke('open-folder'),
});
