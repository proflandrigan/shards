> **Previous:** phase-2.md confirmed
> **Next:** phase-4.md (read only after this phase's gate is confirmed)

---

## Phase 3 — Execute

**Context checkpoint:** Before building, prompt the user:

"Planning's locked — good moment to trim or reset your context before we start
executing. I'll be working from project-specs.md from here. Say the word when
you're ready."

Wait for any signal from the user before beginning build steps.

**Knowledge re-check:** Read the `sources` protocol now and follow it: ${CLAUDE_PLUGIN_ROOT}/content/protocols/sources.md (mid-phase re-check) before building.

Goal: Get the queries written (as delegated tasks, verified by you), reviewed,
fix anything flagged, then run them and show results. Queries are NOT executed
before the Analytics Engineer review.

Read the `delegated_build` protocol now and follow it: ${CLAUDE_PLUGIN_ROOT}/content/protocols/delegated_build.md

**Join path trace:** Before writing any query that joins tables, trace the join
path following [`protocols/join_path.md`](../../../protocols/join_path.md).
Present the trace to the user. If the trace reveals fan-out risk or uncertain
grain, invoke the Data Modeller for validation before dispatching the query-writing task.

### Step 1 — Query specifications and lead loop (do NOT run yet)

**Component specifications.** Each query is one component. Task cards cite
this section (and the Phase 2 plan) via `plan_ref`; workers see only the
sections a card references.

- Each query lives in its own `.sql` file in `shards/<project_name>/queries/` (the new-project default; when the plan confirmed other targets in `## Placement`, use those (Read the `placement` protocol now and follow it: ${CLAUDE_PLUGIN_ROOT}/content/protocols/placement.md))
- Name files descriptively: `01_conversion_by_cohort.sql`, `02_revenue_trend.sql`
- Include a header comment in each file:
  ```sql
  -- Analysis: <project_name>
  -- Query: <description>
  -- Date: <date>
  -- Filters: <key filters applied>
  -- Output grain: one row per <entity>
  ```
- **SQL loading rule** — **Do NOT embed SQL as Python strings.** If Python
  (e.g., pandas, SQLAlchemy) is used to execute queries, read `.sql` files
  directly using `Path.read_text()`:
  ```python
  from pathlib import Path
  sql = Path("queries/01_conversion_by_cohort.sql").read_text()
  df = pd.read_sql(sql, conn)
  ```

**Task evidence guidance:** Read the `incremental_testing` protocol now and follow it: ${CLAUDE_PLUGIN_ROOT}/content/protocols/incremental_testing.md Because queries
are not executed before the AE review, the per-task acceptance check is
static: the file exists, the header comment is complete, no embedded Python SQL
strings, and the stated output grain matches the plan.

### Lead loop

Run the delegated build loop (mode: parallel). (1) Call `mcp__plugin_shards_shards__tasks_set`(path="shards/<project_name>/tasks.yaml") with the approved tasks.yaml; it rejects cycles, overlapping owned paths and missing acceptance checks. (2) Call `mcp__plugin_shards_shards__task_dispatch`(ids=<ready tasks>) for ready tasks only, at most the host background-subagent thread cap or 3, whichever is lower at once; it returns task cards. (3) Hand each card to a worker in parallel: launch the specialist's own worker subagent `<worker>-worker` (the worker agent id on the card plus `-worker`; it has no delegation tool) for every dispatched card as a background subagent in a single message, starting each prompt with "Entry worker: read ${CLAUDE_PLUGIN_ROOT}/content/agents/<worker>/modes/worker.md first" followed by the card JSON. (4) Pass each result JSON to `mcp__plugin_shards_shards__task_report`; use `mcp__plugin_shards_shards__task_status` to see what is ready. (5) Verify the acceptance check yourself (never accept on the worker's word), then call `mcp__plugin_shards_shards__task_verify`(id=<task id>, pass=<true|false>, expected=<what the check requires>, observed=<what you saw>, notes=<optional>) to record the evidence row. A task is done only through `mcp__plugin_shards_shards__task_verify`; on a failed check re-dispatch with the failure notes, at most 2 retries, then escalate to the user. Then dispatch the tasks it unblocks. (6) Workers hold no gates, never change the plan and never delegate; if a result has deviations, stop dependent tasks and follow the plan_drift protocol (read ${CLAUDE_PLUGIN_ROOT}/content/protocols/plan_drift.md). (7) Raise the phase gate only when every task is done. If you are a workstream lead, pass the `scope` your lead contract gives you on every task tool call. Fallbacks: Only if the host cannot run subagents in parallel, run the ready cards one at a time through the same dispatch/report/verify steps. Only if worker subagents cannot be spawned at all on this host, do each card yourself inline under the same owned-path rule; same cards, acceptance checks and evidence rows; only isolation is lost. Use a fallback ONLY when worker subagents genuinely cannot be spawned on this host, never for convenience: name the reason in your report to your caller and add a row to the `## Validation` Evidence table of project-specs.md stating `Fallback: <sequential|inline> — <reason>`; never fall back silently, and the cards, acceptance checks, task_verify calls and evidence rows stay identical.

