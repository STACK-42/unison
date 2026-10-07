// Sends one facilitator-style prompt and one constraint extraction through the configured provider chain.
// Usage: npm run llm:try   (override with e.g. LLM_PROVIDERS=groq npm run llm:try)
import { z } from "zod";
import { createLLM, loadLlmConfig } from "../llm/index.ts";

const config = loadLlmConfig();
console.log(`APP_ENV=${config.appEnv}  chain: ${config.chain.map((p) => `${p.name}(${p.model})`).join(" → ")}\n`);
const llm = createLLM(config);

const system =
  "You are Unison, a neutral facilitator helping a leadership team reach a decision. " +
  "In a private 1:1 chat, ask about needs and constraints, not positions. Be brief.";

const opening = await llm.text({
  system,
  messages: [{ role: "user", content: "Hi, I'm Maya, head of sales. What do you need from me?" }],
  maxTokens: 400,
});
console.log(`— ${opening.provider}/${opening.model} (${opening.usage.inputTokens} in, ${opening.usage.outputTokens} out)`);
console.log(opening.text.trim(), "\n");

const Constraint = z.object({
  constraint: z.string().describe("One neutral line stating what this person needs, without their opinions."),
  isNonNegotiable: z.boolean(),
});

const extracted = await llm.object(Constraint, {
  system: "Extract the person's core constraint as one neutral line. Drop opinions about other people.",
  messages: [
    {
      role: "user",
      content:
        "Honestly Jon's PLG idea is naive, but whatever we pick I have to hit $2M in new revenue next year, that's my number.",
    },
  ],
  maxTokens: 400,
});
console.log(`— ${extracted.completion.provider}/${extracted.completion.model}`);
console.log(extracted.value);
