import { contextBridge, ipcRenderer, type IpcRendererEvent } from 'electron';
import { Ch } from '@shared/ipc-channels';
import type {
  AppSettings,
  ConnectionFolder,
  ConnectionProfile,
  HistoryEntry,
  LocalFile,
  Macro,
  MacroStep,
  RemoteFile,
  SessionEvent,
  Snippet,
  Theme,
  TransferProgress
} from '@shared/types';

type Off = () => void;

function on<T>(channel: string, listener: (payload: T) => void): Off {
  const wrapped = (_evt: IpcRendererEvent, payload: T) => listener(payload);
  ipcRenderer.on(channel, wrapped);
  return () => ipcRenderer.removeListener(channel, wrapped);
}

const api = {
  ssh: {
    connect: (profileId: string): Promise<string> => ipcRenderer.invoke(Ch.SshConnect, profileId),
    disconnect: (sessionId: string): Promise<void> => ipcRenderer.invoke(Ch.SshDisconnect, sessionId),
    write: (sessionId: string, data: string): void => ipcRenderer.send(Ch.SshWrite, sessionId, data),
    resize: (sessionId: string, cols: number, rows: number): void =>
      ipcRenderer.send(Ch.SshResize, sessionId, cols, rows),
    onEvent: (cb: (event: SessionEvent) => void): Off => on<SessionEvent>(Ch.SshEvent, cb)
  },
  sftp: {
    list: (sessionId: string, path: string): Promise<RemoteFile[]> =>
      ipcRenderer.invoke(Ch.SftpList, { sessionId, path }),
    stat: (sessionId: string, path: string): Promise<RemoteFile> =>
      ipcRenderer.invoke(Ch.SftpStat, { sessionId, path }),
    upload: (sessionId: string, localPath: string, remotePath: string): Promise<string> =>
      ipcRenderer.invoke(Ch.SftpUpload, { sessionId, localPath, remotePath }),
    download: (sessionId: string, remotePath: string, localPath: string): Promise<string> =>
      ipcRenderer.invoke(Ch.SftpDownload, { sessionId, remotePath, localPath }),
    mkdir: (sessionId: string, path: string): Promise<void> =>
      ipcRenderer.invoke(Ch.SftpMkdir, { sessionId, path }),
    chmod: (sessionId: string, path: string, mode: number): Promise<void> =>
      ipcRenderer.invoke(Ch.SftpChmod, { sessionId, path, mode }),
    rename: (sessionId: string, fromPath: string, toPath: string): Promise<void> =>
      ipcRenderer.invoke(Ch.SftpRename, { sessionId, fromPath, toPath }),
    remove: (sessionId: string, path: string, recursive = false): Promise<void> =>
      ipcRenderer.invoke(Ch.SftpRemove, { sessionId, path, recursive }),
    onProgress: (cb: (p: TransferProgress) => void): Off => on<TransferProgress>(Ch.SftpProgress, cb)
  },
  fs: {
    home: (): Promise<string> => ipcRenderer.invoke(Ch.FsHomeDir),
    listLocal: (
      path: string
    ): Promise<{ path: string; parent: string | null; name: string; files: LocalFile[] }> =>
      ipcRenderer.invoke(Ch.FsListLocal, { path })
  },
  connections: {
    list: (): Promise<ConnectionProfile[]> => ipcRenderer.invoke(Ch.ConnList),
    get: (id: string): Promise<ConnectionProfile | null> => ipcRenderer.invoke(Ch.ConnGet, id),
    upsert: (
      input: Omit<ConnectionProfile, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }
    ): Promise<ConnectionProfile> => ipcRenderer.invoke(Ch.ConnUpsert, input),
    delete: (id: string): Promise<void> => ipcRenderer.invoke(Ch.ConnDelete, id),
    folders: (): Promise<ConnectionFolder[]> => ipcRenderer.invoke(Ch.FolderList),
    upsertFolder: (
      input: Omit<ConnectionFolder, 'id'> & { id?: string }
    ): Promise<ConnectionFolder> => ipcRenderer.invoke(Ch.FolderUpsert, input),
    deleteFolder: (id: string): Promise<void> => ipcRenderer.invoke(Ch.FolderDelete, id)
  },
  credentials: {
    /**
     * Persist a secret. The renderer never reads back; it just receives an
     * opaque ref id to attach to a {@link ConnectionProfile}.
     */
    store: (secret: string, ref?: string): Promise<string> =>
      ipcRenderer.invoke(Ch.CredStore, { secret, ref }),
    has: (ref: string): Promise<boolean> => ipcRenderer.invoke(Ch.CredHas, ref),
    delete: (ref: string): Promise<void> => ipcRenderer.invoke(Ch.CredDelete, ref)
  },
  snippets: {
    list: (): Promise<Snippet[]> => ipcRenderer.invoke(Ch.SnippetList),
    upsert: (
      input: { id?: string; name: string; body: string; tags: string[] }
    ): Promise<Snippet> => ipcRenderer.invoke(Ch.SnippetUpsert, input),
    delete: (id: string): Promise<void> => ipcRenderer.invoke(Ch.SnippetDelete, id)
  },
  macros: {
    list: (): Promise<Macro[]> => ipcRenderer.invoke(Ch.MacroList),
    upsert: (input: { id?: string; name: string; steps: MacroStep[] }): Promise<Macro> =>
      ipcRenderer.invoke(Ch.MacroUpsert, input),
    delete: (id: string): Promise<void> => ipcRenderer.invoke(Ch.MacroDelete, id),
    play: (macroId: string, sessionId: string): Promise<void> =>
      ipcRenderer.invoke(Ch.MacroPlay, { macroId, sessionId })
  },
  history: {
    search: (query: string, limit = 200): Promise<HistoryEntry[]> =>
      ipcRenderer.invoke(Ch.HistorySearch, { query, limit }),
    append: (input: { sessionId: string; profileId: string | null; command: string }):
      Promise<HistoryEntry> => ipcRenderer.invoke(Ch.HistoryAppend, input)
  },
  settings: {
    get: (): Promise<AppSettings> => ipcRenderer.invoke(Ch.SettingsGet),
    patch: (partial: Partial<AppSettings>): Promise<AppSettings> =>
      ipcRenderer.invoke(Ch.SettingsSet, partial),
    onChanged: (cb: (settings: AppSettings) => void): Off =>
      on<AppSettings>(Ch.SettingsChanged, cb)
  },
  themes: {
    list: (): Promise<Theme[]> => ipcRenderer.invoke(Ch.ThemesList),
    get: (id: string): Promise<Theme> => ipcRenderer.invoke(Ch.ThemeGet, id)
  },
  forwards: {
    list: (sessionId?: string): Promise<unknown[]> => ipcRenderer.invoke(Ch.ForwardList, sessionId),
    create: (input: {
      sessionId: string;
      kind: 'local' | 'remote';
      bindHost: string;
      bindPort: number;
      destHost: string;
      destPort: number;
    }): Promise<unknown> => ipcRenderer.invoke(Ch.ForwardCreate, input),
    close: (id: string): Promise<void> => ipcRenderer.invoke(Ch.ForwardClose, id)
  },
  io: {
    exportConnections: (): Promise<string | null> => ipcRenderer.invoke(Ch.ConnExport),
    importConnections: (): Promise<{ profiles: number; folders: number } | null> =>
      ipcRenderer.invoke(Ch.ConnImport)
  },
  app: {
    version: (): Promise<string> => ipcRenderer.invoke(Ch.AppGetVersion),
    openExternal: (url: string): Promise<void> => ipcRenderer.invoke(Ch.AppOpenExternal, url),
    pickFile: (): Promise<string | null> => ipcRenderer.invoke(Ch.AppPickFile),
    saveFile: (defaultName?: string): Promise<string | null> =>
      ipcRenderer.invoke(Ch.AppSaveFile, defaultName)
  }
};

contextBridge.exposeInMainWorld('terminx', api);

export type TerminXApi = typeof api;
