// The only things the game page can ask of the window.
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('desktop', { full: () => ipcRenderer.invoke('full'), setFull: on => ipcRenderer.send('set-full', !!on), onFull: f => ipcRenderer.on('full', (_, on) => f(on)), quit: () => ipcRenderer.send('quit') });
