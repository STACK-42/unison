# How Sensemaking AI Finds Agreement

**TL;DR:** When a group has different needs, AI can synthesize a decision that satisfies as many as possible by: (1) extracting each person's core need, (2) generating candidate decisions, (3) scoring each for how many needs it meets, and (4) proposing the highest-scoring one. This is called *agreement maximization*.

## The Problem: Positions vs. Needs

When people decide together, they often state positions: *"We need a sales team"* or *"Self-serve is the only way forward."* Positions feel like demands. But underneath each position is a need: *"We need $2M in new revenue"* or *"Setup calls are killing our growth."*

If you only hear positions, you think people are in conflict. But if you extract needs, you often find they're compatible. For example:

- Sales person (Maya): "We need a sales team" → Need: "$2M in new revenue, preferably from mid-market"
- Product person (Ahmed): "Self-serve is the only way" → Need: "Setup calls are a bottleneck; we need to scale without human touch"

These needs don't conflict. A hybrid approach (product-led + sales on big accounts) satisfies both.

## The Unison Approach: Four Steps

### 1. Extract needs, not positions (the interview)

In private 1:1 chats, Unison asks: *"What would make this fail? What do you need?"* This trains people to think about needs instead of solutions. The interviewer (Unison) also filters: if someone says *"Jon's idea is naive,"* that opinion never leaves the chat. Only the underlying need gets shared: *"Can accept product-led if the sales team focuses on the biggest accounts."*

**Why this matters:** Opinions are private. Needs are shareable. Filtering keeps the group focused on solving the problem, not defending egos.

### 2. Generate candidates (the synthesis)

Once Unison has all the needs, it asks the LLM: *"Write 3–5 ways the team could decide that would satisfy these needs."* The LLM is creative here. It's not searching for compromise; it's searching for novel solutions that work for everyone.

For the $2M + setup-call problem, good candidates might be:
- **Product-led first.** Ship self-serve onboarding (Q1). Sales ramps mid-market in Q2. (Satisfies: Ahmed's bottleneck, Maya's timeline.)
- **Hybrid from day one.** Launch product-led with self-serve (Q1). Maya's team covers the biggest accounts for $2M. (Satisfies: both needs immediately.)
- **Sales first, product-led later.** Commit to mid-market sales for Q1 revenue. Ship self-serve in Q2. (Satisfies: Maya's timeline, Ahmed's long-term vision.)

### 3. Score for agreement (the ranking)

Unison checks each candidate against the needs: does it satisfy Ahmed's constraint? Does it satisfy Maya's? The score is the count. (In a 5-person meeting, a decision that satisfies 4 of 5 scores higher than one that satisfies 3 of 5.)

| Candidate | Ahmed | Maya | Score |
| --- | --- | --- | --- |
| Product-led first | ✓ | ✓ | 2/2 |
| Hybrid from day one | ✓ | ✓ | 2/2 |
| Sales first | ✗ | ✓ | 1/2 |

### 4. Explain the tradeoffs (the notes)

The top candidate might not satisfy *everyone* perfectly. The notes explain: *"Hybrid from day one meets both needs. It requires two engineers starting in January to ship self-serve + onboarding in parallel with sales ramp."* This is honest: it flags the risk (engineering load) and the timeline (January start, not later).

## Why This Works (Research)

[Jigsaw's sensemaking tools](https://github.com/Jigsaw-Code/sensemaking-tools/) tested this on 2,400+ Americans discussing policy. Results:
- Generated summary statements with **80%+ agreement**.
- **94% of participants felt their opinion was represented**, even in disagreement.

[The Self-Agreement framework](https://arxiv.org/pdf/2305.11460) fine-tunes LLMs to extract common ground. Key insight: *"Don't ask people to compromise; extract what they actually need and find solutions that satisfy all needs."*

[Guided Sensemaking research](https://pith.science/paper/2606.02260) shows that when AI acts as an **externalizer of reasoning** (mapping how ideas connect, surfacing agreements) rather than a substitute for human judgment, trust and outcomes both improve.

## When This Doesn't Work

Agreement maximization assumes needs are **compatible**. If someone says *"We must grow 300% next quarter"* and someone else says *"We must reduce spend by 50%,"* there's no synthesis that works. In that case, the decision belongs with a leader, not with consensus.

Unison respects this: the **decider always has the final say**. Synthesis is a tool to make decisions easier when alignment is possible, not to force it when it isn't.

## How to Apply This

1. **Extract, don't assume.** When someone says *"We can't do X,"* ask *"What would need to be true for X to work?"* Often the answer is a need you can address.
2. **Separate opinion from constraint.** *"That's a bad idea"* is opinion. *"We can only ship it by January"* is a constraint. Only constraints go into the group conversation.
3. **Generate multiple paths.** Don't pick the first idea that works. Generate 3–5 candidates and score them all. You often find a better option.
4. **Score explicitly.** Count how many needs each candidate satisfies. Ties? Explain the tradeoff and let the decider choose.

## Code in Unison

- **Interview:** [src/engine/interview.ts](../apps/bot/src/engine/interview.ts) — one question per turn, filters opinions, stops after 4 answers or when a clear need emerges.
- **Synthesis:** [src/engine/synthesis.ts](../apps/bot/src/engine/synthesis.ts) — generates candidates, scores them, explains tradeoffs.
- **Slack integration:** [src/slack/app.ts](../apps/bot/src/slack/app.ts) — sends the top candidate to the decider with a proposal card.

## Further Reading

- [Jigsaw: Making sense of large-scale online conversations](https://medium.com/jigsaw/making-sense-of-large-scale-online-conversations-b153340bda55)
- [Self-Agreement: Fine-tuning LLMs to find agreement](https://arxiv.org/pdf/2305.11460)
- [Guided Sensemaking: Agents in collaborative deliberation](https://pith.science/paper/2606.02260)
