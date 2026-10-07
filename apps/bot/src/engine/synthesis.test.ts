import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { LLM } from "../llm/index.ts";
import { fakeProvider } from "../llm/providers/fake.ts";
import type { CompletionRequest } from "../llm/index.ts";
import { synthesize, MAX_NOTES_CHARS } from "./synthesis.ts";
import type { Brief } from "./types.ts";

const brief: Brief = {
  question: "Which go-to-market approach do we commit to for 2027?",
  options: ["Outbound sales to mid-market", "Product-led self-serve"],
  deciderName: "Sam",
};

const constraints = [
  {
    personId: "U_AHMED",
    name: "Ahmed",
    text: "Needs two engineers from January to ship self-serve onboarding in one quarter, and can accept enterprise features taking two quarters.",
  },
  {
    personId: "U_MAYA",
    name: "Maya",
    text: "Needs two million dollars in new revenue next year, and your team must work the biggest accounts if using a product-led approach.",
  },
];

describe("synthesis", () => {
  it("generates candidates and scores them by constraint satisfaction", async () => {
    let callCount = 0;
    const llm = new LLM(
      [
        fakeProvider((req: CompletionRequest) => {
          callCount++;
          if (callCount === 1) {
            return JSON.stringify({
              candidates: [
                {
                  decision: "Ship product-led first. Maya's team focuses on mid-market accounts. Self-serve onboarding ships in Q2.",
                  satisfies: [false, true],
                },
                {
                  decision: "Commit to self-serve onboarding in Q1 with two engineers. Mid-market sales to follow in Q2.",
                  satisfies: [true, false],
                },
                {
                  decision: "Hybrid: launch product-led with self-serve onboarding (Q1). Maya's team covers the biggest accounts for $2M target.",
                  satisfies: [true, true],
                },
              ],
            });
          }
          return JSON.stringify({ notes: "This satisfies both constraints." });
        }),
      ],
      () => {},
    );

    const candidates = await synthesize(llm, brief, constraints);
    assert.equal(candidates.length, 1); // Returns top one only
    assert.match(candidates[0].decision, /product-led/i);
    assert.equal(candidates[0].score, 2); // Satisfies both
    assert.ok(candidates[0].notes.length <= MAX_NOTES_CHARS);
  });

  it("clips notes to the max length", async () => {
    let callCount = 0;
    const llm = new LLM(
      [
        fakeProvider((req: CompletionRequest) => {
          callCount++;
          if (callCount === 1) {
            return JSON.stringify({
              candidates: [{ decision: "Test.", satisfies: [true, false] }],
            });
          }
          return JSON.stringify({ notes: "x".repeat(500) });
        }),
      ],
      () => {},
    );

    const candidates = await synthesize(llm, brief, constraints);
    assert.ok(candidates[0].notes.length <= MAX_NOTES_CHARS);
    assert.match(candidates[0].notes, /…$/);
  });

  it("handles all constraints unmet", async () => {
    const llm = new LLM(
      [
        fakeProvider((req: CompletionRequest) => {
          return JSON.stringify({
            candidates: [{ decision: "Defer all decisions to 2028.", satisfies: [false, false] }],
          });
        }),
      ],
      () => {},
    );

    const candidates = await synthesize(llm, brief, constraints);
    assert.match(candidates[0].notes, /2 constraints? unmet/);
  });
});
