import 'reflect-metadata';
import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { loadEnv } from './config/env';
import { migrate } from './database/migrator';
import { configureApp } from './configure-app';
import { AppModule } from './app.module';

async function bootstrap(): Promise<void> {
  const env = loadEnv();
  const logger = new Logger('Boot');
  // Migrations run before the app serves traffic (waits for Postgres, one transaction per file).
  await migrate({ databaseUrl: env.databaseUrl, log: (m) => logger.log(m) });

  const app = await NestFactory.create(AppModule, { bufferLogs: false });
  configureApp(app, env);
  await app.listen(env.port, '0.0.0.0');
  logger.log(`Portage API listening on :${env.port} (${env.nodeEnv})`);
}

bootstrap().catch((err: Error) => {
  // eslint-disable-next-line no-console
  console.error(err.message);
  process.exit(1);
});
