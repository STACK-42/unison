import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { z } from "zod";
import { loadLlmConfig } from "./config.ts";
import { LLM, createLLM, estimateCost, summarize, type Trace } from "./index.ts";
import { fakeProvider } from "./providers/fake.ts";
import type { Provider } from "./types.ts";

const req = { system: "You are a facilitator.", messages: [{ role: "user" as const, content: "Hi" }] };

const failing = (name: Provider["name"], message = "boom"): Provider => ({
  name,
  model: "test",
  complete: async () => {
    throw new Error(message);
  },
});

describe("testing guard", () => {
  it("refuses Anthropic as a provider when APP_ENV=testing", () => {
    assert.throws(() => loadLlmConfig({ APP_ENV: "testing", LLM_PROVIDERS: "gemini,anthropic", ANTHROPIC_API_KEY: "k" }), /never call Anthropic/);
  });

  it("refuses an Anthropic model name under another provider when APP_ENV=testing", () => {
    assert.throws(() => loadLlmConfig({ APP_ENV: "testing", GEMINI_API_KEY: "k", GEMINI_MODEL: "claude-opus-5-5" }), /Anthropic model/);
  });

  it("defaults to testing, so a missing APP_ENV can never reach Anthropic", () => {
    const config = loadLlmConfig({ ANTHROPIC_API_KEY: "k", GEMINI_API_KEY: "g" });
    assert.equal(config.appEnv, "testing");
    assert.deepEqual(config.chain.map((p) => p.name), ["gemini", "fake"]);
  });

  it("skips providers without keys and keeps fake", () => {
    const config = loadLlmConfig({ APP_ENV: "testing" });
    assert.deepEqual(config.chain.map((p) => p.name), ["fake"]);
    assert.deepEqual(config.skipped, ["gemini", "groq"]);
  });

  it("refuses free-tier and fake providers in production", () => {
    assert.throws(() => loadLlmConfig({ APP_ENV: "production", LLM_PROVIDERS: "gemini", GEMINI_API_KEY: "k" }), /not allowed/);
    assert.throws(() => loadLlmConfig({ APP_ENV: "production", LLM_PROVIDERS: "fake" }), /not allowed/);
  });

  it("production falls back to a second Claude model, never to another provider", () => {
    const chain = loadLlmConfig({ APP_ENV: "production", ANTHROPIC_API_KEY: "k" }).chain;
    assert.deepEqual(chain.map((p) => `${p.name}/${p.model}`), ["anthropic/claude-opus-5-5", "anthropic/claude-sonnet-5-5"]);
    const custom = loadLlmConfig({ APP_ENV: "production", ANTHROPIC_API_KEY: "k", ANTHROPIC_FALLBACK_MODEL: "claude-haiku-5-5" }).chain;
    assert.equal(custom[1]!.model, "claude-haiku-5-5");
    assert.equal(loadLlmConfig({ APP_ENV: "production", ANTHROPIC_API_KEY: "k", ANTHROPIC_FALLBACK_MODEL: "none" }).chain.length, 1);
    assert.equal(loadLlmConfig({ APP_ENV: "production", ANTHROPIC_API_KEY: "k", ANTHROPIC_MODEL: "claude-sonnet-5-5" }).chain.length, 1);
  });

  it("a wrong first model still answers through the second", async () => {
    const config = loadLlmConfig({ APP_ENV: "production", ANTHROPIC_API_KEY: "k", ANTHROPIC_MODEL: "claude-does-not-exist" });
    assert.equal(config.chain[1]!.model, "claude-sonnet-5-5");
    // Same chain shape, with providers that fail or answer by model name instead of calling Anthropic.
    const byModel = (model: string): Provider => ({
      name: "anthropic",
      model,
      complete: async () => {
        if (model === "claude-does-not-exist") throw Object.assign(new Error("404 model not found"), { status: 404 });
        return { text: "answered", provider: "anthropic", model, usage: { inputTokens: 1, outputTokens: 1 } };
      },
    });
    const out = await new LLM(config.chain.map((p) => byModel(p.model)), () => {}).text(req);
    assert.equal(out.model, "claude-sonnet-5-5");
  });

  it("requires the Anthropic key in production", () => {
    assert.throws(() => loadLlmConfig({ APP_ENV: "production" }), /ANTHROPIC_API_KEY is required/);
  });

  it("rejects unknown environments and providers", () => {
    assert.throws(() => loadLlmConfig({ APP_ENV: "prod" }), /APP_ENV must be/);
    assert.throws(() => loadLlmConfig({ LLM_PROVIDERS: "grok" }), /Unknown LLM provider/);
  });
});

describe("fallback", () => {
  it("falls through to the next provider and warns", async () => {
    const warnings: string[] = [];
    const llm = new LLM([failing("gemini", "HTTP 429"), fakeProvider(() => "hello")], (m) => warnings.push(m));
    const out = await llm.text(req);
    assert.equal(out.text, "hello");
    assert.equal(out.provider, "fake");
    assert.match(warnings[0], /gemini failed \(HTTP 429\); falling back to fake/);
  });

  it("falls back when a provider returns JSON that does not match the schema", async () => {
    const schema = z.object({ constraint: z.string(), owner: z.string() });
    const llm = new LLM([fakeProvider(() => '{"nope":1}'), fakeProvider()], () => {});
    const { value } = await llm.object(schema, req);
    assert.deepEqual(value, { constraint: "fake", owner: "fake" });
  });

  it("reports every failure when all providers fail", async () => {
    const llm = new LLM([failing("gemini", "down"), failing("groq", "also down")], () => {});
    await assert.rejects(llm.text(req), /gemini: down[\s\S]*groq: also down/);
  });
});

