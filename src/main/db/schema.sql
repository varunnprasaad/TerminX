-- TerminX local database schema. Versioned via PRAGMA user_version.

PRAGMA journal_mode = WAL;
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS folders (
  id          TEXT PRIMARY KEY,
  name        TEXT NOT NULL,
  parent_id   TEXT REFERENCES folders(id) ON DELETE CASCADE,
  position    INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS connections (
  id                 TEXT PRIMARY KEY,
  name               TEXT NOT NULL,
  host               TEXT NOT NULL,
  port               INTEGER NOT NULL DEFAULT 22,
  username           TEXT NOT NULL,
  auth_kind          TEXT NOT NULL CHECK (auth_kind IN ('password','key','agent')),
  auth_ref           TEXT,
  folder_id          TEXT REFERENCES folders(id) ON DELETE SET NULL,
  tags               TEXT NOT NULL DEFAULT '[]',
  keep_alive_seconds INTEGER NOT NULL DEFAULT 30,
  created_at         INTEGER NOT NULL,
  updated_at         INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_connections_folder ON connections(folder_id);

CREATE TABLE IF NOT EXISTS secrets (
  -- An auth_ref can map to one ciphertext blob. Decoupled from connections so
  -- that several profiles can reuse the same key (e.g. shared bastion keys).
  ref         TEXT PRIMARY KEY,
  ciphertext  BLOB NOT NULL,
  created_at  INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS snippets (
  id          TEXT PRIMARY KEY,
  name        TEXT NOT NULL,
  body        TEXT NOT NULL,
  tags        TEXT NOT NULL DEFAULT '[]',
  created_at  INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS macros (
  id          TEXT PRIMARY KEY,
  name        TEXT NOT NULL,
  steps       TEXT NOT NULL,
  created_at  INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS history (
  id           TEXT PRIMARY KEY,
  session_id   TEXT NOT NULL,
  profile_id   TEXT,
  command      TEXT NOT NULL,
  executed_at  INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_history_executed ON history(executed_at);

-- FTS5 mirror for command-history search.
CREATE VIRTUAL TABLE IF NOT EXISTS history_fts USING fts5(
  command,
  content='history',
  content_rowid='rowid'
);

CREATE TRIGGER IF NOT EXISTS history_ai AFTER INSERT ON history BEGIN
  INSERT INTO history_fts(rowid, command) VALUES (new.rowid, new.command);
END;
CREATE TRIGGER IF NOT EXISTS history_ad AFTER DELETE ON history BEGIN
  INSERT INTO history_fts(history_fts, rowid, command) VALUES ('delete', old.rowid, old.command);
END;
