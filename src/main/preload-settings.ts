import { contextBridge, ipcRenderer } from 'electron'

contextBridge.exposeInMainWorld('settings', {
  get: () => ipcRenderer.invoke('settings:get'),
  set: (patch: Record<string, unknown>) => ipcRenderer.invoke('settings:set', patch),
  clearHistory: () => ipcRenderer.invoke('entries:clear'),
  getVersion: () => ipcRenderer.invoke('settings:version'),
  close: () => ipcRenderer.invoke('settings:close'),
})
