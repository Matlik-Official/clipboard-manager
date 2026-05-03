import { DatabaseSync } from 'node:sqlite'
import path from 'path'
import { app } from 'electron'
import { load as loadSettings } from './settings'

export interface Entry {
  id: number
  content: string
  type: 'text' | 'image'
  pinned: number
  created_at: number
}

let db: DatabaseSync | null = null

function getDb(): DatabaseSync {
  if (db) return db
  const dbPath = path.join(app.getPath('userData'), 'clipboard.db')
  db = new DatabaseSync(dbPath)
  db.exec(`
    CREATE TABLE IF NOT EXISTS entries (
      id         INTEGER PRIMARY KEY AUTOINCREMENT,
      content    TEXT    NOT NULL,
      type       TEXT    NOT NULL DEFAULT 'text',
      pinned     INTEGER NOT NULL DEFAULT 0,
      created_at INTEGER NOT NULL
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
  `)
  return db
}

export function insert(content: string, type: 'text' | 'image' = 'text') {
  const d = getDb()
  d.prepare('INSERT INTO entries (content, type, created_at) VALUES (?, ?, ?)').run(content, type, Date.now())
  const { maxEntries } = loadSettings()
  d.prepare(`
    DELETE FROM entries WHERE id IN (
      SELECT id FROM entries WHERE pinned = 0 ORDER BY created_at DESC LIMIT -1 OFFSET ?
    )
  `).run(maxEntries)
}

export function list({ search, limit = 100 }: { search?: string; limit?: number } = {}): Entry[] {
  if (search && search.trim()) {
    return getDb().prepare(`
      SELECT e.id, e.content, e.type, e.pinned, e.created_at
      FROM entries e
      JOIN entries_fts f ON f.rowid = e.id
      WHERE entries_fts MATCH ?
      ORDER BY e.pinned DESC, e.created_at DESC
      LIMIT ?
    `).all(`${search.trim()}*`, limit) as Entry[]
  }
  return getDb().prepare(
    'SELECT id, content, type, pinned, created_at FROM entries ORDER BY pinned DESC, created_at DESC LIMIT ?'
  ).all(limit) as Entry[]
}

export function getById(id: number): Entry | undefined {
  return getDb().prepare('SELECT id, content, type, pinned, created_at FROM entries WHERE id = ?').get(id) as Entry | undefined
}

export function setPin(id: number, pinned: boolean) {
  getDb().prepare('UPDATE entries SET pinned = ? WHERE id = ?').run(pinned ? 1 : 0, id)
}

export function remove(id: number) {
  getDb().prepare('DELETE FROM entries WHERE id = ?').run(id)
}

export function clearAll() {
  getDb().exec('DELETE FROM entries')
}

export function close() {
  if (db) {
    db.close()
    db = null
  }
}
