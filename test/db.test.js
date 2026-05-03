import { describe, it, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { DatabaseSync } from 'node:sqlite'
import { tmpdir } from 'os'
import { join } from 'path'
import { mkdtempSync, rmSync } from 'fs'

// Standalone DB module for testing (no electron dependency)
function createTestDb(dbPath) {
  const db = new DatabaseSync(dbPath)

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

  function insert(content, type = 'text') {
    db.prepare('INSERT INTO entries (content, type, created_at) VALUES (?, ?, ?)').run(content, type, Date.now())
  }

  function list({ search, limit = 100 } = {}) {
    if (search && search.trim()) {
      return db.prepare(`
        SELECT e.id, e.content, e.type, e.pinned, e.created_at
        FROM entries e
        JOIN entries_fts f ON f.rowid = e.id
        WHERE entries_fts MATCH ?
        ORDER BY e.pinned DESC, e.created_at DESC
        LIMIT ?
      `).all(`${search.trim()}*`, limit)
    }
    return db.prepare('SELECT id, content, type, pinned, created_at FROM entries ORDER BY pinned DESC, created_at DESC LIMIT ?').all(limit)
  }

  function getById(id) {
    return db.prepare('SELECT id, content, type, pinned, created_at FROM entries WHERE id = ?').get(id)
  }

  function setPin(id, pinned) {
    db.prepare('UPDATE entries SET pinned = ? WHERE id = ?').run(pinned ? 1 : 0, id)
  }

  function remove(id) {
    db.prepare('DELETE FROM entries WHERE id = ?').run(id)
  }

  function clearAll() {
    db.exec('DELETE FROM entries')
  }

  function close() {
    db.close()
  }

  return { insert, list, getById, setPin, remove, clearAll, close }
}

let tmpDir
let testDb

describe('db', () => {
  before(() => {
    tmpDir = mkdtempSync(join(tmpdir(), 'clipboard-test-'))
    testDb = createTestDb(join(tmpDir, 'test.db'))
  })

  after(() => {
    testDb.close()
    rmSync(tmpDir, { recursive: true })
  })

  it('inserts and retrieves an entry', () => {
    testDb.insert('hello world', 'text')
    const rows = testDb.list()
    assert.ok(rows.length >= 1)
    assert.ok(rows.some((r) => r.content === 'hello world'))
  })

  it('FTS search returns correct results', () => {
    testDb.insert('unique fts test phrase', 'text')
    const results = testDb.list({ search: 'unique fts' })
    assert.ok(results.length >= 1)
    assert.ok(results.some((r) => r.content === 'unique fts test phrase'))
  })

  it('FTS search does not return unrelated entries', () => {
    const results = testDb.list({ search: 'xyznonexistent123' })
    assert.strictEqual(results.length, 0)
  })

  it('pin and unpin toggle correctly', () => {
    testDb.insert('pin test entry', 'text')
    const rows = testDb.list()
    const entry = rows.find((r) => r.content === 'pin test entry')
    assert.ok(entry)
    assert.strictEqual(entry.pinned, 0)

    testDb.setPin(entry.id, true)
    const pinned = testDb.getById(entry.id)
    assert.strictEqual(pinned.pinned, 1)

    testDb.setPin(entry.id, false)
    const unpinned = testDb.getById(entry.id)
    assert.strictEqual(unpinned.pinned, 0)
  })

  it('delete removes entry and FTS index', () => {
    testDb.insert('delete me entry', 'text')
    const rows = testDb.list()
    const entry = rows.find((r) => r.content === 'delete me entry')
    assert.ok(entry)

    testDb.remove(entry.id)
    const after = testDb.getById(entry.id)
    assert.strictEqual(after, undefined)

    const ftsResults = testDb.list({ search: 'delete me entry' })
    assert.ok(!ftsResults.some((r) => r.id === entry.id))
  })

  it('clearAll wipes the table', () => {
    testDb.insert('will be cleared', 'text')
    testDb.clearAll()
    const rows = testDb.list()
    assert.strictEqual(rows.length, 0)
  })
})
