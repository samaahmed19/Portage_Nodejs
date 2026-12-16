import { Inject, Injectable, Logger } from '@nestjs/common';
import { APP_ENV, AppEnv } from '../config/env';
import { AppError } from '../common/errors/app-error';
import { AiBackend, AiFailure, createAiBackend } from './ai-backends';

export type { JsonRequest, JsonResult } from '../common/portage/language-games-fake';
import type { JsonRequest, JsonResult } from '../common/portage/language-games-fake';

/**
 * Phase 9: the one place that talks to a generative AI service. It returns JSON that follows a schema
 * (structured outputs), so the rest of the code never parses free text. Optional like every integration:
 * with AI_PROVIDER unset, `isConfigured` is false and the games feature is hidden.
 *
 * The work is done by an AiBackend chosen from AI_PROVIDER (see ai-backends.ts); this class only keeps
 * the Nest wiring and turns backend failures into the API's stable errors. The request carries the
 * generated prompt only: never a child's name, photo or personal data.
 */
@Injectable()
export class AiProvider {
  private readonly logger = new Logger(AiProvider.name);
  private readonly backend: AiBackend | null;

  constructor(@Inject(APP_ENV) private readonly env: AppEnv) {
    this.backend = createAiBackend(env.ai.provider, env.ai, { fetch: (...a) => fetch(...a), warn: (m) => this.logger.warn(m) });
  }

  get isConfigured(): boolean {
    return this.env.ai.provider !== null;
  }

  get name(): string {
    return this.env.ai.provider ?? 'none';
  }

  async json(req: JsonRequest): Promise<JsonResult> {
    if (!this.backend) throw new AppError(503, 'AI_UNAVAILABLE', 'AI is not configured');
    try {
      return await this.backend.json(req);
    } catch (err) {
      if (err instanceof AiFailure) throw new AppError(err.status, err.code, err.message);
      throw err;
    }
  }
}
