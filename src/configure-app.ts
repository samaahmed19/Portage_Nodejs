import { INestApplication, ValidationPipe } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import helmet from 'helmet';
import { AppEnv } from './config/env';

/**
 * The one HTTP pipeline, used by main.ts AND by the e2e tests, so tests exercise production behaviour.
 * Global guards (throttle, auth) and the exception filter are registered in AppModule.
 */
export function configureApp(app: INestApplication, env: AppEnv): void {
  const express = app as NestExpressApplication;
  express.set('trust proxy', env.trustProxy);
  express.disable('x-powered-by');
  app.setGlobalPrefix('api');
  app.use(helmet());
  app.enableCors({
    origin: env.clientUrls,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
    allowedHeaders: ['Authorization', 'Content-Type', 'Accept-Language', 'Idempotency-Key'],
    maxAge: 600,
  });
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      stopAtFirstError: true,
    }),
  );
  app.enableShutdownHooks();
}
