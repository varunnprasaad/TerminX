import { EventEmitter } from 'node:events';
import { randomUUID } from 'node:crypto';
import { createReadStream, createWriteStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import { basename, posix } from 'node:path';
import type { Client, SFTPWrapper, FileEntryWithStats } from 'ssh2';
import type { RemoteFile, TransferProgress } from '@shared/types';
import { logger } from '@main/utils/logger';
import type { SshManager } from './ssh-manager';

const PROGRESS_INTERVAL_MS = 100;

/**
 * Wraps SFTP operations. Reuses the same {@link Client} as the active SSH
 * session by looking it up via {@link SshManager.clients}. This avoids
 * authenticating twice for one host.
 *
 * Events:
 *  - `progress` -> {@link TransferProgress}
 */
export class SftpManager extends EventEmitter {
  constructor(private ssh: SshManager) {
    super();
  }

  private getClient(sessionId: string): Client {
    const c = this.ssh.clients.get(sessionId);
    if (!c) throw new Error(`No SSH client for session ${sessionId}`);
    return c;
  }

  private async getSftp(sessionId: string): Promise<SFTPWrapper> {
    const client = this.getClient(sessionId);
    return new Promise<SFTPWrapper>((resolve, reject) => {
      client.sftp((err, sftp) => {
        if (err) reject(err);
        else resolve(sftp);
      });
    });
  }

  async list(sessionId: string, path: string): Promise<RemoteFile[]> {
    const sftp = await this.getSftp(sessionId);
    return new Promise<RemoteFile[]>((resolve, reject) => {
      sftp.readdir(path, (err, entries: FileEntryWithStats[]) => {
        if (err) {
          reject(err);
          return;
        }
        resolve(
          entries.map((entry) => ({
            name: entry.filename,
            path: posix.join(path, entry.filename),
            size: Number(entry.attrs.size ?? 0),
            isDirectory: entry.attrs.isDirectory(),
            isSymlink: entry.attrs.isSymbolicLink(),
            permissions: entry.attrs.mode & 0o7777,
            modifiedAt: (entry.attrs.mtime ?? 0) * 1000
          }))
        );
      });
    });
  }

  async stat(sessionId: string, path: string): Promise<RemoteFile> {
    const sftp = await this.getSftp(sessionId);
    return new Promise<RemoteFile>((resolve, reject) => {
      sftp.stat(path, (err, attrs) => {
        if (err) {
          reject(err);
          return;
        }
        resolve({
          name: basename(path),
          path,
          size: Number(attrs.size ?? 0),
          isDirectory: attrs.isDirectory(),
          isSymlink: attrs.isSymbolicLink(),
          permissions: attrs.mode & 0o7777,
          modifiedAt: (attrs.mtime ?? 0) * 1000
        });
      });
    });
  }

  async mkdir(sessionId: string, path: string): Promise<void> {
    const sftp = await this.getSftp(sessionId);
    await new Promise<void>((resolve, reject) =>
      sftp.mkdir(path, (err) => (err ? reject(err) : resolve()))
    );
  }

  async chmod(sessionId: string, path: string, mode: number): Promise<void> {
    const sftp = await this.getSftp(sessionId);
    await new Promise<void>((resolve, reject) =>
      sftp.chmod(path, mode, (err) => (err ? reject(err) : resolve()))
    );
  }

  async rename(sessionId: string, fromPath: string, toPath: string): Promise<void> {
    const sftp = await this.getSftp(sessionId);
    await new Promise<void>((resolve, reject) =>
      sftp.rename(fromPath, toPath, (err) => (err ? reject(err) : resolve()))
    );
  }

  async remove(sessionId: string, path: string, recursive: boolean): Promise<void> {
    const sftp = await this.getSftp(sessionId);
    if (!recursive) {
      await new Promise<void>((resolve, reject) =>
        sftp.unlink(path, (err) => (err ? reject(err) : resolve()))
      );
      return;
    }
    // A simple recursive remove: descend, unlink files, rmdir directories.
    const entries = await this.list(sessionId, path).catch(() => []);
    for (const entry of entries) {
      if (entry.isDirectory) await this.remove(sessionId, entry.path, true);
      else
        await new Promise<void>((resolve, reject) =>
          sftp.unlink(entry.path, (err) => (err ? reject(err) : resolve()))
        );
    }
    await new Promise<void>((resolve, reject) =>
      sftp.rmdir(path, (err) => (err ? reject(err) : resolve()))
    );
  }

  /** Uploads a local file to the remote host, emitting progress events. */
  async upload(sessionId: string, localPath: string, remotePath: string): Promise<string> {
    const sftp = await this.getSftp(sessionId);
    const transferId = randomUUID();
    const total = (await stat(localPath)).size;
    let lastEmit = 0;
    let bytes = 0;

    await new Promise<void>((resolve, reject) => {
      const read = createReadStream(localPath);
      const write = sftp.createWriteStream(remotePath);
      read.on('data', (chunk: string | Buffer) => {
        bytes += chunk.length;
        const now = Date.now();
        if (now - lastEmit >= PROGRESS_INTERVAL_MS) {
          lastEmit = now;
          this.emitProgress({
            transferId,
            sessionId,
            direction: 'upload',
            localPath,
            remotePath,
            bytesTransferred: bytes,
            bytesTotal: total,
            status: 'running'
          });
        }
      });
      read.on('error', (err) => {
        this.emitProgress({
          transferId,
          sessionId,
          direction: 'upload',
          localPath,
          remotePath,
          bytesTransferred: bytes,
          bytesTotal: total,
          status: 'error',
          error: err.message
        });
        reject(err);
      });
      write.on('error', (err: Error) => {
        this.emitProgress({
          transferId,
          sessionId,
          direction: 'upload',
          localPath,
          remotePath,
          bytesTransferred: bytes,
          bytesTotal: total,
          status: 'error',
          error: err.message
        });
        reject(err);
      });
      write.on('close', () => {
        this.emitProgress({
          transferId,
          sessionId,
          direction: 'upload',
          localPath,
          remotePath,
          bytesTransferred: total,
          bytesTotal: total,
          status: 'done'
        });
        resolve();
      });
      read.pipe(write);
    });
    return transferId;
  }

  /** Downloads a remote file to the local filesystem with progress events. */
  async download(sessionId: string, remotePath: string, localPath: string): Promise<string> {
    const sftp = await this.getSftp(sessionId);
    const transferId = randomUUID();
    const remote = await this.stat(sessionId, remotePath);
    const total = remote.size;
    let lastEmit = 0;
    let bytes = 0;

    await new Promise<void>((resolve, reject) => {
      const read = sftp.createReadStream(remotePath);
      const write = createWriteStream(localPath);
      read.on('data', (chunk: string | Buffer) => {
        bytes += chunk.length;
        const now = Date.now();
        if (now - lastEmit >= PROGRESS_INTERVAL_MS) {
          lastEmit = now;
          this.emitProgress({
            transferId,
            sessionId,
            direction: 'download',
            localPath,
            remotePath,
            bytesTransferred: bytes,
            bytesTotal: total,
            status: 'running'
          });
        }
      });
      read.on('error', (err: Error) => {
        this.emitProgress({
          transferId,
          sessionId,
          direction: 'download',
          localPath,
          remotePath,
          bytesTransferred: bytes,
          bytesTotal: total,
          status: 'error',
          error: err.message
        });
        reject(err);
      });
      write.on('error', (err: Error) => {
        this.emitProgress({
          transferId,
          sessionId,
          direction: 'download',
          localPath,
          remotePath,
          bytesTransferred: bytes,
          bytesTotal: total,
          status: 'error',
          error: err.message
        });
        reject(err);
      });
      write.on('close', () => {
        this.emitProgress({
          transferId,
          sessionId,
          direction: 'download',
          localPath,
          remotePath,
          bytesTransferred: total,
          bytesTotal: total,
          status: 'done'
        });
        resolve();
      });
      read.pipe(write);
    });
    return transferId;
  }

  private emitProgress(p: TransferProgress): void {
    this.emit('progress', p);
    if (p.status === 'error') logger.warn('Transfer error', { p });
  }
}
