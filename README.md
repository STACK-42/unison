<p align="center">
  <img src=".github/assets/nine.svg" width="112" alt="Nine, the Unison octopus">
</p>

<h1 align="center">Unison</h1>

<p align="center">
  A Slack agent that gets a team to a decision without a meeting.<br>
  <a href="https://preunison.com">preunison.com</a> ·
  <a href="https://preunison.com/demo">Live demo</a> ·
  <a href="https://docs.preunison.com">Docs</a> (team login)
</p>

<p align="center">
  <a href="https://github.com/STACK-42/unison/actions/workflows/ci.yml"><img src="https://github.com/STACK-42/unison/actions/workflows/ci.yml/badge.svg" alt="CI"></a>
</p>

Unison talks with each person privately, shares only the constraints they approve, and drafts a decision everyone can live with. A named person always makes the call, and everyone else confirms "I can live with this". Nothing is stored outside the customer's Slack.

> [!NOTE]
> Unison is pre-launch. The core loop works in a test workspace, but the bot isn't hosted anywhere yet and isn't on the Slack Marketplace.

## Repo

| Path | What | Status |
| --- | --- | --- |
| `apps/bot` | The Slack app: engine, LLM chain, Slack handlers | Core loop and decision log work; not hosted yet |
| `apps/web` | [preunison.com](https://preunison.com), Astro on Cloudflare Pages | Live |
| `apps/docs` | Internal engineering docs, Starlight. Pages are Markdown in `src/content/docs/` | Live at [docs.preunison.com](https://docs.preunison.com), team only |
| `learn/` | Plain-language lessons for the team | Ongoing |

## Run the bot

```bash
git clone https://github.com/STACK-42/unison.git
cd unison/apps/bot
npm install
cp ../../.env.example ../../.env   # add Slack tokens and free Gemini/Groq keys
npm test
npm run dev
```

Full setup, including creating the Slack app from `apps/bot/manifest.json`, is in the [quickstart](apps/docs/src/content/docs/start/quickstart.md). No Slack app yet? `npm run sim` plays a private interview in your terminal. Keys live in the repo-root `.env`, which git ignores; never commit it.

> [!IMPORTANT]
> `APP_ENV` defaults to `testing`, which only uses free Gemini and Groq and refuses Claude. Production uses only Anthropic, because free tiers may train on prompts and must never see real Slack data. Don't loosen this guard in `src/llm/config.ts`.

## Run the bot as a container

The bot also ships as one Docker image, in HTTP mode. CI publishes it from `main` to `ghcr.io/stack-42/unison-bot`, and the same image can run in a customer's own cloud.

```bash
docker run --env-file .env -p 3000:3000 ghcr.io/stack-42/unison-bot:latest
curl localhost:3000/healthz   # ok
```

Pulling needs `docker login ghcr.io` while the repo is private, or build it yourself with `docker build -t unison-bot apps/bot`. Environment, the Slack manifest switch to HTTP, and hosting notes are in [Run the container](apps/docs/src/content/docs/start/container.md).

## Run the docs

```bash
cd apps/docs
npm install
npm run dev      # live preview
npm run build    # static site in dist/, plus /llms.txt for AI tools
npm run deploy   # publish to docs.preunison.com (needs `npx wrangler login`)
```

The docs are internal. [docs.preunison.com](https://docs.preunison.com) sits behind Cloudflare Access, so only email addresses on the access policy can open it, `/llms.txt` included. Without a login, read the Markdown in [`apps/docs/src/content/docs`](apps/docs/src/content/docs).

> [!WARNING]
> Cloudflare Access protects hostnames, not the Pages project. Before you add a new domain to the `unison-docs` project, add it to the Access application, or that address will be public.

## CI/CD

Every push to `main` and every pull request runs [CI](.github/workflows/ci.yml): the bot's typecheck and tests, the website build with its function types, and the docs build. [Bot image](.github/workflows/bot-image.yml) builds the bot's container on PRs that touch `apps/bot` and publishes it to the GitHub container registry from `main`.

Changes under `apps/web` deploy to preunison.com through [deploy-web](.github/workflows/deploy-web.yml) once Cloudflare credentials are set: a repo secret `CLOUDFLARE_API_TOKEN` (Cloudflare Pages: Edit) and a repo variable `CLOUDFLARE_ACCOUNT_ID`. Until then the deploy job is skipped.

> [!CAUTION]
> `npm run deploy` in `apps/web` publishes straight to the live site, and the workflow does the same on every web change to `main`. Check with `npm run preview` first.

## Contact

[hello@preunison.com](mailto:hello@preunison.com)
