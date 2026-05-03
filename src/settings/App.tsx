import React, { useEffect, useState } from 'react'
import type { Settings } from './types'
import { Clipboard, Trash2, Image, Hash, Info, X } from 'lucide-react'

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

export default function App() {
  const [settings, setSettings] = useState<Settings | null>(null)
  const [version, setVersion] = useState('')
  const [cleared, setCleared] = useState(false)

  useEffect(() => {
    api.get().then(setSettings)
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
        {/* Capture section */}
        <div className="mt-4 mb-1 text-xs font-semibold uppercase tracking-wider text-stone-500">Capture</div>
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
      </div>

      {/* Footer */}
      <div className="flex items-center gap-1.5 px-4 py-3 border-t border-stone-800 text-xs text-stone-600">
        <Info className="h-3 w-3" />
        <span>Version {version}</span>
      </div>
    </div>
  )
}
