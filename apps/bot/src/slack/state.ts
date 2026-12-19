// All decision state lives in Slack (zero-copy). Measured limit: message metadata is dropped above ~4,000 bytes,
// and each non-ASCII character counts as 6 bytes. So the brief holds the small fixed part, and every approved
// constraint is its own reply in the brief's thread: an append-only log that never overflows or races.
import type { WebClient } from "@slack/web-api";
import type { Turn } from "../engine/index.ts";

export const DECISION_EVENT = "unison_decision";
export const CONSTRAINT_EVENT = "unison_constraint";
export const INTERVIEW_EVENT = "unison_interview";
export const RECEIPT_EVENT = "unison_receipt";
const METADATA_BUDGET = 3900;

export interface DecisionMeta {
  v: 1;
  question: string;
  options: string[];
  deciderId: string;
  initiatorId: string;
  participantIds: string[];
  started: boolean;
}

export interface ConstraintMeta {
  v: 1;
  userId: string;
  text: string;
}

export interface ReceiptMeta {
  v: 1;
  decision: string;
  signedIds: string[];
  /** Copies in decision-log channels, kept in step as people sign. */
  log?: Array<{ channel: string; ts: string }>;
}

/** At most this many log channels get a copy of each Receipt. */
export const MAX_LOG_CHANNELS = 3;

/**
 * The decision log is on in a channel when Unison is a member of it and its name says so:
 * #decisions, or any name with both "decision" and "log" (#decision-log, #logs-decisions).
 * Invite @Unison to turn it on, remove it to turn it off. Nothing is stored.
 */
export function isLogChannelName(name: string | undefined): boolean {
  if (!name) return false;
  return name === "decisions" || (name.includes("decision") && name.includes("log"));
}

/** Only people listed in the decision may share a constraint or be interviewed. Checked where data is written, not just in the UI. */
export const isParticipant = (d: DecisionMeta, userId: string) => d.participantIds.includes(userId);

/** People who confirm "I can live with this": every participant except the decider, who approved it. */
export const signersOf = (d: DecisionMeta) => d.participantIds.filter((id) => id !== d.deciderId);

/** Where a decision lives: the brief message in its channel. */
export interface Pointer {
  channel: string;
  briefTs: string;
}

interface SlackMessage {
  ts?: string;
  text?: string;
  user?: string;
  bot_id?: string;
  subtype?: string;
  reply_count?: number;
  metadata?: { event_type?: string; event_payload?: unknown };
}

/** Size as Slack counts it: the JSON with every non-ASCII UTF-16 unit escaped as \uXXXX. */
export function metadataBytes(value: unknown): number {
  return JSON.stringify(value).replace(/[^\x00-\x7f]/g, "\\uXXXX").length;
}

export function metadata(eventType: string, payload: DecisionMeta | ConstraintMeta | Pointer | ReceiptMeta) {
  const md = { event_type: eventType, event_payload: payload as unknown as Record<string, never> };
  const bytes = metadataBytes(md);
  if (bytes > METADATA_BUDGET) {
    throw new Error(`${eventType} metadata is ${bytes} bytes; Slack drops anything over ~4,000.`);
  }
  return md;
}

// Only messages Unison itself posted count as state. Any app in the workspace (including one a member makes
// with their own user token) can post a reply with metadata, so a message is trusted only if its bot_id is ours.
const ownBotIds = new Map<string, Promise<string>>();
export function unisonBotId(client: WebClient): Promise<string> {
  const key = client.token ?? "";
  let id = ownBotIds.get(key);
  if (!id) {
    id = client.auth.test().then((r) => {
      if (!r.bot_id) throw new Error("auth.test returned no bot_id");
      return r.bot_id;
    });
    id.catch(() => ownBotIds.delete(key));
    ownBotIds.set(key, id);
  }
  return id;
}

const byUnison = (m: SlackMessage, botId: string) => m.bot_id === botId;

export async function loadDecision(
  client: WebClient,
  p: Pointer,
): Promise<{ decision: DecisionMeta; shared: ConstraintMeta[]; receipt: { ts: string; meta: ReceiptMeta } | null } | null> {
  const res = await client.conversations.replies({ channel: p.channel, ts: p.briefTs, include_all_metadata: true, limit: 200 });
  const botId = await unisonBotId(client);
  const messages = ((res.messages ?? []) as SlackMessage[]).filter((m) => byUnison(m, botId));
  const root = messages.find((m) => m.ts === p.briefTs);
  if (root?.metadata?.event_type !== DECISION_EVENT) return null;
  const latest = new Map<string, ConstraintMeta>();
  let receipt: { ts: string; meta: ReceiptMeta } | null = null;
  for (const m of messages) {
    if (m.metadata?.event_type === CONSTRAINT_EVENT) {
      const c = m.metadata.event_payload as ConstraintMeta;
      latest.set(c.userId, c);
    }
    if (!receipt && m.ts && m.metadata?.event_type === RECEIPT_EVENT) {
      receipt = { ts: m.ts, meta: m.metadata.event_payload as ReceiptMeta };
    }
  }
  return { decision: root.metadata.event_payload as DecisionMeta, shared: [...latest.values()], receipt };
}

/**
 * Rebuilds one person's private interview from their DM: everything since Unison's latest opener, including threads.
 * Read live on every turn and never stored.
 */
export async function loadInterview(
  client: WebClient,
  dmChannel: string,
  currentTs: string,
): Promise<{ pointer: Pointer; transcript: Turn[] } | null> {
  const res = await client.conversations.history({ channel: dmChannel, limit: 100, include_all_metadata: true });
  const botId = await unisonBotId(client);
  const newestFirst = (res.messages ?? []) as SlackMessage[];
  const opener = newestFirst.find((m) => m.metadata?.event_type === INTERVIEW_EVENT && byUnison(m, botId));
  if (!opener?.ts) return null;

  const all: SlackMessage[] = [];
  for (const m of newestFirst.filter((m) => Number(m.ts) >= Number(opener.ts)).reverse()) {
    all.push(m);
    if (m.reply_count && m.ts) {
      const thread = await client.conversations.replies({ channel: dmChannel, ts: m.ts, limit: 200 });
      all.push(...((thread.messages ?? []) as SlackMessage[]).filter((r) => r.ts !== m.ts));
    }
  }
  const transcript: Turn[] = all
    .filter((m) => m.text && m.ts !== currentTs && (m.subtype === undefined || m.subtype === "bot_message"))
    .sort((a, b) => Number(a.ts) - Number(b.ts))
    .map((m) => ({ from: byUnison(m, botId) ? "unison" : "participant", text: m.text! }));
  return { pointer: opener.metadata!.event_payload as Pointer, transcript };
}
