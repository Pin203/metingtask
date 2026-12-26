import { Controller, Get, NotFoundException, Param, Res } from '@nestjs/common';
import type { Response } from 'express';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

@Controller()
export class AppController {
  private readonly files = new Map<string, Buffer>();

  constructor() {
    const root = join(__dirname, '../../frontend');
    for (const file of ['index.html','room.html','room.js','room.css','subscriptions.js','voice.js']) {
      this.files.set(file, readFileSync(join(root, file)));
    }
    for (const file of ['lobby.js','lobby.css']) {
      this.files.set(file, readFileSync(join(root, 'dist', file)));
    }
    const sdk = dirname(require.resolve('livekit-client'));
    this.files.set('livekit.js', readFileSync(join(sdk, 'livekit-client.umd.js')));
  }

  @Get('health')
  health() {
    return { status: 'ok' };
  }

  @Get(['/', ':file'])
  serve(@Param('file') file: string | undefined, @Res() res: Response) {
    const name = file ?? 'index.html';
    const data = this.files.get(name);
    if (!data) throw new NotFoundException();
    res.set({
      'Cache-Control': 'no-store',
      'Referrer-Policy': 'no-referrer',
      'X-Content-Type-Options': 'nosniff',
      'X-Frame-Options': 'DENY',
    });
    res.type(name.endsWith('.html') ? 'html' : name.endsWith('.css') ? 'css' : 'js').send(data);
  }
}
