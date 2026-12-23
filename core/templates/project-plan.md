# Project Plan: {{PROJECT_NAME}}
- **Created:** {{DATE}}
- **Manager:** Syn
- **Outcome:** {{OUTCOME}}
- **Status:** Design | Planning | Spec complete | Executing | Integration Review | Complete
- **Directory:** shards/{{PROJECT_NAME}}/
- **Design:** shards/{{PROJECT_NAME}}/design.md (approved {{DESIGN_APPROVED_DATE}})

---

## Scope

{{PROJECT_SCOPE}}

<!-- One paragraph. The full intent, success criteria and non-goals live in design.md §1–§4; do not restate them here. -->

---

## Architecture

{{ARCHITECTURE_DESCRIPTION}}

<!-- Summary only; the approved architecture is design.md §8. -->

---

## Workstreams

| Workstream | Specialist | Scope | Design sections | Inputs (contract #) | Outputs (contract #) | Depends on | Definition of done | Size |
|---|---|---|---|---|---|---|---|---|
{{WORKSTREAMS}}

<!-- "Design sections" lists the design.md sections this workstream's lead must read, e.g. §3, §8, §9.2. Every in-scope item in design.md §4 maps to at least one workstream. -->

---

## Contracts

<!-- One row per handoff between workstreams, derived from design.md §9. A lead builds to these; changing one after the Phase 2 gate is Syn's decision, logged in the Plan changes table. No cell may read TBD. -->

| # | Producer | Consumer | Artifact (path or table) | Schema / format | Cadence | Validation check | Design ref |
|---|---|---|---|---|---|---|---|
{{CONTRACTS}}

---

## Dependency Graph

{{DEPENDENCY_GRAPH}}

---

## Delivery plan

<!-- Required when the change is large (protocols/delegated_build.md, "Delivery slicing"): a stack of PRs, each one reviewable and independently testable, leaving main working. Map each workstream to exactly one PR. For a small change write one row: the single PR, base `main` and its acceptance command. Follow-ups never go into the stack. -->

| PR # | Base | Contents (workstreams / tasks) | Acceptance | Depends on |
|---|---|---|---|---|
{{DELIVERY_PLAN}}

---

## Plan Review

<!-- Specialist advisory pre-check results, then the final spec review: the implementation review record (protocols/spec_review.md) and the Gambini critique with Syn's Accept / Rebut / Defer response to each point. Both cover the same revision, and the Phase 2 gate needs "Ready for approval: Yes". -->

{{PLAN_REVIEW}}

---

## Execution Log

<!-- Syn appends entries here as workstreams execute, complete, get reviewed, etc. -->

## Plan changes

<!-- One row per change to design.md or a contract after the Phase 2 gate. -->

| Date | Change | Why | Workstreams affected |
|------|--------|-----|----------------------|

---

## Integration Review

<!-- Cross-workstream review findings after all groups complete -->

---

## Follow-ups

<!-- Findings from the advisory pre-check, Gambini, workstream reviews and the integration review, triaged as Follow-up per protocols/finding_triage.md. Recorded, not built. Phase 6 turns them into proposed follow-up tickets. -->

| # | Source (reviewer, finding id) | Suggestion | Why deferred | Proposed ticket title | Size |
|---|---|---|---|---|---|

---

## Final Report

<!-- Consolidated outcomes, artifacts, open items, next steps, and proposed follow-up tickets from ## Follow-ups -->
