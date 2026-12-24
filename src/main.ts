import './load-env.js';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.js';

function readCorsOrigins(): string[] {
  const raw = process.env.CORS_ORIGINS ?? 'http://localhost:3000';
  return raw
    .split(',')
    .map((origin) => origin.trim())
    .filter((origin) => origin.length > 0);
}

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  app.enableCors({
    origin: readCorsOrigins(),
  });
  app.enableShutdownHooks();
  await app.listen(process.env.PORT ?? 3001, '0.0.0.0');
}
await bootstrap();