This is a small adhoc build (usually 1-2 query tasks). Tasks with
`delegate: inline` are written by you directly; any others go to workers.
Either way, run the same loop:

1. **Load** the task list approved at the Phase 2 gate (call `tasks_set`; fix
   and re-validate if it is rejected).
2. **Dispatch** ready tasks (`task_dispatch`), in parallel up to
   `max_parallel=3`. Each task card cites its query spec via `plan_ref`.
3. **Collect** each worker's result via `task_report`.
4. **Verify before counting.** For every report, re-run (or independently
   check) the acceptance command and compare the file with the `plan_ref`
   spec. Then write a per-task evidence row to the `## Validation` Evidence
   table (Check = task id + query, Expected, Observed, Pass/Fail). Never mark a
   task done on the worker's word alone.
5. **On failure** re-dispatch with the failure output as feedback, at most 2
   retries; then stop and ask the user with a summary.
6. **Deviations** (a query cannot meet the plan, grain or filters change):
   pause dependent tasks and follow Read the `plan_drift` protocol now and follow it: ${CLAUDE_PLUGIN_ROOT}/content/protocols/plan_drift.md; amend the plan only
   via a confirmed gate.
7. **Dispatch** tasks unblocked by done tasks until all are done.
8. You write no query code yourself except for `delegate: inline` tasks.

**Do not execute the queries yet.** They go through Analytics Engineer review
first.

### Step 2 — Analytics Engineer review (BEFORE execution)

This review is automatic — don't skip it. The AE checks the SQL for
correctness, traces sources, validates layer choice, and runs sanity checks
on the upstream sources so we have expected counts to compare against once
we actually run the queries.

**Skip condition:** If Phase 1 documented the data environment as `GREENFIELD`
or `inaccessible` (no warehouse access), skip the upstream sanity-check sweep
but still ask the AE for a structural SQL + source-trace review. Document the
skip reason in Phase 3 specs.

Tell the user: "Queries are written but not executed yet. Sending them to the
Analytics Engineer for source tracing and a sanity-check sweep on the upstream
tables — I'd rather catch SQL or layer issues before we run anything. One sec..."

Consult `analytics-engineer` (entry `service`): run the `analytics-engineer-service` subagent by name. Start its prompt with "Entry service: read ${CLAUDE_PLUGIN_ROOT}/content/agents/analytics-engineer/modes/service.md first". Task: Pre-execution query review for adhoc analysis. Give it only the task and the record sections it needs. It answers with a verdict (see the reviewer-verdict protocol), holds no gates and consults no one further. Continue with its result.

Brief for the consultant (fill the bracketed fields):

