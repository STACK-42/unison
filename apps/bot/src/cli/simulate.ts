// Play one participant's private interview in the terminal, with no Slack. Uses the same engine as the Slack app.
//   npm run sim                  you type the answers
//   npm run sim -- --script maya  scripted answers (also: ahmed); prints the whole chat
//   npm run sim -- --shared       Unison also knows one constraint another person already approved
import { createInterface } from "node:readline/promises";
import { stdin, stdout } from "node:process";
import { createLLM, loadLlmConfig, summarize, type Trace } from "../llm/index.ts";
import { nextInterviewStep, openingMessage } from "../engine/index.ts";
import type { Brief, SharedConstraint, Turn } from "../engine/index.ts";

const brief: Brief = {
  question: "Which go-to-market approach do we commit to for 2027?",
  options: ["Outbound sales to mid-market", "Product-led self-serve", "Product-led plus a small sales team"],
  deciderName: "Sam",
};

const SCRIPTS: Record<string, { name: string; answers: string[] }> = {
  maya: {
    name: "Maya",
    answers: [
      "We need $2M in new revenue next year. Mid-market deals are the fastest way there, and that needs a sales team.",
      "Honestly Jon's product-led idea is naive. But I could live with product-led if my team works the biggest accounts.",
      "Most mid-market buyers ask for single sign-on before they sign.",
      "Two account executives would be enough to start.",
    ],
  },
  ahmed: {
    name: "Ahmed",
    answers: [
      "Self-serve only works if onboarding gets much smoother. Today every new customer needs a setup call with us.",
      "I can ship self-serve onboarding in one quarter if I get two engineers from January. Single sign-on would take two quarters.",
      "Honestly I don't think we can build single sign-on and self-serve at the same time.",
      "Onboarding first, then single sign-on.",
    ],
  },
};

const args = process.argv.slice(2);
const scriptName = args.includes("--script") ? args[args.indexOf("--script") + 1] : undefined;
const script = scriptName ? SCRIPTS[scriptName] : undefined;
if (scriptName && !script) throw new Error(`Unknown script "${scriptName}". Use: ${Object.keys(SCRIPTS).join(", ")}`);

const name = script?.name ?? "You";
const shared: SharedConstraint[] = args.includes("--shared")
  ? [{ personId: "U_LEE", name: "Lee", text: "Can onboard at most 20 new accounts a month by hand." }]
  : [];

const config = loadLlmConfig();
const traces: Trace[] = [];
const llm = createLLM(config, undefined, [(t) => traces.push(t)]);
console.log(`LLM: ${config.chain.map((p) => `${p.name}(${p.model})`).join(" → ")}${shared.length ? "  ·  shared: Lee's constraint" : ""}\n`);

const rl = script ? undefined : createInterface({ input: stdin, output: stdout });
const transcript: Turn[] = [{ from: "unison", text: openingMessage(brief, name) }];
const say = (who: string, text: string) => console.log(`\x1b[1m${who}:\x1b[0m ${text}\n`);
say("Unison", transcript[0].text);

let scripted = 0;
while (true) {
  const answer = script ? script.answers[scripted++] : (await rl!.question(`${name}: `)).trim();
  if (!answer) {
    if (script) console.log("(script ran out of answers before Unison proposed)");
    break;
  }
  if (script) say(name, answer);
  transcript.push({ from: "participant", text: answer });

  const step = await nextInterviewStep(llm, { brief, personId: "U_ME", name, transcript, shared });
  if (step.kind === "ask") {
    say("Unison", step.text);
    transcript.push({ from: "unison", text: step.text });
    continue;
  }

  say("Unison", `Here's the one line I'd share with the group from you. Your own words stay here.\n  > ${step.constraint}`);
  if (script) break;
  const choice = (await rl!.question("Approve (a), edit (e), or keep talking (k)? ")).trim().toLowerCase();
  if (choice.startsWith("a")) {
    console.log(`\nShared with your approval: ${step.constraint}`);
    break;
  }
  if (choice.startsWith("e")) {
    const edited = (await rl!.question("Your version: ")).trim();
    console.log(`\nShared with your approval: ${edited || step.constraint}`);
    break;
  }
  const more = "Not quite yet, there's more to it.";
  transcript.push({ from: "unison", text: `I proposed sharing: ${step.constraint}` }, { from: "participant", text: more });
  const next = await nextInterviewStep(llm, { brief, personId: "U_ME", name, transcript, shared });
  const text = next.kind === "ask" ? next.text : `How about: ${next.constraint}`;
  say("Unison", text);
  transcript.push({ from: "unison", text });
}
rl?.close();
console.log(`\nModel calls (numbers only):\n${summarize(traces)}`);
