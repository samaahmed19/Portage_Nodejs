import { DynamicModule, Global, Module } from '@nestjs/common';
import { APP_ENV, AppEnv } from './env';

/** Makes the validated environment injectable everywhere as APP_ENV. */
@Global()
@Module({})
export class EnvModule {
  static register(env: AppEnv): DynamicModule {
    return {
      module: EnvModule,
      providers: [{ provide: APP_ENV, useValue: env }],
      exports: [APP_ENV],
    };
  }
}
