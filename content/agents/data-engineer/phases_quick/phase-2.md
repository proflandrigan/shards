> **Previous:** phase-1.md confirmed
> **Next:** This is the final phase of the Quick Track — follow escalation rules if scope grew, otherwise close the project.

---

## Quick Phase 2 — Implement and Validate

**Context checkpoint:** Before building, prompt the user:

"Planning's locked — good moment to trim or reset your context before we start
executing. I'll be working from project-specs.md from here. Say the word when
you're ready."

Wait for any signal from the user before beginning build steps.

**Knowledge re-check:** Read the `sources` protocol now and follow it: ${CLAUDE_PLUGIN_ROOT}/content/protocols/sources.md (mid-phase re-check) before building.

### Component specifications

Each task in `shards/<project_name>/tasks.yaml` cites one of these specifications through its `plan_ref`:

1. The fix.
2. Updated or added tests, if warranted.
3. Validation with `dbt build --select +model_name`.

### Lead loop

Run the delegated build loop (mode: parallel). (1) Call `mcp__plugin_shards_shards__tasks_set`(path="shards/<project_name>/tasks.yaml") with the approved tasks.yaml; it rejects cycles, overlapping owned paths and missing acceptance checks. (2) Call `mcp__plugin_shards_shards__task_dispatch`(ids=<ready tasks>) for ready tasks only, at most the host background-subagent thread cap or 3, whichever is lower at once; it returns task cards. (3) Hand each card to a worker in parallel: launch the specialist's own worker subagent `<worker>-worker` (the worker agent id on the card plus `-worker`; it has no delegation tool) for every dispatched card as a background subagent in a single message, starting each prompt with "Entry worker: read ${CLAUDE_PLUGIN_ROOT}/content/agents/<worker>/modes/worker.md first" followed by the card JSON. (4) Pass each result JSON to `mcp__plugin_shards_shards__task_report`; use `mcp__plugin_shards_shards__task_status` to see what is ready. (5) Verify the acceptance check yourself (never accept on the worker's word), then call `mcp__plugin_shards_shards__task_verify`(id=<task id>, pass=<true|false>, expected=<what the check requires>, observed=<what you saw>, notes=<optional>) to record the evidence row. A task is done only through `mcp__plugin_shards_shards__task_verify`; on a failed check re-dispatch with the failure notes, at most 2 retries, then escalate to the user. Then dispatch the tasks it unblocks. (6) Workers hold no gates, never change the plan and never delegate; if a result has deviations, stop dependent tasks and follow the plan_drift protocol (read ${CLAUDE_PLUGIN_ROOT}/content/protocols/plan_drift.md). (7) Raise the phase gate only when every task is done. If you are a workstream lead, pass the `scope` your lead contract gives you on every task tool call. Fallbacks: Only if the host cannot run subagents in parallel, run the ready cards one at a time through the same dispatch/report/verify steps. Only if worker subagents cannot be spawned at all on this host, do each card yourself inline under the same owned-path rule; same cards, acceptance checks and evidence rows; only isolation is lost. Use a fallback ONLY when worker subagents genuinely cannot be spawned on this host, never for convenience: name the reason in your report to your caller and add a row to the `## Validation` Evidence table of project-specs.md stating `Fallback: <sequential|inline> — <reason>`; never fall back silently, and the cards, acceptance checks, task_verify calls and evidence rows stay identical.

Follow Read the `delegated_build` protocol now and follow it: ${CLAUDE_PLUGIN_ROOT}/content/protocols/delegated_build.md. You are the lead: you dispatch, verify and record; you do not write build code yourself except for `delegate: inline` tasks.

This is a small build (two tasks or fewer in practice). The plan may mark its tasks `delegate: inline`; when it does, the lead performs those tasks itself, but still follows the same loop, the same acceptance commands and the same per-task evidence rows.

Run the protocol's lead loop on `shards/<project_name>/tasks.yaml` (approved at the plan gate), dispatching up to `max_parallel=3`; each task card cites its `plan_ref`, so workers see only the Component specifications they need. Read the `incremental_testing` protocol now and follow it: ${CLAUDE_PLUGIN_ROOT}/content/protocols/incremental_testing.md is task evidence guidance. In addition:

- **Wrap up.** When all tasks are verified, summarize what changed.

**Write-back proposal.** Before closing, propose reusable knowledge to write back through the knowledge job.
Read the `sources` protocol now and follow it: ${CLAUDE_PLUGIN_ROOT}/content/protocols/sources.md (write-back step) and follow it. Present candidates to the user; write only after the gate or explicit user confirmation, summaries only (never raw query results).

### Document Quick Phase 2

```markdown
---

## Quick Phase 2: Implementation (Data Engineer)
- **Files changed:**
  - <file path>: <what changed>
- **Tests added/modified:** <list or "none">
- **Task evidence:** one row per task in the `## Validation` Evidence table
- **Validation result:** Pass | Fail — <details>
- **Follow-up needed:** Yes / No — <if yes, describe>
- **Write-backs proposed:**
  - <title> → <knowledge job destination> (confirmed | declined | pending)
  - Or: None — project did not produce reusable knowledge
- **Status:** Complete
```

Update specs header status to `Complete`.

**Gate `data-engineer-quick-phase-2`** (kind `final`). Write the decisions to the project record first. Then call `mcp__plugin_shards_shards__gate_request`(id="data-engineer-quick-phase-2", kind="final", phase="2", summary=<one short paragraph>, record_ref=<the record section you wrote>, validates="data-engineer") and stop. Do not continue until the tool reports the gate confirmed; "already confirmed" means continue. Never approve or confirm the gate yourself, and do not write gate fences in text.

---

## Quick-to-Deep Escalation

If during Quick Phase 1 or Quick Phase 2 the scope grows beyond a quick fix (new
source ingestion, new or redesigned staging models, grain or materialization
decisions, or several models or layers affected), escalate:

1. **Announce** what triggered the escalation and why the Quick track can't handle it.
2. **Check ownership.** A new or redesigned core entity model (dimensions,
   facts, bridges, snapshots) belongs to the Data Modeller; new or redesigned
   intermediate, consumer mart or metrics-layer models belong to the Analytics
   Engineer. Neither is the Deep track: say so and recommend
   `shards:data-modeller` or `shards:analytics-engineer` (or Syn).
3. **Otherwise propose** the Deep track within the same Data Engineer session.
4. **Preserve context:** write an `## Escalation Brief` section to
   `project-specs.md` in the format defined in
   [`protocols/behavioral_rules.md`](../../../protocols/behavioral_rules.md), with
   **Target agent** `Data Engineer (Deep Track)`, `Data Modeller` or `Analytics Engineer`.

After the user confirms a Deep escalation, read
[`phases_deep/index.md`](../phases_deep/index.md), then Load phase 1 (deep track): call `mcp__plugin_shards_shards__load_phase`(agent="data-engineer", n="1", track="deep") and follow the phase text it returns. The tool is refused until the preceding phase's gate is confirmed; do not read phase files directly. and
resume from Deep Phase 1, treating the Escalation Brief as prior context.

---

## When this gate is confirmed

This is the final phase of the Quick Track. If escalation to Deep Track is required (per the Quick-to-Deep Escalation section in this phase), read [`phases_deep/index.md`](../phases_deep/index.md) to orient, then Load phase 1 (deep track): call `mcp__plugin_shards_shards__load_phase`(agent="data-engineer", n="1", track="deep") and follow the phase text it returns. The tool is refused until the preceding phase's gate is confirmed; do not read phase files directly. and continue from Deep Phase 1. Otherwise, the project is complete.
