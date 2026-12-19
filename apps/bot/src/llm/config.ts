import type { Step } from "./trace.ts";
import type { ProviderName } from "./types.ts";

export type AppEnv = "testing" | "production";

export interface ProviderConfig {
  name: ProviderName;
  model: string;
  apiKey: string;
  /** Per-step overrides, e.g. a smaller model for interview turns. Unset steps use `model`. */
  stepModels: Partial<Record<Step, string>>;
}

/** Steps whose model can be set on its own, as <PROVIDER>_MODEL_<STEP> (ANTHROPIC_MODEL_INTERVIEW=...). */
export const STEPS: readonly Step[] = ["brief", "interview", "candidates", "judge", "notes"];

export interface LlmConfig {
  appEnv: AppEnv;
  chain: ProviderConfig[];
  /** Providers dropped from the chain because their API key is missing. */
  skipped: ProviderName[];
}

type Env = Record<string, string | undefined>;

const ALL: readonly ProviderName[] = ["anthropic", "gemini", "groq", "fake"];

const DEFAULT_CHAIN: Record<AppEnv, ProviderName[]> = {
  testing: ["gemini", "groq", "fake"],
  production: ["anthropic"],
};

const DEFAULT_MODEL: Record<ProviderName, string> = {
  anthropic: "claude-opus-5-5",
  gemini: "gemini-3.5-flash-lite",
  groq: "openai/gpt-oss-120b",
  fake: "fake-scripted",
};

/**
 * Production's second chance: the same provider with another Claude model, so one model's outage doesn't stop the bot.
 * Override with ANTHROPIC_FALLBACK_MODEL, or set it to "none" to turn it off.
 */
const DEFAULT_ANTHROPIC_FALLBACK = "claude-sonnet-5-5";

const KEY_VAR: Record<ProviderName, string | null> = {
  anthropic: "ANTHROPIC_API_KEY",
  gemini: "GEMINI_API_KEY",
  groq: "GROQ_API_KEY",
  fake: null,
};

// Free tiers (Gemini, Groq) may use prompts for training, and fake replies are nonsense,
// so neither may ever see real Slack data. Production is Anthropic-only until we decide otherwise.
const ALLOWED: Record<AppEnv, ReadonlySet<ProviderName>> = {
  testing: new Set(["gemini", "groq", "fake"]),
  production: new Set(["anthropic"]),
};

const looksAnthropic = (model: string) => /claude|anthropic/i.test(model);

export function loadLlmConfig(env: Env = process.env): LlmConfig {
  const appEnv = env.APP_ENV ?? "testing";
  if (appEnv !== "testing" && appEnv !== "production") {
    throw new Error(`APP_ENV must be "testing" or "production", got "${appEnv}".`);
  }

  const names = env.LLM_PROVIDERS
    ? env.LLM_PROVIDERS.split(",").map((s) => s.trim()).filter(Boolean)
    : DEFAULT_CHAIN[appEnv];

  const chain: ProviderConfig[] = [];
  const skipped: ProviderName[] = [];
  for (const raw of names) {
    if (!ALL.includes(raw as ProviderName)) {
      throw new Error(`Unknown LLM provider "${raw}". Use one of: ${ALL.join(", ")}.`);
    }
    const name = raw as ProviderName;
    if (!ALLOWED[appEnv].has(name)) {
      throw new Error(
        appEnv === "testing"
          ? `Provider "${name}" is not allowed when APP_ENV=testing. Testing must never call Anthropic.`
          : `Provider "${name}" is not allowed when APP_ENV=production. Production may only use: ${[...ALLOWED.production].join(", ")}.`,
      );
    }
    const model = env[`${name.toUpperCase()}_MODEL`] ?? DEFAULT_MODEL[name];
    const stepModels: Partial<Record<Step, string>> = {};
    for (const step of STEPS) {
      const m = env[`${name.toUpperCase()}_MODEL_${step.toUpperCase()}`];
      if (m) stepModels[step] = m;
    }
    for (const m of [model, ...Object.values(stepModels)]) {
      if (appEnv === "testing" && looksAnthropic(m)) {
        throw new Error(`Model "${m}" looks like an Anthropic model, which is not allowed when APP_ENV=testing.`);
      }
    }
    const keyVar = KEY_VAR[name];
    const apiKey = keyVar ? env[keyVar] ?? "" : "";
    if (keyVar && !apiKey) {
      if (appEnv === "production") throw new Error(`${keyVar} is required when APP_ENV=production.`);
      skipped.push(name);
      continue;
    }
    chain.push({ name, model, apiKey, stepModels });
    if (name === "anthropic") {
      const fallback = env.ANTHROPIC_FALLBACK_MODEL ?? DEFAULT_ANTHROPIC_FALLBACK;
      if (fallback !== "none" && fallback !== model) chain.push({ name, model: fallback, apiKey, stepModels: {} });
    }
  }

  if (chain.length === 0) {
    throw new Error(`No usable LLM provider. Set an API key for one of: ${names.join(", ")}, or add "fake".`);
  }
  return { appEnv, chain, skipped };
}
