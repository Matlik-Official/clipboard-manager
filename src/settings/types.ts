export interface Settings {
  maxEntries: number
  hotkey: string
  launchAtLogin: boolean
  captureImages: boolean
}

export interface SettingsAPI {
  get: () => Promise<Settings>
  set: (patch: Partial<Settings>) => Promise<Settings>
  clearHistory: () => Promise<void>
  getVersion: () => Promise<string>
  close: () => Promise<void>
}

declare global {
  interface Window {
    settings: SettingsAPI
  }
}
