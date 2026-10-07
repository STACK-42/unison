import { z } from "zod";
import type { LLM } from "../llm/index.ts";
import { clip } from "./brief.ts";
import type { Brief, SharedConstraint } from "./types.ts";

export const MAX_NOTES_CHARS = 300;
export const MAX_DECISION_CHARS = 500;

const CandidateSchema = z.object({
  decision: z.string().describe("A one or two sentence decision that the team can commit to. Start with a verb: Choose, Combine, Defer, etc."),
  satisfies: z.array(z.boolean()).describe("For each constraint in order: true if this decision satisfies it, false if it conflicts or ignores it."),
});

const CandidatesSchema = z.object({
  candidates: z.array(CandidateSchema).min(1).max(5),
});

const NotesSchema = z.object({
  notes: z.string().describe("One or two sentences explaining any tradeoffs, what gets deferred, or what will need to happen next."),
});

export interface Candidate {
  decision: string;
  satisfies: boolean[];
  score: number;
  notes: string;
}

function buildSynthesisPrompt(
  brief: Brief,
  constraints: Array<{ personId: string; name: string; text: string }>,
): { system: string; messages: Array<{ role: "user" | "assistant"; content: string }> } {
  const lines = [
    "You are a neutral decision facilitator. You draft candidate decisions that a team can commit to, based on the team's constraints.",
    "",
    `Decision question: ${brief.question}`,
    `Options the team discussed: ${brief.options.length ? brief.options.join("; ") : "open-ended"}`,
    "",
    "These are the constraints each person approved for sharing (their needs, limits, and non-negotiables):",
    ...constraints.map((c) => `- ${c.name}: ${c.text}`),
    "",
    "Your job: generate 3 to 5 candidate decisions that could satisfy as many constraints as possible.",
    "",
    "For each candidate:",
    "- Write it as one or two clear sentences that someone can commit to.",
    '- Neutral outsider voice: "the team", "the sales team". Never "we", "us" or "our". Do not name people.',
    "- Mark which constraints it satisfies (true) or leaves unmet (false).",
    "- A decision that satisfies all constraints is ideal; one that satisfies 80% is strong.",
    "- The team will choose one of these, so be concrete and specific.",
    "",
    "Return JSON with a candidates array.",
  ];

  return {
    system: lines.join("\n"),
    messages: [{ role: "user", content: "Generate candidate decisions." }],
  };
}

export async function synthesize(llm: LLM, brief: Brief, constraints: SharedConstraint[]): Promise<Candidate[]> {
  const prompt = buildSynthesisPrompt(brief, constraints);
  const { value } = await llm.object(CandidatesSchema, { ...prompt, maxTokens: 800 });

  // Score each candidate: how many constraints does it satisfy?
  const scored = value.candidates.map((c) => {
    const score = c.satisfies.filter(Boolean).length;
    return { ...c, score };
  });

  // Sort by score (descending), then generate notes for the top one.
  scored.sort((a, b) => b.score - a.score);
  const top = scored[0];
  if (!top) throw new Error("No candidates generated");

  // Generate notes for the top candidate explaining tradeoffs.
  const unmet = constraints.filter((_, i) => !top.satisfies[i]).map((c) => c.name);
  let notes = "";
  if (unmet.length === 0) {
    notes = "This decision satisfies everyone's constraints.";
  } else if (unmet.length === constraints.length) {
    notes = `This leaves all ${unmet.length} constraint${unmet.length > 1 ? "s" : ""} unmet. Talk it through before approving.`;
  } else {
    const notesPrompt = buildSynthesisPrompt(brief, constraints);
    const { value: notesValue } = await llm.object(NotesSchema, {
      ...notesPrompt,
      messages: [
        ...notesPrompt.messages,
        {
          role: "assistant",
          content: JSON.stringify(top),
        },
        {
          role: "user",
          content: `Write notes on this decision's tradeoffs. It satisfies ${constraints.length - unmet.length} of ${constraints.length} constraints. Unmet: ${unmet.join(", ")}.`,
        },
      ],
      maxTokens: 150,
    });
    notes = notesValue.notes;
  }

  return [{ ...top, decision: clip(top.decision.trim(), MAX_DECISION_CHARS), notes: clip(notes, MAX_NOTES_CHARS) }];
}
