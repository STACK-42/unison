# Compliance, Retention and Why "Private" Is Tricky

**TL;DR:** At most companies, and at all regulated ones, a Slack DM is a *business record*. The company owns it, keeps it for a set time, and can search and export it. A chat with Unison is a Slack DM, so it is a record too. Unison's chats are private from *teammates*, not from the *company*. This doesn't break Unison's design. Because Unison stores nothing outside Slack, it fits these rules better than most AI tools. It does change what we may promise, and it adds a few engineering risks.

This is the concern Awab raised:

> Slack enterprise users have compliance requirements for saving information and that includes "private" DMs too. Especially regulated industries.

## Why companies keep records at all

Think of a lab notebook in research. You keep it so that someone can later check what you did, when, and why. If a result is challenged, the notebook is your evidence.

Companies have the same need, but the "someone" is a court or a regulator:

- **Lawsuits.** If a company is sued, it must hand over relevant documents, chats included. Deleting them after a lawsuit is likely is a serious offence.
- **Regulators.** Banks, brokers, hospitals and government contractors must prove they followed the rules. Some laws require them to keep *every* business message for years.
- **Privacy law** pushes the other way. Companies must not keep personal data longer than they need it.

So companies need two controls: *keep this for at least N years* and *delete this after N days*. Slack gives them both.

## The glossary, mapped to things you already know

| Term | Plain meaning | Engineering / ML analogy |
|---|---|---|
| **Business record** | Any message or file made for work. The company owns it, not the employee. | Data produced by a job belongs to the project, not the person who ran it. |
| **Retention policy** | A rule for how long messages are kept, e.g. "keep DMs 7 years" or "delete after 90 days". Set by Slack admins per workspace or channel. | A TTL or log rotation config. It can mean *must delete* as well as *must keep*. |
| **Legal hold** | During a lawsuit, freeze everything for certain people. Nothing can be deleted, even if the retention policy says so. | Turning off garbage collection for specific users. It overrides the TTL. |
| **eDiscovery** | Lawyers search all company data for anything relevant to a case and export it. | A court-ordered `grep` over the whole data lake, exported in a standard format. |
| **Archiving / journaling** | A copy of every message sent to a separate, tamper-proof store. Vendors: Smarsh, Global Relay. | Change data capture into an append-only log. |
| **WORM storage** | "Write once, read many." Archived data can't be edited or deleted. Required for US brokers. | An immutable, versioned dataset you can't overwrite. |
| **Discovery API** | Slack's API for compliance tools. It lets an archiving vendor read *every* message in the org, DMs included. | A firehose feed of all writes. |
| **DLP** (data loss prevention) | Software that scans messages and blocks or redacts sensitive content, such as card numbers or patient IDs. | A classifier on outgoing messages, with the usual false positives. |
| **Data controller / processor** | The *controller* decides why data is used (the customer). A *processor* handles it on their behalf (Unison). | Owner of the dataset vs. a compute job that's allowed to read it. |
| **Sub-processor** | Any third party a processor passes the data to. For Unison: Anthropic (the LLM) and our host. | An external node in your data-flow graph. |
| **DPA** (data processing agreement) | A contract that says what a processor may do with the data. | A license/usage agreement on a dataset. |
| **ZDR** (zero data retention) | The AI provider agrees not to keep prompts or outputs after answering. | The model server keeps no request logs. |
| **Data residency** | Where the data physically sits (e.g. EU-only). | Which region your bucket is in. |

### The laws and standards you'll hear named

- **SEC 17a-4 / FINRA** (US finance): brokers must archive all business communications, in WORM storage, for years. This is the strictest case for us.
- **HIPAA** (US healthcare): rules for patient health information. Patient details in a chat bring the whole chat into scope.
- **GDPR** (EU): personal data must have a purpose, be kept only as long as needed, and people can ask to see or delete theirs.
- **SOC 2**: not a law. It's an audit report that says "this vendor has sensible security controls". Enterprise buyers usually ask for it before buying.

