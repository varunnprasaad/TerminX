import { create } from 'zustand';
import type { AppSettings, Theme } from '@shared/types';

interface SettingsState {
  settings: AppSettings | null;
  theme: Theme | null;
  themes: Theme[];
  load: () => Promise<void>;
  patch: (partial: Partial<AppSettings>) => Promise<void>;
  applyTheme: (themeId: string) => Promise<void>;
}

function applyThemeVars(theme: Theme): void {
  const root = document.documentElement;
  root.classList.toggle('dark', theme.appearance === 'dark');
  const ui = theme.ui;
  root.style.setProperty('--bg', ui.bg);
  root.style.setProperty('--bg-alt', ui.bgAlt);
  root.style.setProperty('--bg-panel', ui.bgPanel);
  root.style.setProperty('--fg', ui.fg);
  root.style.setProperty('--fg-muted', ui.fgMuted);
  root.style.setProperty('--accent', ui.accent);
  root.style.setProperty('--accent-fg', ui.accentFg);
  root.style.setProperty('--border', ui.border);
  root.style.setProperty('--danger', ui.danger);
  root.style.setProperty('--success', ui.success);
  root.style.setProperty('--term-bg', theme.terminal.background);
  root.style.setProperty('--term-fg', theme.terminal.foreground);
}

export const useSettingsStore = create<SettingsState>((set, get) => ({
  settings: null,
  theme: null,
  themes: [],

  load: async () => {
    const [settings, themes] = await Promise.all([
      window.terminx.settings.get(),
      window.terminx.themes.list()
    ]);
    const theme = themes.find((t) => t.id === settings.theme) ?? themes[0];
    if (theme) applyThemeVars(theme);
    set({ settings, themes, theme: theme ?? null });
  },

  patch: async (partial) => {
    const next = await window.terminx.settings.patch(partial);
    const themeId = next.theme;
    const theme = get().themes.find((t) => t.id === themeId) ?? get().theme;
    if (theme) applyThemeVars(theme);
    set({ settings: next, theme: theme ?? null });
  },

  applyTheme: async (themeId: string) => {
    await get().patch({ theme: themeId });
  }
}));
