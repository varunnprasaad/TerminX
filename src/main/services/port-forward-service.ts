import { createServer, Server, Socket } from 'node:net';
import { randomUUID } from 'node:crypto';
import type { Client } from 'ssh2';
import type { SshManager } from './ssh-manager';
import { logger } from '@main/utils/logger';

export type ForwardKind = 'local' | 'remote';

export interface PortForward {
  id: string;
  sessionId: string;
  kind: ForwardKind;
  /** Local bind address (for local forwards) or remote bind address (for remote). */
  bindHost: string;
  bindPort: number;
  /** The destination on the other side of the tunnel. */
  destHost: string;
  destPort: number;
  status: 'active' | 'closed' | 'error';
  error?: string;
}

interface ActiveForward extends PortForward {
  server?: Server;
}

function stripServer(f: ActiveForward): PortForward {
  const { server, ...rest } = f;
  void server;
  return rest;
}

/**
 * Port-forwarding service. Local forwards open a TCP server on the host machine
 * and pipe accepted sockets through `Client.forwardOut`. Remote forwards ask
 * the SSH server to listen on a port and tunnel traffic back via `forwardIn`.
 */
export class PortForwardService {
  private forwards = new Map<string, ActiveForward>();

  constructor(private ssh: SshManager) {}

  list(sessionId?: string): PortForward[] {
    return [...this.forwards.values()]
      .filter((f) => !sessionId || f.sessionId === sessionId)
      .map((f) => stripServer(f));
  }

  create(input: Omit<PortForward, 'id' | 'status'>): PortForward {
    const client = this.ssh.clients.get(input.sessionId);
    if (!client) throw new Error(`No SSH client for session ${input.sessionId}`);
    const id = randomUUID();
    const forward: ActiveForward = { ...input, id, status: 'active' };

    if (input.kind === 'local') this.startLocal(client, forward);
    else this.startRemote(client, forward);

    this.forwards.set(id, forward);
    return stripServer(forward);
  }

  close(id: string): void {
    const forward = this.forwards.get(id);
    if (!forward) return;
    try {
      forward.server?.close();
    } catch (err) {
      logger.warn('Error closing forward', { id, err: String(err) });
    }
    forward.status = 'closed';
    this.forwards.delete(id);
  }

  shutdown(): void {
    for (const id of [...this.forwards.keys()]) this.close(id);
  }

  private startLocal(client: Client, forward: ActiveForward): void {
    const server = createServer((socket: Socket) => {
      client.forwardOut(
        forward.bindHost,
        forward.bindPort,
        forward.destHost,
        forward.destPort,
        (err, stream) => {
          if (err) {
            logger.warn('forwardOut failed', { err: err.message });
            socket.end();
            return;
          }
          socket.pipe(stream).pipe(socket);
        }
      );
    });
    server.listen(forward.bindPort, forward.bindHost, () => {
      logger.info('Local forward ready', {
        bind: `${forward.bindHost}:${forward.bindPort}`,
        dest: `${forward.destHost}:${forward.destPort}`
      });
    });
    server.on('error', (err) => {
      forward.status = 'error';
      forward.error = err.message;
    });
    forward.server = server;
  }

  private startRemote(client: Client, forward: ActiveForward): void {
    client.forwardIn(forward.bindHost, forward.bindPort, (err) => {
      if (err) {
        forward.status = 'error';
        forward.error = err.message;
        logger.warn('forwardIn failed', { err: err.message });
      }
    });
    // The renderer is responsible for showing the bound port; we don't need
    // a local TCP server because the SSH server forwards inbound connections
    // back to us as 'tcp connection' events on the Client.
    client.on('tcp connection', (info, accept) => {
      if (info.destPort !== forward.bindPort) return;
      const stream = accept();
      const target = new Socket();
      target.connect(forward.destPort, forward.destHost, () => {
        target.pipe(stream).pipe(target);
      });
      target.on('error', () => stream.end());
    });
  }
}
