// Unison's Slack app: Socket Mode for local development, HTTP in production (see transport.ts).
// Flow: @mention → brief → Start → private interviews in parallel → proposal card → Approve/Edit → constraint log.
import { App, LogLevel, type BlockAction, type ButtonAction } from "@slack/bolt";
import type { WebClient } from "@slack/web-api";
import { createLLM, loadLlmConfig } from "../llm/index.ts";
import { recordUsage, trackUsage } from "../llm/usage.ts";
import { clip, draftBrief, MAX_CONSTRAINT_CHARS, MAX_QUESTION_CHARS, nextInterviewStep, openingMessage, synthesize, MAX_DECISION_CHARS } from "../engine/index.ts";
import type { Brief, InterviewInput } from "../engine/index.ts";
import {
  CONSTRAINT_EVENT,
  DECISION_EVENT,
  INTERVIEW_EVENT,
  RECEIPT_EVENT,
  MAX_LOG_CHANNELS,
  isLogChannelName,
  loadDecision,
  signersOf,
  loadInterview,
  metadata,
  type ConstraintMeta,
  type DecisionMeta,
  type Pointer,
  type ReceiptMeta,
} from "./state.ts";
import { approvedCardBlocks, briefBlocks, decisionProposalBlocks, isComplete, logCopyBlocks, proposalBlocks, receiptBlocks, sharedCardBlocks, type DecisionProposal, type ProposalValue } from "./views.ts";
import { RecentIds } from "./dedupe.ts";
import { loadTransport, type Transport } from "./transport.ts";

const MAX_PARTICIPANTS = 8;
const MENTION = /<@([UW][A-Z0-9]+)(?:\|[^>]*)?>/g;

function required(name: string): string {
  const value = process.env[name];
  if (!value) {
    console.error(`Missing ${name} in the repo-root .env (see .env.example).`);
    process.exit(1);
  }
  return value;
}

let transport: Transport;
try {
  transport = loadTransport();
} catch (e) {
  console.error(`${(e as Error).message} Set it in the repo-root .env (see .env.example).`);
  process.exit(1);
}

const llmConfig = loadLlmConfig();
const llm = createLLM(llmConfig, undefined, recordUsage);
// Usage lines are keyed by decision: "<channel>/<brief ts>".
const decisionKey = (p: Pointer) => `${p.channel}/${p.briefTs}`;
const app = new App({
  token: required("SLACK_BOT_TOKEN"),
  ...(transport.mode === "socket"
    ? { socketMode: true, appToken: transport.appToken }
    : {
        // Bolt answers Slack's "got it" before our handlers run, and the process stays up to finish the work.
        signingSecret: transport.signingSecret,
        port: transport.port,
        customRoutes: [{ path: "/healthz", method: "GET", handler: (_req, res) => res.writeHead(200).end("ok") }],
      }),
  logLevel: LogLevel.INFO,
});

// Slack redelivers an event if it missed our "got it". Skip repeats so nobody gets the same reply twice.
// Bolt has already acknowledged events by the time global middleware runs, so skipping is safe.
const recentEvents = new RecentIds();
app.use(async ({ body, next }) => {
  const eventId = (body as { event_id?: unknown }).event_id;
  if (typeof eventId === "string" && !recentEvents.firstTime(eventId)) {
    console.info(`[slack] skipped duplicate event ${eventId}`);
    return;
  }
  await next();
});

const errorCode = (e: unknown) =>
  (e as { data?: { error?: string } }).data?.error ?? (e instanceof Error ? e.message : String(e));

const names = new Map<string, string>();
async function nameOf(client: WebClient, userId: string): Promise<string> {
  const cached = names.get(userId);
  if (cached) return cached;
  const res = await client.users.info({ user: userId });
  const p = res.user?.profile;
  const name = p?.display_name || p?.real_name || res.user?.name || "there";
  names.set(userId, name);
  return name;
}

