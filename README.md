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

3. **Run it in your Slack workspace.** [Set it up yourself](#set-it-up-for-your-team) in about ten minutes, with your own Slack app and Anthropic key.

> [!IMPORTANT]
> `APP_ENV` defaults to `testing`, which uses only the free Gemini and Groq tiers and refuses Claude. Free tiers may train on what you send them, so test with made-up conversations. For real team data, set `APP_ENV=production`, which uses only Anthropic.

## Set it up for your team

Unison runs as one container that you host, with your own Slack app and your own [Anthropic key](https://console.anthropic.com/settings/keys). It needs no database and no public URL.

1. **[Create the Unison Slack app](https://api.slack.com/apps?new_app=1&manifest_json=%7B%22_metadata%22%3A%7B%22major_version%22%3A2%2C%22minor_version%22%3A1%7D%2C%22display_information%22%3A%7B%22name%22%3A%22Unison%22%2C%22description%22%3A%22Gets%20a%20team%20to%20a%20decision%20through%20private%201%3A1%20chats.%22%2C%22background_color%22%3A%22%2312142E%22%2C%22long_description%22%3A%22Unison%20helps%20a%20team%20reach%20a%20decision%20without%20a%20meeting.%5Cn%5CnTag%20%40Unison%20in%20a%20channel%20with%20a%20question%20and%20the%20people%20involved%2C%20for%20example%3A%20%5C%22%40Unison%20Should%20we%20move%20the%20launch%20to%20March%3F%20%40Maya%20%40Sam%5C%22.%20Unison%20drafts%20a%20brief%20with%20the%20question%2C%20the%20participants%2C%20who%20decides%20and%20the%20deadline.%20It%20sends%20no%20messages%20until%20the%20person%20who%20asked%20clicks%20Start.%5Cn%5CnEach%20participant%20then%20has%20a%20short%20private%20chat%20with%20Unison.%20It%20asks%20what%20they%20need%20and%20what%20would%20make%20an%20option%20fail%20for%20them%2C%20and%20turns%20each%20answer%20into%20a%20one-line%20constraint.%20They%20approve%20or%20edit%20every%20line%20before%20anyone%20else%20sees%20it%2C%20and%20the%20rest%20of%20the%20chat%20stays%20private.%5Cn%5CnOnce%20everyone%20has%20shared%2C%20Unison%20drafts%20a%20few%20candidate%20decisions%2C%20checks%20each%20one%20against%20every%20approved%20constraint%2C%20and%20proposes%20the%20one%20that%20meets%20the%20most.%20A%20named%20person%20makes%20the%20call%2C%20and%20everyone%20else%20can%20click%20%5C%22I%20can%20live%20with%20this%5C%22.%20The%20result%20is%20a%20Decision%20Receipt%20in%20the%20channel.%20Invite%20Unison%20to%20a%20%23decisions%20channel%20and%20it%20copies%20Receipts%20there%20as%20a%20searchable%20log.%5Cn%5CnUnison%20never%20decides%20for%20you%2C%20and%20it%20has%20no%20database%3A%20the%20brief%2C%20the%20constraints%20and%20the%20Receipt%20live%20in%20your%20Slack%20messages.%20To%20write%20its%20questions%20and%20drafts%2C%20it%20sends%20the%20relevant%20chat%20text%20to%20Anthropic's%20Claude.%22%7D%2C%22features%22%3A%7B%22bot_user%22%3A%7B%22display_name%22%3A%22Unison%22%2C%22always_online%22%3Atrue%7D%2C%22app_home%22%3A%7B%22messages_tab_enabled%22%3Atrue%2C%22messages_tab_read_only_enabled%22%3Afalse%7D%2C%22agent_view%22%3A%7B%22agent_description%22%3A%22Unison%20talks%20with%20each%20person%20privately%2C%20shares%20only%20the%20constraints%20they%20approve%2C%20and%20drafts%20a%20decision%20everyone%20can%20live%20with.%22%2C%22suggested_prompts%22%3A%5B%7B%22title%22%3A%22What%20gets%20shared%3F%22%2C%22message%22%3A%22What%20will%20you%20share%20with%20the%20others%20from%20this%20chat%3F%22%7D%2C%7B%22title%22%3A%22Who%20decides%3F%22%2C%22message%22%3A%22Who%20makes%20the%20final%20call%2C%20and%20how%3F%22%7D%5D%7D%7D%2C%22oauth_config%22%3A%7B%22scopes%22%3A%7B%22bot%22%3A%5B%22app_mentions%3Aread%22%2C%22assistant%3Awrite%22%2C%22channels%3Ahistory%22%2C%22channels%3Aread%22%2C%22chat%3Awrite%22%2C%22groups%3Ahistory%22%2C%22groups%3Aread%22%2C%22im%3Ahistory%22%2C%22im%3Awrite%22%2C%22users%3Aread%22%5D%7D%7D%2C%22settings%22%3A%7B%22event_subscriptions%22%3A%7B%22bot_events%22%3A%5B%22app_mention%22%2C%22member_joined_channel%22%2C%22message.im%22%5D%7D%2C%22interactivity%22%3A%7B%22is_enabled%22%3Atrue%7D%2C%22org_deploy_enabled%22%3Afalse%2C%22socket_mode_enabled%22%3Atrue%2C%22token_rotation_enabled%22%3Afalse%7D%7D).** Slack opens with the settings filled in. Pick your workspace and click **Create**.
2. **Copy two tokens.** Under **Install App**, install it and copy the `xoxb-…` bot token. Under **Basic Information → App-Level Tokens**, generate one with the `connections:write` scope and copy the `xapp-…` token.
3. **Run it** on any machine that stays on:

   ```bash
   docker run -d --name unison --restart unless-stopped \
     -e APP_ENV=production \
     -e SLACK_BOT_TOKEN=xoxb-… -e SLACK_APP_TOKEN=xapp-… -e ANTHROPIC_API_KEY=sk-ant-… \
     ghcr.io/stack-42/unison-bot:latest
   ```

   Or deploy it to Render with one button, and Render asks you for the same three values:

   [![Deploy to Render](https://render.com/images/deploy-to-render-button.svg)](https://render.com/deploy?repo=https://github.com/STACK-42/unison)

The same steps are on [preunison.com](https://preunison.com/#setup). Then add Unison to a channel and tag it with a question. [Self-host Unison](apps/docs/src/content/docs/start/self-host.md) has every step, Fly.io, HTTP mode and all the settings.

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

Unison is source available under the [Functional Source License (FSL-1.1-ALv2)](LICENSE.md). In plain words: it's free to self-host and change for your own teams, including at work. You may not sell it, or offer it to others as a competing commercial product or hosted service. Two years after each version is released, that version also becomes available under the Apache License 2.0.

## Contact

[hello@preunison.com](mailto:hello@preunison.com)
