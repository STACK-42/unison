// The steps that write a decision's state to Slack, kept out of app.ts so tests can run them with a fake client.
import type { WebClient } from "@slack/web-api";
import { summarize, type LLM, type Trace } from "../llm/index.ts";
import { clip, MAX_CONSTRAINT_CHARS, synthesize } from "../engine/index.ts";
import type { Brief } from "../engine/index.ts";
import { CONSTRAINT_EVENT, DECISION_EVENT, isParticipant, loadDecision, metadata, type ConstraintMeta, type DecisionMeta, type Pointer } from "./state.ts";
import { briefBlocks, decisionProposalBlocks, isComplete, type DecisionProposal } from "./views.ts";

export interface Ctx {
  client: WebClient;
  llm: LLM;
  nameOf: (userId: string) => Promise<string>;
}

export const NOT_IN_DECISION = "You're not one of the people in this decision, so I can't take input from you on it.";

// Writes for one decision run one at a time, so a double click can't log the same constraint twice.
const queues = new Map<string, Promise<unknown>>();
export function serial<T>(key: string, fn: () => Promise<T>): Promise<T> {
  const next = (queues.get(key) ?? Promise.resolve()).then(fn, fn);
  queues.set(key, next.catch(() => {}));
  return next;
}

export async function toBrief(ctx: Ctx, d: DecisionMeta): Promise<Brief> {
  return { question: d.question, options: d.options, deciderName: await ctx.nameOf(d.deciderId) };
}

/** Appends an approved constraint to the decision's thread. Returns false, and writes nothing, if the person is not in the decision. */
export function shareConstraint(ctx: Ctx, userId: string, p: Pointer, rawText: string): Promise<boolean> {
  const { client } = ctx;
  return serial(p.briefTs, async () => {
    const text = clip(rawText.trim(), MAX_CONSTRAINT_CHARS);
    const loaded = await loadDecision(client, p);
    if (!loaded) throw new Error("decision not found");
    const { decision, shared } = loaded;
    if (!isParticipant(decision, userId)) return false;
    if (shared.some((s) => s.userId === userId && s.text === text)) return true;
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
      await draftDecision(ctx, p, decision, after);
    }
    return true;
  });
}

/** Synthesizes a decision from the constraints and sends the proposal to the decider. */
async function draftDecision(ctx: Ctx, p: Pointer, decision: DecisionMeta, shared: ConstraintMeta[]) {
  const { client } = ctx;
  const traces: Trace[] = [];
  const llm = ctx.llm.child({ decision: p.briefTs, sink: (t) => traces.push(t) });
  try {
    const brief = await toBrief(ctx, decision);
    const withNames = await Promise.all(shared.map(async (s) => ({ personId: s.userId, name: await ctx.nameOf(s.userId), text: s.text })));
    const [top] = await synthesize(llm, brief, withNames);
    if (!top) return;
    const proposal: DecisionProposal = { channel: p.channel, briefTs: p.briefTs, text: top.decision, notes: top.notes };
    const dm = (await client.conversations.open({ users: decision.deciderId })).channel?.id;
    if (dm) {
      await client.chat.postMessage({ channel: dm, text: `Here's a proposed decision for "${decision.question}"`, blocks: decisionProposalBlocks(proposal) });
    }
  } catch (e) {
    console.error("[synthesis]", e);
    await client.chat.postMessage({ channel: p.channel, thread_ts: p.briefTs, text: "I couldn't draft a decision just now. Please review the constraints and decide together." });
  } finally {
    // Interview turns are traced one by one with the same decision= tag; sum those lines for the whole decision.
    if (traces.length) console.info(`[trace] synthesis for decision=${p.briefTs}:\n${summarize(traces)}`);
  }
}