async function toBrief(client: WebClient, d: DecisionMeta): Promise<Brief> {
  return { question: d.question, options: d.options, deciderName: await nameOf(client, d.deciderId) };
}

// Approvals for one decision run one at a time, so a double click can't log the same constraint twice.
const queues = new Map<string, Promise<unknown>>();
function serial<T>(key: string, fn: () => Promise<T>): Promise<T> {
  const next = (queues.get(key) ?? Promise.resolve()).then(fn, fn);
  queues.set(key, next.catch(() => {}));
  return next;
}

function shareConstraint(client: WebClient, userId: string, p: Pointer, rawText: string) {
  return serial(p.briefTs, async () => {
    const text = clip(rawText.trim(), MAX_CONSTRAINT_CHARS);
    const loaded = await loadDecision(client, p);
    if (!loaded) throw new Error("decision not found");
    const { decision, shared } = loaded;
    if (shared.some((s) => s.userId === userId && s.text === text)) return;
    const wasComplete = isComplete(decision, shared);

    const res = await client.chat.postMessage({
      channel: p.channel,
      thread_ts: p.briefTs,
      text: `<@${userId}> shared a constraint: ${text}`,
      metadata: metadata(CONSTRAINT_EVENT, { v: 1, userId, text }),
    });
    if (res.response_metadata?.warnings?.length) console.warn("[slack] metadata warnings:", res.response_metadata.warnings);

    const after = [...shared.filter((s) => s.userId !== userId), { v: 1 as const, userId, text }];
    await client.chat.update({
      channel: p.channel,
      ts: p.briefTs,
      text: `Decision brief: ${decision.question}`,
      blocks: briefBlocks(decision, after),
      metadata: metadata(DECISION_EVENT, decision),
    });
    if (!wasComplete && isComplete(decision, after)) {
      await client.chat.postMessage({
        channel: p.channel,
        thread_ts: p.briefTs,
        text: `All ${decision.participantIds.length} people have shared their constraints. Drafting a decision…`,
      });
      // Synthesize a decision from the constraints
      try {
        const brief = await toBrief(client, decision);
        const withNames = await Promise.all(
          after.map(async (s) => ({ personId: s.userId, name: await nameOf(client, s.userId), text: s.text })),
        );
        const candidates = await trackUsage("synthesis", decisionKey(p), () => synthesize(llm, brief, withNames));
        const top = candidates[0];
        if (top) {
          const proposal: DecisionProposal = { channel: p.channel, briefTs: p.briefTs, text: top.decision, notes: top.notes };
          const dmRes = await client.conversations.open({ users: decision.deciderId });
          if (dmRes.channel?.id) {
            await client.chat.postMessage({
              channel: dmRes.channel.id,
              text: `Here's a proposed decision for "${decision.question}"`,
              blocks: decisionProposalBlocks(proposal),
            });
          }
        }
      } catch (e) {
        console.error("[synthesis]", e);
        await client.chat.postMessage({ channel: p.channel, thread_ts: p.briefTs, text: "I couldn't draft a decision just now. Please review the constraints and decide together." });
      }
    }
  });
}

// 1. @Unison <request> @people → draft brief with a Start button.
app.event("app_mention", async ({ event, client, context }) => {
  if (!event.user) return;
  const mentioned = [...event.text.matchAll(MENTION)].map((m) => m[1]).filter((id) => id !== context.botUserId);
  const participantIds = [...new Set([event.user, ...mentioned])].slice(0, MAX_PARTICIPANTS);
  const request = event.text.replace(MENTION, " ").replace(/\s+/g, " ").trim();
  if (!request) {
    await client.chat.postMessage({
      channel: event.channel,
      thread_ts: event.ts,
      text: "Tell me the decision and who's involved, e.g. `@Unison Which pricing model do we launch with? @Maya @Jon`",
    });
    return;
  }

  const userId = event.user;
  await trackUsage("brief", undefined, async (scope) => {
    let draft = { question: clip(request, MAX_QUESTION_CHARS), options: [] as string[] };
    try {
      draft = await draftBrief(llm, request);
    } catch (e) {
      console.warn("[brief] drafting failed, using the request as the question:", errorCode(e));
    }
    const decision: DecisionMeta = {
      v: 1,
      question: draft.question,
      options: draft.options,
      deciderId: userId,
      initiatorId: userId,
      participantIds,
      started: false,
    };
    const posted = await client.chat.postMessage({
      channel: event.channel,
      text: `Decision brief: ${decision.question}`,
      blocks: briefBlocks(decision, []),
      metadata: metadata(DECISION_EVENT, decision),
    });
    if (posted.ts) scope.decision = decisionKey({ channel: event.channel, briefTs: posted.ts });
  });
});

