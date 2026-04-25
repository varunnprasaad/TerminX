import { useEffect, useState } from 'react';
import { PanelGroup, Panel, PanelResizeHandle } from 'react-resizable-panels';
import {
  ArrowUp,
  Folder,
  FolderPlus,
  RefreshCw,
  Trash2,
  KeyRound,
  Pencil,
  FileIcon
} from 'lucide-react';
import type { LocalFile, RemoteFile, TransferProgress } from '@shared/types';

interface Props {
  sessionId: string;
}

interface TransferRow {
  id: string;
  label: string;
  bytes: number;
  total: number;
  status: TransferProgress['status'];
  error?: string;
}

/**
 * Dual-pane SFTP browser. Left pane is the local filesystem, right pane is the
 * remote host. Drag-and-drop between panes triggers an upload or download.
 */
export function SftpBrowser({ sessionId }: Props): JSX.Element {
  const [transfers, setTransfers] = useState<TransferRow[]>([]);

  useEffect(() => {
    const off = window.terminx.sftp.onProgress((p) => {
      if (p.sessionId !== sessionId) return;
      setTransfers((prev) => {
        const existing = prev.find((t) => t.id === p.transferId);
        const label = `${p.direction === 'upload' ? '↑' : '↓'} ${p.localPath} ⇄ ${p.remotePath}`;
        const row: TransferRow = {
          id: p.transferId,
          label,
          bytes: p.bytesTransferred,
          total: p.bytesTotal,
          status: p.status,
          error: p.error
        };
        return existing
          ? prev.map((t) => (t.id === p.transferId ? row : t))
          : [...prev, row];
      });
    });
    return off;
  }, [sessionId]);

  return (
    <div className="flex h-full flex-col">
      <PanelGroup direction="horizontal" className="flex-1">
        <Panel defaultSize={50} minSize={25}>
          <LocalPane sessionId={sessionId} />
        </Panel>
        <PanelResizeHandle className="w-1 bg-border hover:bg-accent" />
        <Panel defaultSize={50} minSize={25}>
          <RemotePane sessionId={sessionId} />
        </Panel>
      </PanelGroup>
      {transfers.length > 0 && (
        <div className="max-h-32 overflow-y-auto border-t border-border bg-bg-panel p-2 text-xs">
          {transfers.map((t) => (
            <div key={t.id} className="mb-1 flex items-center gap-2">
              <span className="flex-1 truncate">{t.label}</span>
              <span className={t.status === 'error' ? 'text-danger' : 'text-fg-muted'}>
                {t.status === 'done'
                  ? 'done'
                  : t.status === 'error'
                  ? `error: ${t.error}`
                  : `${prettyBytes(t.bytes)} / ${prettyBytes(t.total)}`}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function LocalPane({ sessionId }: { sessionId: string }): JSX.Element {
  const [path, setPath] = useState<string | null>(null);
  const [files, setFiles] = useState<LocalFile[]>([]);
  const [parent, setParent] = useState<string | null>(null);

  async function load(target?: string) {
    const home = target ?? (await window.terminx.fs.home());
    const result = await window.terminx.fs.listLocal(home);
    setPath(result.path);
    setParent(result.parent);
    setFiles(result.files);
  }

  useEffect(() => {
    void load();
  }, []);

  function handleDragStart(e: React.DragEvent, file: LocalFile) {
    e.dataTransfer.setData('application/x-terminx-local', JSON.stringify(file));
    e.dataTransfer.effectAllowed = 'copy';
  }

  return (
    <div className="flex h-full flex-col bg-bg">
      <PaneHeader
        label="Local"
        path={path ?? ''}
        onUp={() => parent && void load(parent)}
        onRefresh={() => path && void load(path)}
      />
      <ul className="flex-1 overflow-y-auto text-sm">
        {files.map((f) => (
          <li
            key={f.path}
            draggable={!f.isDirectory}
            onDragStart={(e) => handleDragStart(e, f)}
            onDoubleClick={() => f.isDirectory && void load(f.path)}
            className="flex cursor-pointer items-center gap-2 px-3 py-1 hover:bg-bg-alt"
          >
            {f.isDirectory ? <Folder size={14} /> : <FileIcon size={14} />}
            <span className="flex-1 truncate">{f.name}</span>
            <span className="text-xs text-fg-muted">{f.isDirectory ? '' : prettyBytes(f.size)}</span>
          </li>
        ))}
      </ul>
      <DropZone
        accept="application/x-terminx-remote"
        sessionId={sessionId}
        targetPath={path}
        direction="download"
      />
    </div>
  );
}

function RemotePane({ sessionId }: { sessionId: string }): JSX.Element {
  const [path, setPath] = useState('/');
  const [files, setFiles] = useState<RemoteFile[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [editingChmod, setEditingChmod] = useState<RemoteFile | null>(null);

  async function load(target = path) {
    setError(null);
    try {
      const list = await window.terminx.sftp.list(sessionId, target);
      setPath(target);
      setFiles(list);
    } catch (e) {
      setError((e as Error).message);
    }
  }

  useEffect(() => {
    void load('/');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sessionId]);

  function handleDragStart(e: React.DragEvent, file: RemoteFile) {
    e.dataTransfer.setData('application/x-terminx-remote', JSON.stringify(file));
    e.dataTransfer.effectAllowed = 'copy';
  }

  async function makeDir() {
    const name = prompt('New directory name:');
    if (!name) return;
    try {
      await window.terminx.sftp.mkdir(sessionId, joinRemote(path, name));
      await load();
    } catch (e) {
      setError((e as Error).message);
    }
  }

  async function rename(file: RemoteFile) {
    const next = prompt('New name:', file.name);
    if (!next || next === file.name) return;
    try {
      await window.terminx.sftp.rename(sessionId, file.path, joinRemote(path, next));
      await load();
    } catch (e) {
      setError((e as Error).message);
    }
  }

  async function remove(file: RemoteFile) {
    if (!confirm(`Delete ${file.name}?`)) return;
    try {
      await window.terminx.sftp.remove(sessionId, file.path, file.isDirectory);
      await load();
    } catch (e) {
      setError((e as Error).message);
    }
  }

  return (
    <div className="flex h-full flex-col bg-bg">
      <PaneHeader
        label="Remote"
        path={path}
        onUp={() => void load(parentRemote(path))}
        onRefresh={() => void load()}
        right={
          <button
            onClick={() => void makeDir()}
            className="text-fg-muted hover:text-fg"
            title="New folder"
          >
            <FolderPlus size={14} />
          </button>
        }
      />
      {error && (
        <div className="bg-danger/10 px-3 py-1 text-xs text-danger">{error}</div>
      )}
      <ul className="flex-1 overflow-y-auto text-sm">
        {files.map((f) => (
          <li
            key={f.path}
            draggable={!f.isDirectory}
            onDragStart={(e) => handleDragStart(e, f)}
            onDoubleClick={() => f.isDirectory && void load(f.path)}
            className="group flex cursor-pointer items-center gap-2 px-3 py-1 hover:bg-bg-alt"
          >
            {f.isDirectory ? <Folder size={14} /> : <FileIcon size={14} />}
            <span className="flex-1 truncate">{f.name}</span>
            <span className="text-xs text-fg-muted">
              {f.isDirectory ? '' : prettyBytes(f.size)}
            </span>
            <span className="invisible flex items-center gap-2 group-hover:visible">
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  setEditingChmod(f);
                }}
                title="chmod"
                className="text-fg-muted hover:text-fg"
              >
                <KeyRound size={14} />
              </button>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  void rename(f);
                }}
                title="rename"
                className="text-fg-muted hover:text-fg"
              >
                <Pencil size={14} />
              </button>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  void remove(f);
                }}
                title="delete"
                className="text-fg-muted hover:text-danger"
              >
                <Trash2 size={14} />
              </button>
            </span>
          </li>
        ))}
      </ul>
      <DropZone
        accept="application/x-terminx-local"
        sessionId={sessionId}
        targetPath={path}
        direction="upload"
        onComplete={() => void load()}
      />
      {editingChmod && (
        <ChmodDialog
          file={editingChmod}
          sessionId={sessionId}
          onClose={() => {
            setEditingChmod(null);
            void load();
          }}
        />
      )}
    </div>
  );
}

function PaneHeader({
  label,
  path,
  onUp,
  onRefresh,
  right
}: {
  label: string;
  path: string;
  onUp: () => void;
  onRefresh: () => void;
  right?: React.ReactNode;
}): JSX.Element {
  return (
    <div className="flex items-center gap-2 border-b border-border bg-bg-panel px-2 py-1 text-xs">
      <button onClick={onUp} className="text-fg-muted hover:text-fg" title="Up">
        <ArrowUp size={14} />
      </button>
      <button onClick={onRefresh} className="text-fg-muted hover:text-fg" title="Refresh">
        <RefreshCw size={14} />
      </button>
      <span className="font-semibold uppercase tracking-wide text-fg-muted">{label}</span>
      <span className="flex-1 truncate text-fg">{path}</span>
      {right}
    </div>
  );
}

function DropZone({
  accept,
  sessionId,
  targetPath,
  direction,
  onComplete
}: {
  accept: string;
  sessionId: string;
  targetPath: string | null;
  direction: 'upload' | 'download';
  onComplete?: () => void;
}): JSX.Element {
  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        e.dataTransfer.dropEffect = 'copy';
      }}
      onDrop={async (e) => {
        e.preventDefault();
        if (!targetPath) return;
        const data = e.dataTransfer.getData(accept);
        if (!data) return;
        try {
          if (direction === 'upload') {
            const file = JSON.parse(data) as LocalFile;
            await window.terminx.sftp.upload(
              sessionId,
              file.path,
              joinRemote(targetPath, file.name)
            );
          } else {
            const file = JSON.parse(data) as RemoteFile;
            await window.terminx.sftp.download(
              sessionId,
              file.path,
              `${targetPath}/${file.name}`
            );
          }
          onComplete?.();
        } catch (err) {
          alert((err as Error).message);
        }
      }}
      className="border-t border-dashed border-border bg-bg-alt p-2 text-center text-xs text-fg-muted"
    >
      Drop here to {direction === 'upload' ? 'upload' : 'download'}
    </div>
  );
}

