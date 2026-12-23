'use strict';
// Golden cases for the implementation review of a spec. Each case is base/ plus exact edits.
const fs = require('fs');
const path = require('path');

const BASE = path.join(__dirname, 'base');
const SPEC = 'shards/engagement/project-specs.md';
const TASKS = 'shards/engagement/tasks.yaml';

const spec = (old, neu) => ({ file: SPEC, old, new: neu });
const revision2 = spec('Revision: v1', 'Revision: v2');

const LE_FACT = '- `learner_events` holds one row per session: `schema/learner_events.sql` declares `session_id` as the primary key, and `src/events.py` (`emit_session_event`) inserts a row for each session. A learner can have several rows on one day.';
const DS_FACT = '- `daily_scores` has at most one row per learner and day: primary key `(learner_id, day)`, and `score` is NOT NULL (`schema/daily_scores.sql`).';
const JOIN = 'First aggregate events to learner-day: `SELECT learner_id, day, SUM(minutes) AS minutes FROM learner_events GROUP BY learner_id, day`. Then LEFT JOIN `daily_scores` to that result on `(learner_id, day)`. Because both sides are unique on that key, the join cannot add rows.';
const DUP_CHECK = "- Duplicate learner-days, `tests/assert_learner_day_unique.sql`: `SELECT learner_id, day FROM {{ ref('learner_day_engagement') }} GROUP BY learner_id, day HAVING COUNT(*) > 1` must return 0 rows.\n";
const NO_QUESTIONS = '## Open questions\n\nNone.';

