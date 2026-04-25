import { EventEmitter } from 'node:events';
import Store from 'electron-store';
import type { AppSettings } from '@shared/types';

const DEFAULT_SETTINGS: AppSettings = {
  theme: 'dark-default',
  fontFamily: 'JetBrains Mono, Menlo, Consolas, monospace',
  fontSize: 14,
  cursorBlink: true,
  bellStyle: 'visual',
  scrollback: 5000,
  autoUpdate: true,
  keybindings: {
    'app.newTab': 'CmdOrCtrl+T',
    'app.closeTab': 'CmdOrCtrl+W',
    'app.nextTab': 'CmdOrCtrl+Tab',
    'app.prevTab': 'CmdOrCtrl+Shift+Tab',
    'app.commandPalette': 'CmdOrCtrl+K',
    'terminal.search': 'CmdOrCtrl+F',
    'terminal.copy': 'CmdOrCtrl+C',
    'terminal.paste': 'CmdOrCtrl+V'
  }
};

export class SettingsService extends EventEmitter {
  private store = new Store<{ settings: AppSettings }>({
    name: 'settings',
    defaults: { settings: DEFAULT_SETTINGS }
  });

  get(): AppSettings {
    return { ...DEFAULT_SETTINGS, ...this.store.get('settings') };
  }

  patch(partial: Partial<AppSettings>): AppSettings {
    const next = { ...this.get(), ...partial };
    this.store.set('settings', next);
    this.emit('changed', next);
    return next;
  }
}
