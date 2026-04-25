import { ipcMain, BrowserWindow } from 'electron';
import { readdir, stat as fsStat } from 'node:fs/promises';
import { homedir } from 'node:os';
import { join, basename } from 'node:path';
import { Ch } from '@shared/ipc-channels';
import type { LocalFile, TransferProgress } from '@shared/types';
import {
  SftpChmodSchema,
  SftpDownloadSchema,
  SftpListSchema,
  SftpRemoveSchema,
  SftpRenameSchema,
  SftpUploadSchema
} from '@shared/schemas';
import type { SftpManager } from '@main/services/sftp-manager';

export function registerSftpIpc(
  sftp: SftpManager,
  getMainWindow: () => BrowserWindow | null
): void {
  sftp.on('progress', (p: TransferProgress) => {
    getMainWindow()?.webContents.send(Ch.SftpProgress, p);
  });

  ipcMain.handle(Ch.SftpList, (_evt, raw) => {
    const { sessionId, path } = SftpListSchema.parse(raw);
    return sftp.list(sessionId, path);
  });

  ipcMain.handle(Ch.SftpStat, (_evt, raw) => {
    const { sessionId, path } = SftpListSchema.parse(raw);
    return sftp.stat(sessionId, path);
  });

  ipcMain.handle(Ch.SftpUpload, (_evt, raw) => {
    const { sessionId, localPath, remotePath } = SftpUploadSchema.parse(raw);
    return sftp.upload(sessionId, localPath, remotePath);
  });

  ipcMain.handle(Ch.SftpDownload, (_evt, raw) => {
    const { sessionId, localPath, remotePath } = SftpDownloadSchema.parse(raw);
    return sftp.download(sessionId, remotePath, localPath);
  });

  ipcMain.handle(Ch.SftpMkdir, (_evt, raw) => {
    const { sessionId, path } = SftpListSchema.parse(raw);
    return sftp.mkdir(sessionId, path);
  });

  ipcMain.handle(Ch.SftpChmod, (_evt, raw) => {
    const { sessionId, path, mode } = SftpChmodSchema.parse(raw);
    return sftp.chmod(sessionId, path, mode);
  });

  ipcMain.handle(Ch.SftpRename, (_evt, raw) => {
    const { sessionId, fromPath, toPath } = SftpRenameSchema.parse(raw);
    return sftp.rename(sessionId, fromPath, toPath);
  });

  ipcMain.handle(Ch.SftpRemove, (_evt, raw) => {
    const { sessionId, path, recursive } = SftpRemoveSchema.parse(raw);
    return sftp.remove(sessionId, path, recursive);
  });

  ipcMain.handle(Ch.FsHomeDir, () => homedir());

  ipcMain.handle(Ch.FsListLocal, async (_evt, raw: { path: string }) => {
    const path = String(raw?.path ?? homedir());
    const entries = await readdir(path);
    const files: LocalFile[] = [];
    for (const name of entries) {
      const full = join(path, name);
      try {
        const s = await fsStat(full);
        files.push({
          name,
          path: full,
          size: s.size,
          isDirectory: s.isDirectory(),
          modifiedAt: s.mtimeMs
        });
      } catch {
        // Skip files we cannot stat (permission errors, broken symlinks).
      }
    }
    files.sort((a, b) => {
      if (a.isDirectory !== b.isDirectory) return a.isDirectory ? -1 : 1;
      return a.name.localeCompare(b.name);
    });
    return { path, parent: path === '/' ? null : join(path, '..'), name: basename(path), files };
  });
}
