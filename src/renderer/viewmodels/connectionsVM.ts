import { create } from 'zustand';
import type { ConnectionFolder, ConnectionProfile } from '@shared/types';

interface ConnectionsState {
  loading: boolean;
  profiles: ConnectionProfile[];
  folders: ConnectionFolder[];
  refresh: () => Promise<void>;
  upsert: (input: Parameters<typeof window.terminx.connections.upsert>[0]) => Promise<ConnectionProfile>;
  remove: (id: string) => Promise<void>;
}

export const useConnectionsStore = create<ConnectionsState>((set, get) => ({
  loading: false,
  profiles: [],
  folders: [],

  refresh: async () => {
    set({ loading: true });
    try {
      const [profiles, folders] = await Promise.all([
        window.terminx.connections.list(),
        window.terminx.connections.folders()
      ]);
      set({ profiles, folders, loading: false });
    } catch {
      set({ loading: false });
    }
  },

  upsert: async (input) => {
    const profile = await window.terminx.connections.upsert(input);
    await get().refresh();
    return profile;
  },

  remove: async (id: string) => {
    await window.terminx.connections.delete(id);
    await get().refresh();
  }
}));
