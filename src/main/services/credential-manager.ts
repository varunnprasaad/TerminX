import { randomUUID } from 'node:crypto';
import { safeStorage } from 'electron';
import { getDatabase } from '@main/db/database';
import { logger } from '@main/utils/logger';

/**
 * CredentialManager stores secrets using Electron's safeStorage which is keyed
 * by the OS keychain (DPAPI on Windows, Keychain on macOS, libsecret on Linux).
 * Plaintext values never cross IPC; the renderer only sees opaque `ref` ids.
 *
 * `keytar` is used as a fallback when safeStorage is unavailable (e.g. headless
 * Linux without libsecret). The fallback is loaded lazily so that environments
 * without libsecret can still run with safeStorage.
 */
export class CredentialManager {
  private get encryptionAvailable(): boolean {
    try {
      return safeStorage.isEncryptionAvailable();
    } catch {
      return false;
    }
  }

  /**
   * Persists `secret` (e.g. a password, private key, or passphrase) and returns
   * an opaque reference id that the renderer can hand back later via a
   * connection profile. Existing rows with the same ref are overwritten.
   */
  async store(secret: string, existingRef?: string): Promise<string> {
    const ref = existingRef ?? randomUUID();
    if (this.encryptionAvailable) {
      const cipher = safeStorage.encryptString(secret);
      getDatabase()
        .db.prepare(
          `INSERT INTO secrets (ref, ciphertext, created_at)
           VALUES (?, ?, ?)
           ON CONFLICT(ref) DO UPDATE SET ciphertext = excluded.ciphertext`
        )
        .run(ref, cipher, Date.now());
      return ref;
    }
    // Fallback path. Avoids a hard dependency on libsecret in dev.
    logger.warn('safeStorage unavailable, falling back to keytar');
    const keytar = await import('keytar').catch(() => null);
    if (!keytar) {
      throw new Error(
        'No secure storage backend is available. Install keytar or use a session that exposes a keychain.'
      );
    }
    await keytar.setPassword('TerminX', ref, secret);
    return ref;
  }

  /** Internal: only callable in main. Renderer must never see plaintext. */
  async reveal(ref: string): Promise<string> {
    if (this.encryptionAvailable) {
      const row = getDatabase()
        .db.prepare<[string], { ciphertext: Buffer }>(
          'SELECT ciphertext FROM secrets WHERE ref = ?'
        )
        .get(ref);
      if (!row) throw new Error(`No secret stored for ref ${ref}`);
      return safeStorage.decryptString(row.ciphertext);
    }
    const keytar = await import('keytar').catch(() => null);
    if (!keytar) throw new Error('No secure storage backend available');
    const value = await keytar.getPassword('TerminX', ref);
    if (value == null) throw new Error(`No secret stored for ref ${ref}`);
    return value;
  }

  async has(ref: string): Promise<boolean> {
    if (this.encryptionAvailable) {
      const row = getDatabase()
        .db.prepare<[string], { count: number }>('SELECT COUNT(*) AS count FROM secrets WHERE ref = ?')
        .get(ref);
      return (row?.count ?? 0) > 0;
    }
    const keytar = await import('keytar').catch(() => null);
    if (!keytar) return false;
    return (await keytar.getPassword('TerminX', ref)) != null;
  }

  async delete(ref: string): Promise<void> {
    if (this.encryptionAvailable) {
      getDatabase().db.prepare('DELETE FROM secrets WHERE ref = ?').run(ref);
    }
    const keytar = await import('keytar').catch(() => null);
    if (keytar) await keytar.deletePassword('TerminX', ref);
  }
}
