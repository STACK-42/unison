<p align="center">
  <img src=".github/assets/nine.svg" width="112" alt="Nine, the Unison octopus">
</p>

<h1 align="center">Unison</h1>

<p align="center">
  A Slack agent that gets a team to a decision without a meeting.<br>
  <a href="https://preunison.com/demo">Live demo</a> ·
  <a href="https://docs.preunison.com">Docs</a> ·
  <a href="https://github.com/STACK-42/unison/issues/new/choose">Feedback</a>
</p>

<p align="center">
  <a href="https://github.com/STACK-42/unison/actions/workflows/ci.yml"><img src="https://github.com/STACK-42/unison/actions/workflows/ci.yml/badge.svg" alt="CI"></a>
</p>

Someone tags `@Unison` in a channel with a question, like "Which pricing model do we launch with?". Unison then talks with each person in a private chat and asks what they need and what would make an option fail for them. It turns each answer into one line, a constraint, and the person approves or edits that line before anyone else sees it. Once everyone has shared, Unison drafts a decision that meets as many constraints as it can. A named person approves it, and everyone else clicks "I can live with this". The result is a Decision Receipt in the channel.

All of the state lives in your own Slack. Unison has no database.

> [!NOTE]
> Unison started as a startup and is now a source-available project that we keep building in public. It isn't hosted for you and isn't on the Slack Marketplace, so you run it yourself, in your own Slack workspace, with your own model keys.

## Try it

You have three options, from least effort to most:

1. **Watch the demo.** [preunison.com/demo](https://preunison.com/demo) plays a whole decision in your browser, with no install.
2. **Run an interview in your terminal.** This needs Node 24 or newer and a free [Gemini](https://aistudio.google.com/apikey) or [Groq](https://console.groq.com/keys) key, but no Slack:

   ```bash
   git clone https://github.com/STACK-42/unison.git
   cd unison/apps/bot
   npm install
   cp ../../.env.example ../../.env   # add GEMINI_API_KEY or GROQ_API_KEY
   npm run sim                        # you answer; or: npm run sim -- --script maya
   ```

3. **Run it in your Slack workspace.** Create a Slack app from [`apps/bot/manifest.json`](apps/bot/manifest.json), add its tokens to `.env`, and run `npm run dev`. The [quickstart](apps/docs/src/content/docs/start/quickstart.md) has every step.

> [!IMPORTANT]
> `APP_ENV` defaults to `testing`, which uses only the free Gemini and Groq tiers and refuses Claude. Free tiers may train on what you send them, so test with made-up conversations. For real team data, set `APP_ENV=production`, which uses only Anthropic.

## Run it on a server

For a team to use it every day, run the bot as a container on any host that stays awake. CI publishes the image from `main` to `ghcr.io/stack-42/unison-bot`. It serves Slack over HTTP on port 3000:

```bash
docker run --env-file .env -p 3000:3000 ghcr.io/stack-42/unison-bot:latest
```

You can also build it yourself with `docker build -t unison-bot apps/bot`. [Run the container](apps/docs/src/content/docs/start/container.md) covers the environment, pointing your Slack app at the server, and hosting notes.

## Tell us what you think

We'd like to hear from anyone who tries it, even if you only watched the demo. Pick a form on the [new issue page](https://github.com/STACK-42/unison/issues/new/choose):

- **Feedback:** what worked, what felt wrong, and whether your team would use it.
- **Idea or enhancement:** a problem you'd like Unison to solve.
- **Bug report:** something that broke, with steps to reproduce it.

To fix something yourself, read [CONTRIBUTING.md](CONTRIBUTING.md). Issues labelled [good first issue](https://github.com/STACK-42/unison/labels/good%20first%20issue) are a good place to start. Report security or privacy problems privately, as [SECURITY.md](SECURITY.md) explains.

## What's in the repo

| Path | What |
| --- | --- |
| `apps/bot` | The Slack app: the engine (interview, synthesis, judge), the LLM provider chain and the Slack handlers |
| `apps/bot/evals` | Hand-labelled examples that measure the synthesis judge (`npm run eval:judge`) |
| `apps/docs` | Engineering docs (Starlight), live at [docs.preunison.com](https://docs.preunison.com). Pages are Markdown in `src/content/docs/` |
| `apps/web` | [preunison.com](https://preunison.com) and the demo (Astro on Cloudflare Pages) |
| `learn/` | Plain-language lessons on LLMs, synthesis and compliance, written while building it |

[How it works](apps/docs/src/content/docs/concepts/how-it-works.md) walks through one decision, and [Rules for agents](apps/docs/src/content/docs/start/for-agents.md) lists what a change must never break.

## Develop

```bash
cd apps/bot
npm test             # unit tests, no network
npm run typecheck
npm run eval:judge   # judge vs. labelled examples (uses your model keys)
```

```bash
cd apps/docs
npm install
npm run dev          # live preview
npm run build        # static site in dist/, plus /llms.txt for AI tools
```

Every push to `main` and every pull request runs [CI](.github/workflows/ci.yml): the bot's typecheck and tests, the website build and the docs build. [Bot image](.github/workflows/bot-image.yml) builds the bot's container on pull requests that touch `apps/bot`, and publishes it from `main`. Changes under `apps/web` deploy to preunison.com through [deploy-web](.github/workflows/deploy-web.yml).

> [!CAUTION]
> `npm run deploy` in `apps/web` publishes straight to the live site. Check with `npm run preview` first.

## License

Unison is source available under the [Functional Source License (FSL-1.1-ALv2)](LICENSE.md). You may use, change and self-host it for any purpose, including inside your company, except offering it to others as a competing commercial product or service. Two years after each version is released, that version also becomes available under the Apache License 2.0.

## Contact

[hello@preunison.com](mailto:hello@preunison.com)
