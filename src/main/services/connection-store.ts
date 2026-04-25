import { randomUUID } from 'node:crypto';
import type { ConnectionFolder, ConnectionProfile, AuthKind } from '@shared/types';
import { getDatabase } from '@main/db/database';

/** Row as stored in SQLite (snake_case + JSON-encoded tags). */
interface ConnectionRow {
  id: string;
  name: string;
  host: string;
  port: number;
  username: string;
  auth_kind: AuthKind;
  auth_ref: string | null;
  folder_id: string | null;
  tags: string;
  keep_alive_seconds: number;
  created_at: number;
  updated_at: number;
}

interface FolderRow {
  id: string;
  name: string;
  parent_id: string | null;
  position: number;
}

function rowToProfile(row: ConnectionRow): ConnectionProfile {
  return {
    id: row.id,
    name: row.name,
    host: row.host,
    port: row.port,
    username: row.username,
    authKind: row.auth_kind,
    authRef: row.auth_ref,
    folderId: row.folder_id,
    tags: JSON.parse(row.tags || '[]') as string[],
    keepAliveSeconds: row.keep_alive_seconds,
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
}

function rowToFolder(row: FolderRow): ConnectionFolder {
  return {
    id: row.id,
    name: row.name,
    parentId: row.parent_id,
    position: row.position
  };
}

export interface ConnectionUpsert {
  id?: string;
  name: string;
  host: string;
  port: number;
  username: string;
  authKind: AuthKind;
  authRef: string | null;
  folderId: string | null;
  tags: string[];
  keepAliveSeconds: number;
}

export class ConnectionStore {
  list(): ConnectionProfile[] {
    const rows = getDatabase()
      .db.prepare<[], ConnectionRow>('SELECT * FROM connections ORDER BY name COLLATE NOCASE')
      .all();
    return rows.map(rowToProfile);
  }

  get(id: string): ConnectionProfile | null {
    const row = getDatabase()
      .db.prepare<[string], ConnectionRow>('SELECT * FROM connections WHERE id = ?')
      .get(id);
    return row ? rowToProfile(row) : null;
  }

  upsert(input: ConnectionUpsert): ConnectionProfile {
    const now = Date.now();
    const id = input.id ?? randomUUID();
    const existing = this.get(id);
    const createdAt = existing?.createdAt ?? now;

    getDatabase()
      .db.prepare(
        `INSERT INTO connections
          (id, name, host, port, username, auth_kind, auth_ref, folder_id, tags, keep_alive_seconds, created_at, updated_at)
        VALUES
          (@id, @name, @host, @port, @username, @auth_kind, @auth_ref, @folder_id, @tags, @keep_alive_seconds, @created_at, @updated_at)
        ON CONFLICT(id) DO UPDATE SET
          name = excluded.name,
          host = excluded.host,
          port = excluded.port,
          username = excluded.username,
          auth_kind = excluded.auth_kind,
          auth_ref = excluded.auth_ref,
          folder_id = excluded.folder_id,
          tags = excluded.tags,
          keep_alive_seconds = excluded.keep_alive_seconds,
          updated_at = excluded.updated_at`
      )
      .run({
        id,
        name: input.name,
        host: input.host,
        port: input.port,
        username: input.username,
        auth_kind: input.authKind,
        auth_ref: input.authRef,
        folder_id: input.folderId,
        tags: JSON.stringify(input.tags ?? []),
        keep_alive_seconds: input.keepAliveSeconds,
        created_at: createdAt,
        updated_at: now
      });

    return this.get(id)!;
  }

  delete(id: string): void {
    getDatabase().db.prepare('DELETE FROM connections WHERE id = ?').run(id);
  }

  listFolders(): ConnectionFolder[] {
    const rows = getDatabase()
      .db.prepare<[], FolderRow>(
        'SELECT * FROM folders ORDER BY parent_id NULLS FIRST, position, name'
      )
      .all();
    return rows.map(rowToFolder);
  }

  upsertFolder(input: { id?: string; name: string; parentId: string | null; position: number }): ConnectionFolder {
    const id = input.id ?? randomUUID();
    getDatabase()
      .db.prepare(
        `INSERT INTO folders (id, name, parent_id, position)
        VALUES (@id, @name, @parent_id, @position)
        ON CONFLICT(id) DO UPDATE SET
          name = excluded.name,
          parent_id = excluded.parent_id,
          position = excluded.position`
      )
      .run({ id, name: input.name, parent_id: input.parentId, position: input.position });

    const row = getDatabase()
      .db.prepare<[string], FolderRow>('SELECT * FROM folders WHERE id = ?')
      .get(id);
    return rowToFolder(row!);
  }

  deleteFolder(id: string): void {
    getDatabase().db.prepare('DELETE FROM folders WHERE id = ?').run(id);
  }
}
