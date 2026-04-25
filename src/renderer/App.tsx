import { useEffect } from 'react';
import { Sidebar } from './components/Sidebar/Sidebar';
import { TabBar } from './components/TabBar/TabBar';
import { Workspace } from './components/Workspace';
import { QuickConnectBar } from './components/QuickConnect/QuickConnectBar';
import { useConnectionsStore } from './viewmodels/connectionsVM';
import { useSessionsStore } from './viewmodels/sessionsVM';
import { useSettingsStore } from './viewmodels/settingsVM';
import { useSnippetsStore } from './viewmodels/snippetsVM';

export default function App(): JSX.Element {
  const refreshConnections = useConnectionsStore((s) => s.refresh);
  const ingestEvent = useSessionsStore((s) => s.ingestEvent);
  const loadSettings = useSettingsStore((s) => s.load);
  const refreshSnippets = useSnippetsStore((s) => s.refresh);

  useEffect(() => {
    void loadSettings();
    void refreshConnections();
    void refreshSnippets();
    const offSshEvent = window.terminx.ssh.onEvent((event) => ingestEvent(event));
    const offSettings = window.terminx.settings.onChanged(() => {
      void loadSettings();
    });
    return () => {
      offSshEvent();
      offSettings();
    };
  }, [refreshConnections, ingestEvent, loadSettings, refreshSnippets]);

  return (
    <div className="flex h-full w-full flex-col bg-bg text-fg">
      <header className="flex items-center gap-2 border-b border-border bg-bg-panel px-3 py-2">
        <div className="font-semibold tracking-wide">TerminX</div>
        <QuickConnectBar />
      </header>
      <div className="flex min-h-0 flex-1">
        <Sidebar />
        <div className="flex min-w-0 flex-1 flex-col">
          <TabBar />
          <div className="min-h-0 flex-1">
            <Workspace />
          </div>
        </div>
      </div>
    </div>
  );
}
