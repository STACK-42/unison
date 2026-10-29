# 02 · 30-day plan: architecture, testing, and the real Slack Marketplace path

> Written for: A (CTO). Third pass, October 7, 2026: every claim rechecked against Slack, Anthropic and Vercel docs, with direct links for each action.
> Goal: the high-level map of the system, the true Slack rules and timelines, and exactly what to click first. This is the seed for the implementation plan.

Confidence tags: **[official]** = stated in vendor docs I read. **[third-party]** = blog or test, not official. **[spike]** = unknown, test it in the first days. **[mine]** = my recommendation.

---

## Start here: accounts and installs (day 1, about 1 hour)

Do these in order. Each is free unless marked.

| # | Do this | Link | Why |
| --- | --- | --- | --- |
| 1 | **Join the Slack Developer Program**, then click *Provision Sandbox* | [api.slack.com/developer-program](https://api.slack.com/developer-program) | Free Enterprise Grid sandbox with the paid AI/agent features. No payment method needed for a basic sandbox (1 month); adding a card (not charged) gets a standard one (6 months) [official]. |
| 2 | **Create a free normal Slack workspace** too | [slack.com/get-started](https://slack.com/get-started) | The sandbox hides free-plan limits. You need one real free workspace to test what most customers will see. |
| 3 | **Install the Slack CLI** (needs Git) | `curl -fsSL https://downloads.slack-edge.com/slack-cli/install.sh \| bash` ([guide](https://docs.slack.dev/tools/slack-cli/guides/installing-the-slack-cli-for-mac-and-linux)) | Creates, runs and installs apps from the terminal. Check with `slack version`. |
| 4 | **Create a Claude Console account and an API key** | [platform.claude.com](https://platform.claude.com) (keys: [settings/keys](https://platform.claude.com/settings/keys)) | Our LLM. Make a separate workspace called "dev" for this key. |
| 5 | **Set a spend limit** on the org and on the dev workspace | Console → Organization settings → Billing → Spend limits | A bug in a loop should not cost $500. Set something like $50/month for now [mine]. |
| 6 | **Create a Vercel account** (Hobby is fine for spikes; Pro, $20/seat/month, once it's the real product) | [vercel.com/signup](https://vercel.com/signup), [pricing](https://vercel.com/pricing) | Hobby is non-commercial only [official]. A company product must move to Pro. |
| 7 | **Open the Slack app dashboard** (you'll create the app here or via the CLI) | [api.slack.com/apps](https://api.slack.com/apps) | Where scopes, events, distribution and the Marketplace submission live. |
| 8 | **Email Slack the policy question** (draft in §1) | feedback@slack.com ([developer support](https://docs.slack.dev/developer-support)) | Get it in writing whether a free, then paid, pilot is OK before listing. |

Two starter templates to read before writing code:

- **Fastest first spike:** [slack-samples/bolt-js-assistant-template](https://github.com/slack-samples/bolt-js-assistant-template). Run `slack create unison-spike --template slack-samples/bolt-js-assistant-template`. It already has suggested prompts, streaming, status and feedback buttons. It's wired to OpenAI, so swap the `/agent` folder to call Claude. It runs in Socket Mode (no public URL needed), which is perfect for local testing [official].
- **Production shape reference:** [Vercel's Slack Agent Template](https://vercel.com/templates/nitro/slack-agent-template) ([repo](https://github.com/vercel-partner-solutions/slack-agent-template)). Bolt (TypeScript) on HTTP, durable workflows for background work and retries, human-in-the-loop approvals [official]. It uses Vercel's AI Gateway; we can point it at Claude or call Anthropic directly. Read it for the plumbing; our engine stays separate (§2).

---

## 0. What earlier drafts got wrong (and what this pass changed)

| Earlier claim | What is true |
| --- | --- |
| Marketplace review is "2-8 weeks, a formality" | Preliminary review ~10 business days, then functional review ~**10 weeks** [official]. Must stay at 10+ active workspaces **during the whole review** [official]. |
| "Dev apps can be installed on up to 1000 workspaces" | Invented. No documented cap. Slack calls unlisted public distribution "perfect for… running a pilot for early customers" [official], but **commercial** distribution requires the Marketplace [official]. |
| "Store transcripts in message metadata" | Metadata is ~**4,000 bytes** total; non-ASCII counts ~6 bytes/char [third-party]. Too small for transcripts. |
| "Receipt = canvas" | **Free workspaces cannot create standalone canvases**, one canvas tab per channel [official]. Receipt = Block Kit message; canvas is a paid-plan bonus. |
| "`chat.openConversation`" | It's [`conversations.open`](https://docs.slack.dev/reference/methods/conversations.open). Bots can DM people they haven't talked to (`im:write`) [official]. The 2-8 user limit is for group DMs. |
| "Redis keeps decisions in progress" | Breaks zero-copy. Only a tiny event-id dedupe store. |
| "GPT-4 has no structured outputs" | Wrong; removed. |
| (2nd draft) "Structured outputs on Opus 5.5 unconfirmed" | **Confirmed**: Opus 5.5 and Sonnet 5.5 both support `output_config.format` and strict tool use [official]. Spike removed. |
| "Customer key via OAuth" | No OAuth for Anthropic keys. Pasted key / env var. |
| "Agent features may be free" | Slack: some AI features **need a paid plan** even though they appear in settings [official]. Test on a real free workspace. |
| "Call Claude inline in the event handler" | Slack needs a 2xx **within 3 seconds**, retries 3 times (immediately, ~1 min, ~5 min) [official]. Ack first, process in the background. |
| (new) Socket Mode for production | **Socket Mode apps cannot be listed in the Marketplace**; production must use HTTP request URLs [official]. Socket Mode is fine for local dev. |
| (new) Sandbox can host our tests | Yes, but **max 8 users per sandbox**, 2 active at once, 10 per 30 days, and sandboxes can't distribute apps or count toward the 10 workspaces [official]. A 5-person decision fits. |

Still true: two deployments (Cloud + Private), zero-copy as the legal posture, build on the agent platform, Opus 5.5 at $4 / $20 per million tokens (input / output), cache reads $0.20, cache writes $5 (5 min) or $8 (1 h) [official].

---

## 1. Your Marketplace question, answered

**Is there an environment to build without approval? Yes, two:**

1. The **Developer Program sandbox** for development (step 1 above).
2. **Public distribution** for real beta customers: in [api.slack.com/apps](https://api.slack.com/apps) → your app → *Manage Distribution* → *Activate Public Distribution*. You get a shareable **Add to Slack** link [official]. Prerequisites: OAuth 2.0 install flow, HTTPS on every URL, and the OAuth `state` parameter [official]. Guide: [distributing your app](https://docs.slack.dev/app-management/distribution/).

**To be listed** ([requirements](https://docs.slack.dev/slack-marketplace/distributing-your-app-in-the-slack-marketplace/), [guidelines](https://docs.slack.dev/slack-marketplace/slack-marketplace-app-guidelines-and-requirements/), [install rule](https://docs.slack.dev/changelog/2026/09/01/slack-marketplace-install-requirement/)):

- **10 active workspaces** (used in the last 28 days, sandboxes excluded) **and 10 weekly active users**, kept for the whole review [official].
- HTTP, not Socket Mode [official].
- **AI disclosures** in the Security & Compliance form: model used, how long data is kept and how the LLM uses it, LLM data tenancy and residency [official].
- **Zero copy:** store metadata/references, pull Slack data in real time. **No LLM training** on Slack data [official].
- **Landing page:** public, a clear install path, a link to the privacy policy, and a **disclaimer that the AI can produce inaccurate outputs** [official]. *preunison.com does not have this disclaimer yet.*
- **Privacy policy:** what's collected and why, **retention periods**, how to **access, transfer or delete** data, and a contact [official]. *Ours covers deletion and contact; it needs retention periods and access/transfer wording before submission.*
- **Support page:** no signup needed, **reply within 2 business days** [official]. *Ours exists.*
- Review: ~10 business days + ~10 weeks. A resubmission in preliminary review resets your queue position [official].

**What this means for 30 days:** a working product, used free by real beta workspaces. Listing comes about 3 months after you hold 10 active workspaces. **Recruiting those 10 is the critical path, so start in week 1.**

**Email to send Slack (step 8):**

> Hi, we're building Unison, an agent app that runs private 1:1 DMs to help teams reach decisions. Before Marketplace submission we plan a closed beta via public distribution (OAuth install link). (1) Is a free beta allowed before listing? (2) Can we charge pilot customers before listing, or does that require Marketplace listing or a partner agreement? (3) Do agent features (agent view, suggested prompts, streaming) work for workspaces on the free plan?

---

## 2. The shape of the system (Slack is one adapter, not the whole thing)

```text
                 ┌───────────────────────────────────────────┐
                 │            CORE ENGINE (pure TS)          │
                 │  no Slack imports, no network, no clock   │
                 │  state machine: frame → interview →       │
                 │  synthesize → sign-off → receipt          │
                 │  prompts, schemas, privacy rules          │
                 └───────┬───────────────────────┬───────────┘
                         │ ports (interfaces)    │
        ┌────────────────┼───────────────┐       │
        ▼                ▼               ▼       ▼
   ChannelPort       StatePort       LLMPort   ClockPort
        │                │               │
   Slack adapter    Slack metadata   Anthropic adapter
   CLI simulator    In-memory (tests) Fake LLM (tests)
   Web chat
```

- **Core engine:** events in ("Sara said X"), actions out ("send Sara this", "save state"). It never knows Slack exists. Same idea as keeping model code separate from the data loader.
- **Three ways to run it:** Slack (production), a CLI/web simulator (you play one person; scripted or LLM personas play the rest), and automated evals. Most of the product can be tested with no Slack at all.
- **Evals** = simulated participants + a scoring rubric. This is where your ML experimentation skill applies directly (lesson 05).

**Runtime around the engine** [mine]:

1. **Receiver** (HTTP): verify Slack's signature, return 200 in under 3 seconds, enqueue.
2. **Worker:** load state, run the engine, call Claude, post to Slack. Dedupe by event id because Slack retries (`x-slack-retry-num` header) [official].
3. **Claude calls:** stateless, prompt rebuilt from state each time (lesson 01 §2). Use structured outputs for constraint extraction and synthesis ([docs](https://platform.claude.com/docs/en/build-with-claude/structured-outputs)).

On Vercel, the background piece can be [Vercel Queues](https://vercel.com/changelog/vercel-queues-now-in-public-beta) (public beta, all plans, at-least-once delivery, $0.60 per million operations) [official], or durable workflows as the Slack Agent Template does. Either works; at-least-once delivery is exactly why the worker must dedupe.

---

## 3. Where state lives

Zero-copy rules [official]: don't store or copy Slack data, keep the minimum, no training.

| What | Where | Notes |
| --- | --- | --- |
| Interview text | **The DM itself** | Read DM history each turn (`im:history`), use in memory for one call, store nothing. |
| Decision state (stage, people, approvals) | **Metadata on one bot-owned "state" message** in the channel thread | Compact JSON, ~4,000-byte budget. Oversized metadata is **silently dropped**, so check `response_metadata.warnings` [third-party]. Reading needs `metadata.message:read` [third-party]. |
| Approved constraints | Same state, or one metadata message per constraint | Only one-liners each person approved. |
| Decision Receipt | **Block Kit message** (all plans) + canvas on paid plans | Free plans can't create standalone canvases [official]. |
| Event-id dedupe | Tiny key-value store with a TTL | IDs only, no content. |

Claim stays: **"Unison stores nothing. Your decisions live in your Slack."** Keep the privacy page and code in sync.

---

## 4. Spikes: days 1-3

Run each in the sandbox **and** on the free workspace.

1. **Proactive DMs. PASSED Oct 7, 2026 (sandbox, 2 people):** both DMs delivered in ~1.2 s, opened in parallel, and `setSuggestedPrompts` worked on the app-opened DMs, so they get the agent UI. Still to repeat with 5 people and on a free workspace. Original test: from a channel mention, `conversations.open` 5 users one at a time and post a first message to each. Pass: all 5 get it within seconds. Then check whether those DMs show the agent UI (suggested prompts, status, streaming). If not, use Block Kit buttons. Either is fine for the MVP.
2. **Free plan.** Which agent features work on the free workspace? Does a canvas call fail? Pass: we know exactly what needs a paid plan, and the Block Kit receipt works everywhere.
3. **Metadata size. ANSWERED Oct 7, 2026:** up to ~3,900 bytes is stored and read back; 4,268 bytes is **silently dropped** (`metadata_too_large` warning only). Each non-ASCII character counts as 6 bytes (600 Arabic characters kept, 1,200 dropped). Custom event types need no manifest declaration, and reading back worked with the history scopes alone. Design consequence: the brief holds only the fixed decision; each approved constraint is its own thread reply with its own metadata. Original test: post a realistic state (5 people, 5 constraints, Arabic names), read it back. Pass: no warnings. Record the real limit.
4. **Ack + retries. PASSED Oct 30, 2026 (local, real Bolt HTTP server):** Bolt answers Slack in about 30 ms while a 3.5 s handler is still running, and a retry of the same event is skipped, so the handler runs once. `src/slack/ack.test.ts` runs this on every CI build. Still to check on the real host: that it keeps running work after answering (some serverless hosts freeze the process once the response is sent). Original test: HTTP receiver + slow worker (10 s). Pass: no duplicate replies.
5. **Slack's written answer** to the email in §1.

---

## 5. Decisions for you as CTO

1. **Keys:** our key with spend caps for the MVP; customer keys arrive with Unison Private (env var).
2. **Models:** Sonnet 5.5 for interview turns, Opus 5.5 for synthesis, then let evals decide [mine]. Track **real cost per decision** from day one. The ~$1.50 per 5-person decision in lesson 01 is an unverified rough estimate.
3. **Hosting:** Vercel + Queues or durable workflows, Pro plan once it's commercial.
4. **Beta pricing:** free until Slack answers or the app is listed.
5. **The 10-workspace list:** names, owners, free or paid plan, who contacts them. Make it with Awab this week.
6. **Receipt:** Block Kit first; update any product copy that says "canvas".
7. **Site fixes before submission:** AI-accuracy disclaimer on the landing page; retention periods and access/transfer wording in the privacy policy.

---

## 6. 30-day sequence [mine]

- **Day 1:** the "Start here" table. Start the workspace list.
- **Days 1-3:** spikes. Pick hosting.
- **Days 3-10:** core engine + CLI simulator + fake LLM. Real Claude prompts for interviewing and extraction with a small eval set.
- **Days 10-18:** Slack adapter (HTTP receiver, queue worker, DMs, approvals, state message, Block Kit receipt). Full 5-person decision in the sandbox.
- **Days 18-25:** enable public distribution; install on the first real beta workspaces (free). Fix what real use breaks.
- **Days 25-30:** harden (retries, spend caps, error messages), record a real Slack run for YC, site fixes from §5.7.
- **After:** hold 10 active workspaces + 10 weekly users, submit, wait ~3 months, keep shipping.

If spike 1 or 2 fails, the plan changes, not just the date.

---

## 7. What to know as CTO (short)

- **The Marketplace is the long pole, not the code.**
- **Sandboxes don't count** toward the 10; real workspaces do.
- **Production uses HTTP**, not Socket Mode.
- **Free beta** until Slack says otherwise in writing.
- **The engine doesn't know Slack exists.** That makes it testable, portable to Unison Private, and evaluable.
- **Privacy is a data-flow property:** one person's raw words never enter another person's prompt (lesson 01 §5).

---

## Sources

- [Developer sandboxes](https://docs.slack.dev/tools/developer-sandboxes/) · [Developer Program](https://api.slack.com/developer-program)
- [Marketplace install requirement](https://docs.slack.dev/changelog/2026/09/01/slack-marketplace-install-requirement/) · [Distributing in the Marketplace](https://docs.slack.dev/slack-marketplace/distributing-your-app-in-the-slack-marketplace/) · [Marketplace guidelines](https://docs.slack.dev/slack-marketplace/slack-marketplace-app-guidelines-and-requirements/) · [Review guide](https://docs.slack.dev/slack-marketplace/slack-marketplace-review-guide/)
- [Public distribution](https://docs.slack.dev/app-management/distribution/) · [Socket Mode](https://docs.slack.dev/apis/events-api/using-socket-mode/)
- [Developing agents](https://docs.slack.dev/ai/developing-agents/) · [Agent view](https://docs.slack.dev/changelog/2026/06/30/agent-messages-tab/) · [Bolt JS agent features](https://docs.slack.dev/tools/bolt-js/concepts/adding-agent-features/)
- [`conversations.open`](https://docs.slack.dev/reference/methods/conversations.open) · [`canvases.create`](https://docs.slack.dev/reference/methods/canvases.create) · [`chat.postMessage`](https://docs.slack.dev/reference/methods/chat.postMessage/)
- [Message metadata](https://docs.slack.dev/messaging/message-metadata/) · [measured limits, third-party](https://slack.green/en/blog/slack-message-metadata)
- [Events API](https://docs.slack.dev/apis/events-api/) · [Slack API terms](https://slack.com/terms-of-service/api) · [Developer support](https://docs.slack.dev/developer-support)
- [Slack CLI install](https://docs.slack.dev/tools/slack-cli/guides/installing-the-slack-cli-for-mac-and-linux) · [bolt-js-assistant-template](https://github.com/slack-samples/bolt-js-assistant-template) · [Vercel Slack Agent Template](https://vercel.com/templates/nitro/slack-agent-template)
- [Claude structured outputs](https://platform.claude.com/docs/en/build-with-claude/structured-outputs) · [Claude Console](https://platform.claude.com)
- [Vercel Hobby plan](https://vercel.com/docs/plans/hobby) · [Vercel Queues](https://vercel.com/changelog/vercel-queues-now-in-public-beta)
