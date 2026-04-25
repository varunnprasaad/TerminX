import type { Theme } from '@shared/types';

/**
 * Built-in themes. Users can override colors via Settings; future versions
 * will load `theme.json` files from `userData/themes/` to support sharing.
 */
const DARK_DEFAULT: Theme = {
  id: 'dark-default',
  name: 'Helm Dark',
  appearance: 'dark',
  ui: {
    bg: '#0d1117',
    bgAlt: '#0a0f17',
    bgPanel: '#161b22',
    fg: '#e6edf3',
    fgMuted: '#7d8590',
    accent: '#2f81f7',
    accentFg: '#ffffff',
    border: '#30363d',
    danger: '#f85149',
    success: '#3fb950'
  },
  terminal: {
    background: '#0d1117',
    foreground: '#e6edf3',
    cursor: '#e6edf3',
    selectionBackground: '#1f6feb55',
    black: '#484f58',
    red: '#ff7b72',
    green: '#3fb950',
    yellow: '#d29922',
    blue: '#58a6ff',
    magenta: '#bc8cff',
    cyan: '#76e3ea',
    white: '#b1bac4',
    brightBlack: '#6e7681',
    brightRed: '#ffa198',
    brightGreen: '#56d364',
    brightYellow: '#e3b341',
    brightBlue: '#79c0ff',
    brightMagenta: '#d2a8ff',
    brightCyan: '#a5f3f0',
    brightWhite: '#f0f6fc'
  }
};

const LIGHT_DEFAULT: Theme = {
  id: 'light-default',
  name: 'Helm Light',
  appearance: 'light',
  ui: {
    bg: '#ffffff',
    bgAlt: '#f6f8fa',
    bgPanel: '#f0f3f6',
    fg: '#1f2328',
    fgMuted: '#59636e',
    accent: '#0969da',
    accentFg: '#ffffff',
    border: '#d0d7de',
    danger: '#cf222e',
    success: '#1a7f37'
  },
  terminal: {
    background: '#ffffff',
    foreground: '#1f2328',
    cursor: '#1f2328',
    selectionBackground: '#0969da33',
    black: '#24292f',
    red: '#cf222e',
    green: '#1a7f37',
    yellow: '#9a6700',
    blue: '#0969da',
    magenta: '#8250df',
    cyan: '#1b7c83',
    white: '#6e7781',
    brightBlack: '#57606a',
    brightRed: '#a40e26',
    brightGreen: '#116329',
    brightYellow: '#4d2d00',
    brightBlue: '#0550ae',
    brightMagenta: '#6639ba',
    brightCyan: '#3192aa',
    brightWhite: '#8c959f'
  }
};

const SOLARIZED_DARK: Theme = {
  id: 'solarized-dark',
  name: 'Solarized Dark',
  appearance: 'dark',
  ui: {
    bg: '#002b36',
    bgAlt: '#073642',
    bgPanel: '#073642',
    fg: '#93a1a1',
    fgMuted: '#586e75',
    accent: '#268bd2',
    accentFg: '#fdf6e3',
    border: '#0a3a44',
    danger: '#dc322f',
    success: '#859900'
  },
  terminal: {
    background: '#002b36',
    foreground: '#93a1a1',
    cursor: '#93a1a1',
    selectionBackground: '#073642',
    black: '#073642',
    red: '#dc322f',
    green: '#859900',
    yellow: '#b58900',
    blue: '#268bd2',
    magenta: '#d33682',
    cyan: '#2aa198',
    white: '#eee8d5',
    brightBlack: '#002b36',
    brightRed: '#cb4b16',
    brightGreen: '#586e75',
    brightYellow: '#657b83',
    brightBlue: '#839496',
    brightMagenta: '#6c71c4',
    brightCyan: '#93a1a1',
    brightWhite: '#fdf6e3'
  }
};

const THEMES: Record<string, Theme> = {
  [DARK_DEFAULT.id]: DARK_DEFAULT,
  [LIGHT_DEFAULT.id]: LIGHT_DEFAULT,
  [SOLARIZED_DARK.id]: SOLARIZED_DARK
};

export function listThemes(): Theme[] {
  return Object.values(THEMES);
}

export function getTheme(id: string): Theme {
  return THEMES[id] ?? THEMES[DARK_DEFAULT.id];
}
