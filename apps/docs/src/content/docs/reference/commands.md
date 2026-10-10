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
| `npm run icon` | Re-render `assets/icon.png` from `assets/icon.html` (headless Chrome) |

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
| `npm run deploy` | Build and deploy to Cloudflare Pages project `unison-docs` |
