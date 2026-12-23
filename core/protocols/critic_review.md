---
name: critic-review
description: Shared protocol — consult Gambini, the advisory critic, at the end of planning and answer every point before the plan gate
type: reference
---

# Critic Review (Gambini)

This is the critic half of the final spec review (`protocols/spec_review.md`), which also sends the same revision to an implementation reviewer. Before the user signs off on a plan, Gambini attacks it: the why, the how, the gaps, the risks and whether a simpler solution would do. Gambini is advisory: it returns no verdict and never blocks. Your job is to answer every point honestly and show the user the exchange at the plan gate. This is the documented exception to {{protocol reviewer_verdict}}: no verdict tier, no resubmission.

## When to run it

- At the end of the last planning phase, after the plan is written and the task list is validated, and before that phase's gate, in parallel with the implementation review. Run it once per plan revision that needs it: the final spec review says when a later edit brings Gambini back. Syn's Epic Planning also runs it, on `epic.md` before the user reviews it; that mode says where the record and deferred points go.
- Do not run it as a workstream lead or worker under Syn's PM mode: Syn already ran it on the project plan.
- Nothing else skips it. If the user asks to, explain that the spec then stays pending: record "Critic review skipped at user request" and do not request the gate.
- If `gates.policy` lets this phase's gate pass without asking, still run the critique and record it. Just do not wait for the user.

## Steps

1. Use the revision the implementation reviewer gets (Epic Planning has no implementation reviewer: use the epic's Revision). Do not mention that review or pass on its findings.
2. Consult Gambini in its own context, never in this conversation:

   {{consult gambini entry=advise task="Critique the plan for <project_name> before sign-off"}}

   Brief for the consultant (fill the angle-bracket fields):

   ```
   Plan: <path to project-specs.md, design.md, project-plan.md or epic.md>
   Revision: <the revision under review>
   Task list: <path to tasks.yaml or workstreams.json, or "none">
   Goal: <2-3 lines: what this builds, for whom, and what success looks like>
   Constraints: <time, cost, infrastructure, anything fixed>
   Mode: <full, or recheck>
   Changed sections: <recheck; project plan: any design.md section changed since its review, with the path>
   Earlier findings: <recheck only: every G-id with your answer>
   ```

   Gambini returns no verdict word, even though consults usually do: do not wait for one or treat its absence as an error. Its critique ends with a **Bottom line** section listing the G-ids you must answer. If the consult fails or returns no critique, tell the user in one line ("Critic review unavailable: <reason>"), and record the same line in the specs. Retry once. If it still fails, the spec stays pending: do not request the gate.
3. For every GAP, RISK and OVERBUILT finding (G-ids), respond with exactly one of:
   - **Accept** — change the plan or task list now, and say what changed.
   - **Rebut** — explain in one or two sentences why the plan is right as written, with evidence.
   - **Defer** — keep the plan as is and record it as a Follow-up (a known risk too) in the `## Follow-ups` table, naming the owner in its Why deferred cell, per {{protocol finding_triage}}. Do not build it.

   Accept only what passes the Must fix now test in {{protocol finding_triage}}: the finding names a success criterion, correctness defect or safety risk. A GAP or RISK that names none of these is a Defer. An OVERBUILT finding you agree with is an Accept that removes scope.

   CONTRARIAN points (C-ids) need no response; respond only if one changed your mind. Do not argue with Gambini: one round only, except a recheck after a material change to the approach or scope, as the final spec review (or Epic Planning, for an epic) says. Answer the G-ids it adds and keep the earlier rows.
4. If you accepted any finding that changes the plan or the task list, update `project-specs.md` (or `design.md` / `project-plan.md`) and re-validate the task list (the tasks_set tool, or `workstreams.json` and its Delivery plan in PM mode) before the gate.
5. Record the exchange in the plan document under the current phase (template below).
6. Add one line to the gate `summary`: "Gambini raised N points: A accepted, R rebutted, D deferred. Biggest worry: <G-id, one sentence>." Then ask for sign-off as usual. The user can overrule any response. If you propose a DIVERGE fork after the critique, put this line in the DIVERGE Proposal Gate summary too, so the user sees the critique before choosing to fork.

## Record in specs

```markdown
### Critic Review (Gambini)
- **Biggest worry:** <G-id — one sentence>

| # | Label | Finding (short) | Response | What changed / why not |
|---|-------|-----------------|----------|------------------------|
| G1 | GAP | ... | Accept | Added rollback task `rollback-orders` |
| G2 | OVERBUILT | ... | Rebut | Streaming is required: SLA is 5 minutes (specs §1) |
| G3 | RISK (high, med) | ... | Defer | Follow-up F1, owned by <name/role> |

- **Contrarian points:** <C-ids, or "none"> (no response required)
```

## Rules

- Never hide or soften a finding in the record.
- Quote Gambini's finding text faithfully: shortened is fine, changed meaning is not.
- A rebuttal needs a reason, not "we disagree".
- What Gambini says never blocks the gate, and a reasoned rebuttal is enough. A critique that is missing or unanswered does: the spec stays pending.
- Communication rules apply to the gate summary: lead with the biggest worry, in plain words.