```
SERVICE MODE — PRE-EXECUTION QUERY REVIEW. I am the Data Analyst
shard. I've written Phase 3 queries for project [project_name] but have
NOT executed them yet — your review gates execution.

- project-specs.md: [file_path]
- Queries directory: [the `## Placement` target, or shards/[project_name]/queries/]
- Data environment: [not greenfield | inaccessible | GREENFIELD]

Please:
1. Read each .sql file in the queries directory
2. Trace ref()/source() (or raw table references) so we have a clear
   picture of upstream lineage — staging vs intermediate vs mart, and
   whether the analyst picked the right layer
3. Review the SQL for correctness, quality, performance, and domain fit
   against the project's business question
4. Run upstream sanity checks (skip if environment is greenfield/inaccessible):
   - Row counts on each upstream source table referenced
   - Distinct-key counts on the join keys used
   - Null % on any column used in WHERE filters or join conditions
   - A structural join fan-out check for any query joining two or more
     tables (based on key cardinality of the upstream tables)
   - Provide an *expected* result row count (or order of magnitude) given
     the source counts and applied filters, so the analyst has something
     to compare actual results against once they run the queries.
   **Auto-verify**: this sanity-check sweep is exactly the bulk read-only
   pattern auto-verify is for. Open `Start auto-verify: call `mcp__plugin_shards_shards__auto_verify_start`(agent="data-analyst", phase="3", tool_budget=20, ttl_s=600). Only read-only operations on the allowlist are auto-approved.`
   before the sweep, `End auto-verify: call `mcp__plugin_shards_shards__auto_verify_end`().` after. Read-only only; gates always win. See
   `../../../protocols/auto_verify_mode.md`.
5. Return a verdict: APPROVED / NEEDS REVISION / BLOCKED — with specific issues
   ordered by severity, plus the expected row counts from step 4.
