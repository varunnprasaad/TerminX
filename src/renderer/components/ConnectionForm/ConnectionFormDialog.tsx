import { useState } from 'react';
import { X } from 'lucide-react';
import { useConnectionsStore } from '@renderer/viewmodels/connectionsVM';
import type { AuthKind } from '@shared/types';

interface Props {
  onClose: () => void;
}

export function ConnectionFormDialog({ onClose }: Props): JSX.Element {
  const upsert = useConnectionsStore((s) => s.upsert);
  const [name, setName] = useState('');
  const [host, setHost] = useState('');
  const [port, setPort] = useState(22);
  const [username, setUsername] = useState('');
  const [authKind, setAuthKind] = useState<AuthKind>('password');
  const [password, setPassword] = useState('');
  const [privateKey, setPrivateKey] = useState('');
  const [passphrase, setPassphrase] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save() {
    setError(null);
    if (!name.trim() || !host.trim() || !username.trim()) {
      setError('Name, host, and username are required.');
      return;
    }
    setBusy(true);
    try {
      let authRef: string | null = null;
      if (authKind === 'password') {
        if (!password) throw new Error('Password is required.');
        authRef = await window.terminx.credentials.store(password);
      } else if (authKind === 'key') {
        if (!privateKey.trim()) throw new Error('Private key is required.');
        const envelope = JSON.stringify({
          privateKey,
          passphrase: passphrase || undefined
        });
        authRef = await window.terminx.credentials.store(envelope);
      }
      await upsert({
        name: name.trim(),
        host: host.trim(),
        port,
        username: username.trim(),
        authKind,
        authRef,
        folderId: null,
        tags: [],
        keepAliveSeconds: 30
      });
      onClose();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
      <div className="w-[480px] rounded-lg border border-border bg-bg-panel shadow-xl">
        <header className="flex items-center justify-between border-b border-border px-4 py-2">
          <h2 className="text-sm font-semibold">New connection</h2>
          <button onClick={onClose} className="text-fg-muted hover:text-fg">
            <X size={16} />
          </button>
        </header>
        <div className="space-y-3 p-4 text-sm">
          <Field label="Name">
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="prod-web"
              className="w-full rounded-md border border-border bg-bg-alt px-2 py-1 focus:border-accent focus:outline-none"
            />
          </Field>
          <div className="grid grid-cols-3 gap-2">
            <div className="col-span-2">
              <Field label="Host">
                <input
                  value={host}
                  onChange={(e) => setHost(e.target.value)}
                  placeholder="example.com"
                  className="w-full rounded-md border border-border bg-bg-alt px-2 py-1 focus:border-accent focus:outline-none"
                />
              </Field>
            </div>
            <Field label="Port">
              <input
                type="number"
                min={1}
                max={65535}
                value={port}
                onChange={(e) => setPort(parseInt(e.target.value, 10) || 22)}
                className="w-full rounded-md border border-border bg-bg-alt px-2 py-1 focus:border-accent focus:outline-none"
              />
            </Field>
          </div>
          <Field label="Username">
            <input
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              className="w-full rounded-md border border-border bg-bg-alt px-2 py-1 focus:border-accent focus:outline-none"
            />
          </Field>
          <Field label="Authentication">
            <select
              value={authKind}
              onChange={(e) => setAuthKind(e.target.value as AuthKind)}
              className="w-full rounded-md border border-border bg-bg-alt px-2 py-1 focus:border-accent focus:outline-none"
            >
              <option value="password">Password</option>
              <option value="key">Private key</option>
              <option value="agent">SSH agent</option>
            </select>
          </Field>
          {authKind === 'password' && (
            <Field label="Password">
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full rounded-md border border-border bg-bg-alt px-2 py-1 focus:border-accent focus:outline-none"
              />
            </Field>
          )}
          {authKind === 'key' && (
            <>
              <Field label="Private key (paste contents)">
                <textarea
                  rows={5}
                  value={privateKey}
                  onChange={(e) => setPrivateKey(e.target.value)}
                  placeholder="-----BEGIN OPENSSH PRIVATE KEY-----"
                  className="w-full rounded-md border border-border bg-bg-alt px-2 py-1 font-mono text-xs focus:border-accent focus:outline-none"
                />
              </Field>
              <Field label="Passphrase (optional)">
                <input
                  type="password"
                  value={passphrase}
                  onChange={(e) => setPassphrase(e.target.value)}
                  className="w-full rounded-md border border-border bg-bg-alt px-2 py-1 focus:border-accent focus:outline-none"
                />
              </Field>
            </>
          )}
          {error && <div className="text-xs text-danger">{error}</div>}
        </div>
        <footer className="flex justify-end gap-2 border-t border-border px-4 py-2">
          <button
            onClick={onClose}
            className="rounded-md border border-border px-3 py-1 text-sm text-fg-muted hover:text-fg"
          >
            Cancel
          </button>
          <button
            disabled={busy}
            onClick={() => void save()}
            className="rounded-md bg-accent px-3 py-1 text-sm text-accent-fg disabled:opacity-50"
          >
            Save
          </button>
        </footer>
      </div>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }): JSX.Element {
  return (
    <label className="block">
      <span className="mb-1 block text-xs uppercase tracking-wide text-fg-muted">{label}</span>
      {children}
    </label>
  );
}