// 2. Start → open a private chat with every participant at once.
app.action<BlockAction<ButtonAction>>("start_chats", async ({ ack, body, client }) => {
  await ack();
  const channel = body.channel?.id;
  const briefTs = body.message?.ts;
  if (!channel || !briefTs) return;
  const p: Pointer = { channel, briefTs };
  const loaded = await loadDecision(client, p);
  if (!loaded || loaded.decision.started) return;
  const { decision } = loaded;
  if (body.user.id !== decision.initiatorId) {
    await client.chat.postEphemeral({ channel, user: body.user.id, text: "Only the person who asked can start the private chats." });
    return;
  }

  decision.started = true;
  await client.chat.update({
    channel,
    ts: briefTs,
    text: `Decision brief: ${decision.question}`,
    blocks: briefBlocks(decision, []),
    metadata: metadata(DECISION_EVENT, decision),
  });

  const brief = await toBrief(client, decision);
  const results = await Promise.allSettled(
    decision.participantIds.map(async (userId) => {
      const dm = (await client.conversations.open({ users: userId })).channel?.id;
      if (!dm) throw new Error("no DM channel");
      const opener = await client.chat.postMessage({
        channel: dm,
        text: openingMessage(brief, await nameOf(client, userId)),
        metadata: metadata(INTERVIEW_EVENT, p),
      });
      await client.assistant.threads
        .setSuggestedPrompts({
          channel_id: dm,
          thread_ts: opener.ts!,
          prompts: [
            { title: "What gets shared?", message: "What will you share with the others from this chat?" },
            { title: "Who decides?", message: "Who makes the final call, and how?" },
          ],
        })
        .catch(() => {});
    }),
  );
  const failed = results.flatMap((r, i) => (r.status === "rejected" ? [`<@${decision.participantIds[i]}> (${errorCode(r.reason)})`] : []));
  if (failed.length) {
    await client.chat.postMessage({ channel, thread_ts: briefTs, text: `I couldn't reach: ${failed.join(", ")}` });
  }
});

// 3. A message in a private chat → next interview step: one question, or a proposal card.
app.message(async ({ message, client, context }) => {
  if (message.subtype !== undefined || message.channel_type !== "im" || message.bot_id || !message.text || !message.user) return;
  const threadTs = message.thread_ts ?? message.ts;
  const reply = (text: string, blocks?: ReturnType<typeof proposalBlocks>) =>
    client.chat.postMessage({ channel: message.channel, thread_ts: threadTs, text, blocks });

  try {
    const interview = await loadInterview(client, message.channel, context.botUserId ?? "", message.ts);
    if (!interview) {
      await reply("I'm not running a decision with you right now. When someone tags me in a channel with a decision, I'll message you here.");
      return;
    }
    const loaded = await loadDecision(client, interview.pointer);
    if (!loaded) {
      await reply("I can't find that decision any more. It may have been deleted.");
      return;
    }
    const { decision, shared } = loaded;
    const mine = shared.find((s) => s.userId === message.user);
    if (mine) {
      await reply(`You've already shared: "${mine.text}". If something changed, tell <@${decision.deciderId}>.`);
      return;
    }

    await client.assistant.threads.setStatus({ channel_id: message.channel, thread_ts: threadTs, status: "is thinking…" }).catch(() => {});
    const input: InterviewInput = {
      brief: await toBrief(client, decision),
      personId: message.user,
      name: await nameOf(client, message.user),
      transcript: [...interview.transcript, { from: "participant", text: message.text }],
      shared: await Promise.all(
        shared.map(async (s) => ({ personId: s.userId, name: await nameOf(client, s.userId), text: s.text })),
      ),
    };
    const step = await trackUsage("interview", decisionKey(interview.pointer), () => nextInterviewStep(llm, input));
    if (step.kind === "ask") {
      await reply(step.text);
    } else {
      const value: ProposalValue = { ...interview.pointer, text: step.constraint };
      await reply(`Here's the one line I'd share with the group from you: ${step.constraint}`, proposalBlocks(value));
    }
  } catch (e) {
    console.error("[interview]", e);
    await reply("Sorry, I couldn't come up with a reply just now. Please send that again.").catch(() => {});
  }
});

