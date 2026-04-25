import Database from 'better-sqlite3';
import { app } from 'electron';
import { join } from 'node:path';
import schemaSql from './schema.sql?raw';

/**
 * Wrapper around better-sqlite3 with helpers used by services.
 * The schema is loaded from the bundled `schema.sql` and re-applied on every
 * boot (statements are idempotent: `CREATE TABLE IF NOT EXISTS`, etc.).
 */
export class AppDatabase {
  readonly db: Database.Database;
  readonly path: string;

  constructor(customPath?: string) {
    this.path = customPath ?? join(app.getPath('userData'), 'terminx.sqlite');
    this.db = new Database(this.path);
    this.db.pragma('journal_mode = WAL');
    this.db.pragma('foreign_keys = ON');
    this.applySchema();
  }

  private applySchema(): void {
    // schemaSql is bundled at build time via Vite's `?raw` import so we don't
    // need to ship the .sql file alongside the compiled main bundle.
    this.db.exec(schemaSql);
  }

  close(): void {
    this.db.close();
  }
}

let instance: AppDatabase | undefined;

/** Lazily-created singleton so unit tests can pass an explicit path. */
export function getDatabase(): AppDatabase {
  if (!instance) instance = new AppDatabase();
  return instance;
}

export function setDatabaseForTests(db: AppDatabase): void {
  instance = db;
}

export function _resetDatabase(): void {
  instance?.close();
  instance = undefined;
}

// Re-exported so consumers don't need a direct dependency on the lib.
export { Database };

// Keep the import of `join` referenced for environments that don't tree-shake.
void join;
