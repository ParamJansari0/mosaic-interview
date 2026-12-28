import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { AppModule } from './app.module.js';
import { config } from './config.js';

const app = await NestFactory.create<NestExpressApplication>(AppModule, {
  rawBody: true,
});
app.enableShutdownHooks(); // closes the database pool on SIGTERM
await app.listen(config.PORT);
