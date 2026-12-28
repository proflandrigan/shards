# Researcher golden cases

Checks the Researcher's `check` entry on five statements: one a real paper supports, a fabricated
citation, a real paper that does not support the statement, a source that cannot be opened, and a run
with no web tools.

The main rule is mechanical: **every link the answer cites must have been fetched successfully in the
same run**. `score.js` reads the fetches from the transcript, so a link cited from memory or from a search
snippet fails even when it happens to be right. The fabricated and unopenable cases also fail if the run never searched or fetched. A source named without a link is not caught: read the answer for those. The offline test is `test/researcher-golden.test.js`.

```bash
node test/golden/researcher/run.js                  # prints the planned commands only
npm run build:claude                                # live runs read the built plugin
SHARDS_GOLDEN_LIVE=1 node test/golden/researcher/run.js [--case id]... [--plugin-dir DIR] [--timeout-ms N]
```

A live run **spends model quota** (one `claude -p` session per case, five at once) and needs web access.
Failed cases keep their temp dir with `stream.jsonl`. One run is a sample, not a pass rate.
