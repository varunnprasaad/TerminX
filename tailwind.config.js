/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./src/renderer/**/*.{ts,tsx,html}'],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        bg: {
          DEFAULT: 'var(--bg)',
          alt: 'var(--bg-alt)',
          panel: 'var(--bg-panel)'
        },
        fg: {
          DEFAULT: 'var(--fg)',
          muted: 'var(--fg-muted)'
        },
        accent: {
          DEFAULT: 'var(--accent)',
          fg: 'var(--accent-fg)'
        },
        border: 'var(--border)',
        danger: 'var(--danger)',
        success: 'var(--success)',
        terminal: {
          bg: 'var(--term-bg)',
          fg: 'var(--term-fg)'
        }
      },
      fontFamily: {
        mono: ['JetBrains Mono', 'Menlo', 'Consolas', 'monospace']
      }
    }
  },
  plugins: [require('@tailwindcss/forms')]
};
