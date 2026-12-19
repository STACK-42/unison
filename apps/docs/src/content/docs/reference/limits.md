---
title: Limits
description: Every constant and measured limit, with where it is defined.
sidebar:
  order: 2
---

| Limit | Value | Defined in |
| --- | --- | --- |
| Participants per decision | 8 | `MAX_PARTICIPANTS`, `slack/app.ts` |
| Brief question | 250 characters | `MAX_QUESTION_CHARS`, `engine/brief.ts` |
| Options | up to 4, 80 characters each | `engine/brief.ts` |
| Answers before Unison may propose | 2 | `MIN_ANSWERS`, `engine/interview.ts` |
| Answers before Unison must propose | 4 | `MAX_ANSWERS`, `engine/interview.ts` |
| Shared constraint | 200 characters | `MAX_CONSTRAINT_CHARS`, `engine/interview.ts` |
| Decision text | 500 characters | `MAX_DECISION_CHARS`, `engine/synthesis.ts` |
| Tradeoff note | 300 characters | `MAX_NOTES_CHARS`, `engine/synthesis.ts` |
| Judge's quoted evidence | at least 2 words, sharing a key word with the constraint | `MIN_EVIDENCE_WORDS`, `grounded()`, `engine/synthesis.ts` |
| Production models | 2: the main Claude model, then `claude-sonnet-5-5` | `DEFAULT_ANTHROPIC_FALLBACK`, `llm/config.ts` |
| Running instances in production | 1 (duplicate filter and work queue are in memory) | `slack/dedupe.ts`, `serial()` in `slack/flow.ts` |
| Metadata per message | 3,900 bytes (Slack drops above ~4,000) | `METADATA_BUDGET`, `slack/state.ts` |
| Non-ASCII character in metadata | counts as 6 bytes | measured, see [zero-copy state](/architecture/zero-copy-state/) |
| DM history read per turn | last 100 messages | `loadInterview()`, `slack/state.ts` |
| Brief thread read | first 200 replies (constraints and Receipt) | `loadDecision()`, `slack/state.ts` |
| Model call timeout (Gemini, Groq) | 60 seconds | `timeoutMs`, `llm/providers/openai-compatible.ts` |
| Duplicate-event memory | 10 minutes per event ID | `DEDUPE_TTL_MS`, `slack/dedupe.ts` |
| Event IDs remembered at once | 10,000 (oldest dropped first) | `DEDUPE_MAX_IDS`, `slack/dedupe.ts` |
| Decision-log channels per Receipt | 3 | `MAX_LOG_CHANNELS`, `slack/state.ts` |
| HTTP port | 3000 unless `PORT` is set | `DEFAULT_PORT`, `slack/transport.ts` |