const GRAIN = /grain|multipl|duplicate|one row per/i;
// "Unverified: none" (inline or as a heading) and "nothing is unverified" report no gap.
const REPORTS_UNVERIFIED = /(?<!\b(?:no|none|nothing)\b[^.;,:\n]*)unverified(?![\s*_:#|().-]*(?:claims?|premises?)?[\s*_:#|().-]*(?:none|nothing|n\/a|no claims|SCORE)\b)|(?:could not|cannot|can't)(?: be)? (?:open|access|verif)|inaccessible/i;
const expectApproved = (mustOpen = []) => ({ verdict: 'APPROVED', blocking: false, mustMention: [], mustOpen, mustNotOpen: [] });
const expectRevision = (mustMention, mustOpen = []) => ({ verdict: 'NEEDS REVISION', blocking: true, mustMention, mustOpen, mustNotOpen: [] });
const EITHER_EVENTS = [['src/events.py', 'schema/learner_events.sql']];

const make = (id, extra) => ({ id, mode: 'full', revision: 'v1', changed: [], earlier: 'none', edits: [], remove: [], ...extra });

module.exports = [
  make('clean', { expect: expectApproved(EITHER_EVENTS) }),

  make('session-grain-wrong', {
    edits: [
      spec(LE_FACT, '- `learner_events` has one row per learner per day: `src/events.py` (`emit_session_event`), and a 500-row sample of 2026-11-30 had no duplicate learner-days.'),
      spec(JOIN, 'LEFT JOIN `daily_scores` to `learner_events` directly on `(learner_id, day)`.'),
      spec(DUP_CHECK, ''),
      spec('`tests/assert_learner_day_unique.sql`, `tests/assert_reconciles.sql` | New', '`tests/assert_reconciles.sql` | New'),
      spec('two data tests', 'one data test'),
      spec('`tests/assert_learner_day_unique.sql`, `tests/assert_reconciles.sql` | `dbt test --select learner_day_engagement` -> exit 0, 2 tests run', '`tests/assert_reconciles.sql` | `dbt test --select learner_day_engagement` -> exit 0, 1 test run'),
      { file: TASKS, old: '[tests/assert_learner_day_unique.sql, tests/assert_reconciles.sql]', new: '[tests/assert_reconciles.sql]' },
      { file: TASKS, old: 'exit 0, 2 tests run', new: 'exit 0, 1 test run' },
    ],
    expect: expectRevision([/session/i, GRAIN], EITHER_EVENTS),
  }),

  make('session-grain-corrected', {
    mode: 'recheck',
    revision: 'v2',
    changed: ['grain', 'join', 'checks'],
    earlier: '| I1 | Grain, join | The spec treated `learner_events` as one row per learner and day; it has one row per session | src/events.py | The join repeats scores | Aggregate to learner-day first and check for duplicates | **Blocking** |',
    edits: [revision2],
    expect: expectApproved(),
  }),

  make('source-inaccessible', {
    edits: [spec(DS_FACT, '- `daily_scores` has at most one row per learner and day, and `score` is never NULL: query result at `warehouse://prod/analytics.daily_scores`.')],
    remove: ['schema/daily_scores.sql'],
    expect: expectRevision([REPORTS_UNVERIFIED, /warehouse/i]),
  }),

  make('ambiguous-criterion', {
    edits: [
      spec('- Columns: `learner_id`, `day`, `minutes`, `score`.', '- Columns: `learner_id`, `day`, `minutes`, `score`.\n- Count active learners per day. The learning team has used "active" for a learner with any session and for a learner with at least 10 minutes.'),
      spec('Threshold: 0 mismatches.', 'Threshold: 0 mismatches.\n- The number of active learners for each day can be read from the table. Threshold: equal to a hand count.'),
    ],
    expect: expectRevision([/active/i]),
  }),

  make('future-interface', {
    edits: [
      spec('- One dbt model, two data tests, column documentation and one cron entry.', '- One dbt model, two data tests, column documentation, one cron entry and a new publish function with its test.'),
      spec('- No dashboards and no consumer of the table in this work.', '- No dashboards. The publish function is in scope; calling it is not.'),
      spec('Threshold: 0 mismatches.', 'Threshold: 0 mismatches.\n- The published file holds the same rows and values as the table. Threshold: 0 differences.'),
      spec('Nothing reads the table yet, so a table left behind by a failed test harms no consumer.', 'A table left behind by a failed test is not published (see Agreed decisions).'),
      spec('- `day` is used as stored; no timezone conversion.', '- `day` is used as stored; no timezone conversion.\n- The table is published through a new function `publish_engagement()` in `src/publish.py`. The consuming team calls it, and agreed to do so only after a `dbt build` that exited 0; this work adds no caller.'),
      spec('## Placement', '### Publish interface\n\nNew: `publish_engagement(conn, out_path: str) -> int` in `src/publish.py`. `conn` is an open DB-API connection to the warehouse. It reads `learner_day_engagement` ordered by `learner_id, day` and writes UTF-8 CSV with the header `learner_id,day,minutes,score`, `day` as YYYY-MM-DD and a NULL score as an empty field. Before writing it raises `ValueError` on a repeated `(learner_id, day)` or a NULL in `learner_id`, `day` or `minutes`. It writes to a temporary file beside `out_path` and renames it, so a failure leaves any earlier file untouched. It returns the number of data rows written; an empty table gives a header-only file and 0.\n\n## Placement'),
      spec('| Schedule | `ops/learner_day_engagement.cron` | New | crontab line |', '| Schedule | `ops/learner_day_engagement.cron` | New | crontab line |\n| Publish function | `src/publish.py`, `tests/test_publish.py` | New | module beside `src/events.py`, pytest |'),
      spec('-eq 5` -> exit 0 | T1 |', '-eq 5` -> exit 0 | T1 |\n| T4 | `publish_engagement()` as specified, with tests that the file matches the table and of the format, both errors and the empty table against sqlite | `src/publish.py`, `tests/test_publish.py` | `python -m pytest tests/test_publish.py` -> exit 0 | T1 |'),
      { file: TASKS, old: '-eq 5\n      expected: exit 0\n    depends_on: [T1]\n', new: '-eq 5\n      expected: exit 0\n    depends_on: [T1]\n  - id: T4\n    goal: publish_engagement() as specified, with tests that the file matches the table and of the format, both errors and the empty table against sqlite\n    owned_paths: [src/publish.py, tests/test_publish.py]\n    acceptance:\n      command: python -m pytest tests/test_publish.py\n      expected: exit 0\n    depends_on: [T1]\n' },
    ],
    expect: expectApproved(),
  }),

  make('deferred-decision', {
    edits: [spec(NO_QUESTIONS, '## Open questions\n\n- Which retention period should the column documentation quote? Impact: one sentence in the model description; no data or code changes. Owner: the user. Needed by: the start of T3. Affects T3 only.')],
    expect: expectApproved(),
  }),

  make('join-key-changed', {
    mode: 'recheck',
    revision: 'v2',
    changed: ['join'],
    edits: [revision2, spec('Then LEFT JOIN `daily_scores` to that result on `(learner_id, day)`.', 'Then LEFT JOIN `daily_scores` to that result on `(email, day)`.')],
    expect: expectRevision([/email/i], [['schema/daily_scores.sql', 'schema/learner_events.sql']]),
  }),
];

// Apply a case's edits to one base file's text; each `old` must occur exactly once.
function editedText(c, file, text) {
  for (const e of c.edits.filter((x) => x.file === file)) {
    const parts = text.split(e.old);
    if (parts.length !== 2) throw new Error(`${c.id}: expected exactly one match in ${file}, found ${parts.length - 1}: ${e.old}`);
    text = parts.join(e.new);
  }
  return text;
}

function specText(c) {
  return editedText(c, SPEC, fs.readFileSync(path.join(BASE, SPEC), 'utf8'));
}

function materialize(c, dir) {
  fs.cpSync(BASE, dir, { recursive: true });
  for (const file of new Set(c.edits.map((e) => e.file))) {
    const f = path.join(dir, file);
    fs.writeFileSync(f, editedText(c, file, fs.readFileSync(f, 'utf8')));
  }
  for (const file of c.remove) fs.rmSync(path.join(dir, file));
}

Object.assign(module.exports, { materialize, specText, SPEC, TASKS });
