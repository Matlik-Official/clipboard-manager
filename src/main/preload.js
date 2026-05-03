const { contextBridge, ipcRenderer } = require('electron')

contextBridge.exposeInMainWorld('clipboard', {
  listEntries: (opts) => ipcRenderer.invoke('entries:list', opts),
  pinEntry: (opts) => ipcRenderer.invoke('entries:pin', opts),
  deleteEntry: (opts) => ipcRenderer.invoke('entries:delete', opts),
  clearEntries: () => ipcRenderer.invoke('entries:clear'),
  pasteSelect: (opts) => ipcRenderer.invoke('paste:select', opts),
  onNewEntry: (cb) => {
    ipcRenderer.on('new-entry', cb)
    return () => ipcRenderer.removeListener('new-entry', cb)
  },
  onClearHistory: (cb) => {
    ipcRenderer.on('clear-history', cb)
    return () => ipcRenderer.removeListener('clear-history', cb)
  },
  hideOverlay: () => ipcRenderer.invoke('overlay:hide'),
})
