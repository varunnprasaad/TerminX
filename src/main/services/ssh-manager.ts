import { Client, type ClientChannel, type ConnectConfig } from 'ssh2';
import { EventEmitter } from 'node:events';
import { randomUUID } from 'node:crypto';
import type { AuthMethod, ConnectionProfile, SessionEvent } from '@shared/types';
import { logger } from '@main/utils/logger';

interface Session {
  id: string;
  profileId: string;
  client: Client;
  channel: ClientChannel;
  status: 'connecting' | 'connected' | 'closed' | 'error';
}

/**
 * Manages every active SSH connection. One {@link Client} per session keeps
 * isolation simple at the cost of slightly higher memory; this matches the
 * mental model users have for "tabs". Channels are kept alive with `keepalive`.
 *
 * Events emitted on this emitter:
 *  - `event` -> {@link SessionEvent} for the renderer (data, close, error, ready)
 */
export class SshManager extends EventEmitter {
  /** Public so SftpManager can reuse the underlying ssh2 Client. */
  readonly clients = new Map<string, Client>();
  private sessions = new Map<string, Session>();

  /**
   * Establishes a new session. Resolves once the shell channel is open and
   * ready to receive `write`. Errors during connect reject the promise.
   */
  async connect(profile: ConnectionProfile, auth: AuthMethod): Promise<string> {
    const id = randomUUID();
    const client = new Client();
    const session: Session = {
      id,
      profileId: profile.id,
      client,
      channel: undefined as unknown as ClientChannel,
      status: 'connecting'
    };
    this.sessions.set(id, session);
    this.clients.set(id, client);

    const channel = await new Promise<ClientChannel>((resolve, reject) => {
      let settled = false;
      const safeResolve = (ch: ClientChannel) => {
        if (settled) return;
        settled = true;
        resolve(ch);
      };
      const safeReject = (err: Error) => {
        if (settled) return;
        settled = true;
        reject(err);
      };

      client.on('ready', () => {
        client.shell({ term: 'xterm-256color' }, (err, ch) => {
          if (err) {
            safeReject(err);
            return;
          }
          ch.on('data', (chunk: Buffer) => {
            const ev: SessionEvent = {
              sessionId: id,
              type: 'data',
              payload: chunk.toString('utf8')
            };
            this.emit('event', ev);
          });
          ch.stderr.on('data', (chunk: Buffer) => {
            const ev: SessionEvent = {
              sessionId: id,
              type: 'data',
              payload: chunk.toString('utf8')
            };
            this.emit('event', ev);
          });
          ch.on('close', () => {
            session.status = 'closed';
            this.emit('event', { sessionId: id, type: 'close' } satisfies SessionEvent);
          });
          session.channel = ch;
          session.status = 'connected';
          this.emit('event', { sessionId: id, type: 'ready' } satisfies SessionEvent);
          safeResolve(ch);
        });
      });

      client.on('error', (err) => {
        session.status = 'error';
        this.emit('event', {
          sessionId: id,
          type: 'error',
          payload: err.message
        } satisfies SessionEvent);
        safeReject(err);
      });

      client.on('close', () => {
        if (session.status !== 'closed') {
          session.status = 'closed';
          this.emit('event', { sessionId: id, type: 'close' } satisfies SessionEvent);
        }
        this.sessions.delete(id);
        this.clients.delete(id);
      });

      const config = this.buildConnectConfig(profile, auth);
      try {
        client.connect(config);
      } catch (err) {
        safeReject(err as Error);
      }
    });

    session.channel = channel;
    return id;
  }

  write(id: string, data: string): void {
    const s = this.sessions.get(id);
    if (!s || !s.channel) return;
    s.channel.write(data);
  }

  resize(id: string, cols: number, rows: number): void {
    const s = this.sessions.get(id);
    if (!s || !s.channel) return;
    s.channel.setWindow(rows, cols, 0, 0);
  }

  disconnect(id: string): void {
    const s = this.sessions.get(id);
    if (!s) return;
    try {
      s.channel?.end();
      s.client.end();
    } catch (err) {
      logger.warn('Error during disconnect', { id, err: String(err) });
    }
    this.sessions.delete(id);
    this.clients.delete(id);
  }

  list(): Array<{ sessionId: string; profileId: string; status: Session['status'] }> {
    return [...this.sessions.values()].map((s) => ({
      sessionId: s.id,
      profileId: s.profileId,
      status: s.status
    }));
  }

  shutdown(): void {
    for (const id of [...this.sessions.keys()]) this.disconnect(id);
  }

  private buildConnectConfig(profile: ConnectionProfile, auth: AuthMethod): ConnectConfig {
    const base: ConnectConfig = {
      host: profile.host,
      port: profile.port,
      username: profile.username,
      keepaliveInterval: profile.keepAliveSeconds * 1000,
      readyTimeout: 20_000
    };
    switch (auth.kind) {
      case 'password':
        return { ...base, password: auth.password };
      case 'key':
        return { ...base, privateKey: auth.privateKey, passphrase: auth.passphrase };
      case 'agent':
        // On Linux/macOS this is SSH_AUTH_SOCK; on Windows it's the OpenSSH pipe.
        return {
          ...base,
          agent: process.env.SSH_AUTH_SOCK ?? '\\\\.\\pipe\\openssh-ssh-agent'
        };
    }
  }
}
