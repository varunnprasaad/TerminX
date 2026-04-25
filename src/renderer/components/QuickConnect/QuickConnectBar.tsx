import { useState } from 'react';
import { Zap } from 'lucide-react';
import { useConnectionsStore } from '@renderer/viewmodels/connectionsVM';
import { useSessionsStore } from '@renderer/viewmodels/sessionsVM';

const TARGET_RE = /^(?:([^@]+)@)?([^:]+)(?::(\d+))?$/;

/**
 * Quick connect bar — accepts `user@host[:port]` and creates an ad-hoc profile.
 * Defaults the username to the OS user when omitted, and port 22 when missing.
 */
export function QuickConnectBar(): JSX.Element {
  const [target, setTarget] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const upsert = useConnectionsStore((s) => s.upsert);
  const startTerminalTab = useSessionsStore((s) => s.startTerminalTab);

  async function go() {
    setError(null);
    const match = TARGET_RE.exec(target.trim());
    if (!match) {
      setError('Use user@host or host:port format');
      return;
    }
    const username = match[1] ?? 'root';
    const host = match[2];
    const port = match[3] ? parseInt(match[3], 10) : 22;
    try {
      setBusy(true);
      const profile = await upsert({
        name: `${username}@${host}`,
        host,
        port,
        username,
        authKind: 'agent',
        authRef: null,
        folderId: null,
        tags: ['quick-connect'],
        keepAliveSeconds: 30
      });
      await startTerminalTab(profile);
      setTarget('');
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-1 items-center gap-2">
      <div className="flex flex-1 items-center gap-2 rounded-md border border-border bg-bg-alt px-2">
        <Zap size={14} className="text-fg-muted" />
        <input
          value={target}
          onChange={(e) => setTarget(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && void go()}
          placeholder="Quick connect:  user@host:22"
          className="flex-1 bg-transparent py-1 text-sm focus:outline-none"
        />
      </div>
      <button
        disabled={busy || target.trim().length === 0}
        onClick={() => void go()}
        className="rounded-md bg-accent px-3 py-1 text-sm text-accent-fg disabled:opacity-50"
      >
        Connect
      </button>
      {error && <div className="text-xs text-danger">{error}</div>}
    </div>
  );
}
