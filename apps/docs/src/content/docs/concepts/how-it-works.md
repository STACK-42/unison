---
title: How it works
description: The six steps from an @mention to a signed Decision Receipt, as each person sees them.
sidebar:
  order: 1
---

## 1. Brief

Someone posts in a channel:

```text
@Unison Should we raise the Pro plan price from $12 to $15 in January? @Maya @Jon
```

Unison drafts a **Decision brief**: a neutral question, two to four options, the decider (the person who tagged it), and the people to talk to (everyone mentioned, plus the asker, up to 8). Nobody is messaged yet. Only the asker can click **Start private chats**.

## 2. Private interviews, in parallel

Unison opens a DM with every participant at the same time. Each chat is private: only that person and Unison can see it.

Unison asks one question per turn. It looks for **needs and limits** ("needs $2M in new revenue", "can't start before December 1st"), not positions ("we need a sales team"). It asks at least two questions before proposing anything and must propose after four answers.

## 3. Constraint, approved by its owner

When Unison understands a person's core need, it shows a card in their DM:

> Here's the one line I'd share with the group from you.
> **Can accept $15 if deals signed before February keep $12.**

The person clicks **Approve and share**, or **Edit first** to rewrite it. Only then does the line appear, as a reply in the brief's thread. The brief updates to show who has shared.

## 4. Synthesis

When everyone has shared, Unison drafts three to five candidate decisions. A separate judge call checks each one against each constraint and must quote the words that meet it. Unison sends the best one to the decider as a **Proposed decision**, with notes on any tradeoff. While it drafts, the brief's thread shows "Drafting a decision…" with a **Try again** button, so the decider can restart a draft that stalled. See [synthesis](/engine/synthesis/).

## 5. Decider approval and Receipt

The decider clicks **Approve**, or **Edit** to change the wording first. Unison posts the **Decision Receipt** in the brief's thread and in the channel: the question, the decision, who decided, and every approved constraint. If Unison is in a decision-log channel such as `#decisions`, it also posts a copy there (public channels only).

## 6. "I can live with this"

Every participant except the decider confirms on the Receipt. It tracks who has confirmed and says **Final** once everyone has. Any decision-log copy updates too.
