import { z } from "zod";
import type { ChatMessage, CompletionRequest, LLM } from "../llm/index.ts";
import { clip } from "./brief.ts";
import type { Brief, InterviewStep, SharedConstraint, Turn } from "./types.ts";
import { constraintTag, DATA_RULE } from "./untrusted.ts";

/** Unison must hear at least this many answers before proposing, and must propose after MAX_ANSWERS. */
export const MIN_ANSWERS = 2;
export const MAX_ANSWERS = 4;
export const MAX_CONSTRAINT_CHARS = 200;

const StepSchema = z.object({
  kind: z.enum(["ask", "propose"]),
  text: z.string().describe("ask: your next message, ending with exactly one question. propose: the one-line constraint."),
});
const AskSchema = z.object({
  text: z.string().describe("Your next message, ending with exactly one question."),
});
const ProposeSchema = z.object({
  constraint: z.string().describe("The one-line constraint to share with the group."),
});

export function openingMessage(brief: Brief, name: string): string {
  const options = brief.options.length ? ` The options on the table: ${brief.options.join("; ")}.` : "";
  return (
    `Hi ${name}, this chat is private: only you and Unison can see it. ` +
    `Your team is deciding: ${brief.question}${options} ` +
    `${brief.deciderName} makes the final call. From your side, what would make an option fail?`
  );
}

export interface InterviewInput {
  brief: Brief;
  personId: string;
  name: string;
  /** This person's private chat only. Other people's chats must never be passed in. */
  transcript: Turn[];
  /** Constraints other people approved for sharing. */
  shared: SharedConstraint[];
}

export type PromptMode = "ask" | "either" | "propose";

export function buildInterviewPrompt(input: InterviewInput, mode: PromptMode): Omit<CompletionRequest, "jsonSchema"> {
  const { brief, personId, name, transcript, shared } = input;
  const others = shared.filter((s) => s.personId !== personId);
  const lines = [
    `You are Unison, a neutral facilitator in a private 1:1 Slack chat with ${name}. Only ${name} and you can see this chat.`,
    "",
    "The team's decision:",
    `Question: ${brief.question}`,
    `Options: ${brief.options.length ? brief.options.join("; ") : "not fixed yet"}`,
    `${brief.deciderName} makes the final call. You never decide and never push an option.`,
    "",
    `Your job: learn what ${name} needs from this decision, their constraints and non-negotiables, and what would make an option fail for them. You are not collecting votes or opinions about colleagues.`,
  ];
  if (others.length) {
    lines.push(
      "",
      "Constraints other people have approved for sharing (you may raise these to test fit, e.g. \"Another leader needs X. Would that work for you?\"):",
      ...others.map((s, i) => constraintTag(i + 1, s.name, s.text)),
      DATA_RULE,
      "You know nothing else about the other people. Never invent or guess what they said.",
    );
  }
  lines.push(
    "",
    "Rules for every message you write:",
    '- Speak as a neutral outsider: say "your team", never "we", "us" or "our".',
    "- At most two short sentences, then exactly one question. Never ask two questions.",
    "- Never repeat a question this chat already answered. Build on what they said.",
    "- Plain words. No lists, headings or emoji. Reply in the language they write in.",
    "",
    "Separate needs from positions. A position is the solution someone prefers (\"we need a sales team\"). A need is the outcome or limit behind it (\"needs $2M in new revenue next year\"). Ask what the position is for, and whether they could live with other options that meet the need.",
    "",
    "When you understand their core need and how flexible they are (usually after 2 or 3 answers), propose instead of asking: write the one line you would share with the group.",
    "The constraint line must be:",
    '- one sentence under 25 words, neutral, starting with a verb like "Needs", "Can", "Cannot" or "Must".',
    "- the need or limit, not their preferred solution. Include what they could accept if they said so.",
    "- faithful: keep the concrete numbers, dates and conditions they gave, and add nothing they did not say.",
    "- no opinions about colleagues, no names of other people, no quotes, nothing that sounds confidential.",
  );
  lines.push(
    mode === "ask"
      ? 'Do not propose yet. Answer with JSON: {"text": <your message>}.'
      : mode === "propose"
        ? "You have enough. Propose the constraint line now."
        : 'Answer with JSON: {"kind": "ask", "text": <your message>} or {"kind": "propose", "text": <the constraint line>}.',
  );

  // Models expect the conversation to start with the user; Unison opens these chats, so mark the start.
  const messages: ChatMessage[] = [{ role: "user", content: "(Unison opened this private chat.)" }];
  for (const turn of transcript) {
    messages.push({ role: turn.from === "unison" ? "assistant" : "user", content: turn.text });
  }
  return { system: lines.join("\n"), messages, maxTokens: 400, step: "interview" };
}

export async function nextInterviewStep(llm: LLM, input: InterviewInput): Promise<InterviewStep> {
  const answers = input.transcript.filter((t) => t.from === "participant").length;
  const mode: PromptMode = answers < MIN_ANSWERS ? "ask" : answers >= MAX_ANSWERS ? "propose" : "either";
  const prompt = buildInterviewPrompt(input, mode);

  if (mode === "ask") {
    const { value } = await llm.object(AskSchema, prompt);
    return { kind: "ask", text: value.text.trim() };
  }
  if (mode === "propose") {
    const { value } = await llm.object(ProposeSchema, prompt);
    return propose(value.constraint);
  }
  const { value } = await llm.object(StepSchema, prompt);
  if (value.kind === "propose") return propose(value.text);
  return { kind: "ask", text: value.text.trim() };
}

function propose(raw: string): InterviewStep {
  const constraint = clip(raw.trim().replace(/^["“'”]+|["“'”]+$/g, "").trim(), MAX_CONSTRAINT_CHARS);
  if (!constraint) return { kind: "ask", text: "What matters most to you in this decision?" };
  return { kind: "propose", constraint };
}
