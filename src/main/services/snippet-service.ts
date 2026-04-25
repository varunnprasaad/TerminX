import { randomUUID } from 'node:crypto';
import type { Snippet } from '@shared/types';
import { getDatabase } from '@main/db/database';

interface SnippetRow {
  id: string;
  name: string;
  body: string;
  tags: string;
  created_at: number;
}

function rowToSnippet(row: SnippetRow): Snippet {
  return {
    id: row.id,
    name: row.name,
    body: row.body,
    tags: JSON.parse(row.tags || '[]') as string[],
    createdAt: row.created_at
  };
}

export class SnippetService {
  list(): Snippet[] {
    return getDatabase()
      .db.prepare<[], SnippetRow>('SELECT * FROM snippets ORDER BY name COLLATE NOCASE')
      .all()
      .map(rowToSnippet);
  }

  upsert(input: { id?: string; name: string; body: string; tags: string[] }): Snippet {
    const id = input.id ?? randomUUID();
    const now = Date.now();
    getDatabase()
      .db.prepare(
        `INSERT INTO snippets (id, name, body, tags, created_at)
        VALUES (?, ?, ?, ?, ?)
        ON CONFLICT(id) DO UPDATE SET name = excluded.name, body = excluded.body, tags = excluded.tags`
      )
      .run(id, input.name, input.body, JSON.stringify(input.tags ?? []), now);
    const row = getDatabase()
      .db.prepare<[string], SnippetRow>('SELECT * FROM snippets WHERE id = ?')
      .get(id);
    return rowToSnippet(row!);
  }

  delete(id: string): void {
    getDatabase().db.prepare('DELETE FROM snippets WHERE id = ?').run(id);
  }

  /**
   * Substitutes `${var}` patterns inside the snippet body. Variables that have
   * no matching entry are preserved as-is so users notice missing values.
   */
  expand(body: string, vars: Record<string, string>): string {
    return body.replace(/\$\{(\w+)\}/g, (match, key: string) =>
      Object.prototype.hasOwnProperty.call(vars, key) ? vars[key] : match
    );
  }
}
