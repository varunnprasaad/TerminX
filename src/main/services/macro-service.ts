import { randomUUID } from 'node:crypto';
import type { Macro, MacroStep } from '@shared/types';
import { getDatabase } from '@main/db/database';
import type { SshManager } from './ssh-manager';

interface MacroRow {
  id: string;
  name: string;
  steps: string;
  created_at: number;
}

function rowToMacro(row: MacroRow): Macro {
  return {
    id: row.id,
    name: row.name,
    steps: JSON.parse(row.steps) as MacroStep[],
    createdAt: row.created_at
  };
}

export class MacroService {
  constructor(private ssh: SshManager) {}

  list(): Macro[] {
    return getDatabase()
      .db.prepare<[], MacroRow>('SELECT * FROM macros ORDER BY name COLLATE NOCASE')
      .all()
      .map(rowToMacro);
  }

  upsert(input: { id?: string; name: string; steps: MacroStep[] }): Macro {
    const id = input.id ?? randomUUID();
    const now = Date.now();
    getDatabase()
      .db.prepare(
        `INSERT INTO macros (id, name, steps, created_at)
        VALUES (?, ?, ?, ?)
        ON CONFLICT(id) DO UPDATE SET name = excluded.name, steps = excluded.steps`
      )
      .run(id, input.name, JSON.stringify(input.steps), now);
    const row = getDatabase()
      .db.prepare<[string], MacroRow>('SELECT * FROM macros WHERE id = ?')
      .get(id);
    return rowToMacro(row!);
  }

  delete(id: string): void {
    getDatabase().db.prepare('DELETE FROM macros WHERE id = ?').run(id);
  }

  /**
   * Replays a macro into an active session. Each step is executed in order;
   * `wait` steps insert a delay so users can build flows like "type, wait, type".
   */
  async play(macroId: string, sessionId: string): Promise<void> {
    const row = getDatabase()
      .db.prepare<[string], MacroRow>('SELECT * FROM macros WHERE id = ?')
      .get(macroId);
    if (!row) throw new Error(`Unknown macro ${macroId}`);
    const macro = rowToMacro(row);
    for (const step of macro.steps) {
      if (step.type === 'input' && step.payload != null) {
        this.ssh.write(sessionId, step.payload);
      } else if (step.type === 'wait' && step.ms != null) {
        await new Promise((r) => setTimeout(r, step.ms));
      }
    }
  }
}
