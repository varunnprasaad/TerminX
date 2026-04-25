import { describe, expect, it } from 'vitest';
import {
  AuthMethodSchema,
  ConnectionProfileInputSchema,
  SettingsPatchSchema,
  SftpUploadSchema
} from '../../src/shared/schemas';

describe('IPC schemas', () => {
  it('accepts valid password auth', () => {
    expect(() => AuthMethodSchema.parse({ kind: 'password', password: 'x' })).not.toThrow();
  });

  it('rejects unknown auth kinds', () => {
    expect(() =>
      AuthMethodSchema.parse({ kind: 'invalid', password: 'x' } as never)
    ).toThrow();
  });

  it('coerces port default for connection profile', () => {
    const parsed = ConnectionProfileInputSchema.parse({
      name: 'demo',
      host: 'example.com',
      port: 22,
      username: 'me',
      authKind: 'agent',
      authRef: null,
      folderId: null,
      tags: [],
      keepAliveSeconds: 30
    });
    expect(parsed.port).toBe(22);
  });

  it('settings patch is partial', () => {
    expect(() => SettingsPatchSchema.parse({})).not.toThrow();
    expect(() => SettingsPatchSchema.parse({ fontSize: 16 })).not.toThrow();
    expect(() => SettingsPatchSchema.parse({ fontSize: 5 })).toThrow();
  });

  it('sftp upload requires non-empty paths', () => {
    expect(() =>
      SftpUploadSchema.parse({ sessionId: 'a', localPath: '/x', remotePath: '/y' })
    ).not.toThrow();
    expect(() =>
      SftpUploadSchema.parse({ sessionId: 'a', localPath: '', remotePath: '/y' })
    ).toThrow();
  });
});
