---
title: Product rules
description: The invariants every design and code change must respect, and why they exist.
sidebar:
  order: 2
---

## Unison never decides

A named person always makes the call. Unison drafts and proposes; the decider approves or edits. Others confirm they can live with it. This keeps accountability with a human and makes Unison safe to use for real decisions.

## Shares constraints, never words

People say things in private they would never say in a meeting ("the pricing committee has no idea how sales works"). That honesty is the point, so it must stay private. What reaches the group is one neutral line the person approved: "Can accept $15 if deals signed before February keep $12."

## Needs, not positions

A **position** is the solution someone prefers. A **need** is what that solution is for. Two positions often conflict while the needs behind them don't:

| Person | Position | Need |
| --- | --- | --- |
| Sales | "We need a sales team" | $2M new revenue next year |
| Product | "Self-serve only" | No setup call per customer |

A hybrid (self-serve for small accounts, sales for the biggest) can meet both needs. Unison's interview is designed to find needs, and synthesis works on needs.

## The decision log is the moat

Every Receipt is a record: the question, the decision, the constraints behind it, who decided, who agreed. Over time that log answers "why did we decide this?" It must stay in the customer's Slack, readable with Slack search. Invite `@Unison` to `#decisions` (or any channel named with "decision" and "log") and every Receipt from a public channel is copied there; remove it to stop.
