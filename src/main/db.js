const { DatabaseSync } = require('node:sqlite')
const path = require('path')
const { app } = require('electron')

let db

function getDb() {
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

/**
 * @param {string} content
 * @param {'text'|'image'} type
 */
function insert(content, type = 'text') {
  const db = getDb()
  const stmt = db.prepare(
    'INSERT INTO entries (content, type, created_at) VALUES (?, ?, ?)'
  )
  stmt.run(content, type, Date.now())
}

/**
 * @param {{ search?: string, limit?: number }} opts
 * @returns {Array<{id:number, content:string, type:string, pinned:number, created_at:number}>}
 */
function list({ search, limit = 100 } = {}) {
  const db = getDb()
  if (search && search.trim()) {
    const stmt = db.prepare(`
      SELECT e.id, e.content, e.type, e.pinned, e.created_at
      FROM entries e
      JOIN entries_fts f ON f.rowid = e.id
      WHERE entries_fts MATCH ?
      ORDER BY e.pinned DESC, e.created_at DESC
      LIMIT ?
    `)
    return stmt.all(`${search.trim()}*`, limit)
  }
  const stmt = db.prepare(`
    SELECT id, content, type, pinned, created_at
    FROM entries
    ORDER BY pinned DESC, created_at DESC
    LIMIT ?
  `)
  return stmt.all(limit)
}

/**
 * @param {number} id
 * @returns {{id:number, content:string, type:string, pinned:number, created_at:number}|undefined}
 */
function getById(id) {
  const db = getDb()
  const stmt = db.prepare('SELECT id, content, type, pinned, created_at FROM entries WHERE id = ?')
  return stmt.get(id)
}

/**
 * @param {number} id
 * @param {boolean} pinned
 */
function setPin(id, pinned) {
  const db = getDb()
  const stmt = db.prepare('UPDATE entries SET pinned = ? WHERE id = ?')
  stmt.run(pinned ? 1 : 0, id)
}

/**
 * @param {number} id
 */
function remove(id) {
  const db = getDb()
  const stmt = db.prepare('DELETE FROM entries WHERE id = ?')
  stmt.run(id)
}

function clearAll() {
  const db = getDb()
  db.exec('DELETE FROM entries')
}

function close() {
  if (db) {
    db.close()
    db = null
  }
}

module.exports = { insert, list, getById, setPin, remove, clearAll, close, getDb }
