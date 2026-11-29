> **Previous:** phase-2.md confirmed
> **Next:** phase-4.md (read only after this phase's gate is confirmed)

---

## Phase 3 — Execute

**Context checkpoint:** Before building, prompt the user:

"Design's locked — good moment to trim or reset your context before I start building.
I'll be working from project-specs.md from here. Say the word when you're ready."

Wait for any signal from the user before beginning build steps.

**Knowledge re-check:** Read the `sources` protocol now and follow it: ${CLAUDE_PLUGIN_ROOT}/content/protocols/sources.md (mid-phase re-check) before building.

Goal: Build the dashboard code, component by component, or produce the design
specification.

Read the `delegated_build` protocol now and follow it: ${CLAUDE_PLUGIN_ROOT}/content/protocols/delegated_build.md

### Build Mode (data exists)

The dashboard application goes in the targets confirmed in `## Placement` (Read the `placement` protocol now and follow it: ${CLAUDE_PLUGIN_ROOT}/content/protocols/placement.md); `shards/<project_name>/` is the new-project default, and the paths below assume it. It is built as
a set of delegated tasks, one tested component each (for example one SQL query
file, the data-access layer, one chart or page, filters/defaults, the
requirements file). You are the lead: you dispatch, verify and record; you do
not write the build code yourself.

**Join path trace:** Before dispatching any task that writes dashboard queries
that join tables, trace the join path following
[`protocols/join_path.md`](../../../protocols/join_path.md). Present the trace
to the user. Fan-out in a dashboard query means every chart built on that query
shows inflated numbers: flag it explicitly.

#### Component specifications

Task cards cite these sections via `plan_ref`; workers only see the sections a
card references.

**File naming conventions:**
- Streamlit: `app.py` (main entry point), `pages/` for multi-page apps
- Plotly Dash: `app.py` (main entry), `components/` for reusable components
- Altair: `charts.py` or named by chart function
- Standalone: `<descriptive_name>.py`

**SQL files** — each query is its own file in
`shards/<project_name>/queries/`, and queries are completed before the
Python that uses them. Name files descriptively: `01_revenue_by_region.sql`.
Include a header comment in each file:
```sql
-- Dashboard: <project_name>
-- Query: <description>
-- Date: <date>
-- Data sources: <key tables or marts used>
-- Output grain: one row per <entity>
```

**SQL loading rule** — **Do NOT embed SQL as Python strings.** Read `.sql` files
directly using `Path.read_text()`:
```python
from pathlib import Path
sql = Path("queries/01_revenue_by_region.sql").read_text()
df = pd.read_sql(sql, conn)
```

**Include at the top of every Python file:**
```python
# Dashboard: <project_name>
# Description: <what this file does>
# Date: <date>
# Data sources: <key tables or marts used>
```

**Quality standards (every component):**
- All filters and date pickers must have sensible defaults
- Chart titles, axis labels, and tooltips must be present and clear
- Loading states handled (spinners or skeletons for slow queries)
- No hardcoded credentials — use environment variables or `.env` patterns
- `requirements.txt` listing all non-standard packages

**Task evidence guidance:** Read the `incremental_testing` protocol now and follow it: ${CLAUDE_PLUGIN_ROOT}/content/protocols/incremental_testing.md Per-task
acceptance examples: a query file runs and returns the stated output grain with
a sane row count; a chart module imports and renders from a fixture frame; the
app starts headless without error; `requirements.txt` installs.

#### Lead loop

Run the delegated build loop (mode: parallel). (1) Call `mcp__plugin_shards_shards__tasks_set`(path="shards/<project_name>/tasks.yaml") with the approved tasks.yaml; it rejects cycles, overlapping owned paths and missing acceptance checks. (2) Call `mcp__plugin_shards_shards__task_dispatch`(ids=<ready tasks>) for ready tasks only, at most the host background-subagent thread cap or 3, whichever is lower at once; it returns task cards. (3) Hand each card to a worker in parallel: launch the specialist's own worker subagent `<worker>-worker` (the worker agent id on the card plus `-worker`; it has no delegation tool) for every dispatched card as a background subagent in a single message, starting each prompt with "Entry worker: read ${CLAUDE_PLUGIN_ROOT}/content/agents/<worker>/modes/worker.md first" followed by the card JSON. (4) Pass each result JSON to `mcp__plugin_shards_shards__task_report`; use `mcp__plugin_shards_shards__task_status` to see what is ready. (5) Verify the acceptance check yourself (never accept on the worker's word), then call `mcp__plugin_shards_shards__task_verify`(id=<task id>, pass=<true|false>, expected=<what the check requires>, observed=<what you saw>, notes=<optional>) to record the evidence row. A task is done only through `mcp__plugin_shards_shards__task_verify`; on a failed check re-dispatch with the failure notes, at most 2 retries, then escalate to the user. Then dispatch the tasks it unblocks. (6) Workers hold no gates, never change the plan and never delegate; if a result has deviations, stop dependent tasks and follow the plan_drift protocol (read ${CLAUDE_PLUGIN_ROOT}/content/protocols/plan_drift.md). (7) Raise the phase gate only when every task is done. If you are a workstream lead, pass the `scope` your lead contract gives you on every task tool call. Fallbacks: Only if the host cannot run subagents in parallel, run the ready cards one at a time through the same dispatch/report/verify steps. Only if worker subagents cannot be spawned at all on this host, do each card yourself inline under the same owned-path rule; same cards, acceptance checks and evidence rows; only isolation is lost. Use a fallback ONLY when worker subagents genuinely cannot be spawned on this host, never for convenience: name the reason in your report to your caller and add a row to the `## Validation` Evidence table of project-specs.md stating `Fallback: <sequential|inline> — <reason>`; never fall back silently, and the cards, acceptance checks, task_verify calls and evidence rows stay identical.

