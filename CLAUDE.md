# Clipboard Manager — Claude Code Build Guide

> This file lives at the project root. Claude Code reads it at the start of every session.
> It contains everything Claude needs to build, run, and extend this project autonomously.

---

## Project overview

A desktop clipboard manager built with **Electron + Node.js**.
Core loop: watch the OS clipboard → store entries in SQLite → surface them via a global hotkey overlay → paste on selection.

**Tech stack**
- Runtime: Node.js (use `node:sqlite` built-in — no `better-sqlite3`)
- Framework: Electron (latest stable)
- UI: React (with Vite) in `src/renderer/` — JSX components, no CSS-in-JS
- Paste simulation: `uiohook-napi`
- Auto-update: `electron-updater` with `autoDownload: false` (user must confirm)

---

## Directory structure

```
clipboard/
├── CLAUDE.md                  ← you are here
├── package.json
├── forge.config.js            ← Electron Forge config (Vite plugin)
├── vite.config.js             ← Vite config for renderer
├── src/
│   ├── main/
│   │   ├── index.js           ← main process entry, window + tray setup
│   │   ├── preload.js         ← contextBridge API surface
│   │   ├── db.js              ← SQLite wrapper (node:sqlite)
│   │   ├── poller.js          ← clipboard polling loop
│   │   └── updater.js         ← electron-updater, autoDownload: false
│   └── renderer/
│       ├── index.html         ← Vite entry HTML
│       ├── main.jsx           ← React root mount
│       ├── App.jsx            ← root component
│       ├── components/        ← UI components
│       └── style.css          ← global styles
├── assets/
│   └── icon.png               ← tray icon (16x16 or 32x32 PNG)
└── test/
    └── db.test.js             ← Node test runner tests
```

---

## Commands

```bash
# Install dependencies
npm install

# Start in dev mode
npm start

# Run tests
npm test

# Package for current platform
npm run make
```

YOU MUST run `npm test` after every non-trivial change and fix failures before moving on.

---

## SQLite schema

Use this exact schema. Do not add columns without updating the FTS trigger too.

```sql
CREATE TABLE IF NOT EXISTS entries (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  content    TEXT    NOT NULL,
  type       TEXT    NOT NULL DEFAULT 'text',   -- 'text' | 'image'
  pinned     INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL                   -- Unix timestamp (ms)
);

CREATE INDEX IF NOT EXISTS idx_created ON entries (created_at DESC);

CREATE VIRTUAL TABLE IF NOT EXISTS entries_fts
  USING fts5(content, content=entries, content_rowid=id);

CREATE TRIGGER IF NOT EXISTS entries_ai AFTER INSERT ON entries BEGIN
  INSERT INTO entries_fts(rowid, content) VALUES (new.id, new.content);
END;

CREATE TRIGGER IF NOT EXISTS entries_ad AFTER DELETE ON entries BEGIN
  INSERT INTO entries_fts(entries_fts, rowid, content)
    VALUES ('delete', old.id, old.content);
END;
```

---

## IPC API (main ↔ renderer)

Define these channels in `preload.js` via `contextBridge.exposeInMainWorld('clipboard', {...})`.
Implement handlers in `main/index.js` via `ipcMain.handle(channel, handler)`.

| Channel (invoke) | Args | Returns |
|---|---|---|
| `entries:list` | `{ search?: string, limit?: number }` | `Entry[]` |
| `entries:pin` | `{ id: number, pinned: boolean }` | `void` |
| `entries:delete` | `{ id: number }` | `void` |
| `entries:clear` | — | `void` |
| `paste:select` | `{ id: number }` | `void` |

`Entry` shape: `{ id, content, type, pinned, created_at }`

---

## Clipboard poller (`src/main/poller.js`)

- Poll every **500 ms** using `setInterval`
- Read text via `electron.clipboard.readText()`
- Compare against `lastSeen` string; skip if identical or empty
- On change: insert into DB, emit `new-entry` to renderer via `mainWindow.webContents.send`
- Expose `pause()` and `resume()` methods for the tray menu

```js
// Rough shape
class ClipboardPoller {
  constructor(db, getWindow) { ... }
  start() { this._interval = setInterval(() => this._tick(), 500) }
  pause() { clearInterval(this._interval) }
  resume() { this.start() }
  _tick() {
    const text = clipboard.readText()
    if (!text || text === this._last) return
    this._last = text
    this._db.insert(text, 'text')
    this._getWindow()?.webContents.send('new-entry')
  }
}
```

---

## Overlay window (`src/main/index.js`)

- Frameless, always-on-top, `skipTaskbar: true`, initially hidden (`show: false`)
- Size: 480 × 520 px
- On `blur` → `mainWindow.hide()`  (never destroy/recreate — toggling is instant)
- Position near cursor but clamp to keep fully on screen
- Global shortcut: `Ctrl+Shift+V` (Windows/Linux) / `Cmd+Shift+V` (macOS)

