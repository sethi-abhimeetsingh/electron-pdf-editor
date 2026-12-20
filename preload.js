const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('pdfApi', {
  openPdf: () => ipcRenderer.invoke('pdf:open'),
  appendPdf: () => ipcRenderer.invoke('pdf:append'),
  rotatePages: (indices) => ipcRenderer.invoke('pdf:rotate', indices),
  deletePages: (indices) => ipcRenderer.invoke('pdf:delete', indices),
  savePdfAs: () => ipcRenderer.invoke('pdf:save-as')
});
