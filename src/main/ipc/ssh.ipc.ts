import { ipcMain, BrowserWindow } from 'electron';
import type { SessionEvent } from '@shared/types';
import { Ch } from '@shared/ipc-channels';
import { AuthMethodSchema } from '@shared/schemas';
import type { SshManager } from '@main/services/ssh-manager';
import type { ConnectionStore } from '@main/services/connection-store';
import type { CredentialManager } from '@main/services/credential-manager';
import { logger } from '@main/utils/logger';

/**
 * Wires SSH-related IPC. Plaintext credentials are looked up from the secure
 * store inside the main process and never returned to the renderer.
 */
export function registerSshIpc(
  ssh: SshManager,
  store: ConnectionStore,
  creds: CredentialManager,
  getMainWindow: () => BrowserWindow | null
): void {
  ssh.on('event', (event: SessionEvent) => {
    const win = getMainWindow();
    win?.webContents.send(Ch.SshEvent, event);
  });

  ipcMain.handle(Ch.SshConnect, async (_evt, profileId: string) => {
    const profile = store.get(profileId);
    if (!profile) throw new Error(`Unknown profile ${profileId}`);

    let auth;
    if (profile.authKind === 'agent') {
      auth = AuthMethodSchema.parse({ kind: 'agent' });
    } else if (!profile.authRef) {
      throw new Error('Profile has no credential reference');
    } else {
      const secret = await creds.reveal(profile.authRef);
      if (profile.authKind === 'password') {
        auth = AuthMethodSchema.parse({ kind: 'password', password: secret });
      } else {
        // For key auth, the stored secret is a JSON envelope: { privateKey, passphrase? }
        try {
          const parsed = JSON.parse(secret) as { privateKey: string; passphrase?: string };
          auth = AuthMethodSchema.parse({
            kind: 'key',
            privateKey: parsed.privateKey,
            passphrase: parsed.passphrase
          });
        } catch {
          // Backwards compatibility: bare key text without passphrase.
          auth = AuthMethodSchema.parse({ kind: 'key', privateKey: secret });
        }
      }
    }

    try {
      const sessionId = await ssh.connect(profile, auth);
      logger.info('ssh session started', { sessionId, host: profile.host });
      return sessionId;
    } catch (err) {
      logger.error('ssh connect failed', { err: String(err), host: profile.host });
      throw err;
    }
  });

  ipcMain.on(Ch.SshWrite, (_evt, sessionId: string, data: string) => {
    if (typeof sessionId === 'string' && typeof data === 'string') ssh.write(sessionId, data);
  });

  ipcMain.on(Ch.SshResize, (_evt, sessionId: string, cols: number, rows: number) => {
    if (
      typeof sessionId === 'string' &&
      Number.isInteger(cols) &&
      Number.isInteger(rows) &&
      cols > 0 &&
      rows > 0
    ) {
      ssh.resize(sessionId, cols, rows);
    }
  });

  ipcMain.handle(Ch.SshDisconnect, (_evt, sessionId: string) => {
    ssh.disconnect(sessionId);
  });
}
