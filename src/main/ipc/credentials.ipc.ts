import { ipcMain } from 'electron';
import { z } from 'zod';
import { Ch } from '@shared/ipc-channels';
import type { CredentialManager } from '@main/services/credential-manager';

const StoreSchema = z.object({
  ref: z.string().optional(),
  /** Always a string. For key auth the renderer JSON-encodes { privateKey, passphrase }. */
  secret: z.string().min(1)
});

/**
 * The renderer can ASK the main process to persist a secret and gets back an
 * opaque ref id; it can never read the secret back. This keeps plaintext keys
 * out of the renderer's memory.
 */
export function registerCredentialIpc(creds: CredentialManager): void {
  ipcMain.handle(Ch.CredStore, async (_evt, raw) => {
    const { ref, secret } = StoreSchema.parse(raw);
    return creds.store(secret, ref);
  });

  ipcMain.handle(Ch.CredHas, async (_evt, ref: string) => creds.has(ref));
  ipcMain.handle(Ch.CredDelete, async (_evt, ref: string) => creds.delete(ref));
}
