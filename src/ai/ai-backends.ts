import { fakeGame } from '../common/portage/language-games-fake';
import type { JsonRequest, JsonResult } from '../common/portage/language-games-fake';

/** A failure the provider turns into the API's stable error (same status, code and message as before). */
export class AiFailure extends Error {
  constructor(
    readonly status: number,
    readonly code: 'AI_UNAVAILABLE' | 'AI_REFUSED',
    message: string,
  ) {
    super(message);
  }
}

/**
 * WHY: AiProvider used to pick "fake" or "anthropic" with an if and also held the HTTP code of the
 * Claude API, so testing it needed the network and a second provider meant editing that class.
 * A backend is now one small class behind this interface; AiProvider depends on the interface only,
 * and fetch, the timer and the logger are passed in, so tests run offline (Strategy, dependency inversion).
 */
export interface AiBackend {
  readonly name: string;
  json(req: JsonRequest): Promise<JsonResult>;
}

/** The settings a backend may read (a subset of AppEnv.ai). */
export interface AiBackendConfig {
  apiKey: string;
  model: string;
  apiVersion: string;
  baseUrl: string;
  timeoutMs: number;
}

/** What a backend may need from the outside world; tests pass their own. */
export interface AiBackendDeps {
  fetch: typeof fetch;
  warn: (message: string) => void;
}

/** Fixed, valid answers for development and tests: no network, no cost. */
export class FakeAiBackend implements AiBackend {
  readonly name = 'fake';

  async json(req: JsonRequest): Promise<JsonResult> {
    return fakeGame(req);
  }
}

const unavailable = (message: string) => new AiFailure(503, 'AI_UNAVAILABLE', message);

/** The Claude Messages API with plain fetch (no SDK package). The request carries the generated prompt only. */
export class AnthropicAiBackend implements AiBackend {
  readonly name = 'anthropic';

  constructor(
    private readonly cfg: AiBackendConfig,
    private readonly deps: AiBackendDeps,
  ) {}

  async json(req: JsonRequest): Promise<JsonResult> {
    const ai = this.cfg;
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), ai.timeoutMs);
    let res: Response;
    try {
      res = await this.deps.fetch(`${ai.baseUrl}/v1/messages`, {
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
      this.deps.warn(`AI request failed: ${(err as Error).name}`);
      throw unavailable('The AI service did not answer');
    } finally {
      clearTimeout(timer);
    }
    if (!res.ok) {
      // Never log the body we sent; the status is enough to diagnose (401 key, 429 rate, 5xx service).
      this.deps.warn(`AI service answered ${res.status}`);
      throw unavailable(res.status === 429 ? 'The AI service is busy; try again in a minute' : 'The AI service refused the request');
    }
    const body = (await res.json()) as {
      model?: string;
      stop_reason?: string;
      content?: { type: string; text?: string }[];
      usage?: { input_tokens?: number; output_tokens?: number };
    };
    if (body.stop_reason === 'refusal') throw new AiFailure(422, 'AI_REFUSED', 'The AI declined to write this game');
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

export type AiBackendFactory = (cfg: AiBackendConfig, deps: AiBackendDeps) => AiBackend;

/** Provider name (AI_PROVIDER) → backend. A new provider is one new entry here. */
export const AI_BACKENDS: Readonly<Record<string, AiBackendFactory>> = {
  fake: () => new FakeAiBackend(),
  anthropic: (cfg, deps) => new AnthropicAiBackend(cfg, deps),
};

/** The backend for a provider name, or null when the provider is not set or unknown. */
export function createAiBackend(
  provider: string | null,
  cfg: AiBackendConfig,
  deps: AiBackendDeps,
  registry: Readonly<Record<string, AiBackendFactory>> = AI_BACKENDS,
): AiBackend | null {
  const make = provider ? registry[provider] : undefined;
  return make ? make(cfg, deps) : null;
}
