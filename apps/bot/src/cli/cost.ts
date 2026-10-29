// Cost per decision from the bot's logs: `npm run cost < bot.log`.
import { text } from "node:stream/consumers";
import { totalsByDecision } from "../llm/usage.ts";

const totals = [...totalsByDecision(await text(process.stdin))];
if (totals.length === 0) {
  console.log("No [usage] lines found.");
  process.exit(0);
}
for (const [decision, t] of totals) {
  console.log(`${decision}  ${t.calls} calls over ${t.steps} steps  $${t.costUsd.toFixed(4)}`);
}
const all = totals.reduce((n, [, t]) => n + t.costUsd, 0);
console.log(`\n${totals.length} decisions, $${all.toFixed(4)} total, $${(all / totals.length).toFixed(4)} average`);
