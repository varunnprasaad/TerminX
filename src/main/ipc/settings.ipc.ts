import { ipcMain, BrowserWindow, app, shell } from 'electron';
import { Ch } from '@shared/ipc-channels';
import { SettingsPatchSchema } from '@shared/schemas';
import type { SettingsService } from '@main/services/settings-service';
import { listThemes, getTheme } from '@main/services/themes';

export function registerSettingsIpc(
  settings: SettingsService,
  getMainWindow: () => BrowserWindow | null
): void {
  settings.on('changed', (next) => {
    getMainWindow()?.webContents.send(Ch.SettingsChanged, next);
  });

  ipcMain.handle(Ch.SettingsGet, () => settings.get());
  ipcMain.handle(Ch.SettingsSet, (_evt, raw) => settings.patch(SettingsPatchSchema.parse(raw)));

  ipcMain.handle(Ch.ThemesList, () => listThemes());
  ipcMain.handle(Ch.ThemeGet, (_evt, id: string) => getTheme(id));

  ipcMain.handle(Ch.AppGetVersion, () => app.getVersion());
  ipcMain.handle(Ch.AppOpenExternal, (_evt, url: string) => {
    if (typeof url !== 'string') return;
    if (!/^https?:\/\//i.test(url)) return; // refuse non-http
    shell.openExternal(url);
  });
}
