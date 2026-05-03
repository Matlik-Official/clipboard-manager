import React, { forwardRef } from 'react'
import { Pin, PinOff, Trash } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import type { Entry } from '@/types'

interface Props {
  entry: Entry
  index: number
  selected: boolean
  onSelect: (id: number) => void
  onPin: (id: number, pinned: boolean) => void
  onDelete: (id: number) => void
  onHover: (index: number) => void
}

const EntryItem = forwardRef<HTMLLIElement, Props>(function EntryItem(
  { entry, index, selected, onSelect, onPin, onDelete, onHover },
  ref
) {
  return (
    <li
      ref={ref}
      className={cn(
        `group flex items-center gap-2 px-3 py-2 cursor-pointer ${entry.type == 'image' ? 'min-h-20 max-h-20' : 'min-h-10 max-h-10'} transition-colors`,
        selected ? 'bg-stone-800' : 'hover:bg-stone-800/50'
      )}
      onClick={() => onSelect(entry.id)}
      onMouseEnter={() => onHover(index)}
    >
      {entry.pinned ? (
        <span className="w-1.5 h-1.5 rounded-full bg-stone-600 shrink-0" />
      ) : (
        <span className="w-1.5 shrink-0" />
      )}

      {entry.type === 'image' ? (
        <>
          <img
            className="h-full max-h-14 w-auto aspect-auto object-cover rounded border border-stone-700 shrink-0"
            src={entry.content}
            alt="clipboard"
          />
          <span className="flex-1 text-xs text-stone-400 italic truncate">Image</span>
        </>
      ) : (
        <span className="flex-1 text-sm truncate text-foreground">
          {entry.content.replace(/\s+/g, ' ').trim()}
        </span>
      )}

      <div className="flex gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity shrink-0">
        <Button
          variant="ghost"
          size="icon"
          title={entry.pinned ? 'Unpin' : 'Pin'}
          onClick={(e) => { e.stopPropagation(); onPin(entry.id, !entry.pinned) }}
          className={cn('h-6 w-6 hover:bg-transparent! hover:text-green-400', entry.pinned && 'hover:text-red-400')}
        >
          {entry.pinned ? <PinOff className='h-4 w-4' /> : <Pin className="h-4 w-4" />}
        </Button>
        <Button
          variant="ghost"
          size="icon"
          title="Delete"
          onClick={(e) => { e.stopPropagation(); onDelete(entry.id) }}
          className="h-6 w-6 hover:text-red-400 hover:bg-transparent!"
        >
          <Trash className="h-4 w-4" />
        </Button>
      </div>
    </li>
  )
})

export default EntryItem
