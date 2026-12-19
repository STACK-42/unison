---
title: Run the container
description: Run or host the Slack app as one Docker image, for Unison Cloud or a customer's own cloud.
sidebar:
  order: 3
---

The Slack app ships as one Docker image. The same image serves both deployments: Unison Cloud, which we host, and Unison Private, which a customer runs in their own cloud with their own Slack app and LLM key.

The image runs in HTTP mode (`SLACK_TRANSPORT=http`): Slack POSTs to `/slack/events` and the host checks `/healthz`. It needs an always-on host, not a serverless function, because the work goes on after Slack gets its "got it". See [Socket Mode and HTTP](/slack/app/#socket-mode-and-http).

## Get the image

CI publishes it from `main` (workflow `bot-image.yml`):

```bash
docker pull ghcr.io/stack-42/unison-bot:latest   # or :<commit sha>
```

While the repo is private, so is the image. Log in first with a GitHub token that has `read:packages`:

```bash
echo "$GITHUB_TOKEN" | docker login ghcr.io -u <github-user> --password-stdin
```

Or build it from a clone:

```bash
docker build -t unison-bot apps/bot
```

## Environment

| Variable | Needed | Notes |
| --- | --- | --- |
| `SLACK_BOT_TOKEN` | yes | `xoxb-…`, from **Install App** |
| `SLACK_SIGNING_SECRET` | yes | **Basic Information → Signing Secret** |
| `APP_ENV` | yes, for real data | `production` allows only Anthropic. The default `testing` uses free Gemini and Groq and is for sandboxes only. |
| `ANTHROPIC_API_KEY` | in production | The customer's own key for Unison Private |
| `GEMINI_API_KEY`, `GROQ_API_KEY` | in testing | |
| `PORT` | no | Default `3000` |

`SLACK_TRANSPORT` is already `http` in the image. `SLACK_APP_TOKEN` isn't used.

## Run it

```bash
docker run --env-file .env -p 3000:3000 ghcr.io/stack-42/unison-bot:latest
curl localhost:3000/healthz   # ok
```

`--env-file` takes the same `.env` as local development. Leave out `SLACK_TRANSPORT=socket` if it's in there, or the container opens a WebSocket instead of serving HTTP.

Then point the Slack app at the container's public HTTPS address. In the manifest set `socket_mode_enabled` to `false`, and set `settings.event_subscriptions.request_url` and `settings.interactivity.request_url` to `https://<host>/slack/events`. Paste the manifest under **App Manifest** and reinstall.

To try HTTP mode from a laptop, give the container a public URL with a tunnel such as `cloudflared tunnel --url http://localhost:3000`, and use that hostname.

## Hosting notes

- Run **one** instance. Duplicate events are skipped by an in-memory list of event IDs (`slack/dedupe.ts`), which a second instance wouldn't share.
- A restart drops turns that were in flight. Fine at beta scale.
- The container stores nothing. All state lives in the customer's Slack ([zero-copy state](/architecture/zero-copy-state/)), so it can be replaced at any time.
- Any host that runs a container and keeps it awake works: Fly.io, Railway, Render, a VM, or the customer's AWS, GCP or Azure. Turn off scale-to-zero or sleep on idle.
