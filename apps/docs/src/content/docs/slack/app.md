---
title: Slack app
description: Manifest, scopes, events and every handler in apps/bot/src/slack/app.ts.
sidebar:
  order: 1
---

The app is defined by `apps/bot/manifest.json` and built with [Bolt for JavaScript](https://docs.slack.dev/tools/bolt-js/). It uses Slack's agent features: the **AGENT** badge, an agent description, and suggested prompts in DMs.

## Scopes and why

| Scope | Used for |
| --- | --- |
| `app_mentions:read` | Hearing `@Unison` in channels |
| `chat:write` | Briefs, questions, cards, Receipts |
| `im:write`, `im:history` | Opening DMs first and reading each interview back |
| `channels:history`, `groups:history` | Reading the brief's thread (constraints, Receipt) in public and private channels |
| `assistant:write` | Suggested prompts and the "is thinking…" status |
| `users:read` | Names to use in messages and prompts |

## Handlers

| Trigger | What happens | Who can do it |
| --- | --- | --- |
| `app_mention` | Draft and post the brief | Anyone in a channel Unison is in |
| `start_chats` button | Open every DM in parallel, post the opener | The asker |
| `message` in a DM | Next interview step: a question or a proposal card | The participant |
| `approve_constraint` button | Log the line in the brief's thread, update the brief | The participant |
| `edit_constraint` button + modal | Same, with their edited line | The participant |
| All constraints in | Synthesize, send a Proposed decision to the decider's DM | Automatic |
| `approve_decision` button | Post the Receipt (thread and channel) | The decider, once |
| `edit_decision` button + modal | Same, with the edited decision | The decider, once |
| `sign_off` button | Record "I can live with this" on the Receipt | Each participant except the decider, once |

Refusals ("Only the decider can approve…") are sent so only the clicker sees them.

## Socket Mode now, HTTP later

Socket Mode keeps a WebSocket open from your laptop, so local development needs no public URL. It needs the app-level `xapp-` token. The Slack Marketplace does not accept Socket Mode apps, so production will switch to HTTP event delivery with request signing.
