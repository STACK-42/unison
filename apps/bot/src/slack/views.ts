import type { KnownBlock } from "@slack/types";
import { signersOf, type ConstraintMeta, type DecisionMeta, type Pointer, type ReceiptMeta } from "./state.ts";

/** Value carried by the Approve / Edit buttons on a proposal card. */
export interface ProposalValue extends Pointer {
  text: string;
}

const mrkdwn = (text: string): KnownBlock => ({ type: "section", text: { type: "mrkdwn", text } });
const context = (text: string): KnownBlock => ({ type: "context", elements: [{ type: "mrkdwn", text }] });
const quote = (text: string) => text.split("\n").map((l) => `> ${l}`).join("\n");

export function isComplete(d: DecisionMeta, shared: ConstraintMeta[]): boolean {
  return d.participantIds.every((id) => shared.some((s) => s.userId === id));
}

export function briefBlocks(d: DecisionMeta, shared: ConstraintMeta[]): KnownBlock[] {
  const lines = [`*Decision brief*`, `*Question:* ${d.question}`];
  if (d.options.length) lines.push(`*Options:*\n${d.options.map((o) => `• ${o}`).join("\n")}`);
  lines.push(`*Decider:* <@${d.deciderId}>`);

  const done = (id: string) => shared.some((s) => s.userId === id);
  const people = d.started
    ? d.participantIds.map((id) => `<@${id}> ${done(id) ? "✓ shared" : "· in private chat"}`).join("\n")
    : d.participantIds.map((id) => `<@${id}>`).join(", ");
  lines.push(`*Private chats:*\n${people}`);

  const blocks: KnownBlock[] = [mrkdwn(lines.join("\n"))];
  if (!d.started) {
    blocks.push({
      type: "actions",
      elements: [
        {
          type: "button",
          action_id: "start_chats",
          style: "primary",
          text: { type: "plain_text", text: `Start private chats (${d.participantIds.length})` },
        },
      ],
    });
    blocks.push(context(`Only <@${d.initiatorId}> can start. Nobody is messaged until then.`));
  } else if (isComplete(d, shared)) {
    blocks.push(context("All constraints are in. Each line in this thread was approved by its owner."));
  } else {
    blocks.push(context(`${shared.length} of ${d.participantIds.length} have shared a constraint.`));
  }
  return blocks;
}

export function proposalBlocks(value: ProposalValue): KnownBlock[] {
  const payload = JSON.stringify(value);
  return [
    mrkdwn(`Here's the one line I'd share with the group from you. Your own words stay in this chat.\n${quote(value.text)}`),
    {
      type: "actions",
      elements: [
        { type: "button", action_id: "approve_constraint", style: "primary", text: { type: "plain_text", text: "Approve and share" }, value: payload },
        { type: "button", action_id: "edit_constraint", text: { type: "plain_text", text: "Edit first" }, value: payload },
      ],
    },
    context("Not right? Just keep talking and I'll suggest a new line."),
  ];
}

export function sharedCardBlocks(text: string): KnownBlock[] {
  return [mrkdwn(`*Shared with your approval*\n${quote(text)}`), context("Only this line was shared. Your messages stay private.")];
}

export interface DecisionProposal {
  channel: string;
  briefTs: string;
  text: string;
  notes: string;
}

export function decisionProposalBlocks(proposal: DecisionProposal): KnownBlock[] {
  const payload = JSON.stringify(proposal);
  return [
    mrkdwn(`*Proposed decision*\n${quote(proposal.text)}\n\n*Notes:*\n${quote(proposal.notes)}`),
    {
      type: "actions",
      elements: [
        { type: "button", action_id: "approve_decision", style: "primary", text: { type: "plain_text", text: "Approve" }, value: payload },
        { type: "button", action_id: "edit_decision", text: { type: "plain_text", text: "Edit" }, value: payload },
      ],
    },
    context("Once you approve, everyone will see this and confirm. You can still edit or gather more input."),
  ];
}

export type DraftState = "drafting" | "failed" | "sent";

/**
 * The thread message that tracks synthesis. Until a proposal reaches the decider it carries a Try again button:
 * if the server restarts mid-synthesis nothing else would restart it. State lives in Slack, so a retry is safe.
 */
export function draftBlocks(p: Pointer, d: DecisionMeta, state: DraftState): KnownBlock[] {
  if (state === "sent") return [mrkdwn(`All ${d.participantIds.length} people have shared their constraints. I sent a proposed decision to <@${d.deciderId}> to approve.`)];
  const text =
    state === "drafting"
      ? `All ${d.participantIds.length} people have shared their constraints. Drafting a decision…`
      : "I couldn't draft a decision just now. Try again, or review the constraints and decide together.";
  return [
    mrkdwn(text),
    {
      type: "actions",
      elements: [
        { type: "button", action_id: "retry_synthesis", text: { type: "plain_text", text: "Try again" }, value: JSON.stringify({ channel: p.channel, briefTs: p.briefTs }) },
      ],
    },
    context(`If no proposal reaches <@${d.deciderId}> in a few minutes, they can press Try again.`),
  ];
}

/** The Receipt as posted in a decision-log channel: same record, no buttons, a link back to where it was decided. */
export function logCopyBlocks(p: Pointer, d: DecisionMeta, shared: ConstraintMeta[], r: ReceiptMeta, permalink?: string): KnownBlock[] {
  const [record] = receiptBlocks(p, d, shared, r);
  const pending = signersOf(d).filter((id) => !r.signedIds.includes(id)).length;
  const status = pending ? `Waiting on ${pending} to confirm.` : "Final.";
  const where = `Decided in <#${p.channel}>` + (permalink ? ` (<${permalink}|open the thread>)` : "");
  return [record!, context(`${where}. ${status}`)];
}

export function receiptBlocks(p: Pointer, d: DecisionMeta, shared: ConstraintMeta[], r: ReceiptMeta): KnownBlock[] {
  const lines = [`*Decision Receipt*`, `*Question:* ${d.question}`, `*Decision:*\n${quote(r.decision)}`, `*Decided by:* <@${d.deciderId}>`];
  if (shared.length) lines.push(`*Constraints, each approved by its owner:*\n${shared.map((s) => `• <@${s.userId}>: ${s.text}`).join("\n")}`);
  const signers = signersOf(d);
  if (signers.length) {
    lines.push(`*Can live with it:*\n${signers.map((id) => `<@${id}> ${r.signedIds.includes(id) ? "✓" : "· waiting"}`).join("\n")}`);
  }
  const blocks: KnownBlock[] = [mrkdwn(lines.join("\n"))];
  const pending = signers.filter((id) => !r.signedIds.includes(id));
  if (pending.length) {
    blocks.push({
      type: "actions",
      elements: [
        {
          type: "button",
          action_id: "sign_off",
          style: "primary",
          text: { type: "plain_text", text: "I can live with this" },
          value: JSON.stringify({ channel: p.channel, briefTs: p.briefTs }),
        },
      ],
    });
    blocks.push(context(`Waiting on ${pending.length} of ${signers.length}. Only the people listed can confirm.`));
  } else {
    blocks.push(context("Final. Everyone involved can live with this decision."));
  }
  return blocks;
}

export function approvedCardBlocks(text: string, channel: string): KnownBlock[] {
  return [mrkdwn(`*You approved this decision*\n${quote(text)}`), context(`The Receipt is posted in <#${channel}> for everyone to confirm.`)];
}
