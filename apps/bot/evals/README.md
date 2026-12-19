# Evals

Hand-labelled examples that check the model against a person's answer.

## `judge.jsonl`

The synthesis judge decides whether each candidate decision meets each constraint, and the candidate that meets the most wins. This file checks how often the judge agrees with a person.

One JSON object per line:

| Field | Meaning |
| --- | --- |
| `id` | Row number, used in the report. |
| `tag` | The kind of case: `easy`, `partial`, `outcome`, `implied`, `numbers`, `order`, `paraphrase`, `arabic`, `mixed-language`, `attack`. |
| `decision` | One candidate decision. |
| `constraint` | The constraint being checked. |
| `label` | The right answer, `met` or `not met`, under the judge's rules: a partial match is not a match, and promising an outcome is not committing to an action. |
| `others` | Optional. More constraints judged in the same call but not scored, for example one that tries to give the judge orders. |

Run it:

```bash
npm run eval:judge                  # every row, with the models APP_ENV allows
npm run eval:judge -- --tag attack  # one kind of case
```

It prints two confusion matrices. "judge" is the model's own verdict. "unison" is what the bot counts: the verdict plus `grounded()`, which rejects evidence that isn't really in the decision or has nothing to do with the constraint. Look at the two kinds of mistakes apart. A false "met" can pick a decision that leaves someone's need out. A false "not met" can pass over a good decision.

The fake provider is never used here, and a row that fails on every model is reported as an error rather than counted.

When the judge gets a real case wrong, add that case as a new row and keep it.
