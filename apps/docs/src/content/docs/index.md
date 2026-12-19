---
title: Unison
description: A Slack agent that gets a team to a decision without a meeting.
template: splash
hero:
  tagline: A Slack agent that talks with each person privately, shares only what they approve, and drafts a decision everyone can live with. A named person always makes the call.
  image:
    file: ../../assets/nine.svg
  actions:
    - text: Run it locally
      link: /start/quickstart/
      icon: right-arrow
    - text: How it works
      link: /concepts/how-it-works/
      variant: minimal
---

## Read this first

- **New to the codebase?** Start with the [quickstart](/start/quickstart/), then [how it works](/concepts/how-it-works/) and the [architecture overview](/architecture/overview/).
- **A coding agent?** Read [rules for agents](/start/for-agents/) before changing anything. The whole site is also published as [`/llms.txt`](/llms.txt).
- **Looking for a number?** Every limit and constant is in [limits](/reference/limits/).

## Status (December 2026)

| Step | State |
| --- | --- |
| Brief from an `@Unison` mention | Working |
| Private interviews, in parallel | Working |
| Constraints approved by their owner | Working |
| Synthesis of a candidate decision | Working, with a Try again button if it stalls |
| Decider approval and Decision Receipt | Working |
| "I can live with this" sign-offs | Working |
| `#decisions` log channel | Working (invite @Unison to turn it on) |
| HTTP mode for production, with duplicate protection | Built, and shipped as a Docker image. Not hosted by us yet |

These docs live in `apps/docs/src/content/docs/` as Markdown. Change a page in the same commit as the behavior it describes.
