import { useEffect, useState } from 'react';
import { useSettingsStore } from '@renderer/viewmodels/settingsVM';
import { useConnectionsStore } from '@renderer/viewmodels/connectionsVM';
import { PortForwardPanel } from './PortForwardPanel';

export function SettingsPanel(): JSX.Element {
  const settings = useSettingsStore((s) => s.settings);
  const themes = useSettingsStore((s) => s.themes);
  const patch = useSettingsStore((s) => s.patch);
  const [version, setVersion] = useState('');

  useEffect(() => {
    void window.terminx.app.version().then(setVersion);
  }, []);

  if (!settings) return <div className="p-6 text-fg-muted">Loading settings…</div>;

  return (
    <div className="mx-auto max-w-3xl space-y-6 p-6 text-sm">
      <Section title="Appearance">
        <Field label="Theme">
          <select
            value={settings.theme}
            onChange={(e) => void patch({ theme: e.target.value })}
            className="rounded-md border border-border bg-bg-alt px-2 py-1"
          >
            {themes.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Font family">
          <input
            value={settings.fontFamily}
            onChange={(e) => void patch({ fontFamily: e.target.value })}
            className="w-full rounded-md border border-border bg-bg-alt px-2 py-1"
          />
        </Field>
        <Field label="Font size">
          <input
            type="number"
            min={8}
            max={40}
            value={settings.fontSize}
            onChange={(e) => void patch({ fontSize: parseInt(e.target.value, 10) || 14 })}
            className="w-24 rounded-md border border-border bg-bg-alt px-2 py-1"
          />
        </Field>
        <Field label="Cursor blink">
          <input
            type="checkbox"
            checked={settings.cursorBlink}
            onChange={(e) => void patch({ cursorBlink: e.target.checked })}
          />
        </Field>
      </Section>

      <Section title="Behavior">
        <Field label="Bell">
          <select
            value={settings.bellStyle}
            onChange={(e) => void patch({ bellStyle: e.target.value as 'none' | 'sound' | 'visual' })}
            className="rounded-md border border-border bg-bg-alt px-2 py-1"
          >
            <option value="none">None</option>
            <option value="sound">Sound</option>
            <option value="visual">Visual</option>
          </select>
        </Field>
        <Field label="Scrollback lines">
          <input
            type="number"
            min={100}
            max={100_000}
            value={settings.scrollback}
            onChange={(e) => void patch({ scrollback: parseInt(e.target.value, 10) || 5000 })}
            className="w-32 rounded-md border border-border bg-bg-alt px-2 py-1"
          />
        </Field>
        <Field label="Auto-update">
          <input
            type="checkbox"
            checked={settings.autoUpdate}
            onChange={(e) => void patch({ autoUpdate: e.target.checked })}
          />
        </Field>
      </Section>

      <Section title="Keybindings">
        <p className="mb-2 text-xs text-fg-muted">
          Edit the accelerator string for each command. Refer to Electron accelerator syntax
          (e.g. <code className="font-mono">CmdOrCtrl+T</code>).
        </p>
        <div className="grid grid-cols-2 gap-2">
          {Object.entries(settings.keybindings).map(([action, accel]) => (
            <Field key={action} label={action}>
              <input
                value={accel}
                onChange={(e) =>
                  void patch({
                    keybindings: { ...settings.keybindings, [action]: e.target.value }
                  })
                }
                className="w-full rounded-md border border-border bg-bg-alt px-2 py-1 font-mono"
              />
            </Field>
          ))}
        </div>
      </Section>

      <Section title="Port forwarding">
        <PortForwardPanel />
      </Section>

      <Section title="Backup & restore">
        <ImportExportControls />
      </Section>

      <Section title="About">
        <div>TerminX {version}</div>
      </Section>
    </div>
  );
}

function ImportExportControls(): JSX.Element {
  const refresh = useConnectionsStore((s) => s.refresh);
  const [message, setMessage] = useState<string | null>(null);
  return (
    <div className="space-y-2">
      <p className="text-xs text-fg-muted">
        Export your saved connections to a JSON file. Secrets are NOT exported — you will need
        to re-enter passwords or keys after importing on another machine.
      </p>
      <div className="flex gap-2">
        <button
          onClick={async () => {
            const path = await window.terminx.io.exportConnections();
            setMessage(path ? `Exported to ${path}` : 'Cancelled');
          }}
          className="rounded-md border border-border px-3 py-1"
        >
          Export connections…
        </button>
        <button
          onClick={async () => {
            const result = await window.terminx.io.importConnections();
            if (result) {
              await refresh();
              setMessage(`Imported ${result.profiles} profiles, ${result.folders} folders.`);
            } else {
              setMessage('Cancelled');
            }
          }}
          className="rounded-md border border-border px-3 py-1"
        >
          Import connections…
        </button>
      </div>
      {message && <div className="text-xs text-fg-muted">{message}</div>}
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }): JSX.Element {
  return (
    <section className="space-y-3 rounded-lg border border-border bg-bg-panel p-4">
      <h3 className="text-base font-semibold">{title}</h3>
      <div className="space-y-3">{children}</div>
    </section>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }): JSX.Element {
  return (
    <label className="flex items-center justify-between gap-3">
      <span className="text-fg-muted">{label}</span>
      <span>{children}</span>
    </label>
  );
}