// 4a. Approve → append to the decision log and mark the card as shared.
app.action<BlockAction<ButtonAction>>("approve_constraint", async ({ ack, body, action, client }) => {
  await ack();
  const v = JSON.parse(action.value ?? "{}") as ProposalValue;
  await shareConstraint(client, body.user.id, v, v.text);
  if (body.channel?.id && body.message?.ts) {
    await client.chat.update({ channel: body.channel.id, ts: body.message.ts, text: `Shared with your approval: ${v.text}`, blocks: sharedCardBlocks(v.text) });
  }
});

// 4b. Edit → modal prefilled with the proposal; submitting shares the edited line.
app.action<BlockAction<ButtonAction>>("edit_constraint", async ({ ack, body, action, client }) => {
  await ack();
  const v = JSON.parse(action.value ?? "{}") as ProposalValue;
  await client.views.open({
    trigger_id: body.trigger_id,
    view: {
      type: "modal",
      callback_id: "edit_constraint_modal",
      private_metadata: JSON.stringify({ pointer: { channel: v.channel, briefTs: v.briefTs }, dm: body.channel?.id, card: body.message?.ts }),
      title: { type: "plain_text", text: "Edit before sharing" },
      submit: { type: "plain_text", text: "Share" },
      close: { type: "plain_text", text: "Cancel" },
      blocks: [
        {
          type: "input",
          block_id: "line",
          label: { type: "plain_text", text: "The one line the group will see" },
          element: { type: "plain_text_input", action_id: "text", multiline: true, max_length: MAX_CONSTRAINT_CHARS, initial_value: v.text },
        },
      ],
    },
  });
});

// Decision log: every channel Unison is in whose name marks it as a log (see isLogChannelName).
// Decisions made in private channels are never copied out: the log's members may not be in the room.
async function logChannelsFor(client: WebClient, sourceChannel: string): Promise<string[]> {
  const source = await client.conversations.info({ channel: sourceChannel });
  if (source.channel?.is_private || source.channel?.is_im || source.channel?.is_mpim) return [];
  const found: string[] = [];
  let cursor: string | undefined;
  do {
    const res = await client.users.conversations({ types: "public_channel,private_channel", exclude_archived: true, limit: 200, cursor });
    for (const c of res.channels ?? []) {
      if (c.id && c.id !== sourceChannel && isLogChannelName(c.name)) found.push(c.id);
    }
    cursor = res.response_metadata?.next_cursor || undefined;
  } while (cursor && found.length < MAX_LOG_CHANNELS);
  return found.slice(0, MAX_LOG_CHANNELS);
}

