import { writeFile, readFile } from 'node:fs/promises';
import { z } from 'zod';
import type { ConnectionStore } from './connection-store';
import { ConnectionProfileInputSchema } from '@shared/schemas';

const ExportPayloadSchema = z.object({
  version: z.literal(1),
  exportedAt: z.number(),
  /** Folders are exported by name; the importer rebuilds them. */
  folders: z.array(z.object({ id: z.string(), name: z.string(), parentId: z.string().nullable() })),
  /** Profiles never include `authRef` plaintext. Importer re-encrypts. */
  profiles: z.array(ConnectionProfileInputSchema)
});

export class ImportExportService {
  constructor(private store: ConnectionStore) {}

  async exportTo(path: string): Promise<void> {
    const profiles = this.store.list().map((p) => ({
      id: p.id,
      name: p.name,
      host: p.host,
      port: p.port,
      username: p.username,
      authKind: p.authKind,
      // Strip authRef so the export is portable; users re-enter auth on import.
      authRef: null,
      folderId: p.folderId,
      tags: p.tags,
      keepAliveSeconds: p.keepAliveSeconds
    }));
    const folders = this.store.listFolders().map((f) => ({
      id: f.id,
      name: f.name,
      parentId: f.parentId
    }));
    const payload = {
      version: 1 as const,
      exportedAt: Date.now(),
      folders,
      profiles
    };
    await writeFile(path, JSON.stringify(payload, null, 2), 'utf8');
  }

  async importFrom(path: string): Promise<{ profiles: number; folders: number }> {
    const raw = await readFile(path, 'utf8');
    const parsed = ExportPayloadSchema.parse(JSON.parse(raw));
    let folders = 0;
    let profiles = 0;
    for (const f of parsed.folders) {
      this.store.upsertFolder({ id: f.id, name: f.name, parentId: f.parentId, position: 0 });
      folders++;
    }
    for (const p of parsed.profiles) {
      this.store.upsert({
        id: p.id,
        name: p.name,
        host: p.host,
        port: p.port,
        username: p.username,
        authKind: p.authKind,
        authRef: null, // user must re-authenticate after import
        folderId: p.folderId,
        tags: p.tags,
        keepAliveSeconds: p.keepAliveSeconds
      });
      profiles++;
    }
    return { profiles, folders };
  }
}
