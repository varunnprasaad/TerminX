/**
 * Zod schemas validate every IPC payload before services act on it.
 * The renderer is sandboxed/contextIsolated, but defense-in-depth still requires
 * strict validation at the trust boundary.
 */
import { z } from 'zod';

export const AuthMethodSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('password'), password: z.string().min(1) }),
  z.object({
    kind: z.literal('key'),
    privateKey: z.string().min(1),
    passphrase: z.string().optional()
  }),
  z.object({ kind: z.literal('agent') })
]);

export const ConnectionProfileInputSchema = z.object({
  id: z.string().optional(),
  name: z.string().min(1).max(120),
  host: z.string().min(1).max(253),
  port: z.number().int().min(1).max(65535).default(22),
  username: z.string().min(1).max(64),
  authKind: z.enum(['password', 'key', 'agent']),
  authRef: z.string().nullable(),
  folderId: z.string().nullable(),
  tags: z.array(z.string().max(40)).max(20),
  keepAliveSeconds: z.number().int().min(0).max(3600).default(30)
});

export const FolderInputSchema = z.object({
  id: z.string().optional(),
  name: z.string().min(1).max(80),
  parentId: z.string().nullable(),
  position: z.number().int().min(0).default(0)
});

export const SnippetInputSchema = z.object({
  id: z.string().optional(),
  name: z.string().min(1).max(80),
  body: z.string().min(1).max(20_000),
  tags: z.array(z.string()).max(20).default([])
});

export const MacroStepSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('input'), payload: z.string() }),
  z.object({ type: z.literal('wait'), ms: z.number().int().min(0).max(60_000) })
]);

export const MacroInputSchema = z.object({
  id: z.string().optional(),
  name: z.string().min(1).max(80),
  steps: z.array(MacroStepSchema).min(1).max(500)
});

export const SftpUploadSchema = z.object({
  sessionId: z.string().min(1),
  localPath: z.string().min(1),
  remotePath: z.string().min(1)
});

export const SftpDownloadSchema = z.object({
  sessionId: z.string().min(1),
  remotePath: z.string().min(1),
  localPath: z.string().min(1)
});

export const SftpListSchema = z.object({
  sessionId: z.string().min(1),
  path: z.string().min(1)
});

export const SftpChmodSchema = z.object({
  sessionId: z.string().min(1),
  path: z.string().min(1),
  mode: z.number().int().min(0).max(0o7777)
});

export const SftpRenameSchema = z.object({
  sessionId: z.string().min(1),
  fromPath: z.string().min(1),
  toPath: z.string().min(1)
});

export const SftpRemoveSchema = z.object({
  sessionId: z.string().min(1),
  path: z.string().min(1),
  recursive: z.boolean().default(false)
});

export const SettingsPatchSchema = z
  .object({
    theme: z.string().optional(),
    fontFamily: z.string().optional(),
    fontSize: z.number().min(8).max(40).optional(),
    cursorBlink: z.boolean().optional(),
    bellStyle: z.enum(['none', 'sound', 'visual']).optional(),
    scrollback: z.number().int().min(100).max(100_000).optional(),
    autoUpdate: z.boolean().optional(),
    keybindings: z.record(z.string()).optional()
  })
  .partial();
