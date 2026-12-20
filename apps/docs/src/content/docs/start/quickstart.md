---
title: Quickstart
description: Run Unison against a Slack sandbox on your laptop.
sidebar:
  order: 1
---

You need Node 24 or newer (it runs TypeScript directly, there is no build step), a Slack developer sandbox, and free keys for Gemini and Groq.

## 1. Install

```bash
git clone https://github.com/STACK-42/unison.git
cd unison/apps/bot
npm install
cp ../../.env.example ../../.env
```

Keys live in the **repo-root** `.env`, never inside `apps/bot`.

## 2. Get free model keys

| Variable | Where | Notes |
| --- | --- | --- |
| `GEMINI_API_KEY` | [aistudio.google.com/apikey](https://aistudio.google.com/apikey) | First in the chain |
| `GROQ_API_KEY` | [console.groq.com/keys](https://console.groq.com/keys) | Starts with `gsk_`. Groq, not xAI Grok |

Leave `APP_ENV=testing`. In testing, Unison refuses to call Anthropic, so development never spends Claude credit. See [LLM providers](/engine/llm/).

## 3. Create the Slack app

1. Create a sandbox from the [Slack developer program](https://api.slack.com/developer-program) and invite a few test people. Gmail `+` aliases work: `you+maya@gmail.com` is a separate Slack user that lands in your inbox.
2. At [api.slack.com/apps](https://api.slack.com/apps) click **Create New App**, choose **From a manifest**, pick the sandbox workspace, and paste `apps/bot/manifest.json`.
3. In **Basic Information**, under **App-Level Tokens**, generate a token with the scope `connections:write`. Copy the `xapp-…` token into `SLACK_APP_TOKEN`.
4. Open **Install App** and click **Install**. Copy the `xoxb-…` token into `SLACK_BOT_TOKEN`.
5. Under **Basic Information**, in **Display Information**, upload `apps/bot/assets/icon.png` as the app icon. A manifest can't set it.

When you change `manifest.json`, paste it again under **App Manifest** and reinstall. New scopes only take effect after a reinstall.

## 4. Run it

```bash
npm run dev
```

You should see `Unison running (Socket Mode)`. In Slack:

1. Create a channel and add your test people.
2. Add Unison: click the channel name, open **Integrations** and click **Add an App**. Typing `/invite @Unison` only works if you pick Unison from the autocomplete list.
3. Post, picking each name from autocomplete:

```text
@Unison Should we raise the Pro plan price from $12 to $15 in January? @Maya
```

4. Click **Start private chats** on the brief, then answer in each DM. The full flow is in [how it works](/concepts/how-it-works/).

## Iterate without Slack

Prompt changes are faster to test in the terminal:

```bash
npm run sim -- --script maya   # a scripted interview through the real engine
npm run sim                    # you type the answers
npm test                       # unit tests, no network
```
