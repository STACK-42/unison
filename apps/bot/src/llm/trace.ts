// One record per model call, with numbers only: never prompt or answer text, so tracing keeps "stores nothing" true.
import type { ProviderName } from "./types.ts";

/** Which engine step made the call. */
export type Step = "brief" | "interview" | "candidates" | "judge" | "notes" | "other";

export interface Trace {
  step: Step;
  provider: ProviderName;
  model: string;
  ms: number;
  inputTokens: number;
  outputTokens: number;
  /** ok, or why this provider's answer was not used. Categories only, never the error text. */
  outcome: "ok" | "http" | "timeout" | "schema" | "error";
  /** True when an earlier provider in the chain failed this same request. */
  fallback: boolean;
  /** Correlates calls of one decision (the brief's Slack ts), when known. */
  decision?: string;
}

export type TraceSink = (t: Trace) => void;

/** US dollars per million tokens, from Anthropic's price list (Nov 2026). Free tiers and fake cost nothing here. */
const PRICE: Record<string, { input: number; output: number }> = {
  "claude-opus-5-5": { input: 4, output: 20 },
  "claude-sonnet-5-5": { input: 2, output: 10 },
  "claude-haiku-5-5": { input: 0.1, output: 0.5 },
};

/** Estimated cost in dollars, or null if a call used an Anthropic model with no known price. */
export function estimateCost(traces: Trace[]): number | null {
  let total = 0;
  for (const t of traces) {
    if (t.provider !== "anthropic") continue;
    const price = PRICE[t.model];
    if (!price) return null;
    total += (t.inputTokens * price.input + t.outputTokens * price.output) / 1_000_000;
  }
  return total;
}

export function formatTrace(t: Trace): string {
  const decision = t.decision ? ` decision=${t.decision}` : "";
  const fallback = t.fallback ? " fallback" : "";
  return `[trace] step=${t.step} ${t.provider}/${t.model} ${t.ms}ms in=${t.inputTokens} out=${t.outputTokens} ${t.outcome}${fallback}${decision}`;
}

const pad = (v: number | string, n: number) => String(v).padStart(n);

/** Sums tokens per step, for the end-of-decision and end-of-sim summaries. */
export function summarize(traces: Trace[]): string {
  const steps = new Map<Step, { calls: number; ms: number; input: number; output: number }>();
  for (const t of traces) {
    const s = steps.get(t.step) ?? { calls: 0, ms: 0, input: 0, output: 0 };
    s.calls++;
    s.ms += t.ms;
    s.input += t.inputTokens;
    s.output += t.outputTokens;
    steps.set(t.step, s);
  }
  const lines = [...steps].map(([step, s]) => `  ${step.padEnd(10)} ${pad(s.calls, 3)} calls ${pad(s.input, 8)} in ${pad(s.output, 7)} out ${pad(s.ms, 8)} ms`);
  const input = traces.reduce((n, t) => n + t.inputTokens, 0);
  const output = traces.reduce((n, t) => n + t.outputTokens, 0);
  const cost = estimateCost(traces);
  const money = cost === null ? "unknown price" : `$${cost.toFixed(4)}`;
  lines.push(`  ${"total".padEnd(10)} ${pad(traces.length, 3)} calls ${pad(input, 8)} in ${pad(output, 7)} out   ≈ ${money}`);
  return lines.join("\n");
}
