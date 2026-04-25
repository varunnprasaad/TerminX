import { useEffect, useState } from 'react';
import { Trash2 } from 'lucide-react';
import { useSnippetsStore } from '@renderer/viewmodels/snippetsVM';

export function SnippetsPanel(): JSX.Element {
  const snippets = useSnippetsStore((s) => s.snippets);
  const refresh = useSnippetsStore((s) => s.refresh);
  const upsert = useSnippetsStore((s) => s.upsertSnippet);
  const remove = useSnippetsStore((s) => s.deleteSnippet);
  const [name, setName] = useState('');
  const [body, setBody] = useState('');

  useEffect(() => {
    void refresh();
  }, [refresh]);

  async function save() {
    if (!name.trim() || !body.trim()) return;
    await upsert({ name: name.trim(), body, tags: [] });
    setName('');
    setBody('');
  }

  return (
    <div className="mx-auto max-w-3xl space-y-4 p-6 text-sm">
      <h3 className="text-base font-semibold">Snippets</h3>
      <p className="text-xs text-fg-muted">
        Snippets are bits of text you can insert into the active terminal. Use{' '}
        <code className="font-mono">${'{'}varName{'}'}</code> placeholders for variables.
      </p>

      <div className="rounded-lg border border-border bg-bg-panel p-4">
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Snippet name"
          className="mb-2 w-full rounded-md border border-border bg-bg-alt px-2 py-1"
        />
        <textarea
          rows={4}
          value={body}
          onChange={(e) => setBody(e.target.value)}
          placeholder="echo Hello, ${name}!"
          className="w-full rounded-md border border-border bg-bg-alt px-2 py-1 font-mono"
        />
        <div className="mt-2 flex justify-end">
          <button
            onClick={() => void save()}
            className="rounded-md bg-accent px-3 py-1 text-accent-fg disabled:opacity-50"
            disabled={!name.trim() || !body.trim()}
          >
            Save snippet
          </button>
        </div>
      </div>

      <ul className="divide-y divide-border rounded-lg border border-border bg-bg-panel">
        {snippets.length === 0 && (
          <li className="p-4 text-center text-xs text-fg-muted">No snippets yet.</li>
        )}
        {snippets.map((s) => (
          <li key={s.id} className="flex items-center gap-3 p-3">
            <div className="flex-1">
              <div className="font-medium">{s.name}</div>
              <div className="truncate font-mono text-xs text-fg-muted">{s.body}</div>
            </div>
            <button
              onClick={() => void remove(s.id)}
              className="text-fg-muted hover:text-danger"
              title="Delete"
            >
              <Trash2 size={14} />
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
