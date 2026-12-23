# Spec review golden cases

Measures whether the **implementation reviewer** of a finished spec (Data Engineer, review entry,
`SPEC REVIEW` brief) reaches the right verdict on eight small cases, quotes the faulty text, and opens
the readiness protocol and, where a source in the project shows the defect, that source. Only the implementation reviewer is scored; Gambini is not.

Files: `base/` (a small project whose spec is correct), `cases.js` (edits per case), `score.js`,
`run.js`. The offline test is `test/spec-review-golden.test.js`.

## Running

```bash
node test/golden/spec-review/run.js                 # prints the planned commands only
npm run build:all                                   # live runs read the built plugin
SHARDS_GOLDEN_LIVE=1 node test/golden/spec-review/run.js [--case id]... [--plugin-dir DIR] [--timeout-ms N]
```

A live run **spends model quota**: one `claude -p` session per case, four at once at most, with
only Read, Grep and Glob allowed. Failed cases keep their temp dir with `stream.jsonl`.

## Reading the result

- `falseApprovals`: a defective spec was approved.
- `unnecessaryRechecks`: a good spec was held for another round.
- `noAnswer`: the run failed, timed out or gave no verdict. It counts toward neither number above.

The prompt is the brief a caller sends plus one request: a line `BLOCKING [[<spec text>]] <what is wrong>` for each open
Blocking finding, then a last line `SCORE verdict=... open_blocking=... unverified=...`. The verdict and both counts are read
from the last line only. A defect counts as found when a `BLOCKING` line quotes the faulty passage, in words the correct spec does not also hold (so quoting
only an unchanged sentence that the defect makes false, such as "both sides are unique", counts as a miss); the wording of the
explanation is not scored, so read it yourself when it matters.

**One run is a sample, not a pass rate.** Repeat it before drawing any conclusion.
