// How Slack reaches the app.
// socket (default, local development): the app opens a WebSocket to Slack, so no public URL is needed.
// http (production): Slack POSTs events and button clicks to /slack/events. The Marketplace requires this.

export type Transport =
  | { mode: "socket"; appToken: string }
  | { mode: "http"; signingSecret: string; port: number };

export const DEFAULT_PORT = 3000;

export function loadTransport(env: Record<string, string | undefined> = process.env): Transport {
  const mode = (env.SLACK_TRANSPORT ?? "socket").trim().toLowerCase();
  if (mode === "socket") {
    if (!env.SLACK_APP_TOKEN) throw new Error("Socket Mode needs SLACK_APP_TOKEN (xapp-…).");
    return { mode, appToken: env.SLACK_APP_TOKEN };
  }
  if (mode === "http") {
    if (!env.SLACK_SIGNING_SECRET) throw new Error("HTTP mode needs SLACK_SIGNING_SECRET (Basic Information → Signing Secret).");
    const port = env.PORT ? Number(env.PORT) : DEFAULT_PORT;
    if (!Number.isInteger(port) || port <= 0 || port > 65_535) throw new Error(`PORT must be a port number, got "${env.PORT}".`);
    return { mode, signingSecret: env.SLACK_SIGNING_SECRET, port };
  }
  throw new Error(`SLACK_TRANSPORT must be "socket" or "http", got "${env.SLACK_TRANSPORT}".`);
}
