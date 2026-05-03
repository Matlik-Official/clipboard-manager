import { contextBridge, ipcRenderer } from 'electron'

contextBridge.exposeInMainWorld('clipboard', {
  listEntries: (opts?: { search?: string; limit?: number }) =>
    ipcRenderer.invoke('entries:list', opts),
  pinEntry: (opts: { id: number; pinned: boolean }) =>
    ipcRenderer.invoke('entries:pin', opts),
  deleteEntry: (opts: { id: number }) =>
    ipcRenderer.invoke('entries:delete', opts),
  clearEntries: () =>
    ipcRenderer.invoke('entries:clear'),
  pasteSelect: (opts: { id: number }) =>
    ipcRenderer.invoke('paste:select', opts),
  hideOverlay: () =>
    ipcRenderer.invoke('overlay:hide'),
  openSettings: () =>
    ipcRenderer.invoke('overlay:open-settings'),
  onNewEntry: (cb: () => void) => {
    ipcRenderer.on('new-entry', cb)
    return () => ipcRenderer.removeListener('new-entry', cb)
  },
  onClearHistory: (cb: () => void) => {
    ipcRenderer.on('clear-history', cb)
    return () => ipcRenderer.removeListener('clear-history', cb)
  },
})
