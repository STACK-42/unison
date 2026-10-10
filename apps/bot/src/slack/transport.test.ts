import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { DEFAULT_PORT, loadTransport } from "./transport.ts";

describe("transport", () => {
  it("defaults to Socket Mode for local development", () => {
    assert.deepEqual(loadTransport({ SLACK_APP_TOKEN: "xapp-1" }), { mode: "socket", appToken: "xapp-1" });
  });

  it("uses HTTP with the signing secret and port", () => {
    assert.deepEqual(loadTransport({ SLACK_TRANSPORT: "http", SLACK_SIGNING_SECRET: "s", PORT: "8080" }), { mode: "http", signingSecret: "s", port: 8080 });
    assert.equal((loadTransport({ SLACK_TRANSPORT: "HTTP", SLACK_SIGNING_SECRET: "s" }) as { port: number }).port, DEFAULT_PORT);
  });

  it("refuses a missing secret, a bad port or an unknown mode", () => {
    assert.throws(() => loadTransport({}), /SLACK_APP_TOKEN/);
    assert.throws(() => loadTransport({ SLACK_TRANSPORT: "http" }), /SLACK_SIGNING_SECRET/);
    assert.throws(() => loadTransport({ SLACK_TRANSPORT: "http", SLACK_SIGNING_SECRET: "s", PORT: "abc" }), /PORT/);
    assert.throws(() => loadTransport({ SLACK_TRANSPORT: "websocket" }), /socket" or "http/);
  });
});
