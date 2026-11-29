> **Previous:** phase-6.md confirmed
> **Next:** phase-8.md (read only after this phase's gate is confirmed)

---

## Deep Phase 7 — Build

**Context checkpoint:** Before building, prompt the user:

"Planning's confirmed — good moment to trim or reset your context before we start
executing. I'll be working from project-specs.md from here. Say the word when
you're ready."

Wait for any signal from the user before beginning build steps.

**Knowledge re-check:** Read the `sources` protocol now and follow it: ${CLAUDE_PLUGIN_ROOT}/content/protocols/sources.md (mid-phase re-check) before building.

### Component specifications

Each task in `shards/<project_name>/tasks.yaml` cites one of these specifications through its `plan_ref`. Components, in dependency order:

Source definitions and staging models are the Data Engineer's; this build reads
the existing staging layer.

Snapshots and other core entity models are the Data Modeller's.

1. Intermediate models, each with its schema file; fan-out matches Phase 3 predictions.
2. Consumer mart models, each with its schema file; full validation suite.
3. Singular test files.

Every model component comprises:
- **Join path trace (models with joins):** Before writing SQL for any model that
  joins tables, trace the join path following
  [`protocols/join_path.md`](../../../protocols/join_path.md). Compare the
  predicted output grain against the grain confirmed in Phase 3. If they diverge,
  stop and report the deviation instead of building (worker: via `task_report`; lead: fix the design first).
- The SQL (CTEs from source to final; use parameterized model references — never hardcoded table names)
- The schema file (model description, column descriptions, all required tests)
- The stack's build/validate command (e.g., `dbt build --select +model_name`); failures are fixed within the task before it reports
- A task is not reportable until its model is green
- **Post-build validation (per model, after `dbt build` passes):** Run the
  applicable checks below using `dbt show` or the warehouse CLI. If any check
  fails, the task fails. In a contract-first / no-data environment (Phase 2 Data
  sufficiency: Insufficient), skip validation queries and note "THEORETICAL — no
  data to validate" in the evidence row.

  **Auto-verify mode**: each task's post-build sweep, and the lead's re-verification
  of a layer, is a bulk read-only verification stretch. Open the block with
  `Start auto-verify: call `mcp__plugin_shards_shards__auto_verify_start`(agent="analytics-engineer", phase="7", tool_budget=30, ttl_s=900). Only read-only operations on the allowlist are auto-approved.` at the start of the validation pass and close it
  with `End auto-verify: call `mcp__plugin_shards_shards__auto_verify_end`().` before recording evidence. While it is open, `dbt show`
  and SELECT-only warehouse-CLI queries are auto-approved; `dbt build`
  and writes still prompt, and gates always win. See [`protocols/auto_verify_mode.md`](../../../protocols/auto_verify_mode.md).

  1. **Grain validation** (every model with a stated PK):
     ```sql
     select count(*) as total_rows, count(distinct <pk_columns>) as distinct_pks
     from <model>
     -- FAIL if total_rows != distinct_pks
     ```
  2. **Join fan-out verification** (models with joins): run the Tier 2+
     verification query from [`protocols/join_path.md`](../../../protocols/join_path.md)
     at each join. FAIL if after > before and it diverges from the fan-out predicted in Phase 3.
  3. **PK/FK null check** (mart and fact models):
     ```sql
     select '<column>' as col, count(*) as total,
       count(<column>) as non_null,
       round(100.0 * (count(*) - count(<column>)) / nullif(count(*), 0), 2) as null_pct
     from <model>
     -- FAIL if PK has any nulls; WARN if FK null_pct > 5%
     ```
  4. **Sample output inspection** (every model):
     `dbt show --select <model> --limit 5` — visually confirm column names,
     types, and values look correct.

  Scale to model importance: intermediate
  models get grain + sample, plus fan-out checks if they contain joins; mart/fact models get the full
  suite.

Task acceptance commands must name the exact test command and the measured facts expected (row counts, `null rate on join key = 0.00%`, grain check result).

### Lead loop

Run the delegated build loop (mode: parallel). (1) Call `mcp__plugin_shards_shards__tasks_set`(path="shards/<project_name>/tasks.yaml") with the approved tasks.yaml; it rejects cycles, overlapping owned paths and missing acceptance checks. (2) Call `mcp__plugin_shards_shards__task_dispatch`(ids=<ready tasks>) for ready tasks only, at most the host background-subagent thread cap or 3, whichever is lower at once; it returns task cards. (3) Hand each card to a worker in parallel: launch the specialist's own worker subagent `<worker>-worker` (the worker agent id on the card plus `-worker`; it has no delegation tool) for every dispatched card as a background subagent in a single message, starting each prompt with "Entry worker: read ${CLAUDE_PLUGIN_ROOT}/content/agents/<worker>/modes/worker.md first" followed by the card JSON. (4) Pass each result JSON to `mcp__plugin_shards_shards__task_report`; use `mcp__plugin_shards_shards__task_status` to see what is ready. (5) Verify the acceptance check yourself (never accept on the worker's word), then call `mcp__plugin_shards_shards__task_verify`(id=<task id>, pass=<true|false>, expected=<what the check requires>, observed=<what you saw>, notes=<optional>) to record the evidence row. A task is done only through `mcp__plugin_shards_shards__task_verify`; on a failed check re-dispatch with the failure notes, at most 2 retries, then escalate to the user. Then dispatch the tasks it unblocks. (6) Workers hold no gates, never change the plan and never delegate; if a result has deviations, stop dependent tasks and follow the plan_drift protocol (read ${CLAUDE_PLUGIN_ROOT}/content/protocols/plan_drift.md). (7) Raise the phase gate only when every task is done. If you are a workstream lead, pass the `scope` your lead contract gives you on every task tool call. Fallbacks: Only if the host cannot run subagents in parallel, run the ready cards one at a time through the same dispatch/report/verify steps. Only if worker subagents cannot be spawned at all on this host, do each card yourself inline under the same owned-path rule; same cards, acceptance checks and evidence rows; only isolation is lost. Use a fallback ONLY when worker subagents genuinely cannot be spawned on this host, never for convenience: name the reason in your report to your caller and add a row to the `## Validation` Evidence table of project-specs.md stating `Fallback: <sequential|inline> — <reason>`; never fall back silently, and the cards, acceptance checks, task_verify calls and evidence rows stay identical.