"Regulated industries" usually means finance, healthcare, insurance, government and legal.

## Who holds what in Unison

```
  Employee ── types in DM ──▶  Slack  (stores it, under the COMPANY's policies)
                                 │
                                 │ Unison reads the DM each turn, keeps nothing
                                 ▼
                           Unison server ── prompt ──▶ LLM provider (sees it briefly)
                                 │
                                 └── writes replies, metadata, Receipt ──▶ back into Slack
```

- The **company** owns every message in this picture, including the employee's DM with Unison.
- **Slack** stores the messages and applies the company's retention, legal hold, eDiscovery and archiving.
- **Unison** is a processor that passes data through. It stores nothing.
- The **LLM provider** is a sub-processor. It is the only place the data leaves Slack.

## So what is Awab's concern, exactly?

We say "private chat" and "only you'll see this". At a bank, that is not true:

- The DM is kept for years under the retention policy.
- An archiving vendor copies it in real time through the Discovery API.
- Legal can search it in eDiscovery.
- DLP may scan it as it's sent.

**What we can honestly promise:** your teammates never see your chat, only the one line you approve. **What we cannot promise:** that your company can't see it.

## Why this mostly helps Unison

Most AI tools copy conversations into their own database. Compliance teams call this a *shadow record*: company data that their retention, legal hold and eDiscovery can't reach. In ML terms, it's an untracked copy of a dataset that drifts away from your data governance. It is often why a regulated buyer says no.

Unison keeps everything in Slack (see `07-stateless-zero-copy-architecture`, future). So every rule the company already set up applies to Unison automatically. The sales line is: **"Unison creates no records outside your Slack."**

## What it does change

1. **Wording.** "Private" must mean *private from teammates*. Copy to fix: `apps/web/src/pages/index.astro` ("Only you'll see this"), `apps/web/src/pages/demo.astro` ("Only you and Unison"), `apps/bot/src/slack/views.ts` ("Your messages stay private"), and `apps/web/src/pages/privacy.astro`. A fair version: *"Your teammates never see this chat, only the line you approve. Like any Slack DM, it follows your company's retention and compliance settings."*

2. **Short retention can break state.** The bot re-reads each interview from the DM on every turn. If a company deletes DMs after one day, a slow interview loses its history. The bot has to notice and recover.

3. **Metadata may not be archived.** We don't know yet whether the Discovery API and exports include message metadata. Visible text (approved constraints, the Receipt) is archived like any message. If metadata isn't, the archive has the words but not the structured state. That's probably fine, but we should check.

4. **The LLM is a sub-processor.** Regulated buyers will ask: who is the provider, do they keep prompts, where are they located? Unison Cloud needs a ZDR agreement and a DPA with Anthropic. Unison Private (the customer's own key, or a model in their own cloud) removes the question entirely.

5. **DLP may interfere.** A DLP tool might block or redact a message to or from the bot mid-interview. The bot should handle a missing or redacted message without crashing.

## The product question: will people still be candid?

If people know legal can read the chat, they may hold back. That's a hypothesis, and you can test it like any experiment:

- **Hypothesis:** people at companies with strict retention give shorter, vaguer interview answers.
- **Measure:** answer length, number of concrete constraints per person, and how often people decline to share.
- **Compare:** pilot workspaces with strict compliance settings against ones without.

Two reasons it may not matter much. First, people in regulated firms already assume their Slack is logged. Second, Unison asks about needs and constraints ("what would make this fail?"), which are safe to have on record. It doesn't ask for opinions about colleagues.

## Open questions to verify

- Does the Discovery API (and admin export) include bot DMs and message metadata?
- What happens to the bot's DM history under a 1-day retention policy?
- Which Slack plans give admins DM export, retention and legal hold? (Enterprise Grid has all of them; check Business+.)
- What exactly does our Anthropic agreement say about retention (ZDR) and data location?
