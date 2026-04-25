import { useSessionsStore } from '@renderer/viewmodels/sessionsVM';
import { TerminalView } from './Terminal/TerminalView';
import { SftpBrowser } from './SftpBrowser/SftpBrowser';
import { SettingsPanel } from './Settings/SettingsPanel';
import { SnippetsPanel } from './Snippets/SnippetsPanel';
import { MacrosPanel } from './Macros/MacrosPanel';
import { HistoryPanel } from './Snippets/HistoryPanel';

/**
 * Renders the body of the active tab. Tabs that have not yet established a
 * session display a friendly status message instead of an empty terminal.
 */
export function Workspace(): JSX.Element {
  const tabs = useSessionsStore((s) => s.tabs);
  const activeTabId = useSessionsStore((s) => s.activeTabId);
  const tab = tabs.find((t) => t.id === activeTabId);

  if (!tab) {
    return (
      <div className="flex h-full items-center justify-center text-fg-muted">
        Open a saved connection from the sidebar or use Quick Connect to get started.
      </div>
    );
  }

  if (tab.kind === 'settings') return <SettingsPanel />;
  if (tab.kind === 'snippets') return <SnippetsPanel />;
  if (tab.kind === 'macros') return <MacrosPanel />;
  if (tab.kind === 'history') return <HistoryPanel />;

  if (tab.status === 'connecting') {
    return (
      <div className="flex h-full items-center justify-center text-fg-muted">
        Connecting to {tab.title}…
      </div>
    );
  }
  if (tab.status === 'error') {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-2 text-danger">
        <div className="text-lg">Connection failed</div>
        <div className="text-sm text-fg-muted">{tab.error ?? 'Unknown error'}</div>
      </div>
    );
  }

  if (tab.kind === 'terminal' && tab.sessionId) {
    return <TerminalView sessionId={tab.sessionId} />;
  }
  if (tab.kind === 'sftp' && tab.sessionId) {
    return <SftpBrowser sessionId={tab.sessionId} />;
  }
  return <div className="flex h-full items-center justify-center text-fg-muted">Loading…</div>;
}
