import { ipcMain } from 'electron';
import { Ch } from '@shared/ipc-channels';
import { ConnectionProfileInputSchema, FolderInputSchema } from '@shared/schemas';
import type { ConnectionStore } from '@main/services/connection-store';

export function registerConnectionIpc(store: ConnectionStore): void {
  ipcMain.handle(Ch.ConnList, () => store.list());
  ipcMain.handle(Ch.ConnGet, (_evt, id: string) => store.get(id));

  ipcMain.handle(Ch.ConnUpsert, (_evt, raw) => {
    const data = ConnectionProfileInputSchema.parse(raw);
    return store.upsert(data);
  });

  ipcMain.handle(Ch.ConnDelete, (_evt, id: string) => {
    store.delete(id);
  });

  ipcMain.handle(Ch.FolderList, () => store.listFolders());
  ipcMain.handle(Ch.FolderUpsert, (_evt, raw) => {
    const data = FolderInputSchema.parse(raw);
    return store.upsertFolder(data);
  });
  ipcMain.handle(Ch.FolderDelete, (_evt, id: string) => store.deleteFolder(id));
}
