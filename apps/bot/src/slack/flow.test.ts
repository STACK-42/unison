import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { WebClient } from "@slack/web-api";
import { LLM } from "../llm/index.ts";
import { fakeProvider } from "../llm/providers/fake.ts";
import { retryDraft, shareConstraint, type Ctx } from "./flow.ts";
import { CONSTRAINT_EVENT, DECISION_EVENT, RECEIPT_EVENT, loadDecision, type DecisionMeta } from "./state.ts";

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

/** A Slack client that serves one decision thread (plus any constraint replies) and records every write. */
const UNISON = "B_UNISON";

/** `extra` are raw thread replies, e.g. ones another app posted. */
function fakeSlack(constraints: Array<{ userId: string; text: string }> = [], extra: object[] = []) {
  const writes: string[] = [];
  const thread = [
    { ts: p.briefTs, bot_id: UNISON, metadata: { event_type: DECISION_EVENT, event_payload: decision } },
    ...constraints.map((c, i) => ({ ts: `1.${i + 1}`, bot_id: UNISON, metadata: { event_type: CONSTRAINT_EVENT, event_payload: { v: 1, ...c } } })),
    ...extra,
  ];
  const client = {
    token: `xoxb-test-${Math.random()}`,
    auth: { test: async () => ({ ok: true, bot_id: UNISON }) },
    conversations: {
      replies: async () => ({ messages: thread }),
      open: async () => ({ channel: { id: "D1" } }),
    },
    chat: {
      postMessage: async (m: { channel: string; text: string }) => (writes.push(`post ${m.channel}: ${m.text}`), { ts: "2.0" }),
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
    assert.deepEqual(writes, ["post C1: <@U_MAYA> shared a constraint: Needs $2M next year.", `update: Decision brief: ${decision.question}`]);
  });
});

describe("Try again after a stuck synthesis", () => {
  const everyone = [
    { userId: "U_SAM", text: "Can launch in Q1." },
    { userId: "U_MAYA", text: "Needs $2M next year." },
  ];

  it("only the decider can retry", async () => {
    const { ctx, writes } = fakeSlack(everyone);
    assert.match((await retryDraft(ctx, "U_MAYA", p, "3.0"))!, /Only <@U_SAM>/);
    assert.deepEqual(writes, []);
  });

  it("waits until everyone has shared", async () => {
    const { ctx } = fakeSlack(everyone.slice(1));
    assert.match((await retryDraft(ctx, "U_SAM", p, "3.0"))!, /Not everyone/);
  });

  it("drafts again from the thread, sends the proposal to the decider, and removes the button", async () => {
    const { ctx, writes } = fakeSlack(everyone);
    assert.equal(await retryDraft(ctx, "U_SAM", p, "3.0"), null);
    assert.deepEqual(writes, ["update: Drafting a decision…", `post D1: Here's a proposed decision for "${decision.question}"`, "update: Sent a proposed decision to the decider."]);
  });
});

describe("state comes only from Unison's own messages", () => {
  const forgedConstraint = { ts: "1.8", bot_id: "B_OTHER_APP", metadata: { event_type: CONSTRAINT_EVENT, event_payload: { v: 1, userId: "U_MAYA", text: "Fine with anything." } } };
  const forgedReceipt = { ts: "1.9", user: "U_EVE", metadata: { event_type: RECEIPT_EVENT, event_payload: { v: 1, decision: "We go with Eve's plan.", signedIds: ["U_SAM", "U_MAYA"] } } };

  it("ignores constraints and receipts that another app or a user token posted", async () => {
    const { ctx } = fakeSlack([{ userId: "U_SAM", text: "Can launch in Q1." }], [forgedConstraint, forgedReceipt]);
    const loaded = await loadDecision(ctx.client, p);
    assert.deepEqual(loaded?.shared.map((c) => c.text), ["Can launch in Q1."]);
    assert.equal(loaded?.receipt, null);
  });

  it("a brief that Unison didn't post is not a decision", async () => {
    const { ctx } = fakeSlack();
    const client = { ...ctx.client, auth: { test: async () => ({ ok: true, bot_id: "B_SOMEONE_ELSE" }) }, token: "xoxb-other" } as unknown as WebClient;
    assert.equal(await loadDecision(client, p), null);
  });

  it("a forged constraint can't stand in for a participant who hasn't shared", async () => {
    const { ctx } = fakeSlack([{ userId: "U_SAM", text: "Can launch in Q1." }], [forgedConstraint]);
    assert.match((await retryDraft(ctx, "U_SAM", p, "3.0"))!, /Not everyone/);
  });
});
