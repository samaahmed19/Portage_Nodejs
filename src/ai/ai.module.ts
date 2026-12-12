import { Global, Module } from '@nestjs/common';
import { AiProvider } from './ai.provider';

/** Phase 9: the generative AI service, injectable anywhere (off unless AI_PROVIDER is set). */
@Global()
@Module({ providers: [AiProvider], exports: [AiProvider] })
export class AiModule {}
