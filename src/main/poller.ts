import { clipboard, BrowserWindow } from 'electron'
import type * as db from './db'
import { load as loadSettings } from './settings'

const IMAGE_SIZE_LIMIT = 2 * 1024 * 1024

export default class ClipboardPoller {
  private _db: typeof db
  private _getWindow: () => BrowserWindow | null
  private _lastText: string | null = null
  private _lastImageHash: string | null = null
  private _interval: ReturnType<typeof setInterval> | null = null

  constructor(db: typeof import('./db'), getWindow: () => BrowserWindow | null) {
    this._db = db
    this._getWindow = getWindow
  }

  start() {
    this._interval = setInterval(() => this._tick(), 500)
  }

  pause() {
    if (this._interval) {
      clearInterval(this._interval)
      this._interval = null
    }
  }

  resume() {
    if (!this._interval) this.start()
  }

  isPaused() {
    return this._interval === null
  }

  private _tick() {
    const settings = loadSettings()

    const image = clipboard.readImage()
    if (!image.isEmpty()) {
      if (settings.captureImages) {
        const png = image.toPNG()
        if (png.length <= IMAGE_SIZE_LIMIT) {
          const hash = `${png.length}`
          if (hash !== this._lastImageHash) {
            this._lastImageHash = hash
            this._lastText = null
            const dataUrl = `data:image/png;base64,${png.toString('base64')}`
            this._db.insert(dataUrl, 'image')
            this._getWindow()?.webContents.send('new-entry')
            return
          }
        }
      }
      return
    }

    this._lastImageHash = null
    const text = clipboard.readText()
    if (!text || text === this._lastText) return
    this._lastText = text
    this._db.insert(text, 'text')
    this._getWindow()?.webContents.send('new-entry')
  }
}
