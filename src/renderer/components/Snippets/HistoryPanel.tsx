import { useEffect, useState } from 'react';
import type { HistoryEntry } from '@shared/types';

export function HistoryPanel(): JSX.Element {
  const [query, setQuery] = useState('');
  const [entries, setEntries] = useState<HistoryEntry[]>([]);

  useEffect(() => {
    let cancelled = false;
    void window.terminx.history.search(query, 200).then((res) => {
      if (!cancelled) setEntries(res);
    });
    return () => {
      cancelled = true;
    };
  }, [query]);

  return (
    <div className="mx-auto max-w-3xl space-y-3 p-6 text-sm">
      <h3 className="text-base font-semibold">Command history</h3>
      <input
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="Search commands…"
        className="w-full rounded-md border border-border bg-bg-alt px-2 py-1"
      />
      <ul className="divide-y divide-border rounded-lg border border-border bg-bg-panel">
        {entries.length === 0 && (
          <li className="p-4 text-center text-xs text-fg-muted">No matching commands.</li>
        )}
        {entries.map((e) => (
          <li key={e.id} className="flex items-center gap-3 p-2 text-xs">
            <span className="w-32 truncate text-fg-muted">
              {new Date(e.executedAt).toLocaleString()}
            </span>
            <span className="flex-1 truncate font-mono">{e.command}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
