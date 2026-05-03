import { app, BrowserWindow, globalShortcut, ipcMain, Tray, Menu, screen, clipboard, nativeImage, shell } from 'electron'
import path from 'path'
import * as db from './db'
import * as settingsStore from './settings'
import ClipboardPoller from './poller'

declare const MAIN_WINDOW_VITE_DEV_SERVER_URL: string
declare const MAIN_WINDOW_VITE_NAME: string
declare const SETTINGS_WINDOW_VITE_DEV_SERVER_URL: string
declare const SETTINGS_WINDOW_VITE_NAME: string

let mainWindow: BrowserWindow | null = null
let settingsWindow: BrowserWindow | null = null
let tray: Tray | null = null
let poller: ClipboardPoller | null = null
let uiohook: any = null

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 480,
    height: 520,
    show: false,
    frame: false,
    alwaysOnTop: true,
    skipTaskbar: true,
    resizable: false,
    focusable: true,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      preload: path.join(__dirname, 'preload.js'),
    },
  })

  if (MAIN_WINDOW_VITE_DEV_SERVER_URL) {
    mainWindow.loadURL(MAIN_WINDOW_VITE_DEV_SERVER_URL)
  } else {
    mainWindow.loadFile(path.join(__dirname, `../renderer/${MAIN_WINDOW_VITE_NAME}/index.html`))
  }

  mainWindow.on('blur', () => {
    // Don't hide if settings window just opened
    if (!settingsWindow?.isFocused()) hideOverlay()
  })
}

function createSettingsWindow() {
  if (settingsWindow && !settingsWindow.isDestroyed()) {
    settingsWindow.focus()
    return
  }

  settingsWindow = new BrowserWindow({
    width: 520,
    height: 480,
    title: 'Settings',
    show: false,
    frame: false,
    resizable: false,
    minimizable: false,
    maximizable: false,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      preload: path.join(__dirname, 'preload-settings.js'),
    },
  })

  if (SETTINGS_WINDOW_VITE_DEV_SERVER_URL) {
    settingsWindow.loadURL(SETTINGS_WINDOW_VITE_DEV_SERVER_URL)
  } else {
    settingsWindow.loadFile(path.join(__dirname, `../renderer/${SETTINGS_WINDOW_VITE_NAME}/index.html`))
  }

  settingsWindow.once('ready-to-show', () => settingsWindow?.show())
  settingsWindow.on('closed', () => { settingsWindow = null })
}

function showOverlay() {
  if (!mainWindow) return
  const { x, y } = screen.getCursorScreenPoint()
  const { workArea } = screen.getDisplayNearestPoint({ x, y })
  const wx = Math.min(x, workArea.x + workArea.width - 480)
  const wy = Math.min(y, workArea.y + workArea.height - 520)
  mainWindow.setPosition(Math.max(wx, workArea.x), Math.max(wy, workArea.y))
  mainWindow.show()
  mainWindow.moveTop()
}

function hideOverlay() {
  mainWindow?.hide()
}

function buildTrayMenu() {
  const paused = poller?.isPaused() ?? false
  return Menu.buildFromTemplate([
    {
      label: paused ? 'Resume capturing' : 'Pause capturing',
      click: () => {
        if (paused) poller?.resume()
        else poller?.pause()
        tray?.setContextMenu(buildTrayMenu())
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
    { label: 'Settings', click: () => createSettingsWindow() },
    { type: 'separator' },
    { label: 'Quit', click: () => app.quit() },
  ])
}

function createTray() {
  const iconPath = path.join(__dirname, '../../assets/icon.png')
  tray = new Tray(iconPath)
  tray.setToolTip('Clipboard Manager')
  tray.setContextMenu(buildTrayMenu())
  tray.on('click', () => {
    if (mainWindow?.isVisible()) mainWindow.hide()
    else showOverlay()
  })
}

function registerShortcut(hotkey?: string) {
  globalShortcut.unregisterAll()
  const shortcut = hotkey ?? settingsStore.load().hotkey
  globalShortcut.register(shortcut, () => {
    if (mainWindow?.isVisible()) hideOverlay()
    else showOverlay()
  })
  globalShortcut.register('Escape', () => {
    if (mainWindow?.isVisible()) hideOverlay()
  })
}

function sleep(ms: number) {
  return new Promise<void>((resolve) => setTimeout(resolve, ms))
}

function registerIpcHandlers() {
  ipcMain.handle('entries:list', (_event, opts: { search?: string; limit?: number } = {}) => {
    const search = typeof opts.search === 'string' ? opts.search : undefined
    const limit = typeof opts.limit === 'number' ? opts.limit : 100
    return db.list({ search, limit })
  })

  ipcMain.handle('entries:pin', (_event, opts: { id?: number; pinned?: boolean } = {}) => {
    if (typeof opts.id !== 'number') return
    db.setPin(opts.id, !!opts.pinned)
  })

  ipcMain.handle('entries:delete', (_event, opts: { id?: number } = {}) => {
    if (typeof opts.id !== 'number') return
    db.remove(opts.id)
  })

  ipcMain.handle('entries:clear', () => {
    db.clearAll()
    mainWindow?.webContents.send('clear-history')
  })

  ipcMain.handle('overlay:hide', () => hideOverlay())

  ipcMain.handle('overlay:open-settings', () => createSettingsWindow())

  ipcMain.handle('settings:close', () => settingsWindow?.close())

  ipcMain.handle('settings:get', () => settingsStore.load())

  ipcMain.handle('settings:set', (_event, patch: Partial<settingsStore.Settings>) => {
    const next = settingsStore.patch(patch)
    if ('hotkey' in patch) registerShortcut(next.hotkey)
    if ('launchAtLogin' in patch) app.setLoginItemSettings({ openAtLogin: next.launchAtLogin })
    return next
  })

  ipcMain.handle('settings:version', () => app.getVersion())

  ipcMain.handle('paste:select', async (_event, opts: { id?: number } = {}) => {
    if (typeof opts.id !== 'number') return
    const entry = db.getById(opts.id)
    if (!entry) return

    if (entry.type === 'image') {
      const base64 = entry.content.replace(/^data:image\/png;base64,/, '')
      const img = nativeImage.createFromBuffer(Buffer.from(base64, 'base64'))
      clipboard.writeImage(img)
    } else {
      clipboard.writeText(entry.content)
    }

    hideOverlay()
    await sleep(80)

    try {
      const { UiohookKey } = require('uiohook-napi')
      const mod = process.platform === 'darwin' ? UiohookKey.Meta : UiohookKey.Ctrl
      uiohook.keyTap(UiohookKey.V, [mod])
    } catch (err: any) {
      console.error('uiohook-napi paste failed:', err.message)
    }
  })
}

app.whenReady().then(() => {
  const { uIOhook: hook } = require('uiohook-napi')
  uiohook = hook
  uiohook.start()

  const initialSettings = settingsStore.load()
  app.setLoginItemSettings({ openAtLogin: initialSettings.launchAtLogin })

  createWindow()
  createTray()
  registerShortcut(initialSettings.hotkey)
  registerIpcHandlers()

  poller = new ClipboardPoller(db, () => mainWindow)
  poller.start()

  app.on('activate', () => {
    if (!mainWindow?.isVisible()) showOverlay()
  })
})

app.on('before-quit', () => {
  poller?.pause()
  uiohook?.stop()
  globalShortcut.unregisterAll()
  db.close()
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})
