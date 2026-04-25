/**
 * Shared types used across the main, preload, and renderer processes.
 *
 * IMPORTANT: Never put plaintext secrets in renderer-visible types. Auth secrets
 * are referenced by an opaque `authRef` resolved only inside the main process.
 */

export type AuthKind = 'password' | 'key' | 'agent';

export interface PasswordAuth {
  kind: 'password';
  password: string;
}

export interface KeyAuth {
  kind: 'key';
  privateKey: string;
  passphrase?: string;
}

export interface AgentAuth {
  kind: 'agent';
}

export type AuthMethod = PasswordAuth | KeyAuth | AgentAuth;

/** Auth as exposed to the renderer (no plaintext secret material). */
export interface AuthSummary {
  kind: AuthKind;
  hasPassphrase?: boolean;
}

export interface ConnectionProfile {
  id: string;
  name: string;
  host: string;
  port: number;
  username: string;
  authKind: AuthKind;
  /** Opaque pointer used by the credential manager. May be null for agent auth. */
  authRef: string | null;
  folderId: string | null;
  tags: string[];
  keepAliveSeconds: number;
  createdAt: number;
  updatedAt: number;
}

export interface ConnectionFolder {
  id: string;
  name: string;
  parentId: string | null;
  position: number;
}

export interface SessionInfo {
  sessionId: string;
  profileId: string;
  startedAt: number;
  status: 'connecting' | 'connected' | 'closed' | 'error';
}

export interface SessionEvent {
  sessionId: string;
  type: 'data' | 'close' | 'error' | 'ready';
  payload?: string;
}

export interface RemoteFile {
  name: string;
  path: string;
  size: number;
  isDirectory: boolean;
  isSymlink: boolean;
  permissions: number;
  modifiedAt: number;
  owner?: string;
  group?: string;
}

export interface LocalFile {
  name: string;
  path: string;
  size: number;
  isDirectory: boolean;
  modifiedAt: number;
}

export interface TransferProgress {
  transferId: string;
  sessionId: string;
  direction: 'upload' | 'download';
  localPath: string;
  remotePath: string;
  bytesTransferred: number;
  bytesTotal: number;
  status: 'running' | 'done' | 'error';
  error?: string;
}

export interface Snippet {
  id: string;
  name: string;
  body: string;
  tags: string[];
  createdAt: number;
}

export interface MacroStep {
  type: 'input' | 'wait';
  payload?: string;
  ms?: number;
}

export interface Macro {
  id: string;
  name: string;
  steps: MacroStep[];
  createdAt: number;
}

export interface HistoryEntry {
  id: string;
  sessionId: string;
  profileId: string;
  command: string;
  executedAt: number;
}

export interface AppSettings {
  theme: string;
  fontFamily: string;
  fontSize: number;
  cursorBlink: boolean;
  bellStyle: 'none' | 'sound' | 'visual';
  scrollback: number;
  autoUpdate: boolean;
  keybindings: Record<string, string>;
}

export interface Theme {
  id: string;
  name: string;
  appearance: 'light' | 'dark';
  ui: {
    bg: string;
    bgAlt: string;
    bgPanel: string;
    fg: string;
    fgMuted: string;
    accent: string;
    accentFg: string;
    border: string;
    danger: string;
    success: string;
  };
  terminal: {
    background: string;
    foreground: string;
    cursor: string;
    selectionBackground: string;
    black: string;
    red: string;
    green: string;
    yellow: string;
    blue: string;
    magenta: string;
    cyan: string;
    white: string;
    brightBlack: string;
    brightRed: string;
    brightGreen: string;
    brightYellow: string;
    brightBlue: string;
    brightGreen2?: string;
    brightYellow2?: string;
    brightBlue2?: string;
    brightMagenta: string;
    brightCyan: string;
    brightWhite: string;
  };
}
