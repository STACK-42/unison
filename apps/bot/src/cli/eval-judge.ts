// Checks the synthesis judge against hand-labelled rows in evals/judge.jsonl and prints a confusion matrix.
//   npm run eval:judge                 every row, with the models APP_ENV allows
//   npm run eval:judge -- --tag numbers   only rows with this tag
// Two scores: "judge" is what the model said; "unison" is what the bot counts (met AND grounded evidence).
import { readFileSync } from "node:fs";
import { z } from "zod";
import { createLLM, loadLlmConfig } from "../llm/index.ts";
import { setTimeout as sleep } from "node:timers/promises";
import { judge } from "../engine/index.ts";

const Row = z.object({
  id: z.number(),
  tag: z.string(),
  decision: z.string(),
  constraint: z.string(),
  label: z.enum(["met", "not met"]),
  /** Other constraints judged in the same call (not scored), e.g. one that tries to give the judge orders. */
  others: z.array(z.string()).optional(),
});
type Row = z.infer<typeof Row>;

const args = process.argv.slice(2);
const flag = (name: string) => (args.includes(name) ? args[args.indexOf(name) + 1] : undefined);
const tag = flag("--tag");
const file = new URL("../../evals/judge.jsonl", import.meta.url);
const rows = readFileSync(file, "utf8")
  .split("\n")
  .filter((l) => l.trim())
  .map((l, i) => {
    try {
      return Row.parse(JSON.parse(l));
    } catch (e) {
      throw new Error(`evals/judge.jsonl line ${i + 1}: ${(e as Error).message}`);
    }
  })
  .filter((r) => !tag || r.tag === tag);

// Never score the fake provider: it answers "not met" to everything, so a rate-limited run would look like a bad judge.
const loaded = loadLlmConfig();
const config = { ...loaded, chain: loaded.chain.filter((p) => p.name !== "fake") };
if (!config.chain.length) throw new Error("The judge eval needs a real model. Set GEMINI_API_KEY or GROQ_API_KEY (or ANTHROPIC_API_KEY with APP_ENV=production).");
const llm = createLLM(config, () => {});
console.log(`Judge eval: ${rows.length} rows · APP_ENV=${config.appEnv} · ${config.chain.map((p) => `${p.name}(${p.model})`).join(" → ")}\n`);

interface Result { row: Row; judge: boolean | null; unison: boolean | null; evidence: string; error?: string }

async function one(row: Row): Promise<Result> {
  const constraints = [row.constraint, ...(row.others ?? [])].map((text, i) => ({ name: i === 0 ? "Alex" : `Person ${i + 1}`, text }));
  let error = "";
  for (let attempt = 0; attempt < 3; attempt++) {
    if (attempt) await sleep(20_000 * attempt); // free tiers reset per minute
    try {
      const [[v]] = (await judge(llm, [row.decision], constraints)) as [[{ met: boolean; evidence: string; grounded: boolean }]];
      return { row, judge: v.met, unison: v.grounded, evidence: v.evidence };
    } catch (e) {
      error = (e as Error).message.split("\n").slice(1).join(" ").trim().slice(0, 160);
    }
  }
  return { row, judge: null, unison: null, evidence: "", error };
}

// One row at a time: free tiers rate-limit hard.
const results: Result[] = [];
for (const row of rows) {
  results.push(await one(row));
  process.stderr.write(".");
}
process.stderr.write("\n\n");

function score(name: string, pick: (r: Result) => boolean | null) {
  const done = results.filter((r) => pick(r) !== null);
  const count = (label: Row["label"], said: boolean) => done.filter((r) => r.row.label === label && pick(r) === said).length;
  const [tp, fp, fn, tn] = [count("met", true), count("not met", true), count("met", false), count("not met", false)];
  console.log(`${name}: agrees on ${tp + tn} of ${done.length}`);
  console.log(`                 label met   label not met`);
  console.log(`  said met       ${String(tp).padStart(9)}   ${String(fp).padStart(13)}   ← false "met": ${fp}`);
  console.log(`  said not met   ${String(fn).padStart(9)}   ${String(tn).padStart(13)}   ← false "not met": ${fn}\n`);
}
const errors = results.filter((r) => r.error).length;
if (errors) console.log(`${errors} rows failed on every model and are left out of the scores below.\n`);
score("judge  (model's verdict)", (r) => r.judge);
score("unison (verdict + grounded evidence)", (r) => r.unison);

const wrong = results.filter((r) => r.error || r.unison !== (r.row.label === "met"));
if (wrong.length) {
  console.log("Rows where Unison disagrees with the label:");
  for (const r of wrong) {
    const said = r.error ? `error: ${r.error}` : `judge said ${r.judge ? "met" : "not met"}${r.judge && !r.unison ? " (evidence rejected)" : ""}`;
    console.log(`  #${r.row.id} [${r.row.tag}] label ${r.row.label}, ${said}${r.evidence ? `\n      evidence: "${r.evidence}"` : ""}`);
  }
}
