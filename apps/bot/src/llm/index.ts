import { z } from "zod";
import { loadLlmConfig, type LlmConfig, type ProviderConfig } from "./config.ts";
import { anthropicProvider } from "./providers/anthropic.ts";
import { fakeProvider } from "./providers/fake.ts";
import { openAICompatibleProvider } from "./providers/openai-compatible.ts";
import { formatTrace, type Trace, type TraceSink } from "./trace.ts";
import type { Completion, CompletionRequest, Provider } from "./types.ts";

export type { ChatMessage, Completion, CompletionRequest, Provider, ProviderName } from "./types.ts";
export type { Step, Trace, TraceSink } from "./trace.ts";
export { estimateCost, summarize } from "./trace.ts";
export { loadLlmConfig } from "./config.ts";

type Warn = (message: string) => void;

/** Sorts a failure into a category. The message itself can quote the model's output, so it never goes in a trace. */
function outcomeOf(err: unknown, gotReply: boolean): Trace["outcome"] {
  if (gotReply) return "schema";
  const e = err as { name?: string; message?: string; status?: unknown };
  if (e?.name === "TimeoutError" || e?.name === "AbortError") return "timeout";
  if (typeof e?.status === "number" || /HTTP \d{3}/.test(e?.message ?? "")) return "http";
  return "error";
}

/** Tries each provider in order; a failure (HTTP error, timeout, invalid output) falls through to the next. */
export class LLM {
  readonly providers: readonly Provider[];
  private readonly warn: Warn;
  private readonly sinks: readonly TraceSink[];
  private readonly decision?: string;

  constructor(providers: Provider[], warn: Warn = (m) => console.warn(m), sinks: TraceSink[] = [], decision?: string) {
    if (providers.length === 0) throw new Error("LLM needs at least one provider.");
    this.providers = providers;
    this.warn = warn;
    this.sinks = sinks;
    this.decision = decision;
  }

  /** The same LLM, with its traces tagged with a decision and also sent to `sink` (to total one decision, say). */
  child(opts: { decision?: string; sink?: TraceSink }): LLM {
    const sinks = opts.sink ? [...this.sinks, opts.sink] : [...this.sinks];
    return new LLM([...this.providers], this.warn, sinks, opts.decision ?? this.decision);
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
      const started = performance.now();
      let completion: Completion | undefined;
      const trace = (outcome: Trace["outcome"]) => {
        const t: Trace = {
          step: req.step ?? "other",
          provider: provider.name,
          model: provider.model,
          ms: Math.round(performance.now() - started),
          inputTokens: completion?.usage.inputTokens ?? 0,
          outputTokens: completion?.usage.outputTokens ?? 0,
          outcome,
          fallback: i > 0,
          ...(this.decision && { decision: this.decision }),
        };
        for (const sink of this.sinks) sink(t);
      };
      try {
        completion = await provider.complete(req);
        const value = accept(completion);
        trace("ok");
        return value;
      } catch (err) {
        trace(outcomeOf(err, completion !== undefined));
        const reason = err instanceof Error ? err.message : String(err);
        failures.push(`${provider.name}: ${reason}`);
        const next = this.providers[i + 1];
        if (next) this.warn(`[llm] ${provider.name} failed (${reason.slice(0, 160)}); falling back to ${next.name}.`);
      }
    }
    throw new Error(`All LLM providers failed:\n  ${failures.join("\n  ")}`);
  }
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

/** Builds the provider chain from config. Traces go to the log, one line per call, unless `traces` says otherwise. */
export function createLLM(config: LlmConfig = loadLlmConfig(), warn?: Warn, traces: TraceSink[] = [(t) => console.info(formatTrace(t))]): LLM {
  if (config.skipped.length) {
    (warn ?? console.warn)(`[llm] skipping ${config.skipped.join(", ")}: no API key set.`);
  }
  return new LLM(config.chain.map(build), warn, traces);
}
