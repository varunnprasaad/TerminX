import { useSessionsStore } from '@renderer/viewmodels/sessionsVM';
import { X, TerminalSquare, FolderTree, Settings, Code2, ListChecks, History } from 'lucide-react';

export function TabBar(): JSX.Element {
  const tabs = useSessionsStore((s) => s.tabs);
  const activeTabId = useSessionsStore((s) => s.activeTabId);
  const setActiveTab = useSessionsStore((s) => s.setActiveTab);
  const closeTab = useSessionsStore((s) => s.closeTab);

  return (
    <div className="flex items-center gap-1 overflow-x-auto border-b border-border bg-bg-alt px-2 py-1">
      {tabs.length === 0 && <div className="px-2 py-1 text-xs text-fg-muted">No tabs open</div>}
      {tabs.map((tab) => (
        <button
          key={tab.id}
          onClick={() => setActiveTab(tab.id)}
          className={`group inline-flex shrink-0 items-center gap-2 rounded-md border px-3 py-1 text-sm transition ${
            tab.id === activeTabId
              ? 'border-accent bg-bg-panel text-fg'
              : 'border-transparent text-fg-muted hover:bg-bg-panel hover:text-fg'
          }`}
        >
          <TabIcon kind={tab.kind} />
          <span className="max-w-[200px] truncate">{tab.title}</span>
          <StatusDot status={tab.status} />
          <span
            role="button"
            aria-label="Close tab"
            onClick={(e) => {
              e.stopPropagation();
              closeTab(tab.id);
            }}
            className="opacity-50 group-hover:opacity-100"
          >
            <X size={14} />
          </span>
        </button>
      ))}
    </div>
  );
}

function TabIcon({ kind }: { kind: ReturnType<typeof Object>['name'] | string }): JSX.Element {
  switch (kind) {
    case 'sftp':
      return <FolderTree size={14} />;
    case 'settings':
      return <Settings size={14} />;
    case 'snippets':
      return <Code2 size={14} />;
    case 'macros':
      return <ListChecks size={14} />;
    case 'history':
      return <History size={14} />;
    default:
      return <TerminalSquare size={14} />;
  }
}

function StatusDot({ status }: { status: 'connecting' | 'connected' | 'closed' | 'error' }): JSX.Element {
  const color =
    status === 'connected'
      ? 'bg-success'
      : status === 'connecting'
      ? 'bg-yellow-400 animate-pulse'
      : status === 'error'
      ? 'bg-danger'
      : 'bg-fg-muted';
  return <span className={`h-1.5 w-1.5 rounded-full ${color}`} />;
}
