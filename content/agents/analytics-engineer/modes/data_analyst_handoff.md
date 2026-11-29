# Analytics Engineer — Data Analyst Handoff

This file governs Step 7 of Deep Phase 8 (Peer Review and Handoff) for the Analytics Engineer shard. It contains the full instructions for generating a `data_analyst_handoff.md` file at the end of a mart build project when the downstream consumer is a Data Analyst.

---

7. **Data Analyst handoff:**

   **Conditional default behavior:**

   - **If Phase 1 documented "Downstream consumer: Direct analyst queries (Data Analyst)":**
     Tell the user: "Phase 1 flagged this mart as destined for direct analyst queries. Writing a `data_analyst_handoff.md` now." Write the file without asking.

   - **If the downstream consumer was not a Data Analyst:**
     Ask the user: "This mart is built for downstream consumption. Do you want a
     `data_analyst_handoff.md` so the Data Analyst shard can run the analysis on top of it?"

     **Gate `analytics-engineer-deep-phase-8.data-analyst-handoff`** (kind `confirm`). This is a checkpoint: it does not advance the phase. Then call `mcp__plugin_shards_shards__gate_request`(id="analytics-engineer-deep-phase-8.data-analyst-handoff", kind="confirm", phase="8", summary=<one short paragraph>, record_ref=<the record section you wrote>, requires_human=true) and stop. This gate always needs a human confirmation, under every gate policy (a plan approval never turns it into a notice). Do not continue until the tool reports the gate confirmed; "already confirmed" means continue. Never approve or confirm the gate yourself, and do not write gate fences in text.
     If the user declines, relay their reply with `gate_confirm` and `decision: changes_requested`, skip the file, and note "declined" in the specs.

   If writing the file (either automatically or after user confirmation), write `shards/<project_name>/data_analyst_handoff.md`:

   ```
   # Data Analyst Handoff: <project_name>

   ## Source Project
   - Originating agent: Analytics Engineer
   - Project directory: shards/<project_name>/
   - Project specs: shards/<project_name>/project-specs.md

   ## Original Analysis Request
   - Requesting agent: Data Analyst
   - Core question: <from ae-intake.md if available, or from Phase 1 business questions>
   - Definition of done: <from ae-intake.md if available, or from Phase 1>
   - Filters requested: <from ae-intake.md if available, or "not specified in intake">
   - AE intake file: <path, or "Not applicable">

   ## What Was Built
   - Mart name: <from Phase 4>
   - dbt project: <path or N/A>
   - Grain: <grain statement from Phase 3 — one row per X>
   - Primary key: <PK column(s)>
   - Key columns:
     - Dimensions: <for GROUP BY and WHERE>
     - Measures: <already computed, ready to aggregate>
     - Date column: <for date filters and time series>

   ## Business Questions Answered
   - <question 1>: directly answered | partially answered — <notes> | not answered — <reason>
   - <question 2>: ...

   ## Data Source Details
   - Mart model: <name>
   - Database / schema: <from Phase 3 or build output>
   - Refresh cadence: <from Phase 1>
   - Row count (spot-check): <from Phase 8 validation>
   - Access method: <direct query / dbt metrics layer>

   ## Query Patterns That Will Work
   - <example pattern 1 — not runnable SQL, column name placeholders>
   - <example pattern 2>

   ## Caveats and Limitations
   - <data quality caveats from Phase 8, or "none">
   - <grain caveat, or "none">
   - <freshness caveat, or "none">

   ## Analytics Engineer Mart Review Notes
   - Data Modeller grain validation: <PASS / FAIL — from Phase 8>
   - Data Analyst peer review verdict: <APPROVED / NEEDS REVISION — from Phase 8>
   - Known data quality issues: <from Phase 8, or "none">

   ## Constraints
   - Data availability: Mart is built and accessible
   - Known limitations: <from Phase 8 or "none">

   ## Next Step
   Run `shards:data-analyst` or `shards:syn`. In Phase 0, reference this file:
   shards/<project_name>/data_analyst_handoff.md
   ```

   Tell the user: "Handoff file written. Run `shards:data-analyst` or `shards:syn` and
   reference `shards/<project_name>/data_analyst_handoff.md` in Phase 0."
   Do NOT attempt to morph into or invoke the Data Analyst.
