const {contextBridge, ipcRenderer} = require('electron')
contextBridge.exposeInMainWorld('pv', {couleurs: (f, t) => ipcRenderer.send('couleurs', String(f), String(t)), etat: (occupe, avance) => ipcRenderer.send('etat', !!occupe, Number(avance))})
