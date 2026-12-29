---
name: finding-triage
description: Triage every review, consult or critic finding into must fix now, follow-up or reject before changing a plan, a task list or code
type: reference
---

# Finding Triage

Review and consult findings are inputs, not instructions. Reviewers still report everything they see; this protocol decides what gets built. Apply it to every finding you receive (a consult, the implementation review of a spec, a review lead, Syn's final review, the PM advisory pre-check, the PM integration review, Gambini) before you change a plan, a task list or code.

## Buckets

Put each finding in exactly one bucket.

| Bucket | Test | Action |
|---|---|---|
| **Must fix now** | It names what it protects: a success criterion (`design.md` §3, or the phase's acceptance check), a correctness defect (wrong result, data loss, broken contract) or a safety risk (security, privacy, cost). | Fix it in this task. |
| **Follow-up** | A real improvement this task's success criteria do not need: hardening, generalisation, extra configurability, refactors of adjacent code, tests beyond the acceptance bar, performance work with no stated budget. | Record it under `## Follow-ups` (table below). Do not build it. |
| **Reject** | Wrong, or contradicted by evidence. | Record a one-line reason. |

**Default rule.** If a finding cannot name the success criterion, correctness defect or safety risk it protects, it is a Follow-up. Adding scope needs a reason; leaving it out does not. When unsure, choose Follow-up.

A reviewer's own label (**Blocking** or **Follow-up**, see {{protocol consult_mode}}) is a strong hint, not the decision. Reviewers with their own vocabulary map as follows: Statistician INVALIDATES and WEAKENS are Blocking (a claim that does not follow from the evidence, or a method that cannot answer the question, is a correctness defect; the fix is the supported wording or the corrected method), FOLLOW-UP and OFFENDS are Follow-ups; a Researcher result is evidence, not a finding: when you act on one, triage the change it leads to; an Academic finding is Blocking only when it names the criterion, defect or risk, as for any reviewer; a Gambini Accept is Must fix now (or a cut), Rebut is Reject and Defer is Follow-up. A finding marked Blocking that names no criterion, defect or risk is a Follow-up. A finding marked Follow-up that in fact breaks a success criterion is Must fix now; say why.

## Rules

- Never apply a Follow-up "while you're in there". A follow-up is built only by a later task the user starts.
- Triage before acting. Do not start fixing until every finding of the review has a bucket.
- Never hide a finding. Rejected and deferred findings stay in the record with their reason.
- The user can move any finding between buckets at the next gate.
- Ship the simpler version and note the extension as a Follow-up.

## Record

Write deferred findings to the `## Follow-ups` section of the plan document you are working from: `project-specs.md`, or `project-plan.md` in PM mode (`panel-report.md` in Syn's panel review). Create the section if it is missing. During PM design (Phase 1), write them to the Follow-ups subsection of `design.md` §11; Phase 2 copies them into `project-plan.md`. A scope cut you agree with is recorded the same way, with "cut" as the reason, and the item moves to the design's non-goals.

```markdown
## Follow-ups

| # | Source (reviewer, finding id) | Suggestion | Why deferred | Proposed ticket title | Size |
|---|---|---|---|---|---|
| F1 | backend-engineer, #3 | Add retry with backoff to the loader | No reliability target in §3 | Loader: retry transient failures | S |
```

Size is S, M or L. Rejected findings go in the review record of the phase (one line each: finding, reason), not in Follow-ups.

## Gate summary

State the counts in the gate summary or report: "N findings: F fixed now, U follow-ups, R rejected." Lead with the most important must-fix item, in plain words.

## Follow-up tickets

At the end of the project the Follow-ups table becomes proposed follow-up tickets: title, one-line description and the parent issue or project. Create them in a tracker only after a confirmed gate, and only where the caller's mode allows tracker writes (in PM mode, a Jira project with writeback enabled), per {{protocol external_writes}}. Without a tracker, list them in the final report as a ready-to-paste ticket list. Where the caller's report has no ticket list of its own (a code review, a panel review, a specialist build), the Follow-ups table, with its ticket title and size columns, is that list.
