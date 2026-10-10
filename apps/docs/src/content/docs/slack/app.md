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

## Socket Mode and HTTP

`SLACK_TRANSPORT` picks how Slack reaches the app (`slack/transport.ts`):

| | `socket` (default) | `http` |
| --- | --- | --- |
| Use | Local development | Production. The Marketplace does not accept Socket Mode apps |
| How | The app opens a WebSocket to Slack, so no public URL is needed | Slack POSTs events and button clicks to `https://<host>/slack/events` |
| Needs | `SLACK_APP_TOKEN` (`xapp-…`) | `SLACK_SIGNING_SECRET`, optional `PORT` (default 3000) |

In HTTP mode the app also serves `GET /healthz` for the host's health checks, and rejects any request whose Slack signature doesn't match the signing secret.

To switch a Slack app to HTTP: in the manifest set `socket_mode_enabled` to `false`, and set both `settings.event_subscriptions.request_url` and `settings.interactivity.request_url` to `https://<host>/slack/events`. Slack checks the URL once with a challenge, which Bolt answers.

### Slow work and "got it"

Slack expects "got it" (HTTP 200) within 3 seconds, but a turn that calls the model takes 10 to 60. Bolt acknowledges every event before our handlers run, and button handlers call `ack()` first. Because the process stays up, the work continues after Slack has its answer. This is why the app needs an always-on host, not a serverless function that may stop once the response is sent.

### Duplicate protection

If Slack misses our "got it", it sends the same event again (right away, after about 1 minute, and after about 5). A global middleware in `app.ts` checks each event's `event_id` against `RecentIds` (`slack/dedupe.ts`) and skips repeats, so nobody gets the same reply twice. It holds IDs only, for 10 minutes, in memory. That works for one running instance; several instances would need a shared store such as Redis, still holding IDs only. Button clicks have no event ID and aren't retried; double clicks are handled by `serial()` per decision.
