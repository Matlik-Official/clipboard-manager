const { clipboard } = require('electron')

class ClipboardPoller {
  /**
   * @param {{ insert: Function }} db
   * @param {() => import('electron').BrowserWindow | null} getWindow
   */
  constructor(db, getWindow) {
    this._db = db
    this._getWindow = getWindow
    this._last = null
    this._interval = null
  }

  start() {
    this._interval = setInterval(() => this._tick(), 500)
  }

  pause() {
    clearInterval(this._interval)
    this._interval = null
  }

  resume() {
    if (!this._interval) this.start()
  }

  isPaused() {
    return this._interval === null
  }

  _tick() {
    const text = clipboard.readText()
    if (!text || text === this._last) return
    this._last = text
    this._db.insert(text, 'text')
    this._getWindow()?.webContents.send('new-entry')
  }
}

module.exports = ClipboardPoller
