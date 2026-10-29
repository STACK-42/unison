import { AsyncLocalStorage } from "node:async_hooks";
import type { Completion } from "./types.ts";

// USD per million tokens [input, output], Anthropic list prices as of Oct 6, 2026.
// Gemini, Groq and fake run on free tiers in testing, so they cost 0.
export const PRICES: Record<string, readonly [number, number]> = {
  "claude-opus-5-5": [4, 20],
  "claude-sonnet-5-5": [2, 10],
  "claude-haiku-5-5": [0.1, 0.5],
};

export function costUsd(c: Pick<Completion, "model" | "usage">): number {
  const [input, output] = PRICES[c.model] ?? [0, 0];
  return (c.usage.inputTokens * input + c.usage.outputTokens * output) / 1_000_000;
}

/** One line per step of a decision. IDs and numbers only: never message text. */
export interface UsageLine {
  decision: string;
  step: string;
  calls: number;
  inputTokens: number;
  outputTokens: number;
  costUsd: number;
  models: string[];
}

interface Scope {
  step: string;
  decision?: string;
  calls: Completion[];
}

const scopes = new AsyncLocalStorage<Scope>();

/** Pass to createLLM so every reply (kept or rejected) is billed to the current scope. */
export function recordUsage(c: Completion): void {
  scopes.getStore()?.calls.push(c);
}

/**
 * Runs `fn` and logs what its LLM calls cost. `fn` may set `scope.decision` once it knows it
 * (the brief's ID only exists after the brief is posted). Nothing is logged if no LLM was called.
 */
export async function trackUsage<T>(
  step: string,
  decision: string | undefined,
  fn: (scope: { decision?: string }) => Promise<T>,
  log: (line: UsageLine) => void = (line) => console.info(`[usage] ${JSON.stringify(line)}`),
): Promise<T> {
  const scope: Scope = { step, decision, calls: [] };
  try {
    return await scopes.run(scope, () => fn(scope));
  } finally {
    if (scope.calls.length) log(summarize(scope));
  }
}

function summarize({ step, decision, calls }: Scope): UsageLine {
  const sum = (f: (c: Completion) => number) => calls.reduce((n, c) => n + f(c), 0);
  return {
    decision: decision ?? "unknown",
    step,
    calls: calls.length,
    inputTokens: sum((c) => c.usage.inputTokens),
    outputTokens: sum((c) => c.usage.outputTokens),
    costUsd: Number(sum(costUsd).toFixed(6)),
    models: [...new Set(calls.map((c) => `${c.provider}/${c.model}`))],
  };
}

/** Adds up `[usage]` log lines per decision. Lines that aren't usage lines are ignored. */
export function totalsByDecision(logText: string): Map<string, { steps: number; calls: number; costUsd: number }> {
  const totals = new Map<string, { steps: number; calls: number; costUsd: number }>();
  for (const raw of logText.split("\n")) {
    const at = raw.indexOf("[usage] ");
    if (at === -1) continue;
    let line: UsageLine;
    try {
      line = JSON.parse(raw.slice(at + 8));
    } catch {
      continue;
    }
    const t = totals.get(line.decision) ?? { steps: 0, calls: 0, costUsd: 0 };
    t.steps += 1;
    t.calls += line.calls;
    t.costUsd += line.costUsd;
    totals.set(line.decision, t);
  }
  return totals;
}
