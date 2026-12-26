import { Controller, Get, NotFoundException, Param, Res } from '@nestjs/common';
import type { Response } from 'express';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

@Controller()
export class AppController {
  private readonly files = new Map<string, Buffer>();

  constructor() {
    const root = join(__dirname, '../../frontend/out');
    for (const file of ['index.html', 'room.html']) {
      this.files.set(file, readFileSync(join(root, file)));
    }
    this.files.set('room', this.files.get('room.html')!);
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
    res.type('html').send(data);
  }
}
