import { useState } from 'react';
import { useConnectionsStore } from '@renderer/viewmodels/connectionsVM';
import { useSessionsStore } from '@renderer/viewmodels/sessionsVM';
import { useSnippetsStore } from '@renderer/viewmodels/snippetsVM';
import {
  Plus,
  Search,
  Server,
  FolderTree,
  Code2,
  ListChecks,
  History,
  Settings as SettingsIcon
} from 'lucide-react';
import { ConnectionFormDialog } from '../ConnectionForm/ConnectionFormDialog';

type Section = 'connections' | 'snippets' | 'history';

export function Sidebar(): JSX.Element {
  const [section, setSection] = useState<Section>('connections');
  const [query, setQuery] = useState('');
  const [showForm, setShowForm] = useState(false);

  return (
    <aside className="flex w-64 shrink-0 flex-col border-r border-border bg-bg-panel">
      <div className="flex items-center gap-1 border-b border-border p-2">
        <SectionTab active={section === 'connections'} onClick={() => setSection('connections')}>
          <Server size={14} /> Connections
        </SectionTab>
        <SectionTab active={section === 'snippets'} onClick={() => setSection('snippets')}>
          <Code2 size={14} /> Snippets
        </SectionTab>
        <SectionTab active={section === 'history'} onClick={() => setSection('history')}>
          <History size={14} /> History
        </SectionTab>
      </div>
      <div className="flex items-center gap-2 border-b border-border p-2">
        <div className="relative flex-1">
          <Search size={14} className="absolute left-2 top-1/2 -translate-y-1/2 text-fg-muted" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search…"
            className="w-full rounded-md border border-border bg-bg-alt py-1 pl-7 pr-2 text-sm text-fg placeholder:text-fg-muted focus:border-accent focus:outline-none"
          />
        </div>
        {section === 'connections' && (
          <button
            onClick={() => setShowForm(true)}
            className="rounded-md border border-border bg-bg-alt p-1 text-fg-muted hover:text-fg"
            title="New connection"
          >
            <Plus size={14} />
          </button>
        )}
      </div>
      <div className="flex-1 overflow-y-auto">
        {section === 'connections' && <ConnectionsList query={query} />}
        {section === 'snippets' && <SnippetsList query={query} />}
        {section === 'history' && <HistoryList query={query} />}
      </div>
      <SidebarFooter />
      {showForm && <ConnectionFormDialog onClose={() => setShowForm(false)} />}
    </aside>
  );
}

function SectionTab({
  active,
  onClick,
  children
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}): JSX.Element {
  return (
    <button
      onClick={onClick}
      className={`flex flex-1 items-center justify-center gap-1 rounded-md border px-2 py-1 text-xs ${
        active ? 'border-accent bg-bg-alt text-fg' : 'border-transparent text-fg-muted hover:text-fg'
      }`}
    >
      {children}
    </button>
  );
}

function ConnectionsList({ query }: { query: string }): JSX.Element {
  const profiles = useConnectionsStore((s) => s.profiles);
  const startTerminalTab = useSessionsStore((s) => s.startTerminalTab);
  const startSftpTab = useSessionsStore((s) => s.startSftpTab);
  const filtered = profiles.filter(
    (p) =>
      p.name.toLowerCase().includes(query.toLowerCase()) ||
      p.host.toLowerCase().includes(query.toLowerCase()) ||
      p.username.toLowerCase().includes(query.toLowerCase())
  );

  if (filtered.length === 0) {
    return (
      <div className="p-4 text-center text-xs text-fg-muted">
        {profiles.length === 0
          ? 'Click + to save your first connection.'
          : 'No connections match the filter.'}
      </div>
    );
  }

  return (
    <ul className="divide-y divide-border">
      {filtered.map((p) => (
        <li key={p.id} className="group flex items-center gap-2 px-3 py-2 hover:bg-bg-alt">
          <Server size={14} className="text-fg-muted" />
          <button
            onClick={() => void startTerminalTab(p)}
            className="flex-1 text-left text-sm"
            title="Open terminal"
          >
            <div className="font-medium text-fg">{p.name}</div>
            <div className="truncate text-xs text-fg-muted">
              {p.username}@{p.host}:{p.port}
            </div>
          </button>
          <button
            onClick={() => void startSftpTab(p)}
            className="invisible rounded-md p-1 text-fg-muted hover:text-fg group-hover:visible"
            title="Open SFTP"
          >
            <FolderTree size={14} />
          </button>
        </li>
      ))}
    </ul>
  );
}

function SnippetsList({ query }: { query: string }): JSX.Element {
  const snippets = useSnippetsStore((s) => s.snippets);
  const tabs = useSessionsStore((s) => s.tabs);
  const activeTabId = useSessionsStore((s) => s.activeTabId);
  const activeTab = tabs.find((t) => t.id === activeTabId);

  const filtered = snippets.filter((s) =>
    s.name.toLowerCase().includes(query.toLowerCase())
  );

  function insert(body: string) {
    if (activeTab?.sessionId) {
      window.terminx.ssh.write(activeTab.sessionId, body);
    }
  }

  if (filtered.length === 0) {
    return <div className="p-4 text-xs text-fg-muted">No snippets yet.</div>;
  }
  return (
    <ul className="divide-y divide-border">
      {filtered.map((s) => (
        <li key={s.id} className="px-3 py-2 hover:bg-bg-alt">
          <button onClick={() => insert(s.body)} className="w-full text-left">
            <div className="text-sm font-medium text-fg">{s.name}</div>
            <div className="truncate text-xs text-fg-muted">{s.body}</div>
          </button>
        </li>
      ))}
    </ul>
  );
}

function HistoryList({ query }: { query: string }): JSX.Element {
  const setActive = useSessionsStore((s) => s.setActiveTab);
  const addStatic = useSessionsStore((s) => s.addStaticTab);
  return (
    <div className="p-3 text-xs text-fg-muted">
      <button
        className="rounded-md border border-border bg-bg-alt px-2 py-1 text-fg-muted hover:text-fg"
        onClick={() => {
          addStatic('history-tab', 'history', 'History');
          setActive('history-tab');
        }}
      >
        Open searchable history{query ? ` for "${query}"` : ''}
      </button>
    </div>
  );
}

function SidebarFooter(): JSX.Element {
  const addStatic = useSessionsStore((s) => s.addStaticTab);
  return (
    <div className="flex items-center justify-around border-t border-border p-2 text-fg-muted">
      <button
        onClick={() => addStatic('snippets-tab', 'snippets', 'Snippets')}
        title="Manage snippets"
      >
        <Code2 size={16} />
      </button>
      <button onClick={() => addStatic('macros-tab', 'macros', 'Macros')} title="Manage macros">
        <ListChecks size={16} />
      </button>
      <button onClick={() => addStatic('settings-tab', 'settings', 'Settings')} title="Settings">
        <SettingsIcon size={16} />
      </button>
    </div>
  );
}
