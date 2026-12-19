---
title: Zero-copy state
description: Where every piece of decision state lives inside Slack, and the measured limits that shaped it.
sidebar:
  order: 2
---

Unison has no database. Slack's API terms require minimal retention and forbid training on Slack data, and "Unison stores nothing" is the product's privacy claim. So all working state lives in the customer's Slack and is re-read on every event.

## Where state lives

| State | Stored as | Event type |
| --- | --- | --- |
| The decision (question, options, decider, participants, started) | Metadata on the brief message | `unison_decision` |
| Each approved constraint | Its own reply in the brief's thread | `unison_constraint` |
| Link from a DM to its decision | Metadata on Unison's opening DM message | `unison_interview` |
| A private interview | The DM itself, re-read each turn | none |
| The decision text and who has confirmed | Metadata on the Receipt reply | `unison_receipt` |
| Where the Receipt's log copies are (channel and ts) | `log` in the Receipt's metadata | `unison_receipt` |
| Whether the decision log is on | Unison's membership in a log channel (nothing stored) | none |

### Only Unison's own messages count

Any Slack app can post a reply with metadata, including an app a workspace member makes with their own user token. So `loadDecision` and `loadInterview` in `src/slack/state.ts` read state only from messages whose `bot_id` is Unison's own. Unison learns its `bot_id` once from `auth.test` and keeps it in memory. A reply that only looks like a constraint or a Receipt is ignored, so nobody can share a constraint in someone else's name or add a sign-off they didn't give.

## Measured limits (October 7, 2026)

We posted test messages to find the real limit:

- Up to about **3,900 bytes** of metadata is stored and read back.
- At **4,268 bytes** the message posts fine but the metadata is **silently dropped**. The only sign is a `metadata_too_large` warning in the response.
- Each non-ASCII character counts as **6 bytes** (it is escaped as `\uXXXX`). 600 Arabic characters fit; 1,200 do not.

`metadata()` in `state.ts` measures size the way Slack does and throws above 3,900 bytes, so an oversize write fails loudly instead of losing data.

## Why constraints are thread replies

Putting all constraints in the brief's metadata would overflow the budget with a few long lines, and two people approving at the same moment would overwrite each other. Thread replies are an **append-only log**: each approval adds a message, nothing is rewritten, and the brief only holds the small fixed part.

## Recovering from a restart

If the process restarts while it is drafting a decision, nothing in memory survives, and nothing needs to. The "Drafting a decision…" message in the brief's thread carries a **Try again** button for the decider. It re-reads the constraints from the thread and drafts again, so a retry is safe.

## Concurrency

Approvals and sign-offs for one decision run one at a time through an in-process queue (`serial()` in `slack/flow.ts`), so a double click can't log twice.

:::caution[Known limit]
The queue lives in one process. With two running instances, or on serverless hosting, two clicks for the same decision could be processed at once. Before running more than one instance, make writes idempotent (for example, check the thread again after posting and delete duplicates).
:::
