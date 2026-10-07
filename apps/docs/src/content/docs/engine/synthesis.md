---
title: Synthesis
description: How Unison drafts a decision from everyone's approved constraints, and where it is weak.
sidebar:
  order: 3
---

`synthesize(llm, brief, constraints)` in `engine/synthesis.ts` runs once every participant has shared a constraint.

1. **Generate.** One call asks for three to five candidate decisions. For each, the model also returns `satisfies`: one true/false per constraint, in order.
2. **Score.** Score is the number of constraints satisfied. Candidates are sorted by score.
3. **Explain.** For the top candidate: if it satisfies everything, the note says so; if it satisfies none, the note says to talk it through first; otherwise a second call writes a short note on the tradeoff.
4. **Return** the top candidate. The decision is clipped to 500 characters (`MAX_DECISION_CHARS`), the note to 300.

The idea comes from Jigsaw's [sensemaking tools](https://github.com/Jigsaw-Code/sensemaking-tools), which generate many candidate statements and rank them by predicted agreement. Unison works at a smaller scale (2 to 8 people) with explicit constraints instead of free-form opinions. Background: `learn/04-sensemaking-and-synthesis.md`.

## Known weaknesses

- **The model grades its own work.** `satisfies` is self-reported in the same call that wrote the candidate. A separate judging call per constraint would be more honest.
- **Ties are broken by order**, not by quality.
- **No evaluation set yet.** We need a set of recorded decisions with human judgments to measure whether synthesis improves. This is where ML experiment practice applies most directly.
