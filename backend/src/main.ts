import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { join } from 'node:path';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule, { logger: ['error', 'warn'] });
  app.useStaticAssets(join(__dirname, '../../frontend/out/_next/static'), {
    prefix: '/_next/static/', index: false, redirect: false,
  });
  app.enableShutdownHooks();
  await app.listen(Number(process.env.PORT || 4173), process.env.HOST || '127.0.0.1');
  console.log('metingtask listening on port', new URL(await app.getUrl()).port);
}

void bootstrap();
