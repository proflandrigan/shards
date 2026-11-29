> **Previous:** phase-5.md confirmed
> **Next:** phase-7.md (read only after this phase's gate is confirmed)

---

## Deep Phase 6 — Build

**Context checkpoint:** Before building, prompt the user:

"Planning's locked — good moment to trim or reset your context before we start
executing. I'll be working from project-specs.md from here. Say the word when
you're ready."

Wait for any signal from the user before beginning build steps.

**Knowledge re-check:** Read the `sources` protocol now and follow it: ${CLAUDE_PLUGIN_ROOT}/content/protocols/sources.md (mid-phase re-check) before building.

### Component specifications

Each task in `shards/<project_name>/tasks.yaml` cites one of these specifications through its `plan_ref`.

**Scope: the core entity model you designed, nothing else.** Sources and staging
are the Data Engineer's and are a prerequisite: if the staging this model reads
does not exist, stop and recommend the Data Engineer before building. Consumer
marts, aggregates, reporting tables and metrics built on top of the core model
are the Analytics Engineer's (offered as a handoff in Phase 7). Components, in
dependency order:

1. Snapshots for SCD Type 2 (an SCD-2 dimension is built from its snapshot)
2. Dimension models (conformed dimensions)
3. Fact models at their declared grain
4. Bridge models for M:M relationships
5. Schema files with tests and docs (part of each model's task)

Every model component comprises its SQL, its .yml schema, and a `dbt build --select +model_name` run; failures are fixed within the task before it reports.

**Post-build validation (per model, after `dbt build` passes):** Run the
applicable checks below using `dbt show` or the warehouse CLI. If any check
fails, the task fails and is diagnosed before dependents proceed. In a contract-first
/ no-data environment, skip validation queries and note "THEORETICAL — no data
to validate" in the evidence row.

> **Auto-verify mode**: each validation sweep is a bulk read-only verification stretch — the
> kind that otherwise spams permission prompts. Open `Start auto-verify: call `mcp__plugin_shards_shards__auto_verify_start`(agent="data-modeller", phase="6", tool_budget=40, ttl_s=900). Only read-only operations on the allowlist are auto-approved.`
> at the start of a post-build sweep and `End auto-verify: call `mcp__plugin_shards_shards__auto_verify_end`().` at the end. The runtime
> auto-approves `dbt show`, `dbt debug`, and SELECT-only warehouse-CLI queries while
> the block is open; `dbt build` and any write still prompt as normal. See
> [`protocols/auto_verify_mode.md`](../../../protocols/auto_verify_mode.md).

1. **Grain validation** (every model with a stated PK):
   ```sql
   select count(*) as total_rows, count(distinct <pk_columns>) as distinct_pks
   from <model>
   -- FAIL if total_rows != distinct_pks
   ```
2. **Join fan-out verification** (models with joins — Tier 2+ from
   `protocols/join_path.md`):
   ```sql
   select 'before_join' as stage, count(*) as row_count from <left_model>
   union all
   select 'after_join', count(*)
   from <left_model> join <right_model> on <join_condition>
   -- FAIL if after > before and diverges from predicted fan-out
   ```
3. **PK/FK null check** (dimension and fact models):
   ```sql
   select '<column>' as col, count(*) as total,
     count(<column>) as non_null,
     round(100.0 * (count(*) - count(<column>)) / nullif(count(*), 0), 2) as null_pct
   from <model>
   -- FAIL if PK has any nulls; WARN if FK null_pct > 5%
   ```
4. **Sample output inspection** (every model):
   `dbt show --select <model> --limit 5` — visually confirm column names,
   types, and values look correct before moving on.

Scale to model importance: snapshots and bridges need at least grain + sample;
dimension and fact models get the full suite.

Task acceptance commands name the exact test command and the measured facts expected.

### Lead loop

Run the delegated build loop (mode: parallel). (1) Call `mcp__plugin_shards_shards__tasks_set`(path="shards/<project_name>/tasks.yaml") with the approved tasks.yaml; it rejects cycles, overlapping owned paths and missing acceptance checks. (2) Call `mcp__plugin_shards_shards__task_dispatch`(ids=<ready tasks>) for ready tasks only, at most the host background-subagent thread cap or 3, whichever is lower at once; it returns task cards. (3) Hand each card to a worker in parallel: launch the specialist's own worker subagent `<worker>-worker` (the worker agent id on the card plus `-worker`; it has no delegation tool) for every dispatched card as a background subagent in a single message, starting each prompt with "Entry worker: read ${CLAUDE_PLUGIN_ROOT}/content/agents/<worker>/modes/worker.md first" followed by the card JSON. (4) Pass each result JSON to `mcp__plugin_shards_shards__task_report`; use `mcp__plugin_shards_shards__task_status` to see what is ready. (5) Verify the acceptance check yourself (never accept on the worker's word), then call `mcp__plugin_shards_shards__task_verify`(id=<task id>, pass=<true|false>, expected=<what the check requires>, observed=<what you saw>, notes=<optional>) to record the evidence row. A task is done only through `mcp__plugin_shards_shards__task_verify`; on a failed check re-dispatch with the failure notes, at most 2 retries, then escalate to the user. Then dispatch the tasks it unblocks. (6) Workers hold no gates, never change the plan and never delegate; if a result has deviations, stop dependent tasks and follow the plan_drift protocol (read ${CLAUDE_PLUGIN_ROOT}/content/protocols/plan_drift.md). (7) Raise the phase gate only when every task is done. If you are a workstream lead, pass the `scope` your lead contract gives you on every task tool call. Fallbacks: Only if the host cannot run subagents in parallel, run the ready cards one at a time through the same dispatch/report/verify steps. Only if worker subagents cannot be spawned at all on this host, do each card yourself inline under the same owned-path rule; same cards, acceptance checks and evidence rows; only isolation is lost. Use a fallback ONLY when worker subagents genuinely cannot be spawned on this host, never for convenience: name the reason in your report to your caller and add a row to the `## Validation` Evidence table of project-specs.md stating `Fallback: <sequential|inline> — <reason>`; never fall back silently, and the cards, acceptance checks, task_verify calls and evidence rows stay identical.

Follow the lead loop in Read the `delegated_build` protocol now and follow it: ${CLAUDE_PLUGIN_ROOT}/content/protocols/delegated_build.md (task evidence guidance: Read the `incremental_testing` protocol now and follow it: ${CLAUDE_PLUGIN_ROOT}/content/protocols/incremental_testing.md). Each task card cites its `plan_ref`, so workers see only the Component specifications they need.

**Final integration check:** when all tasks are done, the lead runs the full `dbt build` and records the result as an evidence row before the gate.

**Analytics Engineer review (after the integration check, before the gate).** You orchestrate this build: Data Modeller workers write the models, and you do not hand the build to anyone. Once every task is verified, ask the Analytics Engineer to review what was built and surface issues. It reviews only; it does not edit.

Consult `analytics-engineer` (entry `review`): run the `analytics-engineer-review` subagent by name. Start its prompt with "Entry review: read ${CLAUDE_PLUGIN_ROOT}/content/agents/analytics-engineer/modes/review.md first". Task: Review the built models for [project_name]. Give it only the task and the record sections it needs. It answers with a verdict (see the reviewer-verdict protocol), holds no gates and consults no one further. Continue with its result.

Brief for the consultant (fill the bracketed fields):

```
I am the Data Modeller shard, orchestrating the build for [project_name].
project-specs.md is at shards/[project_name]/project-specs.md (grain, entities,
relationships and the component specifications are there).
Built files: [list from the build log].
Review the SQL, tests and docs for correctness, layering, test coverage and
fitness as the base for the consumer marts and metrics you would build on top. List each issue
with file and line and the change you would make.
```

Apply Read the `reviewer_verdict` protocol now and follow it: ${CLAUDE_PLUGIN_ROOT}/content/protocols/reviewer_verdict.md. For NEEDS REVISION or BLOCKED findings, the reviewed tasks are already done and cannot be re-dispatched, so add review-fix tasks through Read the `plan_drift` protocol now and follow it: ${CLAUDE_PLUGIN_ROOT}/content/protocols/plan_drift.md: raise its amendment gate with the findings as the proposed change, then call `tasks_set` with a manifest holding only the new fix tasks (one per affected component, for your own workers, acceptance = the original check plus the finding resolved, no `depends_on` on the already-done tasks; their evidence rows stay in `## Validation`) and `amendment_gate`, dispatch them and verify each with `task_verify`. Record the review and its resolution under **Analytics Engineer review** in the build log. After the fix tasks are verified, re-run the full `dbt build` and record a new integration evidence row before the gate, since the earlier integration check predates the fixes.

### Document Deep Phase 6

```markdown
---

## Deep Phase 6: Build Log (Data Modeller)
- **Files created:**
  - <file path>: <brief description>
- **Files modified:**
  - <file path>: <what changed>
- **Build validation:**
  - `dbt build` result: Pass | Fail — <details>
  - Tests passing: <N> / <N>
- **Post-build validation:**
  | Model | Grain Check | Fan-Out Check | PK/FK Nulls | Sample OK | Notes |
  |-------|-------------|---------------|-------------|-----------|-------|
  | <model> | PASS / FAIL | PASS / FAIL / N/A | PASS / WARN / FAIL | Yes / No | <details or "clean"> |
  - (or "THEORETICAL — no data to validate" if contract-first design)
- **Task evidence:** one row per task in the `## Validation` Evidence table (task id, expected, observed, pass/fail)
- **Analytics Engineer review:** APPROVED | NEEDS REVISION → resolved | BLOCKED → resolved | User override — <rationale>
  - <issues raised and how they were fixed>
- **Deviations from design:** <changes from earlier phases and why, or "none">
- **Entity-relationship diagram (final):**
  ```
  <updated text diagram>
  ```
```

**Gate `data-modeller-deep-phase-6`** (kind `phase`). Write the decisions to the project record first. Then call `mcp__plugin_shards_shards__gate_request`(id="data-modeller-deep-phase-6", kind="phase", phase="6", summary=<one short paragraph>, record_ref=<the record section you wrote>, validates="data-modeller") and stop. Do not continue until the tool reports the gate confirmed; "already confirmed" means continue. Never approve or confirm the gate yourself, and do not write gate fences in text.

---

## When this gate is confirmed

Load phase 7 (deep track): call `mcp__plugin_shards_shards__load_phase`(agent="data-modeller", n="7", track="deep") and follow the phase text it returns. The tool is refused until the preceding phase's gate is confirmed; do not read phase files directly. in full and follow its instructions starting from Deep Phase 7.
