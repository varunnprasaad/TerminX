import { app, BrowserWindow, shell } from 'electron';
import { join } from 'node:path';
import { autoUpdater } from 'electron-updater';

import { logger } from '@main/utils/logger';
import { SshManager } from '@main/services/ssh-manager';
import { SftpManager } from '@main/services/sftp-manager';
import { ConnectionStore } from '@main/services/connection-store';
import { CredentialManager } from '@main/services/credential-manager';
import { SnippetService } from '@main/services/snippet-service';
import { MacroService } from '@main/services/macro-service';
import { HistoryService } from '@main/services/history-service';
import { SettingsService } from '@main/services/settings-service';
import { PortForwardService } from '@main/services/port-forward-service';
import { ImportExportService } from '@main/services/import-export-service';
import { registerSshIpc } from '@main/ipc/ssh.ipc';
import { registerSftpIpc } from '@main/ipc/sftp.ipc';
import { registerConnectionIpc } from '@main/ipc/connections.ipc';
import { registerCredentialIpc } from '@main/ipc/credentials.ipc';
import { registerSnippetIpc } from '@main/ipc/snippets.ipc';
import { registerSettingsIpc } from '@main/ipc/settings.ipc';
import { registerExtraIpc } from '@main/ipc/extras.ipc';

let mainWindow: BrowserWindow | null = null;
const getMainWindow = () => mainWindow;

const isDev = !app.isPackaged;

function createWindow(): void {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 880,
    minHeight: 540,
    show: false,
    autoHideMenuBar: false,
    backgroundColor: '#0d1117',
    title: 'TerminX',
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      sandbox: false, // sandbox + better-sqlite3 (native) clash; we keep contextIsolation.
      nodeIntegration: false
    }
  });

  mainWindow.on('ready-to-show', () => mainWindow?.show());

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:\/\//i.test(url)) shell.openExternal(url);
    return { action: 'deny' };
  });

  if (isDev && process.env['ELECTRON_RENDERER_URL']) {
    mainWindow.loadURL(process.env['ELECTRON_RENDERER_URL']);
  } else {
    mainWindow.loadFile(join(__dirname, '../renderer/index.html'));
  }

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

function bootstrapServices(): void {
  const sshManager = new SshManager();
  const connectionStore = new ConnectionStore();
  const credentialManager = new CredentialManager();
  const sftpManager = new SftpManager(sshManager);
  const snippetService = new SnippetService();
  const macroService = new MacroService(sshManager);
  const historyService = new HistoryService();
  const settingsService = new SettingsService();
  const portForwardService = new PortForwardService(sshManager);
  const importExportService = new ImportExportService(connectionStore);

  registerSshIpc(sshManager, connectionStore, credentialManager, getMainWindow);
  registerSftpIpc(sftpManager, getMainWindow);
  registerConnectionIpc(connectionStore);
  registerCredentialIpc(credentialManager);
  registerSnippetIpc(snippetService, macroService, historyService);
  registerSettingsIpc(settingsService, getMainWindow);
  registerExtraIpc(portForwardService, importExportService, getMainWindow);

  app.on('before-quit', () => {
    portForwardService.shutdown();
    sshManager.shutdown();
  });
}

app.whenReady().then(() => {
  // CSP header is also enforced via <meta> in index.html; this is defence in depth.
  bootstrapServices();
  createWindow();

  if (!isDev) {
    autoUpdater
      .checkForUpdatesAndNotify()
      .catch((err) => logger.warn('Auto-update check failed', { err: String(err) }));
  }

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

// Hardening: refuse navigation to anything other than the renderer URL.
app.on('web-contents-created', (_event, contents) => {
  contents.on('will-navigate', (event, url) => {
    const allowed = process.env['ELECTRON_RENDERER_URL'];
    if (allowed && url.startsWith(allowed)) return;
    if (url.startsWith('file://')) return;
    event.preventDefault();
    if (/^https?:\/\//i.test(url)) shell.openExternal(url);
  });
});
