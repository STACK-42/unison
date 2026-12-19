---
title: LLM providers
description: The provider chain, the testing/production guard, and how to call a model.
sidebar:
  order: 4
---

All model calls go through `src/llm/`:

```ts
const llm = createLLM(loadLlmConfig());
const reply = await llm.text({ system, messages, maxTokens });            // plain text
const { value } = await llm.object(zodSchema, { system, messages, maxTokens }); // validated JSON
```

`llm.object` sends the Zod schema as a JSON schema (structured output) and validates the reply. Output that fails validation counts as a failure.

## Fallback chain

Providers are tried in order. On an HTTP error, timeout or invalid output, the next one runs and a warning is logged. If all fail, the error lists every failure.

| Provider | Default model | Key |
| --- | --- | --- |
| `gemini` | `gemini-3.5-flash-lite` | `GEMINI_API_KEY` |
| `groq` | `openai/gpt-oss-120b` | `GROQ_API_KEY` |
| `fake` | `fake-scripted` | none (fills the schema with placeholders) |
| `anthropic` | `claude-opus-5-5` | `ANTHROPIC_API_KEY` |

Override a model with `<PROVIDER>_MODEL`, and the order with `LLM_PROVIDERS=groq,fake`.

In production, a second Claude model follows the first (`claude-sonnet-5-5`, or `ANTHROPIC_FALLBACK_MODEL`; `none` turns it off), so one model's outage doesn't stop the bot.

## Per-step models

Every engine call names its step (`brief`, `interview`, `candidates`, `judge`, `notes`) in `CompletionRequest.step`. Set `<PROVIDER>_MODEL_<STEP>` to give one step its own model, for example `ANTHROPIC_MODEL_INTERVIEW=claude-sonnet-5-5`. Unset steps use the main model. Run `npm run eval:judge` before changing the judge's model.

## Traces

`LLM.run()` records one trace per call: step, provider, model, time, input and output tokens, outcome (`ok`, `http`, `timeout`, `schema`, `error`) and whether it was a fallback. `createLLM()` logs each as one `[trace]` line. A trace holds numbers only, never prompt or answer text or error messages, so it keeps "stores nothing" true. `llm.child({ decision, sink })` tags traces with a decision (the brief's ts) and adds a sink; synthesis uses it to log a per-decision total with an estimated cost, and `npm run sim` prints a per-step summary. Prices are in `src/llm/trace.ts`.

## The environment guard

`APP_ENV` defaults to `testing`.

- **testing** allows `gemini`, `groq`, `fake`. It refuses `anthropic` and any model name that looks like Claude. Development never spends Claude credit.
- **production** allows only `anthropic` (two Claude models, see above), and requires its key. Free tiers may train on prompts, so they must never see real customer Slack data.

The guard lives in `src/llm/config.ts` and is covered by tests. Treat it as a security boundary.
