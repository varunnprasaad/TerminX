import { ipcMain, dialog, BrowserWindow } from 'electron';
import { z } from 'zod';
import { Ch } from '@shared/ipc-channels';
import type { PortForwardService } from '@main/services/port-forward-service';
import type { ImportExportService } from '@main/services/import-export-service';

const ForwardCreateSchema = z.object({
  sessionId: z.string().min(1),
  kind: z.enum(['local', 'remote']),
  bindHost: z.string().default('127.0.0.1'),
  bindPort: z.number().int().min(1).max(65535),
  destHost: z.string().min(1),
  destPort: z.number().int().min(1).max(65535)
});

export function registerExtraIpc(
  forwards: PortForwardService,
  io: ImportExportService,
  getMainWindow: () => BrowserWindow | null
): void {
  ipcMain.handle(Ch.ForwardCreate, (_evt, raw) => {
    return forwards.create(ForwardCreateSchema.parse(raw));
  });
  ipcMain.handle(Ch.ForwardClose, (_evt, id: string) => forwards.close(id));
  ipcMain.handle(Ch.ForwardList, (_evt, sessionId?: string) => forwards.list(sessionId));

  ipcMain.handle(Ch.ConnExport, async () => {
    const win = getMainWindow();
    if (!win) throw new Error('No window');
    const result = await dialog.showSaveDialog(win, {
      title: 'Export connections',
      defaultPath: 'terminx-connections.json',
      filters: [{ name: 'JSON', extensions: ['json'] }]
    });
    if (result.canceled || !result.filePath) return null;
    await io.exportTo(result.filePath);
    return result.filePath;
  });

  ipcMain.handle(Ch.ConnImport, async () => {
    const win = getMainWindow();
    if (!win) throw new Error('No window');
    const result = await dialog.showOpenDialog(win, {
      title: 'Import connections',
      properties: ['openFile'],
      filters: [{ name: 'JSON', extensions: ['json'] }]
    });
    if (result.canceled || result.filePaths.length === 0) return null;
    return io.importFrom(result.filePaths[0]);
  });

  ipcMain.handle(Ch.AppPickFile, async () => {
    const win = getMainWindow();
    if (!win) return null;
    const result = await dialog.showOpenDialog(win, { properties: ['openFile'] });
    if (result.canceled) return null;
    return result.filePaths[0] ?? null;
  });

  ipcMain.handle(Ch.AppSaveFile, async (_evt, defaultName?: string) => {
    const win = getMainWindow();
    if (!win) return null;
    const result = await dialog.showSaveDialog(win, { defaultPath: defaultName });
    if (result.canceled) return null;
    return result.filePath ?? null;
  });
}
