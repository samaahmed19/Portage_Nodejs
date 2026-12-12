import { Inject, Injectable, Logger } from '@nestjs/common';
import { APP_ENV, AppEnv } from '../config/env';
import { AppError } from '../common/errors/app-error';
import { fakeGame } from '../common/portage/language-games-fake';

export type { JsonRequest, JsonResult } from '../common/portage/language-games-fake';
import type { JsonRequest, JsonResult } from '../common/portage/language-games-fake';

const unavailable = (message: string) => new AppError(503, 'AI_UNAVAILABLE', message);

/**
 * Phase 9: the one place that talks to a generative AI service. It returns JSON that follows a schema
 * (structured outputs), so the rest of the code never parses free text. Optional like every integration:
 * with AI_PROVIDER unset, `isConfigured` is false and the games feature is hidden.
 *
 * "anthropic" calls the Claude Messages API with plain fetch (no SDK package). The request carries the
 * generated prompt only: never a child's name, photo or personal data.
 */
@Injectable()
export class AiProvider {
  private readonly logger = new Logger(AiProvider.name);

  constructor(@Inject(APP_ENV) private readonly env: AppEnv) {}

  get isConfigured(): boolean {
    return this.env.ai.provider !== null;
  }

  get name(): string {
    return this.env.ai.provider ?? 'none';
  }

  async json(req: JsonRequest): Promise<JsonResult> {
    const ai = this.env.ai;
    if (!ai.provider) throw unavailable('AI is not configured');
    if (ai.provider === 'fake') return fakeGame(req);

    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), ai.timeoutMs);
    let res: Response;
    try {
      res = await fetch(`${ai.baseUrl}/v1/messages`, {
        method: 'POST',
        signal: ctrl.signal,
        headers: { 'content-type': 'application/json', 'x-api-key': ai.apiKey, 'anthropic-version': ai.apiVersion },
        body: JSON.stringify({
          model: ai.model,
          max_tokens: req.maxTokens,
          system: req.system,
          messages: [{ role: 'user', content: req.user }],
          output_config: { format: { type: 'json_schema', schema: req.schema } },
        }),
      });
    } catch (err) {
      this.logger.warn(`AI request failed: ${(err as Error).name}`);
      throw unavailable('The AI service did not answer');
    } finally {
      clearTimeout(timer);
    }
    if (!res.ok) {
      // Never log the body we sent; the status is enough to diagnose (401 key, 429 rate, 5xx service).
      this.logger.warn(`AI service answered ${res.status}`);
      throw unavailable(res.status === 429 ? 'The AI service is busy; try again in a minute' : 'The AI service refused the request');
    }
    const body = (await res.json()) as {
      model?: string;
      stop_reason?: string;
      content?: { type: string; text?: string }[];
      usage?: { input_tokens?: number; output_tokens?: number };
    };
    if (body.stop_reason === 'refusal') throw new AppError(422, 'AI_REFUSED', 'The AI declined to write this game');
    if (body.stop_reason === 'max_tokens') throw unavailable('The AI answer was cut off');
    const text = (body.content ?? []).filter((b) => b.type === 'text').map((b) => b.text ?? '').join('');
    let data: unknown;
    try {
      data = JSON.parse(text);
    } catch {
      throw unavailable('The AI answer was not valid JSON');
    }
    return { data, model: body.model ?? ai.model, inputTokens: body.usage?.input_tokens ?? 0, outputTokens: body.usage?.output_tokens ?? 0 };
  }
}
