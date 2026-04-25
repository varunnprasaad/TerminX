import { useEffect, useState } from 'react';
import { Trash2, Play } from 'lucide-react';
import { useSnippetsStore } from '@renderer/viewmodels/snippetsVM';
import { useSessionsStore } from '@renderer/viewmodels/sessionsVM';
import type { MacroStep } from '@shared/types';

export function MacrosPanel(): JSX.Element {
  const macros = useSnippetsStore((s) => s.macros);
  const refresh = useSnippetsStore((s) => s.refresh);
  const upsert = useSnippetsStore((s) => s.upsertMacro);
  const remove = useSnippetsStore((s) => s.deleteMacro);
  const tabs = useSessionsStore((s) => s.tabs);
  const activeTabId = useSessionsStore((s) => s.activeTabId);
  const activeSessionId = tabs.find((t) => t.id === activeTabId)?.sessionId;

  const [name, setName] = useState('');
  const [steps, setSteps] = useState<MacroStep[]>([]);
  const [recording, setRecording] = useState(false);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  function addInput(payload: string) {
    setSteps((prev) => [...prev, { type: 'input', payload }]);
  }
  function addWait(ms: number) {
    setSteps((prev) => [...prev, { type: 'wait', ms }]);
  }

  return (
    <div className="mx-auto max-w-3xl space-y-4 p-6 text-sm">
      <h3 className="text-base font-semibold">Macros</h3>
      <p className="text-xs text-fg-muted">
        Macros replay a sequence of inputs into an active terminal. Build them by adding
        input or wait steps; recording captures keystrokes from the focused terminal in a
        future release.
      </p>

      <div className="rounded-lg border border-border bg-bg-panel p-4">
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Macro name"
          className="mb-2 w-full rounded-md border border-border bg-bg-alt px-2 py-1"
        />
        <ol className="mb-2 space-y-1">
          {steps.map((s, idx) => (
            <li
              key={idx}
              className="flex items-center gap-2 rounded-md border border-border bg-bg-alt px-2 py-1 text-xs"
            >
              <span className="font-mono text-fg-muted">{idx + 1}.</span>
              {s.type === 'input' ? (
                <span className="flex-1 truncate font-mono">{JSON.stringify(s.payload)}</span>
              ) : (
                <span className="flex-1">wait {s.ms}ms</span>
              )}
              <button
                onClick={() => setSteps((prev) => prev.filter((_, i) => i !== idx))}
                className="text-fg-muted hover:text-danger"
              >
                <Trash2 size={12} />
              </button>
            </li>
          ))}
        </ol>
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => {
              const text = prompt('Input text (use \\n for Enter):');
              if (text != null) addInput(text.replace(/\\n/g, '\r'));
            }}
            className="rounded-md border border-border px-2 py-1 text-xs"
          >
            + Input
          </button>
          <button
            onClick={() => {
              const ms = parseInt(prompt('Wait milliseconds:', '500') ?? '0', 10);
              if (Number.isFinite(ms) && ms > 0) addWait(ms);
            }}
            className="rounded-md border border-border px-2 py-1 text-xs"
          >
            + Wait
          </button>
          <button
            onClick={() => setRecording((r) => !r)}
            className="rounded-md border border-border px-2 py-1 text-xs"
            title="Recording mode (placeholder)"
          >
            {recording ? 'Stop recording' : 'Record (preview)'}
          </button>
          <div className="flex-1" />
          <button
            disabled={!name.trim() || steps.length === 0}
            onClick={async () => {
              await upsert({ name: name.trim(), steps });
              setName('');
              setSteps([]);
            }}
            className="rounded-md bg-accent px-3 py-1 text-accent-fg disabled:opacity-50"
          >
            Save macro
          </button>
        </div>
      </div>

      <ul className="divide-y divide-border rounded-lg border border-border bg-bg-panel">
        {macros.length === 0 && (
          <li className="p-4 text-center text-xs text-fg-muted">No macros yet.</li>
        )}
        {macros.map((m) => (
          <li key={m.id} className="flex items-center gap-3 p-3">
            <div className="flex-1">
              <div className="font-medium">{m.name}</div>
              <div className="text-xs text-fg-muted">{m.steps.length} steps</div>
            </div>
            <button
              disabled={!activeSessionId}
              onClick={() => activeSessionId && void window.terminx.macros.play(m.id, activeSessionId)}
              className="rounded-md border border-border px-2 py-1 text-xs disabled:opacity-50"
              title={activeSessionId ? 'Play in active session' : 'No active session'}
            >
              <Play size={12} className="inline" /> Play
            </button>
            <button
              onClick={() => void remove(m.id)}
              className="text-fg-muted hover:text-danger"
            >
              <Trash2 size={14} />
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
