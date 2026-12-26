import { Injectable, OnApplicationBootstrap, OnModuleDestroy } from '@nestjs/common';
import { HttpAdapterHost } from '@nestjs/core';
import { randomUUID } from 'node:crypto';
import type { Server } from 'node:http';
import { WebSocket, WebSocketServer } from 'ws';
import { LiveKitService } from './livekit.service';
import { createHub } from './hub';

@Injectable()
export class MeetingsService implements OnApplicationBootstrap, OnModuleDestroy {
  private readonly sockets = new WebSocketServer({
    noServer: true, maxPayload: 65536, perMessageDeflate: false,
  });
  private timer?: NodeJS.Timeout;
  private readonly alive = new WeakSet<WebSocket>();

  constructor(private readonly host: HttpAdapterHost, private readonly media: LiveKitService) {}

  onApplicationBootstrap() {
    const server: Server = this.host.httpAdapter.getHttpServer();
    const join = createHub(randomUUID, this.media.admit.bind(this.media), this.media.remove.bind(this.media));
    server.on('upgrade', (req, socket, head) => {
      const origin = process.env.PUBLIC_ORIGIN || 'http://' + req.headers.host;
      if (req.url !== '/signal' || req.headers.origin !== origin) {
        socket.destroy();
        return;
      }
      this.sockets.handleUpgrade(req, socket, head, ws => {
        this.alive.add(ws);
        ws.on('pong', () => this.alive.add(ws));
        join(ws);
      });
    });
    this.timer = setInterval(() => {
      for (const ws of this.sockets.clients) {
        if (!this.alive.delete(ws)) ws.terminate();
        else ws.ping();
      }
    }, 15000).unref();
  }

  onModuleDestroy() {
    clearInterval(this.timer);
    for (const ws of this.sockets.clients) ws.terminate();
    this.sockets.close();
  }
}
