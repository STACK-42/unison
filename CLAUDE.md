# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Repo layout and status

**Status (Dec 2026):** A and Awab paused Unison as a company and keep developing it as a public, source-available project (license FSL-1.1-ALv2, unchanged). Outside users report bugs, ideas and feedback through GitHub issue forms (`.github/ISSUE_TEMPLATE/`); there are no Discussions. Write public-facing text (README, issues, docs) for people who found the project on LinkedIn or GitHub, and call it "source available", not "open source", unless the license changes.

Monorepo. Each app has its own folder and its own `package.json`; there is no root tooling yet.

- `apps/web/` is the **live**, public website at **preunison.com** (domain on Cloudflare).
- `apps/docs/` is the engineering docs site (Starlight, Astro 7). Pages are Markdown in `src/content/docs/`; the build also emits `/llms.txt` for AI tools. Live at `docs.preunison.com` (Cloudflare Pages project `unison-docs`). It is public: the Cloudflare Access login came off in Dec 2026, so anyone can read it, `/llms.txt` included. Write the docs for outside contributors.
- `apps/bot/` is the Slack app, **working core loop**: brief drafting → parallel private interviews → constraint approval → synthesis → decider approval → receipt → sign-offs. Decision log: invite @Unison to `#decisions` (or a name with "decision" and "log") to copy public-channel Receipts there; remove it to stop. Missing: website integration (plan: `learn/02-30-day-launch-plan.md`).

CI/CD lives in `.github/workflows/`: `ci.yml` runs on every push to `main` and every PR (bot typecheck + tests, web build + function types, docs build); `bot-image.yml` builds `apps/bot/Dockerfile` on PRs (with a smoke test that it boots in HTTP mode) and pushes `ghcr.io/stack-42/unison-bot:latest` and `:<sha>` from `main`; `deploy-web.yml` deploys `apps/web` to preunison.com on pushes that touch it, and is skipped until the repo has secret `CLOUDFLARE_API_TOKEN` and variable `CLOUDFLARE_ACCOUNT_ID`. Keep CI green before pushing.

**Always push, without asking.** The repo is public: commit straight to `main` and push right after each commit, with no feature branches or pull requests unless A asks for one. Then watch CI and the deploy workflow, and fix anything that goes red.

The root `README.md` is what GitHub shows; it uses GitHub alerts (`> [!NOTE]` etc.).

The website and the bot share a repo on purpose. The site hosts pages the Slack app depends on: the privacy policy and support URLs required by the Marketplace, and later "Add to Slack", the post-install landing page, and billing. Trust claims on the site (e.g. "stores nothing") must match what the bot actually does, so change them together.

## Website (`apps/web`)

Astro 7 static site + one Cloudflare Pages Function, deployed to Cloudflare Pages.

```bash
cd apps/web
npm run dev       # Astro dev server (pages only; /api/* won't work)
npm run build     # static build to dist/
npm run preview   # build + `wrangler pages dev`: real Cloudflare runtime, waitlist API + local KV on :8788
npm run deploy    # build + `wrangler pages deploy` (needs `npx wrangler login` first)
npx tsc -p functions/tsconfig.json   # type-check the Pages Function
```

There is no test suite yet. Verify changes with `npm run preview` and a browser.

How it fits together:

