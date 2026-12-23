# Project: {{PROJECT_NAME}}
- **Created:** {{DATE}}
- **Initiated by:** {{INITIATING_AGENT}}
- **Assigned to:** {{SPECIALIST_AGENT}}
- **Track:** {{TRACK}}
- **Outcome:** {{OUTCOME}}
- **Status:** In Progress
- **Directory:** {{PROJECT_DIR}}
- **Dependencies:** {{DEPENDENCIES}}
- **Brainstorm origin:** {{BRAINSTORM_ORIGIN}}
- **PM project:** {{PM_PROJECT}}
- **Workstream:** {{WORKSTREAM}}

---

<!--
  This file is the central decision document for the project. Every agent
  involved writes to this file as they complete each phase.

  How it works:
  1. The agent completes a phase and appends a new section below
  2. The agent reads the section back to you in chat
  3. You confirm (or correct) before the agent advances
  4. Cross-agent reviews are also documented here

  No phase can be skipped. No section can be left undocumented.
  This is the gate pattern — documentation IS the gate.

  Validation:
  Any phase that produces a durable artifact (mart, model, notebook, service,
  pipeline, dashboard, data model) must populate a ## Validation section
  before its gate closes, following the "Specs Section Schema" (the format
  `gate_request` validates) in
    [`protocols/validation.md`](../protocols/validation.md)
  and the agent's own modes/validation_checklist.md.

  If multiple phases produce validation sections, overwrite rather than append —
  validation uses the last ## Validation section in the file.

  Task evidence (build phases only):
  Build phases run as a lead loop over the approved task list (### Task list in
  the plan phase section, tasks.yaml in the output directory). Each task is one
  tested component; the lead writes one evidence row per task in the
  ## Validation Evidence table. See:
    [`protocols/delegated_build.md`](../protocols/delegated_build.md)
    [`protocols/incremental_testing.md`](../protocols/incremental_testing.md)

  Placement (plan phase, before the plan gate):
    ## Placement
    | Deliverable | Target path | New or existing | Pattern followed |
  The target paths are passed as `targets` on the plan gate_request. See:
    [`protocols/placement.md`](../protocols/placement.md)

  Plan phase section, before the plan gate:

    ### Task list
    | id | goal | owned paths | acceptance | depends_on |
    |----|------|-------------|------------|------------|
    | <id> | <goal> | <paths> | <command -> expected> | <ids> |

  Evidence (every planning phase): name a precise source beside each
  current-state claim the plan depends on (path and symbol, schema constraint,
  or query result with scope and date). Keep observed facts, agreed decisions
  and proposed behavior apart. Give each open question its impact, owner and
  when it is needed.

  Final spec review (before the plan gate): the implementation review record and
  Gambini's exchange, both for the same revision. The spec stays pending until
  the record says "Ready for approval: Yes". See:
    [`protocols/spec_review.md`](../protocols/spec_review.md)
-->

---

## Follow-ups

<!-- Findings triaged as Follow-up per protocols/finding_triage.md: real improvements this task's success criteria do not need. Recorded, not built. They become proposed follow-up tickets in the final report. Write "None" if there are none. -->

| # | Source (reviewer, finding id) | Suggestion | Why deferred | Proposed ticket title | Size |
|---|---|---|---|---|---|