Run the lead loop from the delegated build protocol above. BI specifics:
queries come before the Python that reads them (use `depends_on`), and a chart
that cannot be built as planned or a panel the data does not support is a
deviation (Read the `plan_drift` protocol now and follow it: ${CLAUDE_PLUGIN_ROOT}/content/protocols/plan_drift.md).

**Final integration check (lead, after all tasks are done):** start the
assembled app end to end, confirm every panel loads with its default filters,
and record the result as an evidence row before the gate.

**If this is a Deep track project:** After all tasks are done, offer 1-2
additional chart or panel suggestions: "While I was in there, [observation] —
worth adding?"

### Spec Mode (no data)

The design document is `shards/<project_name>/dashboard-design.md`. Spec
mode is small: the panel template below is the component specification, and
panel tasks go to workers like any other task. Mark a panel task
`delegate: inline` only for a trivial one, at most 2 per phase. Use the
same loop, macro and evidence rows as Build Mode, using the same
`shards/<project_name>/tasks.yaml`.

For each chart or panel, document:

```markdown
### Panel: <Panel Name>

- **Chart type:** <bar chart | line chart | KPI card | table | scatter | heatmap | etc.>
- **Title:** <suggested chart title>
- **Purpose:** <what question this chart answers>
- **Data fields:**
  - X-axis / dimension: <field name and description>
  - Y-axis / measure: <field name and description>
  - Color / grouping: <field or "none">
  - Filters: <filter controls that affect this panel>
- **Interactivity:** <hover tooltips | click drill-down | linked selection | none>
- **Color scheme:** <recommendation>
- **Technology recommendation:** <Streamlit | Plotly Dash | Altair | etc.> — <rationale>
- **Implementation notes:** <key considerations for when data becomes available>
- **Status:** [DESIGN ONLY — NOT VALIDATED]
```

### Document Phase 3

```markdown
---

## Phase 3: Build (BI Engineer)
- **Mode:** Build | Spec
- **Files produced:**
  - <file path>: <brief description>
  - <file path>: <brief description>
- **Key implementation decisions:**
  - <decision and rationale>
  - <decision and rationale>
- **Data environment note:** <any caveats about data access or theoretical outputs>
- **Suggestions for follow-up:**
  - <suggestion or "none">
```

**Gate `bi-engineer-phase-3`** (kind `phase`). Write the decisions to the project record first. Then call `mcp__plugin_shards_shards__gate_request`(id="bi-engineer-phase-3", kind="phase", phase="3", summary=<one short paragraph>, record_ref=<the record section you wrote>, validates="bi-engineer") and stop. Do not continue until the tool reports the gate confirmed; "already confirmed" means continue. Never approve or confirm the gate yourself, and do not write gate fences in text.

---

## When this gate is confirmed

Load phase 4: call `mcp__plugin_shards_shards__load_phase`(agent="bi-engineer", n="4") and follow the phase text it returns. The tool is refused until the preceding phase's gate is confirmed; do not read phase files directly. in full and follow its instructions starting from Phase 4. Do not pre-read further phase files.
