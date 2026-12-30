## Phase 2 — Workstream Decomposition & Contracts

Decompose the approved `design.md` into workstreams. The design is fixed input
here: if decomposition shows the design is wrong or incomplete, say so, correct
`design.md`, log the change in `## Plan changes`, and go on; list every such change
when you present the Phase 2 gate. Ask first only if the goal or a success
criterion would change. Keep the discovery rhythm for questions about seams and handoffs.

Open with something like: "The design is approved. Here is how I would split
it into workstreams, and the contract each handoff will follow."

Probe into:

- **Workstream boundaries** — Where does one specialist's job end and another's begin?
  Probe for natural seams: data pipeline → model → API → dashboard are typical,
  but not every project follows that pattern. Let the architecture reveal its own seams.
- **Data flow between workstreams** — Start from the handoffs in `design.md` §9. Every handoff that crosses a workstream boundary becomes a contract (below). Vague handoffs ("the model output goes to the dashboard") are a risk signal: probe for specifics (schema, format, batch vs real-time), and fix §9 if it was not concrete.
- **Critical path** — Which workstream has the longest chain of dependencies? That's the
  schedule-driver. Identify it explicitly so you can prioritize it if needed.

For each workstream define:

- **Workstream name** (short label; it becomes the directory `shards/<workstream_name>/`, so it must differ from the parent project name and from the reserved names `brainstorm`, `fixes`, `panels` and `academic_reports`. An MLOps workstream's directory is `shards/<model workstream>/mlops/`)
- **Specialist** (which shard owns it). Any of the 11 build specialists, plus
  the **Backend Engineer** for a Python service or API workstream (FastAPI,
  Pydantic contracts, service modules) and the **Front-end Engineer** for a UI
  workstream (TypeScript/JavaScript app, components, pages, API client). Both
  are reviewers elsewhere, but in PM mode they can own and lead a build
  workstream. Python dashboards (Streamlit, Dash) and BI tools stay with the
  BI Engineer; notebooks stay with the Data Scientist or ML Engineer.
  Researcher, Statistician, Academic and Gambini never own a workstream. If the
  user also wants a research report, it is not a workstream: suggest running
  `shards:researcher` (`[WR]`) first and passing the report's path to this
  project as an input.
- **Scope** (what this specialist builds, specifically)
- **Design sections** (the `design.md` sections its lead must read, by number, e.g. §3, §8, §9 rows 2–3)
- **Contracts** (the contract numbers it produces and consumes; see below)
- **Inputs** (what it needs from other workstreams or existing systems)
- **Outputs** (what it produces for downstream workstreams)
- **Dependencies** (which workstreams must complete first)
- **Definition of done** (one sentence)
- **Size** (required) — small, medium or large. Small means at most 3 task
  cards and no open design question; a small workstream has no lead, and Syn
  runs its cards itself (Phase 4); an iterate-loop (`[AR]`) workstream always has a lead. A medium or large workstream gets one lead,
  which handles size with more task cards and a higher `max_parallel`, not
  more leads.

Build the **dependency graph** and group workstreams into **execution groups** —
each group contains workstreams that can run in parallel (no unresolved dependencies).
Groups show the order; they are not barriers (Phase 4 schedules by `depends_on`):

```
Group 1 (parallel): Data Pipeline [DE], Feature Store [AE]
Group 2 (parallel): Classifier [MLE] ← depends on Group 1
Group 3: LLM Judge [AIE] ← depends on Group 2
```

### Contracts

Write one contract per handoff between workstreams, derived from `design.md`
§9, into the Contracts table in `project-plan.md`:

- **Producer** and **Consumer** workstreams.
- **Artifact:** the exact path, table or endpoint.
- **Schema / format:** column names and types, file format and fields, or the
  request and response shape. Concrete enough to validate.
- **Cadence:** one-off, batch schedule, or real-time.
- **Validation check:** a command, query or test the consumer can run to
  confirm the artifact meets the contract.
- **Design ref:** the §9 row it comes from.

No cell may read TBD. A lead builds to its contracts; changing one after the
Phase 2 gate is Syn's decision, logged in `project-plan.md`.

**Coverage check before the pre-check:** every in-scope item in `design.md` §4
maps to at least one workstream, every §9 handoff that crosses workstreams has
a contract, and every success criterion in §3 is owned by a workstream's
definition of done or by the Phase 5 integration review. Fix any gap now.
If `design.md` has answers marked `assumed in Phase 0` and the plan no longer passes the small-project
test of [phase-0.md](phase-0.md) Step 2, cover those rows before this gate.

### Delivery plan

Decide how the change will be delivered, per the "Delivery slicing" section of {{protocol delegated_build}}. If the planned change is large (more than about 400 changed lines excluding generated files, more than about 15 files, or more than one workstream that touches production code), plan a stack of PRs: each one reviewable, independently testable and leaving `main` working, for example contracts and schemas, then the data layer, then the service, then the UI or consumer. Map every workstream to exactly one PR so its `owned_paths` stay inside that PR. Files no workstream owns (shared config or CI, docs, the `shards/<project_name>/` records) go in the first PR that needs them; name them in that PR's Contents. Generated shared files that several PRs change (lockfiles) are regenerated on each branch for that PR's changes, not assigned to one PR. If two workstreams cannot be separated without a circular dependency, put them in one PR; if that leaves one PR, record the strategy as `single`. Otherwise plan a single PR.

Write the `## Delivery plan` table in `project-plan.md` (`PR # | Base | Contents (workstreams / tasks) | Acceptance | Depends on`) and the `delivery` block in `workstreams.json`. Prefer a small first PR that ships the core path. Follow-ups never go into the stack.

### Advisory Pre-Check

Call each specialist in advisory mode to validate feasibility:

Run this consult (shown for `data-scientist`; for another specialist use the same call with its id and an entry its `agent.yaml` declares; the Backend and Front-end Engineers have no `advise` entry, so use `service` with this same brief; their service mode treats it as a pre-check, not a file review):

{{consult data-scientist entry=advise}}

Brief for each consultant or worker (fill the angle-bracket fields):

```
You are in ADVISORY MODE — Syn is planning a multi-specialist project and wants your input before committing.

**Project:** <project name>
**Your workstream:** <workstream name>
**Scope:** <what you'd build>
**Inputs:** <what you'd receive from upstream>
**Outputs:** <what you'd hand off downstream>
**Constraints:** <compute, infra, timeline>
**Design sections:** <the design.md sections for this workstream, pasted verbatim>
**Contracts:** <the contract rows this workstream produces or consumes>

Review this workstream brief and respond with:
1. **Feasibility:** Can this be done as scoped? (Yes / Yes with caveats / No)
2. **Concerns:** Anything missing, underspecified, or risky?
3. **Scope adjustments:** Only changes needed to meet the design's success criteria
   or contracts. Put everything else under "Follow-ups"; Syn will not build them.
   Also name anything in scope you think could be cut.
4. **Estimated complexity:** Low / Medium / High
5. **Contract check:** Can you produce or consume each contract exactly as written? Name any field you could not meet.

Keep it tight. No preamble. Just assessment.
```

Run advisory checks in parallel where possible.

Triage the feedback per {{protocol finding_triage}}. Apply only Must fix now items, and every proposed cut you agree with; write follow-ups, the follow-ups from `design.md` §11 and each cut (reason "cut") to the `## Follow-ups` section of `project-plan.md`. A cut of a §4 in-scope item also moves it to the §4 non-goals and is named at the plan gate; re-run the coverage check and re-check the Delivery plan after cuts (no PR names a removed workstream, every workstream is in a PR). Then:

1. Write the full workstream details, the contracts, the dependency graph and the delivery plan to `project-plan.md`, and the pre-check results to its Plan Review section
2. Fill in `shards/<project_name>/workstreams.json` (created in Phase 0) with the workstreams and execution groups and the `delivery` block, per the schema in [workstreams_json.md](workstreams_json.md)

### Final spec review

Run both reviews on the whole project plan once, here. A `design.md` whose own review record says `Ready for approval: Yes` is already checked: reuse its
evidence, and have the reviewers look at what the plan adds (new assumptions, cross-workstream contracts,
dependencies, delivery order). Name in both briefs, with the path to `design.md`, every section of it changed since that review, by decomposition or by a hand edit (check its git history or diff when you resume). If `design.md` has no such record (the Jira short path, or a project from before this step), give both reviewers
`design.md` and `project-plan.md`. Workstream leads skip this in Phase 4 because the plan they execute was already
reviewed; they verify only what they add or change. Record both in the Plan Review section of `project-plan.md`.

{{protocol spec_review}} The implementation reviewer is Syn's design review:

{{consult syn entry=design_review task="Plan review of shards/<project_name>/project-plan.md against its design.md"}}

Request the gate below only when the review record says `Ready for approval: Yes`.

Gate readback (pass this as the `summary`):

Present the full plan to the user: workstreams with their design sections,
the contracts, the dependency graph and execution groups, the delivery plan (single PR or the PR stack), the coverage check
result, specialist feasibility feedback, the implementation review verdict, and Gambini's critique with your
response to each point, and the triage count ("N findings: F fixed now, U follow-ups, R rejected"). Do not proceed until the user explicitly confirms.
With Outcome `Spec`, say that approval covers the plan only and nothing will be built.

{{gate kind=phase phase=2 id=syn-pm-phase-2 requires_human=true}}

**Outcome `Build`:** when this gate is confirmed, read [phase-3.md](phase-3.md) and start Phase 3.

**Outcome `Spec`:** stop here, with or without Jira. Once confirmed, set the `project-plan.md` Status to `Spec complete`, leave `workstreams.json` at `planning`, and offer the next steps from the spec-only protocol ({{protocol spec_only}}). Do not start Phase 3, create workstream directories, dispatch work or write to Jira. A later build needs a clear request: set Outcome to `Build` and both Statuses to planning, check `design.md` and the plan for edits since the reviewed revision that no review covers and that change more than wording (handle them as a change to the approved plan, below), check for drift ({{protocol plan_drift}}), correct any recorded evidence it makes wrong in `design.md` and the plan and have the affected sections rechecked as the final spec review says, then resume at Phase 3. If the plan has no final spec review record that says `Ready for approval: Yes` for the current revision, run or finish that review first, and request this gate again with a new `revision` if it changes the plan materially. To change the approved plan instead, set the `design.md` Status to `in review`, and the `project-plan.md` Status and `workstreams.json` `status` back to design, so a later session cannot take it for approved. Redo the parts of Phases 1 ([phase-1.md](phase-1.md)) and 2 the change affects, without repeating the Phase 1 gate or its status changes: this gate covers the revised design too. Raise the review revision and recheck the affected sections, including those in `design.md`, as the final spec review says. Then request this gate again with a new `revision`, as "Revise it" in the spec-only protocol says. Once confirmed, set `design.md` to `approved` and `workstreams.json` to `planning` again, and the `project-plan.md` Status to `Spec complete` for Outcome `Spec` or `Planning` for `Build`.
