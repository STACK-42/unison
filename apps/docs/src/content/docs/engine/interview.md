---
title: Interview
description: The rules of a private interview and how its prompt is built.
sidebar:
  order: 2
---

`nextInterviewStep(llm, input)` in `engine/interview.ts` returns either `{ kind: "ask", text }` or `{ kind: "propose", constraint }`.

## Pacing

| Answers so far | What the model may do |
| --- | --- |
| Fewer than 2 (`MIN_ANSWERS`) | Ask only. The schema has no "propose" option |
| 2 or 3 | Ask or propose |
| 4 (`MAX_ANSWERS`) | Must propose |

Pacing is enforced by changing the output schema, not by asking nicely in the prompt. A model can ignore an instruction; it can't return a field that doesn't exist.

## Voice rules (in the prompt)

- Neutral outsider: "your team", never "we", "us" or "our".
- At most two short sentences, then exactly one question.
- Never re-ask something already answered.
- Ask what a position is for, and whether other options could meet that need.

## The proposed constraint

- One sentence under 25 words, starting with a verb like "Needs", "Can", "Cannot", "Must".
- The need, not the preferred solution. Keep their numbers, dates and conditions, and add nothing.
- No opinions about colleagues, no names, no quotes.
- Clipped to 200 characters (`MAX_CONSTRAINT_CHARS`). Surrounding quotes are stripped.

## What the prompt can see

`InterviewInput` is the brief, this person's id and name, **this person's transcript only**, and constraints others have approved. Constraints from the same person id are filtered out. A test checks that one person's prompt never contains another's raw words.

Iterate on these rules with `npm run sim -- --script maya` (or `ahmed`, or add `--shared`).
