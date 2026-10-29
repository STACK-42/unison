import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { z } from "zod";
import { LLM } from "./index.ts";
import { fakeProvider } from "./providers/fake.ts";
import type { Provider } from "./types.ts";
import { costUsd, recordUsage, totalsByDecision, trackUsage, type UsageLine } from "./usage.ts";

const req = { system: "s", messages: [{ role: "user" as const, content: "Hi" }] };

// A paid model that always answers `text` with fixed token counts.
const sonnet = (text: string): Provider => ({
  name: "anthropic",
  model: "claude-sonnet-5-5",
  complete: async () => ({ text, provider: "anthropic", model: "claude-sonnet-5-5", usage: { inputTokens: 1000, outputTokens: 500 } }),
});

describe("usage", () => {
  it("prices Claude models per million tokens and free tiers at zero", () => {
    assert.equal(costUsd({ model: "claude-opus-5-5", usage: { inputTokens: 1_000_000, outputTokens: 1_000_000 } }), 24);
    assert.equal(costUsd({ model: "gemini-flash", usage: { inputTokens: 5000, outputTokens: 5000 } }), 0);
  });

  it("logs one line per step with the decision set after the call", async () => {
    const lines: UsageLine[] = [];
    const llm = new LLM([sonnet("hello")], () => {}, recordUsage);
    await trackUsage("brief", undefined, async (scope) => {
      await llm.text(req);
      await llm.text(req);
      scope.decision = "C1/123.4";
    }, (l) => lines.push(l));
    assert.deepEqual(lines, [{
      decision: "C1/123.4", step: "brief", calls: 2, inputTokens: 2000, outputTokens: 1000,
      costUsd: 0.014, models: ["anthropic/claude-sonnet-5-5"],
    }]);
  });

  it("bills replies that fail the schema, since they were paid for", async () => {
    const lines: UsageLine[] = [];
    const llm = new LLM([sonnet("not json"), fakeProvider()], () => {}, recordUsage);
    await trackUsage("synthesis", "C1/1", () => llm.object(z.object({ a: z.string() }), req), (l) => lines.push(l));
    assert.equal(lines[0].calls, 2);
    assert.equal(lines[0].costUsd, 0.007);
  });

  it("logs nothing when no LLM was called", async () => {
    const lines: UsageLine[] = [];
    await trackUsage("brief", "C1/1", async () => {}, (l) => lines.push(l));
    assert.equal(lines.length, 0);
  });

  it("adds up usage lines per decision from a log", () => {
    const log = [
      '[usage] {"decision":"C1/1","step":"brief","calls":1,"inputTokens":1,"outputTokens":1,"costUsd":0.01,"models":[]}',
      "[slack] something else",
      '2026-10-30T10:00:00Z [usage] {"decision":"C1/1","step":"interview","calls":3,"inputTokens":1,"outputTokens":1,"costUsd":0.02,"models":[]}',
      '[usage] {"decision":"C2/9","step":"brief","calls":1,"inputTokens":1,"outputTokens":1,"costUsd":0.5,"models":[]}',
    ].join("\n");
    const totals = totalsByDecision(log);
    assert.deepEqual(totals.get("C1/1"), { steps: 2, calls: 4, costUsd: 0.03 });
    assert.equal(totals.get("C2/9")?.costUsd, 0.5);
  });
});
