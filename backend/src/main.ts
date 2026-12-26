import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create(AppModule, { logger: ['error', 'warn'] });
  app.enableShutdownHooks();
  await app.listen(Number(process.env.PORT || 4173), process.env.HOST || '127.0.0.1');
  console.log('metingtask listening on port', app.getHttpServer().address().port);
}

void bootstrap();
