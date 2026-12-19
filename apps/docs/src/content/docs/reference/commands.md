---
title: Commands
description: Every script in the monorepo.
sidebar:
  order: 1
---

## `apps/bot`

| Command | What it does |
| --- | --- |
| `npm run dev` | Run the Slack app. Socket Mode by default; `SLACK_TRANSPORT=http` serves `/slack/events` and `/healthz` instead |
| `npm test` | Unit tests with `node:test`, no network |
| `npm run typecheck` | `tsc` |
| `npm run sim` | Play a private interview in the terminal. Add `-- --script maya` or `ahmed`, and `--shared` |
| `npm run llm:try` | One live prompt and one extraction through the provider chain |
| `npm run eval:judge` | Check the synthesis judge against `evals/judge.jsonl` and print a confusion matrix. Add `-- --tag attack` for one kind of row |
| `npm run icon` | Re-render `assets/icon.png` from `assets/icon.html` (headless Chrome) |
| `docker build -t unison-bot .` | Build the container image (HTTP mode). See [Run the container](/start/container/) |

## `apps/web` (preunison.com)

| Command | What it does |
| --- | --- |
| `npm run dev` | Astro dev server (pages only) |
| `npm run preview` | Build and run on the real Cloudflare runtime, with the waitlist API |
| `npm run deploy` | Build and deploy to Cloudflare Pages |

## `apps/docs` (this site)

| Command | What it does |
| --- | --- |
| `npm run dev` | Docs dev server with live reload |
| `npm run build` | Static build to `dist/`, including `/llms.txt` |
| `npm run preview` | Serve the built `dist/` locally |
| `npm run deploy` | Build and deploy to Cloudflare Pages project `unison-docs` (docs.preunison.com). Ask before running |

## CI/CD (GitHub Actions)

| Workflow | When | What it does |
| --- | --- | --- |
| `.github/workflows/ci.yml` | Every push to `main` and every pull request | Bot `typecheck` and `npm test`, website build and function types, docs build |
| `.github/workflows/deploy-web.yml` | Pushes to `main` that touch `apps/web`, or run by hand | Builds and deploys preunison.com. Skipped until the repo has secret `CLOUDFLARE_API_TOKEN` and variable `CLOUDFLARE_ACCOUNT_ID` |

The docs site and the bot have no deploy workflow yet. The docs are deployed by hand with `npm run deploy`, and the bot has no server.
