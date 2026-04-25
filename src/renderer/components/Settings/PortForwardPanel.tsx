import { useEffect, useState } from 'react';
import { useSessionsStore } from '@renderer/viewmodels/sessionsVM';

interface ForwardRow {
  id: string;
  sessionId: string;
  kind: 'local' | 'remote';
  bindHost: string;
  bindPort: number;
  destHost: string;
  destPort: number;
  status: string;
  error?: string;
}

export function PortForwardPanel(): JSX.Element {
  const tabs = useSessionsStore((s) => s.tabs);
  const activeTabId = useSessionsStore((s) => s.activeTabId);
  const sessionId = tabs.find((t) => t.id === activeTabId)?.sessionId;
  const [rows, setRows] = useState<ForwardRow[]>([]);
  const [kind, setKind] = useState<'local' | 'remote'>('local');
  const [bindHost, setBindHost] = useState('127.0.0.1');
  const [bindPort, setBindPort] = useState(8080);
  const [destHost, setDestHost] = useState('localhost');
  const [destPort, setDestPort] = useState(80);
  const [error, setError] = useState<string | null>(null);

  async function refresh() {
    const list = (await window.terminx.forwards.list()) as ForwardRow[];
    setRows(list);
  }

  useEffect(() => {
    void refresh();
  }, [sessionId]);

  async function add() {
    setError(null);
    if (!sessionId) {
      setError('Activate a terminal session first.');
      return;
    }
    try {
      await window.terminx.forwards.create({
        sessionId,
        kind,
        bindHost,
        bindPort,
        destHost,
        destPort
      });
      await refresh();
    } catch (e) {
      setError((e as Error).message);
    }
  }

  return (
    <div className="space-y-3">
      <p className="text-xs text-fg-muted">
        Port forwarding tunnels a TCP port across the active SSH session. Local forwards
        listen on this machine and tunnel to <code>destHost:destPort</code> behind the
        bastion. Remote forwards do the reverse.
      </p>
      <div className="grid grid-cols-6 gap-2">
        <select
          value={kind}
          onChange={(e) => setKind(e.target.value as 'local' | 'remote')}
          className="rounded-md border border-border bg-bg-alt px-2 py-1"
        >
          <option value="local">Local (-L)</option>
          <option value="remote">Remote (-R)</option>
        </select>
        <input
          value={bindHost}
          onChange={(e) => setBindHost(e.target.value)}
          placeholder="Bind host"
          className="rounded-md border border-border bg-bg-alt px-2 py-1"
        />
        <input
          type="number"
          value={bindPort}
          onChange={(e) => setBindPort(parseInt(e.target.value, 10) || 0)}
          placeholder="Bind port"
          className="rounded-md border border-border bg-bg-alt px-2 py-1"
        />
        <input
          value={destHost}
          onChange={(e) => setDestHost(e.target.value)}
          placeholder="Dest host"
          className="rounded-md border border-border bg-bg-alt px-2 py-1"
        />
        <input
          type="number"
          value={destPort}
          onChange={(e) => setDestPort(parseInt(e.target.value, 10) || 0)}
          placeholder="Dest port"
          className="rounded-md border border-border bg-bg-alt px-2 py-1"
        />
        <button
          onClick={() => void add()}
          className="rounded-md bg-accent px-2 py-1 text-accent-fg"
          disabled={!sessionId}
        >
          Open tunnel
        </button>
      </div>
      {error && <div className="text-xs text-danger">{error}</div>}
      <ul className="divide-y divide-border rounded-md border border-border bg-bg-alt">
        {rows.length === 0 && (
          <li className="p-3 text-center text-xs text-fg-muted">No active tunnels.</li>
        )}
        {rows.map((r) => (
          <li key={r.id} className="flex items-center gap-2 p-2 text-xs">
            <span className="font-mono">
              {r.kind === 'local' ? '-L' : '-R'} {r.bindHost}:{r.bindPort} → {r.destHost}:
              {r.destPort}
            </span>
            <span className="ml-auto text-fg-muted">{r.status}</span>
            <button
              onClick={async () => {
                await window.terminx.forwards.close(r.id);
                await refresh();
              }}
              className="rounded-md border border-border px-2 py-0.5 hover:text-danger"
            >
              Close
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
