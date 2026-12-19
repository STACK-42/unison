import { z } from "zod";
import type { LLM } from "../llm/index.ts";

export const MAX_QUESTION_CHARS = 250;

const DraftSchema = z.object({
  question: z.string().describe("The decision as one clear, neutral question."),
  options: z.array(z.string()).describe("2 to 4 short, neutral options. Empty if the request gives no basis for options."),
});

const SYSTEM =
  "You draft decision briefs for a team facilitator. From the request, write the decision as one clear, neutral question " +
  "and list 2 to 4 realistic options, each under 10 words, without favoring any. Do not invent facts about the team. " +
  "Write in the language of the request.";

export async function draftBrief(llm: LLM, request: string): Promise<{ question: string; options: string[] }> {
  const { value } = await llm.object(DraftSchema, {
    system: SYSTEM,
    messages: [{ role: "user", content: request }],
    maxTokens: 400,
    step: "brief",
  });
  return {
    question: clip(value.question.trim() || request, MAX_QUESTION_CHARS),
    options: value.options.map((o) => clip(o.trim(), 80)).filter(Boolean).slice(0, 4),
  };
}

export function clip(text: string, max: number): string {
  if (text.length <= max) return text;
  const cut = text.slice(0, max - 1);
  const lastSpace = cut.lastIndexOf(" ");
  return `${lastSpace > max * 0.6 ? cut.slice(0, lastSpace) : cut}…`;
}
