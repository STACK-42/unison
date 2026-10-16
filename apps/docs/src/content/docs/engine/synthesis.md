---
title: Synthesis
description: How Unison drafts a decision from everyone's approved constraints, and where it is weak.
sidebar:
  order: 3
---

`synthesize(llm, brief, constraints)` in `engine/synthesis.ts` runs once every participant has shared a constraint.

1. **Generate.** One call writes three to five candidate decisions. It is told to state actions (who, what, when), never to restate a constraint or promise an outcome, and not to name people.
2. **Judge.** A separate call checks every candidate against every constraint. For each check it returns the constraint's number, `met`, and `evidence`: the exact words from the decision that meet it. Restating a constraint, promising its outcome, or meeting only part of it does not count.
3. **Score.** A check counts only if `grounded()` finds its quoted evidence in the decision (ignoring case, punctuation and spacing). Checks are matched to constraints by number, not position. Score is the number of constraints met. Ties keep the writer's order.
4. **Explain.** For the top candidate: if it meets everything, the note says so; if it meets none, the note says to talk it through first; otherwise a third call writes a short note on the tradeoff.
5. **Return** the top candidate. The decision is clipped to 500 characters (`MAX_DECISION_CHARS`), the note to 300.

The judge's answer must have exactly one verdict per candidate and one check per constraint. A judge that skips one fails the schema, and the provider chain moves to the next provider.

The idea comes from Jigsaw's [sensemaking tools](https://github.com/Jigsaw-Code/sensemaking-tools), which generate many candidate statements and rank them by predicted agreement. Unison works at a smaller scale (2 to 8 people) with explicit constraints instead of free-form opinions. Background: `learn/04-sensemaking-and-synthesis.md`.

## Known weaknesses

- **The judge is still a model.** It is a separate call with stricter rules, and its quotes are checked mechanically, but nobody has measured how often it is right. It has been lenient on partial matches in live runs.
- **Outcome constraints are rarely "met".** A need like "$2M in new revenue" can't be met by a plan's words, only by results, so the judge usually marks it unmet and the decider sees it in the notes. That is honest, but it may undercount good decisions.
- **Ties are broken by order**, not by quality.
- **No evaluation set yet.** We need a set of recorded decisions with human judgments to measure whether synthesis improves. This is where ML experiment practice applies most directly.
