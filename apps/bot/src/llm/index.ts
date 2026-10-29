import { z } from "zod";
import { loadLlmConfig, type LlmConfig, type ProviderConfig } from "./config.ts";
import { anthropicProvider } from "./providers/anthropic.ts";
import { fakeProvider } from "./providers/fake.ts";
import { openAICompatibleProvider } from "./providers/openai-compatible.ts";
import type { Completion, CompletionRequest, Provider } from "./types.ts";

export type { ChatMessage, Completion, CompletionRequest, Provider, ProviderName } from "./types.ts";
export { loadLlmConfig } from "./config.ts";

type Warn = (message: string) => void;
type OnUsage = (completion: Completion) => void;

/** Tries each provider in order; a failure (HTTP error, timeout, invalid output) falls through to the next. */
export class LLM {
  readonly providers: readonly Provider[];
  private readonly warn: Warn;
  private readonly onUsage: OnUsage;

  /** `onUsage` sees every reply a provider returns, including ones rejected by the schema: those cost money too. */
  constructor(providers: Provider[], warn: Warn = (m) => console.warn(m), onUsage: OnUsage = () => {}) {
    if (providers.length === 0) throw new Error("LLM needs at least one provider.");
    this.providers = providers;
    this.warn = warn;
    this.onUsage = onUsage;
  }

  text(req: CompletionRequest): Promise<Completion> {
    return this.run(req, (c) => c);
  }

  object<S extends z.ZodType>(
    schema: S,
    req: Omit<CompletionRequest, "jsonSchema">,
  ): Promise<{ value: z.infer<S>; completion: Completion }> {
    const { $schema: _, ...jsonSchema } = z.toJSONSchema(schema) as Record<string, unknown>;
    return this.run({ ...req, jsonSchema }, (c) => ({ value: schema.parse(JSON.parse(c.text)), completion: c }));
  }

  private async run<T>(req: CompletionRequest, accept: (c: Completion) => T): Promise<T> {
    const failures: string[] = [];
    for (const [i, provider] of this.providers.entries()) {
      let reason: string;
      try {
        const completion = await provider.complete(req);
        this.onUsage(completion);
        try {
          return accept(completion);
        } catch (err) {
          reason = rejectedOutput(err);
        }
      } catch (err) {
        reason = err instanceof Error ? err.message : String(err);
      }
      failures.push(`${provider.name}: ${reason}`);
      const next = this.providers[i + 1];
      if (next) this.warn(`[llm] ${provider.name} failed (${reason.slice(0, 160)}); falling back to ${next.name}.`);
    }
    throw new Error(`All LLM providers failed:\n  ${failures.join("\n  ")}`);
  }
}

/**
 * Why a reply was rejected, without quoting it. The reply can repeat what someone said in their
 * private round, and JSON.parse and Zod errors include pieces of it, so it must stay out of logs.
 */
function rejectedOutput(err: unknown): string {
  if (err instanceof z.ZodError) {
    return `output failed the schema at ${err.issues.map((i) => `${i.path.join(".") || "(root)"} (${i.code})`).join(", ")}`;
  }
  return "output was not valid JSON";
}

function build(p: ProviderConfig): Provider {
  switch (p.name) {
    case "anthropic":
      return anthropicProvider(p);
    case "gemini":
    case "groq":
      return openAICompatibleProvider({ name: p.name, model: p.model, apiKey: p.apiKey });
    case "fake":
      return fakeProvider();
  }
}

export function createLLM(config: LlmConfig = loadLlmConfig(), warn?: Warn, onUsage?: OnUsage): LLM {
  if (config.skipped.length) {
    (warn ?? console.warn)(`[llm] skipping ${config.skipped.join(", ")}: no API key set.`);
  }
  return new LLM(config.chain.map(build), warn, onUsage);
}