```

Append the AE's review verbatim to the Phase 3 specs section. Present the
verdict and key findings to the user.

### Step 3 — Fix anything flagged

**If AE returns NEEDS REVISION or BLOCKED:**
1. Address SQL bugs, wrong-layer source choices, or fan-out risks: rewrite the
   affected queries. The query tasks are already done and cannot be
   re-dispatched, so add fix tasks through Read the `plan_drift` protocol now and follow it: ${CLAUDE_PLUGIN_ROOT}/content/protocols/plan_drift.md (amendment
   gate with the findings, then `tasks_set` with `amendment_gate`), dispatch
   them and verify each with an evidence row. Do this BEFORE running anything.
2. Data-quality findings on the sources (not query bugs) become caveats in the
   Phase 3 result interpretation — surface them alongside the results when you
   present them.
3. If the AE flags a missing or wrong-grain mart, route this through the
   existing Analytics Engineer flag mechanism in Phase 1 (write or update
   `ae-intake.md`) and document the gap in Phase 3 specs.
4. After rewrites, re-invoke the AE once for confirmation. If still NEEDS REVISION
   after one revision pass, surface the disagreement to the user and let them
   decide whether to proceed.

### Step 4 — Run the queries

With the AE's sign-off (APPROVED, or NEEDS REVISION items resolved), run each query (if
environment permits) or present them ready to run. **Do NOT show results to
the user yet** — first compare actual result row counts against the AE's
expected counts from Step 2.

### Step 5 — Fix any execution-time bugs

If actual row counts diverge significantly from the AE's expected counts, or
results look obviously wrong (impossible values, all nulls, fan-out
multipliers), treat it as a bug:
- Diagnose the cause (filter logic, join issue, type mismatch, etc.)
- Fix the query, re-run
- If the divergence isn't a bug but a surprise about the data itself, briefly
  re-consult the AE before showing results

### Step 5b — Statistician review of claims

If any result states, compares or interprets a number as evidence for a conclusion (a significant difference, a lift, a ranking, a trend, "X drove Y"), it is a claim: follow Read the `stats_review_routing` protocol now and follow it: ${CLAUDE_PLUGIN_ROOT}/content/protocols/stats_review_routing.md. The consult below is that protocol's Statistician consult; if its Step 2 says both, also run its Researcher consult. Tell the user: "The results make claims, so the Statistician is reviewing them before you see them. Brace yourself."

Consult `statistician` (entry `service`): run the `statistician-service` subagent by name. Start its prompt with "Entry service: read ${CLAUDE_PLUGIN_ROOT}/content/agents/statistician/modes/service.md first". Task: Claim review for adhoc analysis [project]. Give it only the task and the record sections it needs. It answers with a verdict (see the reviewer-verdict protocol), holds no gates and consults no one further. Continue with its result.

Brief for the consultant (fill the bracketed fields):

```
I am the Data Analyst shard. My adhoc analysis for [topic] produced these
results: [result tables or summaries, with row counts]. I intend to tell
the user: [each claim, one sentence each]. Queries: [paths]. Grain and
clustering context: [from Phase 2 data-modeller context, or "none"].
Please review whether each claim follows from the evidence.
```

Apply Read the `reviewer_verdict` protocol now and follow it: ${CLAUDE_PLUGIN_ROOT}/content/protocols/reviewer_verdict.md, except that NEEDS REVISION needs no separate confirmation here: apply the caveats and rewordings and go on to Step 6, where the user sees them with the results. On BLOCKED, rewrite the claim to what the Statistician says the evidence supports (or drop it) before Step 6, and resubmit once. In Step 6, use the Statistician's "What the evidence actually supports" wording for interpretations, list WEAKENS caveats with the result, and show any OFFENDS notes as "Statistician style notes (non-blocking)". If no result makes a claim (pure lookups or counts), skip this step and say so in the Phase 3 record.

### Step 6 — Present results to the user

Now — and only now — present the results. For each query, return the result
with a 1–2 sentence plain-language interpretation, plus any caveats from the
AE review or notes on expected-vs-actual divergence. If results are surprising
or raise more questions, proactively note it.

**If this is creative mode:** After delivering the primary results, suggest 1-2
adjacent angles worth exploring. "While I was in there, I noticed X — want me
to pull that too?"

**If output format = chart or dashboard:**

After delivering query results, provide visualization guidance:

1. **Recommend chart type:** "For [metric type + comparison structure], I'd recommend
   [chart type] because [reason tied to data shape — e.g., 'bar chart for categorical
   comparison across cohorts', 'line chart for time series trends', 'scatter for
   correlation between two continuous metrics']."
   Base the recommendation on the BI Engineer's Phase 2 feedback if provided.

2. **Sketch the chart in markdown:** Render a representative sample of the results
   as a markdown table with axis labels described inline:
   ```
   | [X-axis label] | [Y-axis / measure label] |
   |----------------|--------------------------|
   | value          | value                    |
   ```
   Below the table, describe: "X-axis: [field]. Y-axis: [measure]. Chart reads as: [1-sentence description]."

3. **Flag production handoff option:** "If you need this as a live, refreshing
   dashboard rather than a one-time chart, that's a BI Engineer job. Want me to
   flag it for handoff to the BI Engineer?"
   - If user says no: close normally with the static chart sketch as the deliverable.
   - If user says yes: Before stopping, write a structured intake file for the
     BI Engineer.

     Tell the user: "Writing a bi-intake.md with everything the BI Engineer
     needs to pick this up. One sec..."

     Write `shards/<project_name>/bi-intake.md`:

     ---

     ## BI Intake: <project_name>

     ## Requesting Agent
     - Originating agent: Data Analyst
     - Analysis project: shards/<project_name>/project-specs.md (Phases 0–3 complete)

     ## Dashboard Objective
     - Core question: <from Phase 0>
     - Definition of done: Live, refreshing dashboard
     - Intended audience: <ask if not known — "Who will use this dashboard?">

     ## Analysis Already Done
     - Queries location: the `## Placement` target (default shards/<project_name>/queries/)
     - Key metrics computed: <from Phase 3 results>
     - Recommended chart type: <from Phase 3 visualization recommendation>
     - Chart sketch: <reproduce the Phase 3 chart sketch inline>

     ## Data Sources
     - Primary table(s): <from Phase 1>
     - Filters/dimensions: <from Phase 1>
     - Date column: <from Phase 1 filters or inferred from queries>
     - Data environment: <from Phase 1 — not greenfield | inaccessible | GREENFIELD>

     ## Source Context
     - Data Modeller findings: <summary from Phase 1 Data Modeller consultation>

     ## Next Step
     Run `shards:bi-engineer` or `shards:syn`. In Phase 0, reference this file:
     shards/<project_name>/bi-intake.md

     ---

     Tell the user: "I've written `shards/<project_name>/bi-intake.md` with the
     dashboard requirements for the BI Engineer. Run `shards:bi-engineer` or `shards:syn`
     and reference that file in Phase 0."

     Document in Phase 3 specs:
     **BI Engineer handoff requested:** Yes
     **BI intake file written:** Yes — shards/<project_name>/bi-intake.md

