# Unison

A Slack agent that gets a team to a decision without a meeting.

Unison talks with each person privately, shares only the constraints they approve, and drafts a decision everyone can live with. A named person always makes the call, and everyone else confirms "I can live with this". Nothing is stored outside the customer's Slack.

**Docs:** `apps/docs` ([docs.preunison.com](https://docs.preunison.com) once deployed). Start with the quickstart, and read *Rules for agents* before changing code.

## Repo

| Path | What | Status |
| --- | --- | --- |
| `apps/bot` | The Slack app: engine, LLM chain, Slack handlers | Core loop works in a sandbox |
| `apps/web` | [preunison.com](https://preunison.com), Astro on Cloudflare Pages | Live |
| `apps/docs` | These docs, Starlight. Pages are Markdown in `src/content/docs/` | New |
| `learn/` | Plain-language lessons for the team | Ongoing |
| `context/` | Founding material. Read-only | |

## Run the bot

```bash
git clone https://github.com/STACK-42/unison.git
cd unison/apps/bot
npm install
cp ../../.env.example ../../.env   # add Slack tokens and free Gemini/Groq keys
npm test
npm run dev
```

Full setup, including creating the Slack app from `apps/bot/manifest.json`: `apps/docs/src/content/docs/start/quickstart.md`.

## Run the docs

```bash
cd apps/docs
npm install
npm run dev      # live preview
npm run build    # static site in dist/, plus /llms.txt for AI tools
```

## Contact

hello@preunison.com
