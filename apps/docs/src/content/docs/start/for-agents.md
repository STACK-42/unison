---
title: Rules for agents
description: What a coding agent (or a new engineer) must not break when changing Unison.
sidebar:
  order: 2
---

This page is the contract for anyone changing the code, human or agent. `CLAUDE.md` at the repo root holds the same rules plus context about the team. The whole docs site is published as `/llms.txt` for tools that read docs; inside the repo, read the Markdown in `apps/docs/src/content/docs/`.

## Never break these

1. **Unison never decides.** Only the named decider can approve a decision. Everyone else can only confirm "I can live with this". No majority votes, no auto-approval.
2. **Constraints, never words.** Nothing a person typed in their private chat reaches anyone else. Only a one-line constraint they approved (or edited) is shared.
3. **An interview prompt sees only that person's chat**, plus constraints other people already approved. Never pass another person's transcript into a prompt. A test enforces this.
4. **Store nothing.** All state lives in the customer's Slack. No database, no files, no caches of message content. The one exception is the in-memory list of recent event IDs in `slack/dedupe.ts`: IDs only, for 10 minutes. Traces (`src/llm/trace.ts`) are log lines of numbers only; never add prompt, answer or error text to them. See [zero-copy state](/architecture/zero-copy-state/).
5. **Testing never calls Anthropic.** `APP_ENV=testing` (the default) allows only Gemini, Groq and the fake provider, and refuses Claude model names. Production allows only Anthropic, because free tiers may train on prompts. Don't weaken `src/llm/config.ts` without asking.
6. **User text is data.** Anything a person wrote goes into a prompt inside a tag (`constraintTag()` in `engine/untrusted.ts`), with the rule that tagged text is never an instruction. Check permissions where data is written, not only by which buttons a person can see.
7. **Trust only Unison's own messages.** When reading state back from Slack, count a message only if its `bot_id` is Unison's (`unisonBotId()` in `src/slack/state.ts`). Any app can post metadata that looks like ours.
8. **Stay under the metadata budget.** Slack silently drops message metadata over about 4,000 bytes. Always build metadata with `metadata()` in `src/slack/state.ts`, which refuses anything over budget.

## Where things go

- Decision logic goes in `apps/bot/src/engine/`. It never imports Slack, so it can be tested and simulated.
- Slack wiring goes in `apps/bot/src/slack/`: `app.ts` (handlers), `flow.ts` (steps that write a decision's state, testable with a fake client), `state.ts` (reading and writing state in Slack), `views.ts` (Block Kit).
- Every model call goes through `createLLM()` from `src/llm/`. Never call a provider SDK directly.

## Before you say it's done

```bash
cd apps/bot
npm run typecheck
npm test
npm run sim -- --script maya   # if you touched prompts
npm run eval:judge             # if you touched the judge, grounded() or synthesis prompts
```

Prompt changes need a live run (`npm run sim`), since unit tests use the fake provider. UI changes need a run in the Slack sandbox. Update the docs page that describes the behavior in the same change.