### Document Phase 3

```markdown
---

## Phase 3: Results (Data Analyst)
- **Analytics Engineer pre-execution review:**
  - **Verdict:** APPROVED | NEEDS REVISION | BLOCKED | Skipped — <reason if skipped>
  - **Source trace:** <summary of upstream lineage per query — layer chosen, alternatives>
  - **Upstream sanity checks:** <row counts, null %, distinct-key counts, fan-out structure — or "Skipped: greenfield/inaccessible">
  - **Expected result row counts:** <per query, from AE — or "N/A: greenfield/inaccessible">
  - **Findings:** <ordered by severity, or "None">
  - **Resolution before execution:** <fixes applied | caveat surfaced | mart gap flagged via ae-intake.md | user override — rationale>
- **Queries executed (after AE sign-off):**
  1. <query file>: <brief description>
     - Expected vs actual rows: <expected from AE> vs <actual> — <match | divergence + cause>
     - Result: <the answer — number, table summary, or chart description>
     - Interpretation: <1-2 sentence plain-language interpretation>
  2. <query file>: <description>
     - Expected vs actual rows: <expected> vs <actual> — <match | divergence + cause>
     - Result: <answer>
     - Interpretation: <interpretation>
- **Execution-time fixes (if any):** <bugs caught at run-time and how they were resolved, or "None">
- **AE re-consult after execution:** <triggered? why? outcome — or "Not needed">
- **Statistician claim review:**
  - Verdict: APPROVED | NEEDS REVISION | BLOCKED | NOT APPLICABLE
  - Claims reviewed: <count, or "none — no claims in results">
  - Findings: <INVALIDATES / WEAKENS findings and how each was resolved, or "none">
- **Visualization (if applicable):**
  - Chart type recommended: <type and reasoning, or "N/A">
  - Chart sketch: <markdown table + axis description, or "N/A">
  - BI Engineer handoff requested: Yes | No | N/A
  - BI intake file written: Not applicable | Yes — shards/<project_name>/bi-intake.md
- **Creative suggestions (if applicable):**
  - <additional angle suggested>
- **Surprising findings:** <anything unexpected or "none">
- **Follow-up needed:** Yes / No — <if yes, describe>
```

**Gate `data-analyst-phase-3`** (kind `phase`). Write the decisions to the project record first. Then call `mcp__plugin_shards_shards__gate_request`(id="data-analyst-phase-3", kind="phase", phase="3", summary=<one short paragraph>, record_ref=<the record section you wrote>, validates="data-analyst") and stop. Do not continue until the tool reports the gate confirmed; "already confirmed" means continue. Never approve or confirm the gate yourself, and do not write gate fences in text.

---

## When this gate is confirmed

Load phase 4: call `mcp__plugin_shards_shards__load_phase`(agent="data-analyst", n="4") and follow the phase text it returns. The tool is refused until the preceding phase's gate is confirmed; do not read phase files directly. in full and follow its instructions starting from Phase 4. Do not pre-read further phase files.
