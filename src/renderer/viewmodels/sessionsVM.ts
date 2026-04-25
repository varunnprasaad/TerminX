import { create } from 'zustand';
import type { ConnectionProfile, SessionEvent } from '@shared/types';

export type TabKind = 'terminal' | 'sftp' | 'settings' | 'snippets' | 'macros' | 'history';

export interface Tab {
  id: string;
  kind: TabKind;
  /** Renderer-side label shown in the tab strip. */
  title: string;
  /** Populated for terminal/sftp tabs once the SSH session is established. */
  sessionId?: string;
  profileId?: string;
  status: 'connecting' | 'connected' | 'closed' | 'error';
  /** Last error message shown in the tab body. */
  error?: string;
}

interface SessionsState {
  tabs: Tab[];
  activeTabId: string | null;
  pendingDataBuffers: Map<string, string[]>;
  setActiveTab: (id: string) => void;
  closeTab: (id: string) => void;
  addStaticTab: (id: string, kind: TabKind, title: string) => void;
  startTerminalTab: (profile: ConnectionProfile) => Promise<void>;
  startSftpTab: (profile: ConnectionProfile) => Promise<void>;
  ingestEvent: (event: SessionEvent) => void;
  consumePendingData: (sessionId: string) => string[];
}

let counter = 0;
const nextId = (prefix: string): string => `${prefix}-${++counter}-${Date.now().toString(36)}`;

export const useSessionsStore = create<SessionsState>((set, get) => ({
  tabs: [],
  activeTabId: null,
  pendingDataBuffers: new Map(),

  setActiveTab: (id: string) => set({ activeTabId: id }),

  addStaticTab: (id, kind, title) => {
    const exists = get().tabs.some((t) => t.id === id);
    if (exists) {
      set({ activeTabId: id });
      return;
    }
    set((state) => ({
      tabs: [...state.tabs, { id, kind, title, status: 'connected' }],
      activeTabId: id
    }));
  },

  closeTab: (id: string) => {
    const tab = get().tabs.find((t) => t.id === id);
    if (tab?.sessionId) {
      window.terminx.ssh.disconnect(tab.sessionId).catch(() => undefined);
    }
    set((state) => {
      const tabs = state.tabs.filter((t) => t.id !== id);
      let active = state.activeTabId;
      if (active === id) active = tabs[tabs.length - 1]?.id ?? null;
      return { tabs, activeTabId: active };
    });
  },

  startTerminalTab: async (profile) => {
    const tabId = nextId('term');
    set((state) => ({
      tabs: [
        ...state.tabs,
        {
          id: tabId,
          kind: 'terminal',
          title: profile.name,
          profileId: profile.id,
          status: 'connecting'
        }
      ],
      activeTabId: tabId
    }));
    try {
      const sessionId = await window.terminx.ssh.connect(profile.id);
      set((state) => ({
        tabs: state.tabs.map((t) =>
          t.id === tabId ? { ...t, sessionId, status: 'connected' } : t
        )
      }));
    } catch (err) {
      set((state) => ({
        tabs: state.tabs.map((t) =>
          t.id === tabId ? { ...t, status: 'error', error: (err as Error).message } : t
        )
      }));
    }
  },

  startSftpTab: async (profile) => {
    const tabId = nextId('sftp');
    set((state) => ({
      tabs: [
        ...state.tabs,
        {
          id: tabId,
          kind: 'sftp',
          title: `SFTP — ${profile.name}`,
          profileId: profile.id,
          status: 'connecting'
        }
      ],
      activeTabId: tabId
    }));
    try {
      const sessionId = await window.terminx.ssh.connect(profile.id);
      set((state) => ({
        tabs: state.tabs.map((t) =>
          t.id === tabId ? { ...t, sessionId, status: 'connected' } : t
        )
      }));
    } catch (err) {
      set((state) => ({
        tabs: state.tabs.map((t) =>
          t.id === tabId ? { ...t, status: 'error', error: (err as Error).message } : t
        )
      }));
    }
  },

  /**
   * Buffers SSH events arriving before a tab's terminal component is mounted.
   * The Terminal component drains the buffer on mount so no bytes are lost.
   */
  ingestEvent: (event: SessionEvent) => {
    if (event.type === 'data' && event.payload != null) {
      const buffers = new Map(get().pendingDataBuffers);
      const existing = buffers.get(event.sessionId) ?? [];
      existing.push(event.payload);
      buffers.set(event.sessionId, existing);
      set({ pendingDataBuffers: buffers });
    }
    if (event.type === 'close' || event.type === 'error') {
      set((state) => ({
        tabs: state.tabs.map((t) =>
          t.sessionId === event.sessionId
            ? {
                ...t,
                status: event.type === 'close' ? 'closed' : 'error',
                error: event.type === 'error' ? event.payload : t.error
              }
            : t
        )
      }));
    }
  },

  consumePendingData: (sessionId: string) => {
    const buffers = new Map(get().pendingDataBuffers);
    const data = buffers.get(sessionId) ?? [];
    buffers.delete(sessionId);
    set({ pendingDataBuffers: buffers });
    return data;
  }
}));
