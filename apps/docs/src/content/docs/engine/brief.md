---
title: Brief
description: How Unison turns a free-text request into a neutral decision brief.
sidebar:
  order: 1
---

`draftBrief(llm, request)` in `engine/brief.ts` asks the model for one neutral question and two to four options, in the language of the request.

- The question is clipped to 250 characters and each option to 80, at a word boundary.
- If the model fails, the app falls back to the request text as the question with no options. A brief always gets posted.
- Participants are everyone mentioned plus the asker, capped at 8. The asker is the decider.

Not built yet: choosing a different decider, a deadline, and suggesting participants from the thread.