function ChmodDialog({
  file,
  sessionId,
  onClose
}: {
  file: RemoteFile;
  sessionId: string;
  onClose: () => void;
}): JSX.Element {
  const [mode, setMode] = useState(file.permissions);
  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/50">
      <div className="w-80 rounded-lg border border-border bg-bg-panel p-4 text-sm shadow-xl">
        <div className="mb-3 font-semibold">Permissions: {file.name}</div>
        <div className="mb-2 text-xs text-fg-muted">
          Octal mode (e.g. 755). Current: {file.permissions.toString(8)}
        </div>
        <input
          value={mode.toString(8)}
          onChange={(e) => setMode(parseInt(e.target.value, 8) || 0)}
          className="w-full rounded-md border border-border bg-bg-alt px-2 py-1 font-mono"
        />
        <div className="mt-3 flex justify-end gap-2">
          <button
            onClick={onClose}
            className="rounded-md border border-border px-3 py-1 text-fg-muted hover:text-fg"
          >
            Cancel
          </button>
          <button
            onClick={async () => {
              try {
                await window.terminx.sftp.chmod(sessionId, file.path, mode);
                onClose();
              } catch (e) {
                alert((e as Error).message);
              }
            }}
            className="rounded-md bg-accent px-3 py-1 text-accent-fg"
          >
            Apply
          </button>
        </div>
      </div>
    </div>
  );
}

function joinRemote(dir: string, name: string): string {
  return dir.endsWith('/') ? `${dir}${name}` : `${dir}/${name}`;
}

function parentRemote(p: string): string {
  if (p === '/' || p.length === 0) return '/';
  const trimmed = p.endsWith('/') ? p.slice(0, -1) : p;
  const idx = trimmed.lastIndexOf('/');
  return idx <= 0 ? '/' : trimmed.slice(0, idx);
}

function prettyBytes(n: number): string {
  if (!n) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  let value = n;
  let i = 0;
  while (value >= 1024 && i < units.length - 1) {
    value /= 1024;
    i++;
  }
  return `${value.toFixed(value >= 100 || i === 0 ? 0 : 1)} ${units[i]}`;
}