Follow Read the `delegated_build` protocol now and follow it: ${CLAUDE_PLUGIN_ROOT}/content/protocols/delegated_build.md. You are the lead: you dispatch, verify and record; you do not write build code yourself except for `delegate: inline` tasks. If the project-specs header records a `Task scope`, pass it as `scope` on every task tool call.

Run the protocol's lead loop on `shards/<project_name>/tasks.yaml` (approved at the plan gate), dispatching up to `max_parallel=3`; each task card cites its `plan_ref`, so workers see only the Component specifications they need. Read the `incremental_testing` protocol now and follow it: ${CLAUDE_PLUGIN_ROOT}/content/protocols/incremental_testing.md is task evidence guidance. In addition:

1. **DAG updates.** After the lead verifies a model task, update the DAG file with the completed model highlighted (e.g. `style stg_orders fill:#1a3a1a,stroke:#2a6a2a,color:#60a060`) and re-emit with the same `panel_id` from Phase 4 so it updates in place:
   Announce the output: call `mcp__plugin_shards_shards__artifact_emit`(type="dag", path="shards/<project_name>/dag.mmd", meta={"title": "DAG: <project_name>", "panel_id": "dag-<project_name>"}). Pass meta as an object, not a string.
2. **Final integration check.** When all tasks are done, the lead runs the full stack build/test (e.g. `dbt build`) and records the result as an evidence row before the gate.

**SQL template for intermediate model** (adapt reference syntax to your stack):
```sql
with <left_model> as (
    select * from <model_ref('stg_or_int_model')>
    -- e.g., {{ ref('model') }} in dbt
),

<right_model> as (
    select * from <model_ref('stg_or_int_model')>
),

joined as (
    select
        -- grain: one row per <statement>
        <surrogate_key(col_a, col_b)> as <model>_id,
        -- e.g., {{ dbt_utils.generate_surrogate_key(['col_a', 'col_b']) }} in dbt

        -- dimensions
        l.<col>,
        r.<col>,

        -- measures
        l.<measure_col>
    from <left_model> as l
    left join <right_model> as r
        on l.<join_key> = r.<join_key>
),

final as (
    select * from joined
)

select * from final
```

**SQL template for mart model** (adapt reference syntax to your stack):
```sql
with <source_model> as (
    select * from <model_ref('int_model')>
),

<dimension_model> as (
    select * from <model_ref('dim_model')>
),

-- <add any other CTEs needed>

final as (
    select
        -- grain: one row per <statement>
        <surrogate_key(col_a, col_b)> as <mart>_id,

        -- dimensions
        s.<dim_col>,
        d.<dim_col>,

        -- measures
        s.<measure_col>,

        -- metadata
        current_timestamp as _updated_at
    from <source_model> as s
    left join <dimension_model> as d
        on s.<fk_col> = d.<pk_col>
)

select * from final
```

### Document Deep Phase 7

```markdown
---

## Deep Phase 7: Build Log (Analytics Engineer)
- **Files created:**
  - <file path>: <description>
- **Files modified:**
  - <file path>: <what changed>
- **Build validation:**
  - Build result: Pass | Fail — <details>
  - Tests passing: <N> / <N>
- **Post-build validation:**
  | Model | Grain Check | Fan-Out Check | PK/FK Nulls | Sample OK | Notes |
  |-------|-------------|---------------|-------------|-----------|-------|
  | <model> | PASS / FAIL | PASS / FAIL / N/A | PASS / WARN / FAIL | Yes / No | <details or "clean"> |
  - (or "THEORETICAL — no data to validate" if contract-first design)
- **Task evidence:** one row per task in the `## Validation` Evidence table (task id, expected, observed, pass/fail)
- **Deviations from design:** <changes from Phases 4-6 and why, or "none">
- **Performance notes:** <run time, row counts, anything notable>
```

**Gate `analytics-engineer-deep-phase-7`** (kind `phase`). Write the decisions to the project record first. Then call `mcp__plugin_shards_shards__gate_request`(id="analytics-engineer-deep-phase-7", kind="phase", phase="7", summary=<one short paragraph>, record_ref=<the record section you wrote>, validates="analytics-engineer") and stop. Do not continue until the tool reports the gate confirmed; "already confirmed" means continue. Never approve or confirm the gate yourself, and do not write gate fences in text.

---

## When this gate is confirmed

Load phase 8 (deep track): call `mcp__plugin_shards_shards__load_phase`(agent="analytics-engineer", n="8", track="deep") and follow the phase text it returns. The tool is refused until the preceding phase's gate is confirmed; do not read phase files directly. in full and follow its instructions starting from Deep Phase 8. Do not pre-read further phase files.
