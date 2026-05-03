const { app, BrowserWindow, globalShortcut, ipcMain, Tray, Menu, screen, clipboard, nativeImage } = require('electron')
const path = require('path')
const db = require('./db')
const ClipboardPoller = require('./poller')

let mainWindow = null
let tray = null
let poller = null
let isQuitting = false
let uiohook = null

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 480,
    height: 520,
    show: false,
    frame: false,
    alwaysOnTop: true,
    skipTaskbar: true,
    resizable: false,
    focusable: false,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      preload: path.join(__dirname, 'preload.js'),
    },
  })

  mainWindow.loadFile(path.join(__dirname, '../renderer/index.html'))
}

function showOverlay() {
  const { x, y } = screen.getCursorScreenPoint()
  const { workArea } = screen.getDisplayNearestPoint({ x, y })
  const wx = Math.min(x, workArea.x + workArea.width - 480)
  const wy = Math.min(y, workArea.y + workArea.height - 520)
  mainWindow.setPosition(Math.max(wx, workArea.x), Math.max(wy, workArea.y))
  mainWindow.show()
  mainWindow.moveTop()
  // Delay watcher so the hotkey's own keydown doesn't immediately close the overlay
  setTimeout(startClickWatcher, 300)
}

function hideOverlay() {
  mainWindow.hide()
  stopClickWatcher()
}

function startClickWatcher() {
  if (!uiohook) return
  uiohook.on('mousedown', onGlobalMouseDown)
  uiohook.on('keydown', onGlobalKeyDown)
}

function stopClickWatcher() {
  if (!uiohook) return
  uiohook.removeListener('mousedown', onGlobalMouseDown)
  uiohook.removeListener('keydown', onGlobalKeyDown)
}

function onGlobalKeyDown(e) {
  // ignore modifier-only keypresses and the hotkey itself
  const { UiohookKey } = require('uiohook-napi')
  const modifiers = new Set([
    UiohookKey.Ctrl, UiohookKey.CtrlRight,
    UiohookKey.Alt, UiohookKey.AltRight,
    UiohookKey.Shift, UiohookKey.ShiftRight,
    UiohookKey.Meta, UiohookKey.MetaRight,
  ])
  if (modifiers.has(e.keycode)) return
  hideOverlay()
}

function onGlobalMouseDown(e) {
  if (!mainWindow?.isVisible()) return
  const [wx, wy] = mainWindow.getPosition()
  const [ww, wh] = mainWindow.getSize()
  const inside = e.x >= wx && e.x <= wx + ww && e.y >= wy && e.y <= wy + wh
  if (!inside) hideOverlay()
}

function buildTrayMenu() {
  const paused = poller?.isPaused() ?? false
  return Menu.buildFromTemplate([
    {
      label: paused ? 'Resume capturing' : 'Pause capturing',
      click: () => {
        if (paused) {
          poller.resume()
        } else {
          poller.pause()
        }
        tray.setContextMenu(buildTrayMenu())
      },
    },
    {
      label: 'Clear history',
      click: () => {
        db.clearAll()
        mainWindow?.webContents.send('clear-history')
      },
    },
    { type: 'separator' },
    {
      label: 'Quit',
      click: () => app.quit(),
    },
  ])
}

function createTray() {
  const iconPath = path.join(__dirname, '../../assets/icon.png')
  tray = new Tray(iconPath)
  tray.setToolTip('Clipboard Manager')
  tray.setContextMenu(buildTrayMenu())
  tray.on('click', () => {
    if (mainWindow?.isVisible()) {
      mainWindow.hide()
    } else {
      showOverlay()
    }
  })
}

function registerShortcut() {
  const shortcut = process.platform === 'darwin' ? 'Cmd+Shift+V' : 'Ctrl+Shift+V'
  globalShortcut.register(shortcut, () => {
    if (mainWindow?.isVisible()) {
      hideOverlay()
    } else {
      showOverlay()
    }
  })
  globalShortcut.register('Escape', () => {
    if (mainWindow?.isVisible()) hideOverlay()
  })
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

function registerIpcHandlers() {
  ipcMain.handle('entries:list', (_event, opts = {}) => {
    const search = typeof opts.search === 'string' ? opts.search : undefined
    const limit = typeof opts.limit === 'number' ? opts.limit : 100
    return db.list({ search, limit })
  })

  ipcMain.handle('entries:pin', (_event, opts = {}) => {
    if (typeof opts.id !== 'number') return
    db.setPin(opts.id, !!opts.pinned)
  })

  ipcMain.handle('entries:delete', (_event, opts = {}) => {
    if (typeof opts.id !== 'number') return
    db.remove(opts.id)
  })

  ipcMain.handle('entries:clear', () => {
    db.clearAll()
  })

  ipcMain.handle('overlay:hide', () => {
    hideOverlay()
  })

  ipcMain.handle('paste:select', async (_event, opts = {}) => {
    if (typeof opts.id !== 'number') return
    const entry = db.getById(opts.id)
    if (!entry) return

    clipboard.writeText(entry.content)
    hideOverlay()
    await sleep(80)

    try {
      const { UiohookKey } = require('uiohook-napi')
      const mod = process.platform === 'darwin' ? UiohookKey.Meta : UiohookKey.Ctrl
      uiohook.keyTap(UiohookKey.V, [mod])
    } catch (err) {
      console.error('uiohook-napi paste failed:', err.message)
    }
  })
}

app.whenReady().then(() => {
  const { uIOhook: hook } = require('uiohook-napi')
  uiohook = hook
  uiohook.start()

  createWindow()
  createTray()
  registerShortcut()
  registerIpcHandlers()

  poller = new ClipboardPoller(db, () => mainWindow)
  poller.start()

  app.on('activate', () => {
    if (!mainWindow?.isVisible()) showOverlay()
  })
})

app.on('before-quit', () => {
  isQuitting = true
  poller?.pause()
  uiohook?.stop()
  globalShortcut.unregisterAll()
  db.close()
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})
