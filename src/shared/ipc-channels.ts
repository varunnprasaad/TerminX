/**
 * Centralized IPC channel names. Using `as const` so consumers get a precise
 * literal type for each channel, which is essential for typed handlers.
 */
export const Ch = {
  // SSH session lifecycle
  SshConnect: 'ssh:connect',
  SshDisconnect: 'ssh:disconnect',
  SshWrite: 'ssh:write',
  SshResize: 'ssh:resize',
  SshEvent: 'ssh:event',

  // SFTP operations
  SftpList: 'sftp:list',
  SftpUpload: 'sftp:upload',
  SftpDownload: 'sftp:download',
  SftpMkdir: 'sftp:mkdir',
  SftpRemove: 'sftp:remove',
  SftpRename: 'sftp:rename',
  SftpChmod: 'sftp:chmod',
  SftpStat: 'sftp:stat',
  SftpProgress: 'sftp:progress',

  // Local FS for the SFTP browser's local pane
  FsListLocal: 'fs:list-local',
  FsHomeDir: 'fs:home-dir',

  // Connection store CRUD
  ConnList: 'conn:list',
  ConnGet: 'conn:get',
  ConnUpsert: 'conn:upsert',
  ConnDelete: 'conn:delete',
  FolderList: 'folder:list',
  FolderUpsert: 'folder:upsert',
  FolderDelete: 'folder:delete',

  // Credentials (main process never returns plaintext to renderer)
  CredStore: 'cred:store',
  CredDelete: 'cred:delete',
  CredHas: 'cred:has',

  // Snippets / macros / history
  SnippetList: 'snippet:list',
  SnippetUpsert: 'snippet:upsert',
  SnippetDelete: 'snippet:delete',
  MacroList: 'macro:list',
  MacroUpsert: 'macro:upsert',
  MacroDelete: 'macro:delete',
  MacroPlay: 'macro:play',
  HistorySearch: 'history:search',
  HistoryAppend: 'history:append',

  // Settings & themes
  SettingsGet: 'settings:get',
  SettingsSet: 'settings:set',
  SettingsChanged: 'settings:changed',
  ThemesList: 'themes:list',
  ThemeGet: 'themes:get',

  // Port forwarding
  ForwardCreate: 'forward:create',
  ForwardClose: 'forward:close',
  ForwardList: 'forward:list',

  // Connection import/export
  ConnExport: 'conn:export',
  ConnImport: 'conn:import',

  // Misc
  AppGetVersion: 'app:get-version',
  AppOpenExternal: 'app:open-external',
  AppPickFile: 'app:pick-file',
  AppSaveFile: 'app:save-file'
} as const;

export type IpcChannel = (typeof Ch)[keyof typeof Ch];
