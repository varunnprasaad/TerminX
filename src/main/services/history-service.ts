import { randomUUID } from 'node:crypto';
import type { HistoryEntry } from '@shared/types';
import { getDatabase } from '@main/db/database';

interface HistoryRow {
  id: string;
  session_id: string;
  profile_id: string | null;
  command: string;
  executed_at: number;
}

function rowToEntry(row: HistoryRow): HistoryEntry {
  return {
    id: row.id,
    sessionId: row.session_id,
    profileId: row.profile_id ?? '',
    command: row.command,
    executedAt: row.executed_at
  };
}

export class HistoryService {
  append(input: { sessionId: string; profileId: string | null; command: string }): HistoryEntry {
    const id = randomUUID();
    const executedAt = Date.now();
    getDatabase()
      .db.prepare(
        `INSERT INTO history (id, session_id, profile_id, command, executed_at)
        VALUES (?, ?, ?, ?, ?)`
      )
      .run(id, input.sessionId, input.profileId, input.command, executedAt);
    return {
      id,
      sessionId: input.sessionId,
      profileId: input.profileId ?? '',
      command: input.command,
      executedAt
    };
  }

  /**
   * Searches the history table. Uses FTS5 when a non-empty query is provided
   * and falls back to a recency listing otherwise.
   */
  search(query: string, limit = 200): HistoryEntry[] {
    const db = getDatabase().db;
    if (!query.trim()) {
      return db
        .prepare<[number], HistoryRow>(
          'SELECT * FROM history ORDER BY executed_at DESC LIMIT ?'
        )
        .all(limit)
        .map(rowToEntry);
    }
    // FTS5 expects bare match terms; sanitize quotes to avoid syntax errors.
    const safe = query.replace(/"/g, '');
    const rows = db
      .prepare<[string, number], HistoryRow>(
        `SELECT history.* FROM history
        JOIN history_fts ON history_fts.rowid = history.rowid
        WHERE history_fts MATCH ?
        ORDER BY history.executed_at DESC
        LIMIT ?`
      )
      .all(`"${safe}"*`, limit);
    return rows.map(rowToEntry);
  }
}
