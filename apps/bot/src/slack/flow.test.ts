import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { WebClient } from "@slack/web-api";
import { LLM } from "../llm/index.ts";
import { fakeProvider } from "../llm/providers/fake.ts";
import { shareConstraint, type Ctx } from "./flow.ts";
import { DECISION_EVENT, type DecisionMeta } from "./state.ts";

const decision: DecisionMeta = {
  v: 1,
  question: "Which pricing model do we launch with?",
  options: [],
  deciderId: "U_SAM",
  initiatorId: "U_SAM",
  participantIds: ["U_SAM", "U_MAYA"],
  started: true,
};
const p = { channel: "C1", briefTs: "1.0" };

/** A Slack client that serves one decision thread and records every write. */
function fakeSlack() {
  const writes: string[] = [];
  const client = {
    conversations: {
      replies: async () => ({ messages: [{ ts: p.briefTs, metadata: { event_type: DECISION_EVENT, event_payload: decision } }] }),
      open: async () => ({ channel: { id: "D1" } }),
    },
    chat: {
      postMessage: async (m: { text: string }) => (writes.push(`post: ${m.text}`), { ts: "2.0" }),
      update: async (m: { text: string }) => (writes.push(`update: ${m.text}`), {}),
    },
  } as unknown as WebClient;
  const ctx: Ctx = { client, llm: new LLM([fakeProvider()], () => {}), nameOf: async (id) => id };
  return { ctx, writes };
}

describe("sharing a constraint", () => {
  it("someone outside the decision changes nothing", async () => {
    const { ctx, writes } = fakeSlack();
    assert.equal(await shareConstraint(ctx, "U_EVE", p, "Must launch in Q1."), false);
    assert.deepEqual(writes, []);
  });

  it("a participant's constraint is logged in the thread and the brief is updated", async () => {
    const { ctx, writes } = fakeSlack();
    assert.equal(await shareConstraint(ctx, "U_MAYA", p, "Needs $2M next year."), true);
    assert.deepEqual(writes, ["post: <@U_MAYA> shared a constraint: Needs $2M next year.", `update: Decision brief: ${decision.question}`]);
  });
});
