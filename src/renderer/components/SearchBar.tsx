import React from 'react'
import { Search } from 'lucide-react'
import { Input } from '@/components/ui/input'

interface Props {
  value: string
  onChange: (value: string) => void
}

export default function SearchBar({ value, onChange }: Props) {
  return (
    <div className="flex items-center gap-4 p-4 py-2 border-b border-stone-800 bg-stone-900 text-stone-200 ">
      <Search className="h-4 w-4 shrink-0" />
      <Input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder="Search clipboard history..."
        autoComplete="off"
        spellCheck={false}
        autoFocus
        className="border-0 shadow-none focus-visible:ring-0 px-0 h-8 placeholder:text-stone-400"
      />
    </div>
  )
}