async function postLogCopies(client: WebClient, p: Pointer, decision: DecisionMeta, shared: ConstraintMeta[], r: ReceiptMeta) {
  const copies: Array<{ channel: string; ts: string }> = [];
  try {
    const channels = await logChannelsFor(client, p.channel);
    if (!channels.length) return copies;
    const link = await client.chat.getPermalink({ channel: p.channel, message_ts: p.briefTs }).catch(() => null);
    for (const channel of channels) {
      const res = await client.chat
        .postMessage({ channel, text: `Decision Receipt: ${decision.question} → ${r.decision}`, blocks: logCopyBlocks(p, decision, shared, r, link?.permalink) })
        .catch((e) => console.warn(`[slack] couldn't post to decision log ${channel}: ${errorCode(e)}`));
      if (res?.ts) copies.push({ channel, ts: res.ts });
    }
  } catch (e) {
    console.warn(`[slack] decision log skipped: ${errorCode(e)}`);
  }
  return copies;
}

async function updateLogCopies(client: WebClient, p: Pointer, decision: DecisionMeta, shared: ConstraintMeta[], r: ReceiptMeta) {
  if (!r.log?.length) return;
  const link = await client.chat.getPermalink({ channel: p.channel, message_ts: p.briefTs }).catch(() => null);
  for (const copy of r.log) {
    await client.chat
      .update({ channel: copy.channel, ts: copy.ts, text: `Decision Receipt: ${decision.question} → ${r.decision}`, blocks: logCopyBlocks(p, decision, shared, r, link?.permalink) })
      .catch((e) => console.warn(`[slack] couldn't update decision log ${copy.channel}: ${errorCode(e)}`));
  }
}

// Invited to a log channel → say what Unison will do there, and how to stop it.
app.event("member_joined_channel", async ({ event, client, context }) => {
  if (event.user !== context.botUserId) return;
  const info = await client.conversations.info({ channel: event.channel });
  if (!isLogChannelName(info.channel?.name)) return;
  await client.chat.postMessage({
    channel: event.channel,
    text:
      "This channel is now a decision log. I'll post a copy of every Decision Receipt from public channels here, and keep it updated as people confirm. " +
      "Search here to find past decisions. To stop, remove me from this channel.",
  });
});

// 5. The decider approves (as proposed or edited) → one Receipt in the brief's thread, also shown in the channel.
async function finalizeDecision(client: WebClient, userId: string, p: Pointer, rawText: string): Promise<string | null> {
  return serial(p.briefTs, async () => {
    const loaded = await loadDecision(client, p);
    if (!loaded) return "I can't find that decision any more.";
    const { decision, shared, receipt } = loaded;
    if (userId !== decision.deciderId) return "Only the decider can approve this decision.";
    if (receipt) return "This decision is already approved.";

    const r: ReceiptMeta = { v: 1, decision: clip(rawText.trim(), MAX_DECISION_CHARS), signedIds: [] };
    const log = await postLogCopies(client, p, decision, shared, r);
    if (log.length) r.log = log;
    await client.chat.postMessage({
      channel: p.channel,
      thread_ts: p.briefTs,
      reply_broadcast: true,
      text: `Decision Receipt: ${decision.question} → ${r.decision}`,
      blocks: receiptBlocks(p, decision, shared, r),
      metadata: metadata(RECEIPT_EVENT, r),
    });
    return null;
  });
}

async function approve(client: WebClient, userId: string, p: Pointer, text: string, card?: { channel?: string; ts?: string }) {
  const problem = await finalizeDecision(client, userId, p, text);
  if (problem) {
    if (card?.channel) await client.chat.postMessage({ channel: card.channel, text: problem });
    return;
  }
  if (card?.channel && card.ts) {
    await client.chat.update({ channel: card.channel, ts: card.ts, text: `You approved: ${text}`, blocks: approvedCardBlocks(text, p.channel) });
  }
}

app.action<BlockAction<ButtonAction>>("approve_decision", async ({ ack, body, action, client }) => {
  await ack();
  const p = JSON.parse(action.value ?? "{}") as DecisionProposal;
  await approve(client, body.user.id, p, p.text, { channel: body.channel?.id, ts: body.message?.ts });
});

