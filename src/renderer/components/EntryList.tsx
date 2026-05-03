import React, { useEffect, useRef } from 'react'
import type { Entry } from '@/types'
import EntryItem from './EntryItem'

interface Props {
  entries: Entry[]
  indexOffset: number
  selectedIndex: number
  onSelect: (id: number) => void
  onPin: (id: number, pinned: boolean) => void
  onDelete: (id: number) => void
  onHover: (index: number) => void
}

export default function EntryList({ entries, indexOffset, selectedIndex, onSelect, onPin, onDelete, onHover }: Props) {
  const itemRefs = useRef<Record<number, HTMLLIElement | null>>({})

  useEffect(() => {
    const idx = selectedIndex - indexOffset
    if (idx >= 0 && idx < entries.length) {
      itemRefs.current[selectedIndex]?.scrollIntoView({ block: 'nearest' })
    }
  }, [selectedIndex, indexOffset, entries.length])

  return (
    <ul className="list-none p-0 m-0">
      {entries.map((entry, i) => {
        const globalIndex = indexOffset + i
        return (
          <EntryItem
            key={entry.id}
            entry={entry}
            index={globalIndex}
            selected={globalIndex === selectedIndex}
            onSelect={onSelect}
            onPin={onPin}
            onDelete={onDelete}
            onHover={onHover}
            ref={(el) => { itemRefs.current[globalIndex] = el }}
          />
        )
      })}
    </ul>
  )
}
