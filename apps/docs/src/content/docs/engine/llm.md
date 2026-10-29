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

Warnings and errors never quote a rejected reply. A reply can repeat what someone said in their private round, so the log says only what failed: "not valid JSON", or which schema field was wrong.

| Provider | Default model | Key |
| --- | --- | --- |
| `gemini` | `gemini-3.5-flash-lite` | `GEMINI_API_KEY` |
| `groq` | `openai/gpt-oss-120b` | `GROQ_API_KEY` |
| `fake` | `fake-scripted` | none (fills the schema with placeholders) |
| `anthropic` | `claude-opus-5-5` | `ANTHROPIC_API_KEY` |

Override a model with `<PROVIDER>_MODEL`, and the order with `LLM_PROVIDERS=groq,fake`.

## The environment guard

`APP_ENV` defaults to `testing`.

- **testing** allows `gemini`, `groq`, `fake`. It refuses `anthropic` and any model name that looks like Claude. Development never spends Claude credit.
- **production** allows only `anthropic`, and requires its key. Free tiers may train on prompts, so they must never see real customer Slack data.

The guard lives in `src/llm/config.ts` and is covered by tests. Treat it as a security boundary.

## Cost per decision

Every reply a provider returns is billed to the step that asked for it, including replies the schema rejected. The Slack app wraps each step (`brief`, `interview`, `synthesis`) in `trackUsage()` from `src/llm/usage.ts`, which logs one line when the step ends:

```
[usage] {"decision":"C0123/1730000000.0001","step":"interview","calls":1,"inputTokens":2140,"outputTokens":180,"costUsd":0.00608,"models":["anthropic/claude-sonnet-5-5"]}
```

The decision is `<channel>/<brief ts>`. The line holds IDs and numbers only, never message text. Add up a log with `npm run cost < bot.log`.

Prices live in `PRICES` in `usage.ts` (Anthropic list prices, USD per million tokens). Free-tier providers count as $0, so testing runs show token counts but no cost. Update `PRICES` when Anthropic's prices change.
