import { create } from 'zustand';
import type { Snippet, Macro } from '@shared/types';

interface SnippetsState {
  snippets: Snippet[];
  macros: Macro[];
  refresh: () => Promise<void>;
  upsertSnippet: (input: { id?: string; name: string; body: string; tags: string[] }) => Promise<Snippet>;
  deleteSnippet: (id: string) => Promise<void>;
  upsertMacro: (input: Parameters<typeof window.terminx.macros.upsert>[0]) => Promise<Macro>;
  deleteMacro: (id: string) => Promise<void>;
}

export const useSnippetsStore = create<SnippetsState>((set, get) => ({
  snippets: [],
  macros: [],
  refresh: async () => {
    const [snippets, macros] = await Promise.all([
      window.terminx.snippets.list(),
      window.terminx.macros.list()
    ]);
    set({ snippets, macros });
  },
  upsertSnippet: async (input) => {
    const snippet = await window.terminx.snippets.upsert(input);
    await get().refresh();
    return snippet;
  },
  deleteSnippet: async (id) => {
    await window.terminx.snippets.delete(id);
    await get().refresh();
  },
  upsertMacro: async (input) => {
    const macro = await window.terminx.macros.upsert(input);
    await get().refresh();
    return macro;
  },
  deleteMacro: async (id) => {
    await window.terminx.macros.delete(id);
    await get().refresh();
  }
}));
