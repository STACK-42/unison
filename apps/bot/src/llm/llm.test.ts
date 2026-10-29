import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { z } from "zod";
import { loadLlmConfig } from "./config.ts";
import { LLM, createLLM } from "./index.ts";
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

  it("never puts a rejected reply's text in warnings or errors", async () => {
    const secret = "I'll quit if we pick Option B";
    const warnings: string[] = [];
    const schema = z.object({ constraint: z.string() });
    const llm = new LLM(
      [fakeProvider(() => secret), fakeProvider(() => JSON.stringify({ constraint: 7, note: secret })), fakeProvider(() => secret)],
      (m) => warnings.push(m),
    );
    const err = await llm.object(schema, req).catch((e: Error) => e);
    assert.ok(err instanceof Error);
    for (const text of [...warnings, err.message]) assert.ok(!text.includes("quit"), text);
    assert.match(warnings[0], /not valid JSON/);
    assert.match(warnings[1], /schema at constraint \(invalid_type\)/);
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
