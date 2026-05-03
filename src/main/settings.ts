import { app } from 'electron'
import fs from 'fs'
import path from 'path'

export interface Settings {
  maxEntries: number
  hotkey: string
  launchAtLogin: boolean
  captureImages: boolean
}

const DEFAULTS: Settings = {
  maxEntries: 500,
  hotkey: process.platform === 'darwin' ? 'Cmd+Shift+V' : 'Ctrl+Shift+V',
  launchAtLogin: false,
  captureImages: true,
}

function filePath() {
  return path.join(app.getPath('userData'), 'settings.json')
}

export function load(): Settings {
  try {
    const raw = fs.readFileSync(filePath(), 'utf-8')
    return { ...DEFAULTS, ...JSON.parse(raw) }
  } catch {
    return { ...DEFAULTS }
  }
}

export function save(s: Settings) {
  fs.writeFileSync(filePath(), JSON.stringify(s, null, 2), 'utf-8')
}

export function patch(updates: Partial<Settings>): Settings {
  const current = load()
  const next = { ...current, ...updates }
  save(next)
  return next
}
