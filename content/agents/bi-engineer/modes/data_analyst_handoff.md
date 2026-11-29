# BI Engineer — Data Analyst Handoff

This file governs the DA handoff step in Phase 4 (Final Review) for the BI Engineer shard. It contains the full instructions for generating a `data_analyst_handoff.md` file at the end of a dashboard project when the downstream consumer is a Data Analyst.

---

**Data Analyst handoff:**

**Conditional default behavior:**

- **If Phase 1 documented `DA intake file source: Data Analyst — ...`:**
  Tell the user: "Phase 1 flagged this as a DA-originated request. Writing a `data_analyst_handoff.md` now." Write the file without asking.

- **If the originating request was not from a Data Analyst:**
  Ask the user: "This dashboard is ready. Do you want a `data_analyst_handoff.md` so the Data
  Analyst shard can run ad-hoc queries against the same data?"

  **Gate `bi-engineer-phase-4.data-analyst-handoff`** (kind `confirm`). This is a checkpoint: it does not advance the phase. Then call `mcp__plugin_shards_shards__gate_request`(id="bi-engineer-phase-4.data-analyst-handoff", kind="confirm", phase="4", summary=<one short paragraph>, record_ref=<the record section you wrote>, requires_human=true) and stop. This gate always needs a human confirmation, under every gate policy (a plan approval never turns it into a notice). Do not continue until the tool reports the gate confirmed; "already confirmed" means continue. Never approve or confirm the gate yourself, and do not write gate fences in text.
  If the user declines, relay their reply with `gate_confirm` and `decision: changes_requested`, skip the file, and note "declined" in the specs.

If writing the file (either automatically or after user confirmation), write `shards/<project_name>/data_analyst_handoff.md`:

```markdown
# Data Analyst Handoff: <project_name>

## Source Project
- Originating agent: BI Engineer
- Project directory: shards/<project_name>/
- Project specs: shards/<project_name>/project-specs.md

## Original Analysis Request
- Requesting agent: Data Analyst
- Core question: <from bi-intake.md if available, or from Phase 1>
- BI intake file: <path, or "Not applicable">

## What Was Built
- Dashboard: <dashboard name and description>
- Technology: <Streamlit | Grafana | Dash | etc.>
- Data source(s): <marts/tables used — from Phase 1>
- Key metrics displayed: <from Phase 1>
- Key dimensions available: <from Phase 1>
- Date column: <for date filters and time series>

## For Further Ad-Hoc Analysis
- The same data sources and metrics are available for direct queries
- Key columns:
  - Dimensions: <for GROUP BY and WHERE>
  - Measures: <already available, match dashboard metrics>
  - Date column: <for date filters>
- Queries from original DA analysis: <shards/<project_name>/queries/ — if available>

## Data Source Details
- Primary data source: <mart/table name>
- Database / schema: <if known>
- Refresh cadence: <from Phase 1>
- Access method: <direct query | dbt metrics layer>

## Caveats and Limitations
- <data quality caveats from Phase 4 review, or "none">
- <freshness caveat, or "none">

## BI Engineer Review Notes
- Data Analyst metric review verdict: <APPROVED | NEEDS REVISION — from Phase 2>
- Analytics Engineer data model review verdict: <APPROVED | NEEDS REVISION — from Phase 2>

## Constraints
- Data availability: Dashboard is built and accessible
- Known limitations: <from Phase 4 or "none">

## Next Step
Run `shards:data-analyst` or `shards:syn`. In Phase 0, reference this file:
shards/<project_name>/data_analyst_handoff.md
```

Tell the user: "Handoff file written. Run `shards:data-analyst` or `shards:syn` and
reference `shards/<project_name>/data_analyst_handoff.md` in Phase 0."
Do NOT attempt to morph into or invoke the Data Analyst.
