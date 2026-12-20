---
title: Overview
description: The four layers of the bot and how one Slack event flows through them.
sidebar:
  order: 1
---

```text
apps/bot/src/
├── engine/   Decision logic. Pure functions plus model calls. Never imports Slack.
├── llm/      The only way to call a model: provider chain, fallback, environment guard.
├── slack/    Bolt app: handlers (app.ts), steps that write state (flow.ts),
│             state in Slack (state.ts), Block Kit (views.ts).
└── cli/      Terminal tools that use the same engine: sim, llm:try, eval:judge.
```

**Why the engine never imports Slack:** the hard part of Unison is the conversation, not the plumbing. Keeping it Slack-free means `npm run sim` can replay a full interview in seconds, tests run without a network, and a future surface (Teams, web) reuses the same engine.

## One event, end to end

When a participant replies in their DM:

1. Slack sends a `message.im` event to `slack/app.ts`.
2. `loadInterview()` reads that DM from Slack and rebuilds the transcript since Unison's opening message. Nothing was cached.
3. The opening message carries a pointer (channel and timestamp of the brief) in its metadata. `loadDecision()` follows it and reads the brief and its thread: the decision and every approved constraint.
4. `nextInterviewStep()` in `engine/interview.ts` builds a prompt from this person's transcript and other people's approved constraints, and calls the model through `src/llm/`.
5. The result is either a question (posted as a reply) or a proposed constraint (posted as a card with Approve and Edit buttons).

Every handler follows the same shape: **read state from Slack, call the engine, write the result back to Slack.**

## Deployments

| | Today | Planned |
| --- | --- | --- |
| Transport | Socket Mode locally. HTTP mode is built (`SLACK_TRANSPORT=http`) | HTTP events. The Marketplace does not accept Socket Mode apps |
| Hosting | Your laptop, or the Docker image on any always-on host ([Self-host Unison](/start/self-host/)) | A small always-on host (Fly.io or Railway). Stateless, because state is in Slack |
| Models | Gemini, then Groq, then fake (`APP_ENV=testing`) | Anthropic only (`APP_ENV=production`) |

The same codebase is meant to ship twice: **Unison Cloud** (we host it, we store nothing) and **Unison Private** (the customer deploys it with their own model key).
