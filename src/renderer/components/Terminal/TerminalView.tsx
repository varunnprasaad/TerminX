import { useEffect, useRef } from 'react';
import { Terminal } from '@xterm/xterm';
import { FitAddon } from '@xterm/addon-fit';
import { WebLinksAddon } from '@xterm/addon-web-links';
import { SearchAddon } from '@xterm/addon-search';
import { useSessionsStore } from '@renderer/viewmodels/sessionsVM';
import { useSettingsStore } from '@renderer/viewmodels/settingsVM';

/**
 * Renders an xterm.js terminal bound to an SSH session.
 * - Buffers any data that arrived before mount (handled by the sessions VM).
 * - Subscribes directly to the live event stream for the matching session.
 */
export function TerminalView({ sessionId }: { sessionId: string }): JSX.Element {
  const hostRef = useRef<HTMLDivElement>(null);
  const termRef = useRef<Terminal | null>(null);
  const fitRef = useRef<FitAddon | null>(null);
  const searchRef = useRef<SearchAddon | null>(null);
  const consumePending = useSessionsStore((s) => s.consumePendingData);
  const settings = useSettingsStore((s) => s.settings);
  const theme = useSettingsStore((s) => s.theme);

  useEffect(() => {
    if (!hostRef.current) return;
    const t = settings;
    const term = new Terminal({
      fontFamily: t?.fontFamily ?? 'JetBrains Mono, Menlo, Consolas, monospace',
      fontSize: t?.fontSize ?? 14,
      cursorBlink: t?.cursorBlink ?? true,
      scrollback: t?.scrollback ?? 5000,
      allowProposedApi: true,
      theme: theme
        ? {
            background: theme.terminal.background,
            foreground: theme.terminal.foreground,
            cursor: theme.terminal.cursor,
            selectionBackground: theme.terminal.selectionBackground,
            black: theme.terminal.black,
            red: theme.terminal.red,
            green: theme.terminal.green,
            yellow: theme.terminal.yellow,
            blue: theme.terminal.blue,
            magenta: theme.terminal.magenta,
            cyan: theme.terminal.cyan,
            white: theme.terminal.white,
            brightBlack: theme.terminal.brightBlack,
            brightRed: theme.terminal.brightRed,
            brightGreen: theme.terminal.brightGreen,
            brightYellow: theme.terminal.brightYellow,
            brightBlue: theme.terminal.brightBlue,
            brightMagenta: theme.terminal.brightMagenta,
            brightCyan: theme.terminal.brightCyan,
            brightWhite: theme.terminal.brightWhite
          }
        : undefined
    });
    const fit = new FitAddon();
    const search = new SearchAddon();
    term.loadAddon(fit);
    term.loadAddon(search);
    term.loadAddon(new WebLinksAddon((_evt, url) => window.terminx.app.openExternal(url)));
    term.open(hostRef.current);
    fit.fit();

    termRef.current = term;
    fitRef.current = fit;
    searchRef.current = search;

    // Drain any data that arrived before this component mounted.
    for (const chunk of consumePending(sessionId)) term.write(chunk);

    const offEvent = window.terminx.ssh.onEvent((event) => {
      if (event.sessionId !== sessionId) return;
      if (event.type === 'data' && event.payload) term.write(event.payload);
      if (event.type === 'close') term.writeln('\r\n[session closed]');
      if (event.type === 'error') term.writeln(`\r\n[error] ${event.payload ?? ''}`);
    });

    const inputDisposable = term.onData((data) => {
      window.terminx.ssh.write(sessionId, data);
    });
    const resizeDisposable = term.onResize(({ cols, rows }) =>
      window.terminx.ssh.resize(sessionId, cols, rows)
    );

    const ro = new ResizeObserver(() => {
      try {
        fit.fit();
      } catch {
        // The host element can be temporarily detached; ignore.
      }
    });
    ro.observe(hostRef.current);

    term.focus();

    return () => {
      offEvent();
      inputDisposable.dispose();
      resizeDisposable.dispose();
      ro.disconnect();
      term.dispose();
    };
    // We intentionally avoid restarting on settings/theme changes to keep
    // history. A restart prompt is offered in Settings.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sessionId]);

  return (
    <div className="flex h-full w-full flex-col bg-terminal-bg">
      <div ref={hostRef} className="flex-1" />
    </div>
  );
}
