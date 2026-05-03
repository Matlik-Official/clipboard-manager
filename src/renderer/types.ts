export interface Entry {
  id: number
  content: string
  type: 'text' | 'image'
  pinned: number
  created_at: number
}

export interface ClipboardAPI {
  listEntries: (opts?: { search?: string; limit?: number }) => Promise<Entry[]>
  pinEntry: (opts: { id: number; pinned: boolean }) => Promise<void>
  deleteEntry: (opts: { id: number }) => Promise<void>
  clearEntries: () => Promise<void>
  pasteSelect: (opts: { id: number }) => Promise<void>
  hideOverlay: () => Promise<void>
  openSettings: () => Promise<void>
  onNewEntry: (cb: () => void) => () => void
  onClearHistory: (cb: () => void) => () => void
}

declare global {
  interface Window {
    clipboard: ClipboardAPI
  }
}
