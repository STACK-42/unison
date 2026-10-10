import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { DEDUPE_TTL_MS, RecentIds } from "./dedupe.ts";

describe("duplicate protection", () => {
  it("handles an event once and skips Slack's retries of it", () => {
    const ids = new RecentIds();
    assert.equal(ids.firstTime("Ev041"), true);
    assert.equal(ids.firstTime("Ev042"), true);
    assert.equal(ids.firstTime("Ev042"), false);
    assert.equal(ids.firstTime("Ev042"), false);
  });

  it("covers Slack's last retry (about 5 minutes) and forgets after the TTL", () => {
    let now = 0;
    const ids = new RecentIds(DEDUPE_TTL_MS, 100, () => now);
    assert.equal(ids.firstTime("Ev1"), true);
    now = 5 * 60_000 + 30_000;
    assert.equal(ids.firstTime("Ev1"), false);
    now = DEDUPE_TTL_MS + 1;
    assert.equal(ids.firstTime("Ev1"), true);
  });

  it("drops expired IDs so memory stays small", () => {
    let now = 0;
    const ids = new RecentIds(1_000, 100, () => now);
    for (let i = 0; i < 50; i++) ids.firstTime(`Ev${i}`);
    now = 2_000;
    ids.firstTime("EvNew");
    assert.equal(ids.size, 1);
  });

  it("never holds more than the cap, dropping the oldest first", () => {
    const ids = new RecentIds(DEDUPE_TTL_MS, 3, () => 0);
    for (const id of ["Ev1", "Ev2", "Ev3", "Ev4"]) ids.firstTime(id);
    assert.equal(ids.size, 3);
    assert.equal(ids.firstTime("Ev4"), false);
    assert.equal(ids.size, 3);
    assert.equal(ids.firstTime("Ev1"), true); // the oldest was dropped to make room
    assert.equal(ids.size, 3);
  });
});
