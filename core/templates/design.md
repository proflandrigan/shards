# Design: {{PROJECT_NAME}}
- **Created:** {{DATE}}
- **Author:** Syn
- **Status:** {{DESIGN_STATUS}} <!-- one of: draft, in review, approved, delivered -->
- **Plan:** shards/{{PROJECT_NAME}}/project-plan.md
- **Design review verdict:** {{DESIGN_REVIEW_VERDICT}}

<!--
Sections are numbered so plans and lead briefs can cite them as `design.md §N`.
Nothing may read "TBD", "TODO" or "later", and nothing may be left blank. An unknown goes in §11 Open questions with an owner.
A section that does not apply says `N/A — <reason>`.
-->

---

## 1. Intent

<!-- The confirmed intent statement from Phase 0, verbatim: "We are building X so that Y, because Z". -->

{{INTENT_STATEMENT}}

---

## 2. Users and decisions

<!-- Who uses the output, or what decision it supports. -->

{{USERS_AND_DECISIONS}}

---

## 3. Success criteria

<!-- Each criterion must be measurable, with a threshold and a named person who decides whether it is met. -->

| # | Criterion | Measure | Threshold | Decided by |
|---|-----------|---------|-----------|------------|
| 1 | {{CRITERION}} | {{MEASURE}} | {{THRESHOLD}} | {{DECIDED_BY}} |

---

## 4. Scope

<!-- What is in and what is explicitly out. Non-goals prevent scope creep later. -->

### In scope

{{IN_SCOPE}}

### Out of scope (non-goals)

{{NON_GOALS}}

---

## 5. Constraints

<!-- Infra, compute, latency, budget, timeline, compliance. -->

{{CONSTRAINTS}}

---

## 6. Existing context

<!-- What the look-before-asking pass found: repo areas, prior shards projects, knowledge search results. Include paths. For each current-state claim the design relies on, name a precise source beside it: path and symbol, schema constraint, or query result with scope and date. Mark agreed decisions and proposed behavior as such; they are not observed facts. -->

{{EXISTING_CONTEXT}}

---

## 7. Approaches considered

<!-- Two or three approaches, each checked for feasibility by the relevant specialist. -->

| Approach | Summary | Strengths | Weaknesses | Specialist feasibility |
|----------|---------|-----------|------------|------------------------|
| {{APPROACH_NAME}} | {{APPROACH_SUMMARY}} | {{APPROACH_STRENGTHS}} | {{APPROACH_WEAKNESSES}} | {{APPROACH_FEASIBILITY}} |

### Chosen approach

{{CHOSEN_APPROACH}}

**Why:** {{CHOSEN_RATIONALE}}

### Rejected approaches

{{REJECTED_RATIONALE}}

---

## 8. Architecture

<!-- Components, what each owns, and how they fit together. A fenced diagram is welcome. -->

{{ARCHITECTURE}}

---

## 9. Data flow and handoffs

<!-- Every handoff between components appears here. Phase 2 turns each row into a contract. Name the source of any claim about an artifact that exists today (grain, key, schema). -->

| # | From | To | Artifact | Format / schema | Cadence | Validation |
|---|------|----|----------|-----------------|---------|------------|
| 1 | {{FROM}} | {{TO}} | {{ARTIFACT}} | {{FORMAT}} | {{CADENCE}} | {{VALIDATION}} |

---

## 10. Risks

<!-- Known risks with a concrete mitigation for each. Include residual risks. Needed by: when the mitigation must be in place. -->

| # | Risk | Likelihood | Impact | Mitigation | Owner | Needed by (phase) |
|---|------|------------|--------|------------|-------|-------------------|
| 1 | {{RISK}} | {{LIKELIHOOD}} | {{IMPACT}} | {{MITIGATION}} | {{RISK_OWNER}} | {{RISK_NEEDED_BY}} |

---

## 11. Open questions

<!-- Every unknown goes here with an owner. An empty table is allowed only if there truly are none; then write "None". -->

| # | Question | Impact and work affected | Owner | Needed by (phase) |
|---|----------|--------------------------|-------|-------------------|
| 1 | {{QUESTION}} | {{QUESTION_IMPACT}} | {{OWNER}} | {{NEEDED_BY_PHASE}} |

### Follow-ups (deferred, not built)

<!-- Ideas raised during design or design review that §3 does not need. They are out of scope for this project (see §4 non-goals) and are proposed as follow-up tickets at the end. Write "None" if there are none. -->

| # | Source (reviewer, finding id) | Suggestion | Why deferred | Proposed ticket title | Size |
|---|---|---|---|---|---|

---

## 12. First concrete milestone

<!-- The first thing that must work end to end. -->

{{FIRST_MILESTONE}}

---

## 13. Approval log

<!-- One row per section the user approved in Phase 0 or Phase 1, plus the design review row. -->

| Section | Approved by | Date | Notes |
|---------|-------------|------|-------|
| {{SECTION}} | {{APPROVED_BY}} | {{APPROVAL_DATE}} | {{APPROVAL_NOTES}} |

### Final spec review

<!-- The review record and Gambini's exchange, in the formats of protocols/spec_review.md and protocols/critic_review.md. Both reviewers check the same revision before the Phase 1 gate. -->

{{FINAL_SPEC_REVIEW}}