app.action<BlockAction<ButtonAction>>("edit_decision", async ({ ack, body, action, client }) => {
  await ack();
  const p = JSON.parse(action.value ?? "{}") as DecisionProposal;
  await client.views.open({
    trigger_id: body.trigger_id,
    view: {
      type: "modal",
      callback_id: "edit_decision_modal",
      private_metadata: JSON.stringify({ pointer: { channel: p.channel, briefTs: p.briefTs }, dm: body.channel?.id, card: body.message?.ts }),
      title: { type: "plain_text", text: "Edit the decision" },
      submit: { type: "plain_text", text: "Approve as edited" },
      close: { type: "plain_text", text: "Cancel" },
      blocks: [
        {
          type: "input",
          block_id: "text",
          label: { type: "plain_text", text: "The decision" },
          element: { type: "plain_text_input", action_id: "value", multiline: true, max_length: MAX_DECISION_CHARS, initial_value: p.text },
        },
      ],
    },
  });
});

app.view("edit_decision_modal", async ({ ack, view, body, client }) => {
  const text = view.state.values.text?.value?.value?.trim();
  if (!text) {
    await ack({ response_action: "errors", errors: { text: "Write a decision." } });
    return;
  }
  await ack();
  const m = JSON.parse(view.private_metadata) as { pointer: Pointer; dm?: string; card?: string };
  await approve(client, body.user.id, m.pointer, text, { channel: m.dm, ts: m.card });
});

// 6. "I can live with this" → recorded on the Receipt itself; final once every participant has confirmed.
app.action<BlockAction<ButtonAction>>("sign_off", async ({ ack, body, action, client }) => {
  await ack();
  const p = JSON.parse(action.value ?? "{}") as Pointer;
  const userId = body.user.id;
  const tell = (text: string) => client.chat.postEphemeral({ channel: p.channel, user: userId, text });

  await serial(p.briefTs, async () => {
    const loaded = await loadDecision(client, p);
    if (!loaded?.receipt) return;
    const { decision, shared, receipt } = loaded;
    const signers = signersOf(decision);
    if (!signers.includes(userId)) return tell("Only the people in this decision can confirm it.");
    if (receipt.meta.signedIds.includes(userId)) return tell("You've already confirmed this one.");

    const r: ReceiptMeta = { ...receipt.meta, signedIds: [...receipt.meta.signedIds, userId] };
    await client.chat.update({
      channel: p.channel,
      ts: receipt.ts,
      text: `Decision Receipt: ${decision.question} → ${r.decision}`,
      blocks: receiptBlocks(p, decision, shared, r),
      metadata: metadata(RECEIPT_EVENT, r),
    });
    await updateLogCopies(client, p, decision, shared, r);
    if (signers.every((id) => r.signedIds.includes(id))) {
      await client.chat.postMessage({
        channel: p.channel,
        thread_ts: p.briefTs,
        text: `Final: everyone can live with this. Decided by <@${decision.deciderId}>.`,
      });
    }
  });
});

app.view("edit_constraint_modal", async ({ ack, view, body, client }) => {
  const text = view.state.values.line?.text?.value?.trim();
  if (!text) {
    await ack({ response_action: "errors", errors: { line: "Write one line to share." } });
    return;
  }
  await ack();
  const m = JSON.parse(view.private_metadata) as { pointer: Pointer; dm?: string; card?: string };
  await shareConstraint(client, body.user.id, m.pointer, text);
  if (m.dm && m.card) {
    await client.chat.update({ channel: m.dm, ts: m.card, text: `Shared with your approval: ${text}`, blocks: sharedCardBlocks(text) });
  }
});

await app.start();
const listening = transport.mode === "socket" ? "Socket Mode" : `HTTP on :${transport.port}, Slack posts to /slack/events`;
console.log(
  `Unison running (${listening}). APP_ENV=${llmConfig.appEnv}, LLM: ${llmConfig.chain.map((c) => c.name).join(" → ")}.\n` +
    "In a channel Unison is in: @Unison <decision question> @person1 @person2 …",
);