describe("createLLM", () => {
  it("builds a chain from config with no network calls", async () => {
    const llm = createLLM(loadLlmConfig({ APP_ENV: "testing", LLM_PROVIDERS: "fake" }), () => {});
    const out = await llm.text(req);
    assert.equal(out.provider, "fake");
    assert.match(out.text, /fake reply to: Hi/);
  });
});

describe("traces", () => {
  const tokens = (text: string): Provider => ({
    name: "anthropic",
    model: "claude-opus-5-5",
    complete: async () => ({ text, provider: "anthropic", model: "claude-opus-5-5", usage: { inputTokens: 1000, outputTokens: 200 } }),
  });

  it("records one line per call with step, tokens and outcome, and no text", async () => {
    const traces: Trace[] = [];
    const schema = z.object({ ok: z.boolean() });
    const llm = new LLM([tokens("not json"), tokens('{"ok":true}')], () => {}, [(t) => traces.push(t)]);
    await llm.object(schema, { ...req, step: "judge" });

    assert.equal(traces.length, 2);
    assert.deepEqual(
      traces.map((t) => [t.step, t.outcome, t.fallback, t.inputTokens, t.outputTokens]),
      [
        ["judge", "schema", false, 1000, 200],
        ["judge", "ok", true, 1000, 200],
      ],
    );
    const keys = new Set(traces.flatMap((t) => Object.keys(t)));
    assert.deepEqual([...keys].sort(), ["fallback", "inputTokens", "model", "ms", "outcome", "outputTokens", "provider", "step"]);
    assert.doesNotMatch(JSON.stringify(traces), /facilitator|not json/);
  });

  it("child() tags traces with the decision and adds a sink", async () => {
    const all: Trace[] = [];
    const mine: Trace[] = [];
    const llm = new LLM([fakeProvider()], () => {}, [(t) => all.push(t)]).child({ decision: "1.0", sink: (t) => mine.push(t) });
    await llm.text(req);
    assert.equal(all[0]!.decision, "1.0");
    assert.equal(mine.length, 1);
  });

  it("an HTTP failure is a category, not the error text", async () => {
    const traces: Trace[] = [];
    const llm = new LLM([failing("gemini", "gemini HTTP 429: secret prompt echo"), fakeProvider()], () => {}, [(t) => traces.push(t)]);
    await llm.text(req);
    assert.equal(traces[0]!.outcome, "http");
    assert.doesNotMatch(JSON.stringify(traces), /secret/);
  });

  it("estimates cost from Anthropic prices and counts free tiers as zero", () => {
    const t = (provider: Trace["provider"], model: string): Trace => ({ step: "judge", provider, model, ms: 1, inputTokens: 1_000_000, outputTokens: 100_000, outcome: "ok", fallback: false });
    assert.equal(estimateCost([t("anthropic", "claude-opus-5-5")]), 6); // $4 + $2
    assert.equal(estimateCost([t("gemini", "gemini-3.5-flash-lite")]), 0);
    assert.equal(estimateCost([t("anthropic", "claude-unknown")]), null);
    assert.match(summarize([t("anthropic", "claude-opus-5-5")]), /judge +1 calls +1000000 in[\s\S]*total[\s\S]*≈ \$6\.0000/);
  });
});

describe("per-step models", () => {
  it("reads <PROVIDER>_MODEL_<STEP> and leaves other steps on the main model", () => {
    const config = loadLlmConfig({ APP_ENV: "production", ANTHROPIC_API_KEY: "k", ANTHROPIC_MODEL_INTERVIEW: "claude-haiku-5-5" });
    assert.equal(config.chain[0]!.model, "claude-opus-5-5");
    assert.deepEqual(config.chain[0]!.stepModels, { interview: "claude-haiku-5-5" });
  });

  it("testing refuses an Anthropic model set for one step", () => {
    assert.throws(() => loadLlmConfig({ APP_ENV: "testing", GEMINI_API_KEY: "k", GEMINI_MODEL_JUDGE: "claude-opus-5-5" }), /looks like an Anthropic model/);
  });

  it("sends a step to its own model, and traces the model that answered", async () => {
    const traces: Trace[] = [];
    const llm = createLLM(loadLlmConfig({ APP_ENV: "testing", LLM_PROVIDERS: "fake", FAKE_MODEL_JUDGE: "fake-small" }), () => {}, [(t) => traces.push(t)]);
    await llm.text({ ...req, step: "judge" });
    await llm.text({ ...req, step: "interview" });
    assert.deepEqual(traces.map((t) => [t.step, t.model]), [["judge", "fake-small"], ["interview", "fake-scripted"]]);
  });
});