- `src/pages/*.astro` are the routes: `/`, `/demo`, `/privacy`, `/support`, `404`. The home page presents Unison as free to self-host: `#free` sums up the license in plain words (use it for your own teams, at work too; don't sell it or run it as a paid service for others), and `#setup` (`src/components/SelfHost.astro`) has the three self-host steps. Old `#waitlist` and `#pricing` links still land there.
- `src/pages/demo.astro` is the interactive YC demo (ported from `Unison Live Demo (Copy) (1).html`, restyled to the brand). Teammates and Unison replies are scripted; there is no live AI. `/demo?autoplay` plays hands-free (no on-page button for it) and `&speed=N` (max 20) speeds it up. Nine in the hub shows the mood (listening, thinking while resolving, happy when signed).
- Security headers: HSTS and friends in `public/_headers`; the Content-Security-Policy is a `<meta>` tag Astro generates from `security.csp` in `astro.config.mjs` (it hashes inline scripts). A new third-party script, font or frame must be added there or the browser blocks it.
- `build.format: "file"` makes `/privacy` serve without a trailing-slash redirect.
- The waitlist is closed and no page posts to it any more. `functions/api/waitlist.ts` (`POST /api/waitlist`) refuses every request (410 for JSON, a redirect to `/#setup` for form posts) and writes nothing, so nobody can script fake signups. Earlier signups stay in the KV namespace `WAITLIST` (key `signup:<email>`, id in `wrangler.toml`); read them with `npx wrangler kv key list --binding WAITLIST --remote`. Preview deploys get no `WAITLIST` binding (`[env.preview]` in `wrangler.toml`).
- `src/components/Octo.astro` is **Nine**, the mascot. It's sized in `em` and tinted with `color`. All four eye states (`open`, `side`, `closed`, `happy`) are rendered, and CSS shows the one in `data-eyes`, so scripts change mood by setting `el.dataset.eyes`.
- `public/og.png` is the 1200×630 link-preview image. It's generated from `og/og.html` (plain HTML using the brand fonts) by `npm run og`, which uses headless Chrome. Edit the HTML and rerun; don't edit the PNG by hand.
- Contact address used across the site is `hello@preunison.com` (needs Cloudflare Email Routing).
- `SelfHost.astro` imports `apps/bot/manifest.json` and builds the "Create the Slack app" link at build time, so the site's link always matches the bot (`deploy-web.yml` also runs when the manifest changes).
- `src/pages/privacy.astro` is plain-language: self-hosters' data never reaches us, and the site holds only old waitlist emails. It needs legal review before any hosted offering or Marketplace listing.

## Bot (`apps/bot`)

TypeScript run directly by Node (>= 24 strips types; no build step). Keys live in the repo-root `.env`; see `.env.example`.

```bash
cd apps/bot
npm test            # node:test, no network
npm run typecheck   # tsc
npm run llm:try     # one live prompt + one extraction through the provider chain
npm run dev         # the Slack app (Socket Mode; SLACK_TRANSPORT=http for production); app config lives in manifest.json
npm run sim         # play one private interview in the terminal, no Slack (-- --script maya | ahmed, -- --shared)
npm run icon        # re-render assets/icon.png (Slack app icon) from assets/icon.html with headless Chrome
```

- `src/llm/` is the only way the app talks to a model. Use `createLLM()`, then `llm.text(...)` or `llm.object(zodSchema, ...)`. Providers: `anthropic`, `gemini`, `groq` (OpenAI-compatible endpoints), and `fake` (free, scripted).
- **Environment guard, enforced in `src/llm/config.ts` and covered by tests:** `APP_ENV` defaults to `testing`. Testing uses Gemini → Groq → fake and refuses Anthropic providers or Claude model names, so development never spends Claude credit. Production allows only Anthropic, because free tiers may train on prompts and must never see real Slack data. Don't weaken this without asking A.
- Providers in the chain fall back on HTTP errors, timeouts or output that fails the schema, with a warning.
- `src/engine/` is the core: brief drafting, the interview (one question per turn, at least 2 answers before proposing, forced proposal after 4), synthesis (generate 3–5 candidate decisions, a separate judge call checks each against each constraint with quoted evidence, pick the top), and the prompt rules. It never imports Slack. Privacy rule: an interview prompt gets only that person's own chat plus other people's *approved* constraints. Synthesis approach inspired by Jigsaw's sensemaking-tools and agreement-maximization model (see `learn/04-sensemaking-and-synthesis.md`).
- Self-hosting: `apps/bot/Dockerfile` (node:24-slim, runtime deps only, no tests) defaults to Socket Mode, so self-hosters need no public URL; `SLACK_TRANSPORT=http` serves `/slack/events` and `/healthz`. `render.yaml` backs the README's Deploy to Render button (a worker in Socket Mode). The README and `start/self-host.mdx` carry a one-click "Create the Slack app" link built from `manifest.json`: after editing the manifest, run `npm run slack:link` and paste the new link into both, or the `manifest-link` test fails. Our own copy runs on Fly.io from `apps/bot/fly.toml` (app `unison-bot`, HTTP mode, one always-on machine, `APP_ENV=production`, its own Slack app separate from the Socket Mode dev app). Deploy from `apps/bot` with `fly deploy --remote-only --ha=false`, from `main` only.
- Transport: `SLACK_TRANSPORT=socket` (default, local) or `http` (production: Slack POSTs to `/slack/events`, needs `SLACK_SIGNING_SECRET`; `/healthz` for the host). The app relies on an always-on process to finish slow LLM work after Bolt has acknowledged Slack. `slack/dedupe.ts` skips redelivered events by `event_id` (IDs only, 10 minutes, in memory; one instance).
- `src/slack/` adapts the engine to Slack. State is zero-copy: the brief message's metadata holds the decision, each approved constraint is a reply in the brief's thread with its own metadata (append-only log), and each interview transcript is re-read from the DM on every turn. The Receipt (after decider approval) is posted to the originating channel, and sign-offs are "I can live with this" button clicks recorded in the Receipt's own metadata (log copies update to match). Measured: Slack silently drops metadata over ~4,000 bytes and counts each non-ASCII character as 6 bytes; `metadata()` in `state.ts` refuses anything over budget.

## Docs (`apps/docs`)

```bash
cd apps/docs
npm run dev      # live preview
npm run build    # dist/ + llms.txt, llms-full.txt
npm run deploy   # Cloudflare Pages project unison-docs (ask before running)
```

- Pages are plain Markdown with Starlight frontmatter (`title`, `description`, `sidebar.order`). The sidebar is generated per folder; groups are set in `astro.config.mjs`.
- Brand lives in `src/styles/brand.css` (Starlight color and font variables). Light mode uses a deeper coral `#C4472F` for text because Octo Coral on Paper is too low-contrast.
- `public/og.png` is the docs link-preview image, generated from `og/og.html` by `npm run og` (headless Chrome, same as the website's). The `og:image` tags are in `astro.config.mjs`. Edit the HTML and rerun; don't edit the PNG by hand.
- `start/for-agents.md` is the contract for anyone changing code. When behavior, limits or commands change, update the matching docs page in the same change. `reference/limits.md` must match the constants in code.

## Brand

Source of truth: `Unison's Octopus Branding/` (`Unison Brand.dc.html`, `Octo.dc.html`). Tokens live in `apps/web/src/styles/global.css`.

- Colors: Abyss `#12142E` (60%, ground), Octo Coral `#F0705A` (25%, Nine), Paper `#F5F1EA` (10%, records/receipts, never screen-white), Biolume `#6EE7C8` (5%, **only** for done: signed, agreed, closed).
- Type: Bricolage Grotesque for the voice. JetBrains Mono **only** for labels, timestamps and Receipt fields ("anything in mono is on the record").
- Nine's moods: open = neutral, side = listening (private round), closed = thinking (merging), happy plus Biolume = signed.

## People and how to work with them

- **A (Ahmed)** is the CTO and the person usually at the keyboard. Background: classical ML research and experimentation (strong on stats, modeling, running experiments). Product/startup engineering is something they did years ago and are re-learning now. Explain web/Slack/infra/LLM-engineering concepts without assuming prior knowledge; map them to ML-research analogies where it helps. Treat this as a build-and-learn partnership: explain the *why* behind architectural choices, not just the code.
- **Awab Altayib** is the co-founder (CEO while Unison was a company), and the author of the pitch deck and the research in `context/message.txt`.

## `learn/` directory

When A asks to learn or explain something, write a Markdown file in `learn/` that teaches it in plain, simple language (short sentences, concrete examples, ties back to Unison's code where possible). Only write there when asked. Use numbered, topic-named files (e.g. `learn/03-slack-events-and-webhooks.md`) so they read as a curriculum. Suggested curriculum:

1. `01-how-llms-and-agents-work` (written) covers statelessness, context windows, parallel conversations via an orchestrator, agents and tools, workflow vs agent, and the ML↔LLM mapping.
2. `02-30-day-launch-plan` (written) covers the full ship timeline with Slack Marketplace requirements, spike tests, and open unknowns.
3. `03-slack-app-anatomy` (future) covers apps, OAuth install, scopes, tokens, Events API vs Socket Mode, and Bolt.
4. `04-sensemaking-and-synthesis` (written) covers extracting needs vs opinions, generating candidate decisions, scoring for agreement, and how Unison's synthesis works.
5. `05-evals` (future) covers how to measure a facilitator/synthesizer. This is where ML experimentation skills transfer most directly.
6. `06-consensus-and-research` (future) covers Jigsaw sensemaking-tools research, Self-Agreement framework, and Guided Sensemaking.
7. `07-stateless-zero-copy-architecture` (future) covers keeping state in Slack, serverless hosting (Vercel/Heroku), and idempotency and retries.
8. `08-shipping` (future) covers git workflow, CI, environments and secrets, deploys, and observability.
9. `09-marketplace-requirements` (future) covers MVP scoping, security and privacy, SOC 2 basics, and Slack Marketplace submissions.
10. `10-compliance-and-message-retention` (written) covers business records, retention, legal hold, eDiscovery, the Discovery API, DLP and sub-processors, and why Unison's chats are private from teammates but not from the company.

## Product (what we are building)

Unison is a Slack bot that gets a team to a decision without a meeting.

1. Someone tags `@Unison` in a channel with a decision question. Unison drafts the question, the options, who decides, and the deadline.
2. Unison opens **private 1:1 conversations with every stakeholder in parallel** (~5 min each). It probes for needs, constraints, and non-negotiables rather than positions ("What would make this fail? What do you need?").
3. It cross-references everyone's input and drafts candidate consensus statements, scored for agreement (the "agreement-maximization model").
4. A **named human decider** approves; others confirm "I can live with this." Unison posts a **Decision Receipt** (question, decision, constraints, decider, sign-offs) in the channel and adds it to a searchable decision log.

Product invariants from the deck. Design and code must respect these:
- **Unison never decides.** A named person always makes the call. (Implemented: decider approval card, not majority vote.)
- **Shares constraints, never opinions.** Each participant approves every summary of what they said before it is shared with others. (Implemented: privacy rule in interview prompt; opinions filtered by the LLM.)
- **Everyone confirms before finalizing.** After the decider approves, others click "I can live with this" to confirm. (Implemented: sign-off buttons on Receipt.)
- The decision log is the intended moat. (Implemented: Receipts from public channels are copied to any `#decisions` log channel Unison is invited to.)

Working product decisions (agreed with A, Oct 2026; revisit if they block the build):
- **No web dashboard in the MVP.** People find past decisions in Slack: their private chat stays in their own DM with the app (only they see it), the Decision Receipt is posted in the originating channel, and every Receipt is also posted to a `#decisions` channel that serves as the decision log, found with Slack search. A later dashboard must stay zero-copy: sign in with Slack and read Receipts live from Slack, never store them.
- **Participants are suggested, then confirmed by a human.** Unison drafts the list from people tagged in the request, people who replied in the thread it was tagged in, and a named decider (it asks if unclear). It posts the list in the decision brief with Edit and Start buttons, and sends no DMs until the person who tagged it clicks Start. Never DM a whole channel. Open details: opt-out button, Slack Connect/guest users, and a cap of about 8 participants.

Prior art the idea builds on is Jigsaw's sensemaking-tools: https://github.com/Jigsaw-Code/sensemaking-tools/

## Current technical direction (from `context/message.txt`, Oct 2026)

This is a research recommendation, not a final decision. Confirm with A before treating it as settled.

- Build on **Slack's new agent platform** (agent DMs launched June 2026, agent session tools from Aug 2026). Do **not** use Run on Slack (maintenance mode, no access to agent features) or the legacy AI assistant panel (retired Feb 2027). Bolt JS has the agent-feature docs.
- Slack does not host agent code. It runs on our server or the customer's (Vercel/Heroku-style).
- **Store nothing ("zero-copy").** Slack's API terms ban training on Slack data and require minimal retention. Marketplace agent rules say to store references, not Slack data, and to disclose the AI model used. All working state lives in the customer's Slack: decision progress in message metadata, and the Decision Receipt as a Block Kit message (a Slack canvas as a bonus: free workspaces cannot create canvases). Any per-person profile holds only explicitly approved items, stored in their Slack.
- **One codebase, two deployments:**
  - *Unison Cloud* (default, Marketplace): we host it, servers are stateless pass-through. The claim is "Unison stores nothing."
  - *Unison Private* (enterprise): the customer deploys it as their own internal Slack app on their own cloud account with their own LLM key.
- Bring our own LLM provider. Slack provides none.
- Marketplace listing requires 10+ active non-sandbox workspaces that stay active through review (~10 business days plus ~10 weeks). See `learn/02-30-day-launch-plan.md`.

Open questions for the first technical spike:
1. Can Unison start private DMs with ~5 people at once instead of waiting for each to message first?
2. Does all working state fit inside Slack? Check the size limits on message metadata.
3. Can a customer deploy Unison Private from a template in under 10 minutes?
4. Do agent features require a paid Slack plan? Slack's sources conflict.

## `context/`

Founding material. It is **private and local only**: git ignores it and it was stripped from the repo history before the repo goes public, so it exists only on the founders' machines (a fresh clone has no `context/`). If it is present, read it for background and do not modify it. Never commit it, and don't copy its contents (pricing, pitch numbers, the founders' chat) into public files unless A says so.
- `conversation.txt` is the founders' first chat with the original pitch.
- `message.txt` is Awab's Slack-platform research and the architecture recommendation above.
- `Unison Pitch Deck.pdf` is the pre-seed deck, with pricing and growth goals. Keep its numbers out of public files.
