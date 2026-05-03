import React, { useEffect, useRef, useState } from 'react'
import type { Settings } from './types'
import { Clipboard, Trash2, Image, Hash, Info, X, Keyboard, LogIn } from 'lucide-react'

const api = window.settings

function Row({ icon, label, description, children }: {
  icon: React.ReactNode
  label: string
  description?: string
  children: React.ReactNode
}) {
  return (
    <div className="flex items-center justify-between gap-4 py-3 border-b border-stone-800 last:border-0">
      <div className="flex items-center gap-3 min-w-0">
        <span className="text-stone-400 shrink-0">{icon}</span>
        <div className="min-w-0">
          <div className="text-sm font-medium text-stone-100">{label}</div>
          {description && <div className="text-xs text-stone-500 truncate">{description}</div>}
        </div>
      </div>
      <div className="shrink-0">{children}</div>
    </div>
  )
}

function Toggle({ checked, onChange }: { checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <button
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors focus:outline-none ${checked ? 'bg-green-600' : 'bg-stone-600'}`}
    >
      <span className={`inline-block h-3.5 w-3.5 rounded-full bg-white shadow transition-transform ${checked ? 'translate-x-4.5' : 'translate-x-0.5'}`} />
    </button>
  )
}

const VALID_HOTKEY = /^(Ctrl|Cmd|Alt|Shift)\+(\w+)(\+\w+)*$/i

export default function App() {
  const [settings, setSettings] = useState<Settings | null>(null)
  const [version, setVersion] = useState('')
  const [cleared, setCleared] = useState(false)
  const [hotkeyInput, setHotkeyInput] = useState('')
  const [hotkeyError, setHotkeyError] = useState('')
  const [hotkeyRecording, setHotkeyRecording] = useState(false)
  const hotkeyRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    api.get().then((s) => { setSettings(s); setHotkeyInput(s.hotkey) })
    api.getVersion().then(setVersion)
  }, [])

  async function update(patch: Partial<Settings>) {
    const next = await api.set(patch)
    setSettings(next)
  }

  async function handleClearHistory() {
    await api.clearHistory()
    setCleared(true)
    setTimeout(() => setCleared(false), 2000)
  }

  function handleHotkeyKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    e.preventDefault()
    e.stopPropagation()
    if (e.key === 'Escape') { setHotkeyRecording(false); setHotkeyInput(settings!.hotkey); return }
    if (['Control', 'Meta', 'Alt', 'Shift'].includes(e.key)) return

    const parts: string[] = []
    if (e.ctrlKey) parts.push('Ctrl')
    if (e.metaKey) parts.push('Cmd')
    if (e.altKey) parts.push('Alt')
    if (e.shiftKey) parts.push('Shift')
    const key = e.key.length === 1 ? e.key.toUpperCase() : e.key
    parts.push(key)
    const hotkey = parts.join('+')
    setHotkeyInput(hotkey)
    setHotkeyRecording(false)

    if (VALID_HOTKEY.test(hotkey)) {
      setHotkeyError('')
      update({ hotkey })
    } else {
      setHotkeyError('Must include a modifier (Ctrl, Cmd, Alt, Shift)')
    }
  }


  if (!settings) return (
    <div className="flex items-center justify-center h-full text-stone-500 text-sm">Loading…</div>
  )

  return (
    <div className="flex flex-col h-full bg-stone-900">
      {/* Custom title bar */}
      <div
        className="flex items-center justify-between px-4 py-3 border-b border-stone-800 shrink-0"
        style={{ WebkitAppRegion: 'drag' } as React.CSSProperties}
      >
        <div className="flex items-center gap-2.5">
          <Clipboard className="h-4 w-4 text-stone-400" style={{ WebkitAppRegion: 'no-drag' } as React.CSSProperties} />
          <span className="text-sm font-semibold text-stone-200">Settings</span>
        </div>
        <button
          onClick={() => api.close()}
          style={{ WebkitAppRegion: 'no-drag' } as React.CSSProperties}
          className="flex items-center justify-center h-6 w-6 rounded text-stone-500 hover:text-stone-100 hover:bg-stone-700 transition-colors focus:outline-none"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto px-4">

        {/* General section */}
        <div className="mt-4 mb-1 text-xs font-semibold uppercase tracking-wider text-stone-500">General</div>
        <div className="rounded-lg bg-stone-800/50 px-3">
          <Row
            icon={<LogIn className="h-4 w-4" />}
            label="Launch at login"
            description="Start automatically when you log in"
          >
            <Toggle checked={settings.launchAtLogin} onChange={(v) => update({ launchAtLogin: v })} />
          </Row>
          <Row
            icon={<Keyboard className="h-4 w-4" />}
            label="Hotkey"
            description={hotkeyError || 'Global shortcut to open the overlay'}
          >
            <input
              ref={hotkeyRef}
              value={hotkeyRecording ? 'Press keys…' : hotkeyInput}
              onFocus={() => setHotkeyRecording(true)}
              onBlur={() => { setHotkeyRecording(false); setHotkeyInput(settings.hotkey) }}
              onKeyDown={handleHotkeyKeyDown}
              readOnly
              className={`w-36 text-center text-sm px-2 py-1 rounded border focus:outline-none cursor-pointer select-none
                ${hotkeyRecording ? 'bg-blue-900/40 border-blue-500 text-blue-300' : 'bg-stone-700 border-stone-600 text-stone-100'}
                ${hotkeyError ? 'border-red-500' : ''}`}
            />
          </Row>
        </div>

        {/* Capture section */}
        <div className="mt-5 mb-1 text-xs font-semibold uppercase tracking-wider text-stone-500">Capture</div>
        <div className="rounded-lg bg-stone-800/50 px-3">
          <Row
            icon={<Image className="h-4 w-4" />}
            label="Capture images"
            description="Save copied images to history"
          >
            <Toggle checked={settings.captureImages} onChange={(v) => update({ captureImages: v })} />
          </Row>
          <Row
            icon={<Hash className="h-4 w-4" />}
            label="Max history entries"
            description="Older entries are removed automatically"
          >
            <select
              value={settings.maxEntries}
              onChange={(e) => update({ maxEntries: Number(e.target.value) })}
              className="bg-stone-700 text-stone-100 text-sm rounded px-2 py-1 border border-stone-600 focus:outline-none"
            >
              {[100, 200, 500, 1000, 5000].map((n) => (
                <option key={n} value={n}>{n}</option>
              ))}
            </select>
          </Row>
        </div>

{/* History section */}
        <div className="mt-5 mb-1 text-xs font-semibold uppercase tracking-wider text-stone-500">History</div>
        <div className="rounded-lg bg-stone-800/50 px-3">
          <Row
            icon={<Trash2 className="h-4 w-4" />}
            label="Clear all history"
            description="Permanently removes all clipboard entries"
          >
            <button
              onClick={handleClearHistory}
              className={`text-sm px-3 py-1 rounded transition-colors ${cleared ? 'bg-green-600 text-white' : 'bg-red-900/60 text-red-300 hover:bg-red-800/80'}`}
            >
              {cleared ? 'Cleared!' : 'Clear'}
            </button>
          </Row>
        </div>

        <div className="h-4" />
      </div>

      {/* Footer */}
      <div className="flex items-center gap-1.5 px-4 py-3 border-t border-stone-800 text-xs text-stone-600">
        <Info className="h-3 w-3" />
        <span>Version {version}</span>
      </div>
    </div>
  )
}
