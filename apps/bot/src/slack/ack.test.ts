// Spike 4 from learn/02: in HTTP mode, a slow handler must not make Slack retry, and a retry must not
// run the handler twice. Runs a real Bolt HTTP server on localhost with signed requests; no Slack API calls.
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import type { AddressInfo } from "node:net";
import { describe, it } from "node:test";
import { App, HTTPReceiver, LogLevel } from "@slack/bolt";
import { skipRepeatedEvents } from "./dedupe.ts";

const SECRET = "test-signing-secret";
const SLACK_TIMEOUT_MS = 3000; // Slack retries when it gets no 200 within 3 seconds.
const SLOW_MS = 3500; // stands in for an LLM call

function signed(body: string, retry?: number): RequestInit {
  const ts = Math.floor(Date.now() / 1000).toString();
  const sig = "v0=" + createHmac("sha256", SECRET).update(`v0:${ts}:${body}`).digest("hex");
  return {
    method: "POST",
    body,
    headers: {
      "content-type": "application/json",
      "x-slack-request-timestamp": ts,
      "x-slack-signature": sig,
      ...(retry && { "x-slack-retry-num": String(retry), "x-slack-retry-reason": "http_timeout" }),
    },
  };
}

describe("HTTP acknowledgement", () => {
  it("answers Slack before slow work finishes, and runs a retried event once", async () => {
    const receiver = new HTTPReceiver({ signingSecret: SECRET });
    const app = new App({
      receiver,
      // Stands in for the install lookup, so Bolt never calls Slack.
      authorize: async () => ({ botToken: "xoxb-test", botUserId: "B1", botId: "B1" }),
      logLevel: LogLevel.ERROR,
    });
    app.use(skipRepeatedEvents(undefined, () => {}));

    let runs = 0;
    let finished!: () => void;
    const done = new Promise<void>((r) => (finished = r));
    app.event("app_mention", async () => {
      runs += 1;
      await new Promise((r) => setTimeout(r, SLOW_MS));
      finished();
    });

    const server = (await app.start(0)) as import("node:http").Server;
    try {
      const url = `http://127.0.0.1:${(server.address() as AddressInfo).port}/slack/events`;
      const body = JSON.stringify({
        type: "event_callback",
        team_id: "T1",
        api_app_id: "A1",
        event_id: "Ev123",
        event_time: 1,
        event: { type: "app_mention", user: "U1", text: "<@B1> hi", ts: "1.0", channel: "C1", event_ts: "1.0" },
      });

      const started = Date.now();
      const first = await fetch(url, signed(body));
      const ackMs = Date.now() - started;
      assert.equal(first.status, 200);
      assert.ok(ackMs < SLACK_TIMEOUT_MS, `acknowledged after ${ackMs} ms`);

      const retry = await fetch(url, signed(body, 1));
      assert.equal(retry.status, 200);

      await done;
      await new Promise((r) => setTimeout(r, 100));
      assert.equal(runs, 1);
    } finally {
      await app.stop();
    }
  });
});
