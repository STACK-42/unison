import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { metadata, metadataBytes, signersOf, DECISION_EVENT, CONSTRAINT_EVENT, RECEIPT_EVENT, type DecisionMeta } from "./state.ts";
import { briefBlocks, isComplete, receiptBlocks } from "./views.ts";

const decision: DecisionMeta = {
  v: 1,
  question: "Which go-to-market approach do we commit to for 2027?",
  options: ["Outbound sales", "Product-led"],
  deciderId: "U_SAM",
  initiatorId: "U_SAM",
  participantIds: ["U_SAM", "U_MAYA"],
  started: false,
};

describe("metadata size (matches what Slack accepted and dropped in the Oct 7 test)", () => {
  const md = (filler: string) => ({ event_type: "unison_decision", event_payload: { v: 1, filler } });

  it("counts non-ASCII characters as 6 bytes each", () => {
    assert.equal(metadataBytes("م"), 8); // quotes + \uXXXX
    assert.equal(metadataBytes("a"), 3);
  });

  it("accepts what Slack kept and rejects what Slack dropped", () => {
    assert.doesNotThrow(() => metadata(CONSTRAINT_EVENT, { v: 1, userId: "U", text: "م".repeat(600) }));
    assert.throws(() => metadata(CONSTRAINT_EVENT, { v: 1, userId: "U", text: "م".repeat(1200) }), /drops anything over/);
    assert.ok(metadataBytes(md("a".repeat(3800))) < 3900);
    assert.ok(metadataBytes(md("a".repeat(4200))) > 4000);
  });

  it("a full 8-person decision brief fits", () => {
    const big = { ...decision, question: "q".repeat(250), options: ["o".repeat(80), "o".repeat(80), "o".repeat(80), "o".repeat(80)], participantIds: Array(8).fill("U0C83QDM74G") };
    assert.doesNotThrow(() => metadata(DECISION_EVENT, big));
  });
});

describe("brief rendering", () => {
  const text = (blocks: ReturnType<typeof briefBlocks>) => JSON.stringify(blocks);

  it("shows the Start button only before the chats start", () => {
    assert.match(text(briefBlocks(decision, [])), /start_chats/);
    assert.doesNotMatch(text(briefBlocks({ ...decision, started: true }, [])), /start_chats/);
  });

  it("tracks who has shared and when everyone is done", () => {
    const started = { ...decision, started: true };
    const one = [{ v: 1 as const, userId: "U_MAYA", text: "Needs $2M." }];
    assert.match(text(briefBlocks(started, one)), /<@U_MAYA> ✓ shared/);
    assert.match(text(briefBlocks(started, one)), /1 of 2 have shared/);
    assert.equal(isComplete(started, one), false);
    assert.equal(isComplete(started, [...one, { v: 1, userId: "U_SAM", text: "Can ship in Q1." }]), true);
  });
});

describe("receipt and sign-offs", () => {
  const p = { channel: "C1", briefTs: "1.0" };
  const started = { ...decision, started: true };
  const text = (b: unknown) => JSON.stringify(b);

  it("the decider approves, everyone else signs", () => {
    assert.deepEqual(signersOf(started), ["U_MAYA"]);
  });

  it("shows the button and who is waiting until everyone has signed", () => {
    const waiting = text(receiptBlocks(p, started, [], { v: 1, decision: "Go hybrid.", signedIds: [] }));
    assert.match(waiting, /sign_off/);
    assert.match(waiting, /<@U_MAYA> · waiting/);
    assert.match(waiting, /\\"channel\\":\\"C1\\"/);
    const done = text(receiptBlocks(p, started, [], { v: 1, decision: "Go hybrid.", signedIds: ["U_MAYA"] }));
    assert.doesNotMatch(done, /sign_off/);
    assert.match(done, /<@U_MAYA> ✓/);
    assert.match(done, /Final/);
  });

  it("a long Arabic decision with 8 signatures still fits in metadata", () => {
    assert.doesNotThrow(() => metadata(RECEIPT_EVENT, { v: 1, decision: "م".repeat(500), signedIds: Array(8).fill("U0C83QDM74G") }));
  });
});
