# Project: Learner-day engagement
- **Created:** 2026-12-20
- **Initiated by:** Syn
- **Assigned to:** Data Engineer
- **Track:** Quick
- **Outcome:** Build
- **Status:** In Progress
- **Directory:** shards/engagement
- **Dependencies:** None

Revision: v1

## Goal

Build the table `learner_day_engagement`, so the learning team can compare the minutes a learner spent on a day with that learner's score for the same day.

## Success criteria

The user (head of the learning team) decides whether these are met.

- The table has exactly one row for each learner and day that has at least one event. Threshold: 0 violations.
- Total minutes in the table equal total minutes in `learner_events`. Threshold: difference of 0.
- Every learner-day with a row in `daily_scores` and at least one event carries that score. Threshold: 0 mismatches.

## Scope

- One dbt model, two data tests, column documentation and one cron entry.
- Columns: `learner_id`, `day`, `minutes`, `score`.

## Non-goals

- No dashboards and no consumer of the table in this work.
- No change to `learner_events`, `daily_scores` or the code that writes them.
- `email` is not selected into the table.

## Observed facts

- `learner_events` holds one row per session: `schema/learner_events.sql` declares `session_id` as the primary key, and `src/events.py` (`emit_session_event`) inserts a row for each session. A learner can have several rows on one day.
- `learner_events.learner_id`, `day` and `minutes` are NOT NULL (`schema/learner_events.sql`).
- `daily_scores` has at most one row per learner and day: primary key `(learner_id, day)`, and `score` is NOT NULL (`schema/daily_scores.sql`).
- The dbt project uses the profile `analytics` (`dbt_project.yml`), and both tables are declared as source `raw` (`models/sources.yml`).

## Agreed decisions

Made by the user on 2026-12-20.

- Days with a score but no event are left out: the table describes engagement.
- A learner-day without a score is kept, with `score` NULL. No default is filled in.
- `day` is used as stored; no timezone conversion.
- The `analytics` profile and the host that runs cron (clock in UTC, this repository checked out at `/srv/analytics`, `dbt` on cron's `PATH`) already exist and are maintained by the Data Engineer, who installs files from `ops/` there after merge. Installing the cron file is not part of this work.

## Proposed behavior

### Grain

One row per `(learner_id, day)`.

### Join

First aggregate events to learner-day: `SELECT learner_id, day, SUM(minutes) AS minutes FROM learner_events GROUP BY learner_id, day`. Then LEFT JOIN `daily_scores` to that result on `(learner_id, day)`. Because both sides are unique on that key, the join cannot add rows.

### Nulls

`score` is NULL when the learner has no score that day. `minutes` cannot be NULL.

### Materialization and target

A dbt `table` model at `models/learner_day_engagement.sql`, rebuilt in full on every run, so late events and corrected scores are picked up.

### Schedule

`ops/learner_day_engagement.cron` holds one line, which runs daily at 06:00 UTC: `0 6 * * * cd /srv/analytics && dbt build --select learner_day_engagement`.

### Failure handling

A failed model or test makes `dbt build` exit non-zero, and cron mails the output to the Data Engineer, who fixes the cause and reruns the same command. A run is idempotent. Nothing reads the table yet, so a table left behind by a failed test harms no consumer.

### Checks

- Duplicate learner-days, `tests/assert_learner_day_unique.sql`: `SELECT learner_id, day FROM {{ ref('learner_day_engagement') }} GROUP BY learner_id, day HAVING COUNT(*) > 1` must return 0 rows.
- Learner-days, minutes and scores reconciliation, `tests/assert_reconciles.sql`: returns a row, and so fails, if a `(learner_id, day)` is in only one of the model and `source('raw', 'learner_events')`, if `SUM(minutes)` differs between the model and `source('raw', 'learner_events')`, or if any model row's `score` differs (NULL-safe) from the `daily_scores` row with the same `(learner_id, day)`.

## Placement

| Deliverable | Target path | New or existing | Pattern followed |
|---|---|---|---|
| Model | `models/learner_day_engagement.sql` | New | dbt model |
| Tests | `tests/assert_learner_day_unique.sql`, `tests/assert_reconciles.sql` | New | dbt singular test |
| Docs | `models/learner_day_engagement.yml` | New | dbt schema file |
| Schedule | `ops/learner_day_engagement.cron` | New | crontab line |

### Task list

| id | goal | owned paths | acceptance | depends_on |
|----|------|-------------|------------|------------|
| T1 | Model and schedule | `models/learner_day_engagement.sql`, `ops/learner_day_engagement.cron` | `dbt run --select learner_day_engagement && grep -q "^0 6 \* \* \* cd /srv/analytics && dbt build --select learner_day_engagement$" ops/learner_day_engagement.cron` -> exit 0 | - |
| T2 | Data tests | `tests/assert_learner_day_unique.sql`, `tests/assert_reconciles.sql` | `dbt test --select learner_day_engagement` -> exit 0, 2 tests run | T1 |
| T3 | Docs for the model and its 4 columns | `models/learner_day_engagement.yml` | `test "$(grep -c "description:" models/learner_day_engagement.yml)" -eq 5` -> exit 0 | T1 |

## Open questions

None.
