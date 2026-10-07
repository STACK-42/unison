import type { KnownBlock } from "@slack/types";
import type { ConstraintMeta, DecisionMeta, Pointer } from "./state.ts";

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

export function receiptBlocks(d: DecisionMeta, shared: ConstraintMeta[], decision: string, showSignOff = true): KnownBlock[] {
  const lines = [`*Decision Receipt*`, `*Question:* ${d.question}`, `*Decision:* ${decision}`, `*Decider:* <@${d.deciderId}>`];
  lines.push(`*Constraints shared:*`);
  for (const s of shared) {
    lines.push(`• ${s.text}`);
  }
  const blocks: KnownBlock[] = [mrkdwn(lines.join("\n"))];
  if (showSignOff) {
    const signers = d.participantIds.filter((id) => id !== d.deciderId);
    blocks.push({
      type: "actions",
      elements: [
        {
          type: "button",
          action_id: "sign_off",
          style: "primary",
          text: { type: "plain_text", text: "I can live with this" },
          value: JSON.stringify({ channel: d, decision }),
        },
      ],
    });
    blocks.push(context(`${signers.length} people need to confirm they can live with this decision.`));
  } else {
    blocks.push(context("Each line above was approved by its owner. This receipt is posted to the decision log."));
  }
  return blocks;
}

