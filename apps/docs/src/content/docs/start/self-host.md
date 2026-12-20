---
title: Self-host Unison
description: Run Unison in your own Slack workspace with your own keys, in about ten minutes.
sidebar:
  order: 0
---

Nobody hosts Unison for you. You run your own copy: your Slack app, your model key, your server. Unison keeps all of its state in your Slack messages, so there is no database to set up.

You need:

- A Slack workspace where you're allowed to install apps.
- An [Anthropic API key](https://console.anthropic.com/settings/keys). Unison sends each person's private chat to Claude to write its questions and drafts, so use a key your team may send work conversations to.
- Somewhere to run it. A laptop is enough to try it out. For your team you need a machine or host that stays on (more on that in step 2).

Unison is free to self-host under the [FSL-1.1-ALv2 license](https://github.com/STACK-42/unison/blob/main/LICENSE.md). You can use and change it for your own teams, at work too, but you can't sell it or offer it to others as a commercial product or hosted service. The same steps are on [preunison.com](https://preunison.com/#setup).

## 1. Create the Slack app

1. Open **[Create the Unison Slack app](https://api.slack.com/apps?new_app=1&manifest_json=%7B%22_metadata%22%3A%7B%22major_version%22%3A2%2C%22minor_version%22%3A1%7D%2C%22display_information%22%3A%7B%22name%22%3A%22Unison%22%2C%22description%22%3A%22Gets%20a%20team%20to%20a%20decision%20through%20private%201%3A1%20chats.%22%2C%22background_color%22%3A%22%2312142E%22%2C%22long_description%22%3A%22Unison%20helps%20a%20team%20reach%20a%20decision%20without%20a%20meeting.%5Cn%5CnTag%20%40Unison%20in%20a%20channel%20with%20a%20question%20and%20the%20people%20involved%2C%20for%20example%3A%20%5C%22%40Unison%20Should%20we%20move%20the%20launch%20to%20March%3F%20%40Maya%20%40Sam%5C%22.%20Unison%20drafts%20a%20brief%20with%20the%20question%2C%20the%20participants%2C%20who%20decides%20and%20the%20deadline.%20It%20sends%20no%20messages%20until%20the%20person%20who%20asked%20clicks%20Start.%5Cn%5CnEach%20participant%20then%20has%20a%20short%20private%20chat%20with%20Unison.%20It%20asks%20what%20they%20need%20and%20what%20would%20make%20an%20option%20fail%20for%20them%2C%20and%20turns%20each%20answer%20into%20a%20one-line%20constraint.%20They%20approve%20or%20edit%20every%20line%20before%20anyone%20else%20sees%20it%2C%20and%20the%20rest%20of%20the%20chat%20stays%20private.%5Cn%5CnOnce%20everyone%20has%20shared%2C%20Unison%20drafts%20a%20few%20candidate%20decisions%2C%20checks%20each%20one%20against%20every%20approved%20constraint%2C%20and%20proposes%20the%20one%20that%20meets%20the%20most.%20A%20named%20person%20makes%20the%20call%2C%20and%20everyone%20else%20can%20click%20%5C%22I%20can%20live%20with%20this%5C%22.%20The%20result%20is%20a%20Decision%20Receipt%20in%20the%20channel.%20Invite%20Unison%20to%20a%20%23decisions%20channel%20and%20it%20copies%20Receipts%20there%20as%20a%20searchable%20log.%5Cn%5CnUnison%20never%20decides%20for%20you%2C%20and%20it%20has%20no%20database%3A%20the%20brief%2C%20the%20constraints%20and%20the%20Receipt%20live%20in%20your%20Slack%20messages.%20To%20write%20its%20questions%20and%20drafts%2C%20it%20sends%20the%20relevant%20chat%20text%20to%20Anthropic's%20Claude.%22%7D%2C%22features%22%3A%7B%22bot_user%22%3A%7B%22display_name%22%3A%22Unison%22%2C%22always_online%22%3Atrue%7D%2C%22app_home%22%3A%7B%22messages_tab_enabled%22%3Atrue%2C%22messages_tab_read_only_enabled%22%3Afalse%7D%2C%22agent_view%22%3A%7B%22agent_description%22%3A%22Unison%20talks%20with%20each%20person%20privately%2C%20shares%20only%20the%20constraints%20they%20approve%2C%20and%20drafts%20a%20decision%20everyone%20can%20live%20with.%22%2C%22suggested_prompts%22%3A%5B%7B%22title%22%3A%22What%20gets%20shared%3F%22%2C%22message%22%3A%22What%20will%20you%20share%20with%20the%20others%20from%20this%20chat%3F%22%7D%2C%7B%22title%22%3A%22Who%20decides%3F%22%2C%22message%22%3A%22Who%20makes%20the%20final%20call%2C%20and%20how%3F%22%7D%5D%7D%7D%2C%22oauth_config%22%3A%7B%22scopes%22%3A%7B%22bot%22%3A%5B%22app_mentions%3Aread%22%2C%22assistant%3Awrite%22%2C%22channels%3Ahistory%22%2C%22channels%3Aread%22%2C%22chat%3Awrite%22%2C%22groups%3Ahistory%22%2C%22groups%3Aread%22%2C%22im%3Ahistory%22%2C%22im%3Awrite%22%2C%22users%3Aread%22%5D%7D%7D%2C%22settings%22%3A%7B%22event_subscriptions%22%3A%7B%22bot_events%22%3A%5B%22app_mention%22%2C%22member_joined_channel%22%2C%22message.im%22%5D%7D%2C%22interactivity%22%3A%7B%22is_enabled%22%3Atrue%7D%2C%22org_deploy_enabled%22%3Afalse%2C%22socket_mode_enabled%22%3Atrue%2C%22token_rotation_enabled%22%3Afalse%7D%7D)**. Slack opens a "Create from a manifest" window with Unison's settings already filled in. Pick your workspace and click **Next**, then **Create**.
2. In the app's settings, open **Install App** and click **Install to Workspace**, then **Allow**. Copy the **Bot User OAuth Token**. It starts with `xoxb-`.
3. Open **Basic Information** and scroll to **App-Level Tokens**. Click **Generate Token and Scopes**, give it any name, add the scope `connections:write` and click **Generate**. Copy the token. It starts with `xapp-`.
4. Still in **Basic Information**, scroll to **Display Information** and upload the icon as the **App icon**, then click **Save Changes**.

   <a href="/unison-icon.png" download="unison-icon.png">Download the Unison icon (PNG, 1024×1024)</a>

   Slack doesn't let a manifest set the icon, so this is the one step you do by hand. Without it, Unison shows up in Slack with a blank default icon.

### Slack's warnings are expected

While you create the app, Slack shows a few yellow warnings. They're normal for any app made from a shared manifest, and you can click past them:

- **"This manifest was created by a 3rd party"**: the settings came from our link instead of being typed by you. Everything in it is visible in the window before you click **Create**, and the same file is [`apps/bot/manifest.json`](https://github.com/STACK-42/unison/blob/main/apps/bot/manifest.json) in the repo.
- **"Your manifest has Socket Mode enabled, which requires additional setup"**: that setup is the `xapp-` token from step 3. Nothing else is needed.
- A small warning triangle next to the first line of the manifest: you can ignore it. Slack still creates the app.

The app is yours. It lives in your Slack account, and nobody else, us included, gets its tokens.

## 2. Run it

Unison needs a process that stays running. Pick the option that matches what you have:

| You want to | Use | Cost | Setup |
| --- | --- | --- | --- |
| Try it out today | Docker on your laptop | Free | One command. Stops answering when the laptop sleeps |
| Run it for your team, without managing a server | Render | Paid (workers have no free plan) | One button, paste three values |
| Run it for your team on a server you already have | Docker on that server | Whatever the server costs | One command |
| Run it on Fly.io because you already use Fly | Fly.io | Needs a card after the trial | More steps, including a Slack change |

If you're unsure, start with Docker on your laptop to see it work, then move it to Render or a server. Moving only means running the same thing with the same three values somewhere else.

Every option needs the same three values: `SLACK_BOT_TOKEN` (the `xoxb-` token), `SLACK_APP_TOKEN` (the `xapp-` token) and `ANTHROPIC_API_KEY`. Unison connects out to Slack (Socket Mode), so it needs no public URL, no domain and no open ports.

### Docker on your laptop or a server

Install [Docker](https://docs.docker.com/get-docker/), then run:

```bash
docker run -d --name unison --restart unless-stopped \
  -e APP_ENV=production \
  -e SLACK_BOT_TOKEN=xoxb-… \
  -e SLACK_APP_TOKEN=xapp-… \
  -e ANTHROPIC_API_KEY=sk-ant-… \
  ghcr.io/stack-42/unison-bot:latest

docker logs -f unison
```

When the logs say `Unison running (Socket Mode)`, it's connected. Go to step 3.

### Render

[![Deploy to Render](https://render.com/images/deploy-to-render-button.svg)](https://render.com/deploy?repo=https://github.com/STACK-42/unison)

1. Click the button and sign in to Render. You'll need a card on the account, because Unison runs as a background worker and Render has no free plan for workers.
2. Render reads [`render.yaml`](https://github.com/STACK-42/unison/blob/main/render.yaml) from the repo and asks for `SLACK_BOT_TOKEN`, `SLACK_APP_TOKEN` and `ANTHROPIC_API_KEY`. Paste them and click **Deploy Blueprint**.
3. The first build takes a few minutes. Open the `unison` service and watch its **Logs** until you see `Unison running (Socket Mode)`.

Don't create a Render **Web Service** by hand instead. Free web services go to sleep when no web traffic comes in, and Unison gets no web traffic in Socket Mode, so it would stop answering.

### Fly.io

Fly runs Unison in HTTP mode, so Slack has to be told where to send events. Use it only if you already know Fly. You need the [`fly` command](https://fly.io/docs/flyctl/install/) and a clone of the repo:

```bash
cd apps/bot
fly launch --copy-config --name <your-app-name> --no-deploy
fly secrets set SLACK_BOT_TOKEN=xoxb-… SLACK_SIGNING_SECRET=… ANTHROPIC_API_KEY=sk-ant-…
fly deploy --remote-only --ha=false
```

The signing secret is under **Basic Information**, in **App Credentials**. You don't need the `xapp-` token here. Then [switch the Slack app to HTTP](#http-mode) with the URL `https://<your-app-name>.fly.dev/slack/events`. On a Fly trial account, machines stop after five minutes until you add a card.

## 3. Try it

1. Add Unison to a channel: click the channel name, open **Integrations** and click **Add an App**. Typing `/invite @Unison` also works, but only if you pick Unison from the autocomplete list.
2. Post a question and tag the people involved, picking each name from autocomplete:

   ```text
   @Unison Should we move the launch to March? @Maya @Sam
   ```

3. Click **Start private chats** on the brief. Everyone answers in their DM with Unison. [How it works](/concepts/how-it-works/) follows one decision from start to finish.

To keep a decision log, create a `#decisions` channel and invite Unison. It copies each Receipt from public channels there.

## If Unison doesn't answer

- **Check the logs first.** `docker logs unison` on Docker, the **Logs** tab on Render, `fly logs` on Fly. Most problems print a clear error there.
- **`invalid_auth` or `not_authed`**: a token is wrong or was pasted with a space. The bot token starts with `xoxb-`, the app token with `xapp-`. If you reinstalled the app, the `xoxb-` token changed, so copy it again.
- **It starts, but nothing happens when you tag it**: Unison isn't in the channel yet (see step 3), or the `@Unison` in your message is plain text because you didn't pick it from autocomplete.
- **It answers only some of the time**: two copies are running with the same tokens, for example one on your laptop and one on Render. Slack splits events between them. Stop one.
- **It stops answering after a while**: the machine went to sleep, or the host stopped the process. See the hosting notes below.
- **Errors about the model**: check `ANTHROPIC_API_KEY`, and that the key's account has credit.

Still stuck? [Open an issue](https://github.com/STACK-42/unison/issues/new/choose) with the error from the logs (remove your tokens first).

## Settings

| Variable | Default | Notes |
| --- | --- | --- |
| `SLACK_BOT_TOKEN` | | Required. `xoxb-…` |
| `SLACK_APP_TOKEN` | | Required in Socket Mode. `xapp-…` with `connections:write` |
| `ANTHROPIC_API_KEY` | | Required when `APP_ENV=production` |
| `APP_ENV` | `testing` | Set `production` for real use: it calls only Anthropic. `testing` uses free Gemini and Groq tiers (`GEMINI_API_KEY`, `GROQ_API_KEY`), which may train on what you send, so use it only with made-up conversations |
| `SLACK_TRANSPORT` | `socket` | `http` serves `/slack/events` and `/healthz` instead |
| `SLACK_SIGNING_SECRET` | | Required in HTTP mode |
| `PORT` | `3000` | HTTP mode only |

## HTTP mode

Slack's Marketplace requires HTTP mode, and hosts that route web traffic to you, such as Fly.io, use it. Slack sends events to `https://<host>/slack/events`, and Unison rejects any request whose signature doesn't match `SLACK_SIGNING_SECRET`.

To switch, deploy with `SLACK_TRANSPORT=http` first. Then, in your Slack app's **App Manifest**, set `socket_mode_enabled` to `false`, set both `settings.event_subscriptions.request_url` and `settings.interactivity.request_url` to `https://<host>/slack/events`, and save. Slack checks the URL against the running bot. Reinstall the app if it asks.

To try HTTP mode from a laptop, give it a public URL with a tunnel such as `cloudflared tunnel --url http://localhost:3000`.

## Hosting notes

- Run **one** copy. Unison skips events Slack sends twice by keeping their IDs in memory (`slack/dedupe.ts`), and a second copy wouldn't share that list.
- Use a host that keeps the process running. Slack expects an answer within 3 seconds and a turn takes 10 to 60, so Unison answers Slack first and keeps working afterwards. Serverless functions that stop after the response, and hosts that sleep when idle, cut that work off.
- A restart drops turns that were in flight. People can send their message again.
- To build the image yourself: `docker build -t unison-bot apps/bot`.
