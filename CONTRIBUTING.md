# Contributing to Unison

Thanks for wanting to help. Unison is a Slack app that gets a team to a decision without a meeting, and it is built by a small team, so a short note before you start saves us both time.

## You don't have to write code

Trying Unison and telling us how it went helps as much as a pull request. Use the **Feedback** form on the [new issue page](https://github.com/STACK-42/unison/issues/new/choose), even if you only watched the [demo](https://preunison.com/demo). A real decision your team got stuck on, described without names or private details, is also useful: it can become a row in `apps/bot/evals/judge.jsonl`, which is how we measure whether the judge gets better.

## Before you write code

- **Small fixes** (typos, docs, an obvious bug): open a pull request directly.
- **Anything bigger** (a new feature, a change to the interview or synthesis logic, a new LLM provider): open an issue first and describe what you want to change and why. We may already have a plan for it.
- **Security problems:** don't open an issue. Follow [SECURITY.md](SECURITY.md).

## Product rules a change must respect

These are the promises the product makes. A pull request that breaks one will not be merged.

- **Unison never decides.** A named person always makes the call.
- **Constraints are shared, opinions are not.** Nobody sees what you said in your private round unless you approved the exact line.
- **Nothing is stored outside the customer's Slack.** Working state lives in Slack message metadata. Don't add a database or log chat content.
- **Everyone confirms before it's final.** Sign-off is an "I can live with this" click.
- **Keep the environment guard.** `APP_ENV` defaults to `testing`, which uses only free Gemini and Groq providers. Don't loosen the check in `apps/bot/src/llm/config.ts`.

## Set up

You need Node 24 or newer.

```bash
git clone https://github.com/STACK-42/unison.git
cd unison/apps/bot
npm install
cp ../../.env.example ../../.env   # add free Gemini/Groq keys
npm test
```

No Slack app is needed to try it. `npm run sim` plays a private interview in your terminal. To run the real app, follow the [quickstart](apps/docs/src/content/docs/start/quickstart.mdx).

Never commit `.env` or any key.

## Checks that must pass

CI runs these on every pull request, so run them first:

| Area | Commands |
| --- | --- |
| Bot (`apps/bot`) | `npm run typecheck` and `npm test` |
| Website (`apps/web`) | `npx tsc -p functions/tsconfig.json` and `npm run build` |
| Docs (`apps/docs`) | `npm run build` |

If you change behavior, limits or commands, update the matching page in `apps/docs/src/content/docs/` in the same pull request. `reference/limits.md` has to match the constants in code. Website claims about privacy have to match what the bot does.

## Pull requests

1. Fork the repo and branch from `main`, with a name that says what it does (`fix/…`, `feature/…`, `docs/…`).
2. Keep each pull request to one logical change, and each commit small.
3. Write the pull request description for a reviewer: what changed and why, how you tested it, and anything we need to do by hand.
4. Wait for CI to pass. We merge with a merge commit.

### Commit messages

- Subject line of 50 characters or fewer, capitalized, imperative ("Add", "Fix"), no final period.
- Blank line, then a body wrapped at 72 characters that explains what changed and why.

## Writing style

Docs and site copy should read like a person wrote them: plain words, short sentences, no filler. Explain the why, not just the what.

## Code of conduct

By taking part you agree to follow the [Code of Conduct](CODE_OF_CONDUCT.md).

## License

By contributing, you agree that your contribution is released under the project's license. See [LICENSE.md](LICENSE.md): the Functional Source License (FSL-1.1-ALv2).