```js
function showOverlay() {
  const { x, y } = screen.getCursorScreenPoint()
  const { workArea } = screen.getDisplayNearestPoint({ x, y })
  const wx = Math.min(x, workArea.x + workArea.width  - 480)
  const wy = Math.min(y, workArea.y + workArea.height - 520)
  mainWindow.setPosition(Math.max(wx, workArea.x), Math.max(wy, workArea.y))
  mainWindow.show()
  mainWindow.focus()
}
```

---

## Paste simulation (`paste:select` handler)

Order of operations — do NOT change this sequence:

1. Fetch the entry content from DB by id
2. `clipboard.writeText(content)` — write to OS clipboard
3. `mainWindow.hide()` — hide overlay
4. `await sleep(80)` — wait for window to fully hide (important on Windows)
5. Simulate `Ctrl+V` / `Cmd+V` using `uiohook-napi`

```js
const { UiohookKey, uIOhook } = require('uiohook-napi')

async function simulatePaste() {
  const mod = process.platform === 'darwin' ? UiohookKey.Meta : UiohookKey.Ctrl
  uIOhook.keyTap(UiohookKey.V, [mod])
}
```

IMPORTANT: `uiohook-napi` requires the Accessibility permission on macOS. Prompt the user
on first launch if `systemPreferences.isTrustedAccessibilityClient(false)` returns false.

---

## System tray (`src/main/index.js`)

Build a `Tray` with `assets/icon.png`. Context menu items:

- **Pause / Resume capturing** — toggles poller
- **Clear history** — calls `db.clearAll()` then notifies renderer
- **Quit** — `app.quit()`

Rebuild the menu on state change so the label reflects current state.

---

## Renderer UI (`src/renderer/`)

Layout:

```
┌─────────────────────────────────┐
│ 🔍 [search input]               │
├─────────────────────────────────┤
│ ● Pinned entries (if any)       │
│ ─────────────────────────────── │
│   Recent entries (scrollable)   │
│   Each row: content + pin + del │
└─────────────────────────────────┘
```

- Search box filters via `entries:list` with `search` param (debounce 150 ms)
- Clicking a row → `paste:select` → window hides and pastes
- Pin icon toggles `entries:pin`
- Delete icon calls `entries:delete` then refreshes list
- Listen for `new-entry` IPC event to refresh the list automatically
- Keyboard: Arrow keys navigate, Enter selects, Escape closes overlay

---

## Auto-updater (`src/main/updater.js`)

Use `electron-updater`. Set `autoDownload: false`. Show a native dialog asking the user
to confirm before downloading. Example:

```js
autoUpdater.autoDownload = false
autoUpdater.on('update-available', (info) => {
  dialog.showMessageBox({
    type: 'info',
    title: 'Update available',
    message: `Version ${info.version} is available. Download now?`,
    buttons: ['Download', 'Later']
  }).then(({ response }) => {
    if (response === 0) autoUpdater.downloadUpdate()
  })
})
autoUpdater.on('update-downloaded', () => {
  autoUpdater.quitAndInstall()
})
```

---

## Security rules

- `contextIsolation: true`, `nodeIntegration: false` in all BrowserWindow instances
- All Node access goes through `preload.js` contextBridge only
- Never expose `ipcRenderer` directly to renderer
- Validate all IPC args in the main process before touching the DB

---

## Code style

- ES modules (`import`/`export`) in renderer; CommonJS (`require`) in main process (Electron compat)
- No TypeScript — plain JS with JSDoc comments for types
- 2-space indentation
- No semicolons
- Use `async/await`, not raw Promise chains
- Prefer `const`; use `let` only when reassignment is needed

---

## Test conventions (`test/db.test.js`)

Use Node's built-in test runner (`node:test` + `node:assert`):

```js
import { describe, it, before, after } from 'node:test'
import assert from 'node:assert/strict'
```

Cover at minimum:
- Insert and retrieve an entry
- FTS search returns correct results
- Pin/unpin toggles correctly
- Delete removes entry and FTS index
- clearAll wipes the table

---

## Definition of done (per session)

Before ending any session, confirm:

- [ ] `npm test` passes with no failures
- [ ] The overlay opens and closes on the global shortcut
- [ ] Copying text to the clipboard appears in the list within 1 second
- [ ] Clicking an entry pastes it into the previously focused window
- [ ] Tray icon is visible and its menu works

---

## Known gotchas

- `uiohook-napi` needs a native rebuild after `npm install` on Windows:
  `npx electron-rebuild -f -w uiohook-napi`
- On macOS, the app must be signed (or run with `--no-sandbox`) to register global shortcuts
- `node:sqlite` requires Node 22.5+ — check `node --version` before starting
- Do NOT use `mainWindow.destroy()` — always use `mainWindow.hide()` to keep the process alive
- Polling must stop when `app.isQuitting` is true (set flag in `before-quit` event)

