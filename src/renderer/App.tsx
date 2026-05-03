import React, { useState, useEffect, useCallback, useRef } from 'react'
import SearchBar from './components/SearchBar'
import EntryList from './components/EntryList'
import { ScrollArea } from '@/components/ui/scroll-area'
import type { Entry } from '@/types'

const api = window.clipboard

export default function App() {
  const [entries, setEntries] = useState<Entry[]>([])
  const [search, setSearch] = useState('')
  const [selectedIndex, setSelectedIndex] = useState(0)
  const debounceTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  const loadEntries = useCallback(async (q: string) => {
    const result = await api.listEntries({ search: q || undefined, limit: 200 })
    setEntries(result)
  }, [])

  useEffect(() => { loadEntries('') }, [loadEntries])

  useEffect(() => {
    const offNew = api.onNewEntry(() => loadEntries(search))
    const offClear = api.onClearHistory(() => { setSearch(''); loadEntries('') })
    return () => { offNew(); offClear() }
  }, [loadEntries, search])

  const handleSearch = useCallback((value: string) => {
    setSearch(value)
    setSelectedIndex(0)
    if (debounceTimer.current) clearTimeout(debounceTimer.current)
    debounceTimer.current = setTimeout(() => loadEntries(value), 150)
  }, [loadEntries])

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      switch (e.key) {
        case 'ArrowDown':
          e.preventDefault()
          setSelectedIndex((i) => Math.min(i + 1, entries.length - 1))
          break
        case 'ArrowUp':
          e.preventDefault()
          setSelectedIndex((i) => Math.max(i - 1, 0))
          break
        case 'Enter':
          e.preventDefault()
          if (entries[selectedIndex]) api.pasteSelect({ id: entries[selectedIndex].id })
          break
        case 'Escape':
          e.preventDefault()
          api.hideOverlay()
          break
      }
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [entries, selectedIndex])

  const handlePin = useCallback(async (id: number, pinned: boolean) => {
    await api.pinEntry({ id, pinned })
    loadEntries(search)
  }, [loadEntries, search])

  const handleDelete = useCallback(async (id: number) => {
    await api.deleteEntry({ id })
    loadEntries(search)
  }, [loadEntries, search])

  const handleSelect = useCallback((id: number) => {
    api.pasteSelect({ id })
  }, [])

  const pinned = entries.filter((e) => e.pinned)
  const recent = entries.filter((e) => !e.pinned)

  return (
    <div className="flex flex-col h-screen bg-stone-900">
      <SearchBar value={search} onChange={handleSearch} />

      <ScrollArea className="flex-1">
        {entries.length === 0 && (
          <div className="flex items-center justify-center h-32 text-sm text-stone-200">
            No clipboard entries yet.
          </div>
        )}

        {pinned.length > 0 && (
          <>
            <div className="px-3 py-1.5 text-xs font-semibold uppercase tracking-wider text-stone-200">
              Pinned
            </div>
            <EntryList
              entries={pinned}
              indexOffset={0}
              selectedIndex={selectedIndex}
              onSelect={handleSelect}
              onPin={handlePin}
              onDelete={handleDelete}
              onHover={setSelectedIndex}
            />
            {recent.length > 0 && <div className="h-px bg-stone-700 mx-3 my-1" />}
          </>
        )}

        {recent.length > 0 && (
          <EntryList
            entries={recent}
            indexOffset={pinned.length}
            selectedIndex={selectedIndex}
            onSelect={handleSelect}
            onPin={handlePin}
            onDelete={handleDelete}
            onHover={setSelectedIndex}
          />
        )}
      </ScrollArea>
    </div>
  )
}
