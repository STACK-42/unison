# Security policy

Unison handles private conversations between teammates, so we take security reports seriously.

## Reporting a vulnerability

**Please don't open a public issue.** Report it privately in one of these ways:

- Use GitHub's private reporting: the **Report a vulnerability** button under the repo's **Security** tab.
- Or email [hello@preunison.com](mailto:hello@preunison.com) with "Security" in the subject.

Include what you found, how to reproduce it, and what an attacker could do with it. If you have a suggested fix, that helps.

We'll reply within 3 business days, keep you updated while we fix it, and credit you in the fix if you'd like. Please give us a reasonable time to fix the problem before you share it publicly.

## What we care about most

- Anything that exposes one person's private round to another person.
- Anything that stores or logs Slack message content, against the "stores nothing" promise.
- Leaked or mishandled tokens, signing secrets or LLM keys.
- Slack request verification gaps (the `/slack/events` endpoint).
- A way to make Unison decide without the named decider, or to forge a sign-off.

## Supported versions

Unison is pre-launch. Only the latest commit on `main` is supported.

## If you find a secret in the repo

Tell us right away through the channels above. We'll rotate it. Please don't use it.
