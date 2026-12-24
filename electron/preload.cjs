// The two things a page can't find out by itself: where a dropped file is, and that somebody asked for a film from outside.
const { contextBridge, webUtils, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('app', { pathFor: (f) => webUtils.getPathForFile(f), onOpen: (f) => ipcRenderer.on('open', (_, id) => f(id)) });
