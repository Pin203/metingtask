import { Injectable } from '@nestjs/common';
import { AccessToken, RoomServiceClient } from 'livekit-server-sdk';
import { WebSocket } from 'ws';

@Injectable()
export class LiveKitService {
  private readonly admin: RoomServiceClient;
  private readonly url: string;
  private readonly key: string;
  private readonly secret: string;

  constructor() {
    const { LIVEKIT_URL: url, LIVEKIT_API_KEY: key, LIVEKIT_API_SECRET: secret } = process.env;
    if (!url || !key || !secret || !/^wss?:\/\//.test(url)) {
      throw Error('Set LIVEKIT_URL, LIVEKIT_API_KEY and LIVEKIT_API_SECRET');
    }
    this.url = url;
    this.key = key;
    this.secret = secret;
    this.admin = new RoomServiceClient(url.replace(/^ws/, 'http'), key, secret);
  }

  async admit(socket: WebSocket, channel: string, id: string) {
    try {
      const token = new AccessToken(this.key, this.secret, { identity: id, ttl: '2m' });
      token.addGrant({ roomJoin: true, room: channel, canPublish: true,
        canSubscribe: true, canPublishData: false });
      const jwt = await token.toJwt();
      if (socket.readyState === WebSocket.OPEN) {
        socket.send(JSON.stringify({ type: 'welcome', id, url: this.url, jwt }));
      }
    } catch {
      socket.close(1011);
    }
  }

  async remove(channel: string, id: string) {
    try {
      await this.admin.removeParticipant(channel, id);
    } catch (error) {
      const { status, code } = error as { status?: number; code?: string };
      // The SDK can leave before our WebSocket close callback runs.
      if (status === 404 && code === 'not_found') return;
      console.warn('LiveKit removeParticipant failed', status, code);
    }
  }
}
