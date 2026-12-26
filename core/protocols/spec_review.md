---
name: spec-review
description: Shared protocol — two independent reviewers (implementation reviewer and Gambini) check the same completed spec before it can be approved
type: reference
---

# Final Spec Review

Every spec gets two independent reviews before anyone approves it: one asks whether it can be built from, the other whether it should be built this way. Run this after the plan is written and the task list validated, right before the plan gate. It also covers a Researcher idea spec, before its final gate. It applies to both Outcomes, every track, a one-task fix and every `gates.policy`. Update, iterate, Fixer, clean and polish plans keep their own checks.

| Role | Who | Question | Returns |
|---|---|---|---|
| **Implementation reviewer** | A fresh instance of the implementing specialist, or Syn's design review for a cross-shard design. The calling phase gives the consult. With no phase loaded (a later build), use the `review` entry of the specialist the spec is assigned to. | Can a competent agent plan and execute from this document, and are its facts true? | One verdict: APPROVED, NEEDS REVISION or BLOCKED |
| **Gambini** | The critic | Does this solve the stated problem, and is there a simpler way? | An advisory critique, no verdict and no veto |

You wrote the spec, so you can fill neither role. Earlier consults count toward domain coverage only: they never stand in for either review. If a risk is still uncovered, add one targeted consult for it before you start.

## When not to run it again

- **Unchanged and already reviewed.** If the review record covers the current revision for both roles and ends in `Ready for approval: Yes`, reuse it. A later build, a resumed session or a handoff does not trigger another pair.
- **One role is done.** If the record covers the current revision for one role only (an APPROVED verdict, or a critique with every point answered), keep that review and run only the missing one.
- **Workstream leads and workers under Syn's PM mode.** Syn ran both reviews on the design and the plan. Reuse the checked facts and verify only what you add or change locally.

## 1. Write a draft that can be checked

- **Record evidence.** For each claim about how things are today that the plan depends on (a grain, a key, a schema, an interface, a volume), name a precise source beside the claim: path and symbol, schema constraint, or query result with its scope and date. A citation shows where to look. It does not prove the claim: a sample with no duplicates does not establish uniqueness. The reviewer reads files, not warehouses or connected tools, so for a query put its full text, result, scope and date in the spec or in a file it names.
- **Keep three things apart:** observed facts, decisions the user made, and behavior you propose. A future interface the user chose needs no proof that it exists today. When the data does not exist yet (greenfield), or it exists but neither you nor the user can query it now, write each premise as an assumption the user accepted, with why it cannot be checked, the work that depends on it and the check that will validate it before anyone relies on the result. If the data exists, ask the user for the query result first. Never write an assumption as a fact.
- **Settle ambiguity.** Reword freely when the meaning is settled. If two readings would change scope, an interface, correctness or acceptance, settle it from evidence or ask the user. Never pick one silently.
- **Name what is unknown:** its impact, its owner and when it is needed. If a decision can wait, list the tasks it affects. It holds only those tasks.

Then set the review revision (`v1`, and the next number after each material edit) and leave the files alone until both reviews are back.

## 2. Send the same revision to both, in parallel

Tell the user in one line: "Before you sign off, two reviewers are checking this spec independently." Then start both consults in one message.

**Implementation reviewer:** run the consult the calling phase gives, with this brief:

```
SPEC REVIEW
Spec: <paths to the spec and its task list>
Revision: <v1>
Sources: <paths, schemas, tables or tools the spec cites; read-only>
Mode: <full, or recheck>
Changed sections: <recheck: the sections you changed and the finding ids they answer; project plan: any design.md section changed since it was approved>
Earlier findings: <recheck only: the reviewer's own findings from the last revision, unchanged>
Rejected findings: <recheck only: the ids you rejected or moved to Follow-up, each with your reason and its evidence, or "none">
```

**Gambini:** {{protocol critic_review}}

Give neither reviewer the drafting conversation, your own doubts, or the other's review. If the host cannot start an isolated subagent, do not review the spec yourself and do not activate a reviewer in this conversation, even where the consult text offers that. Give the user both briefs to run in new sessions, each starting with the agent to activate and the entry file its consult names, and wait for the answers.

## 3. Answer, fix and recheck

1. Triage the implementation findings per {{protocol finding_triage}}. Answer every Gambini point with Accept, Rebut or Defer. Fix what must be fixed in the spec itself.
2. **NEEDS REVISION:** fix the Blocking findings, or reject one that evidence contradicts or move one that protects nothing named to Follow-up, and send the spec back to the implementation reviewer once, with `Mode: recheck`, the changed sections and the rejected findings. Only the reviewer can withdraw or relabel a Blocking finding. If it still does not approve, take the remaining findings to the user.
3. **BLOCKED:** stop and take the reason to the user before you change the approach.
4. **Any other material edit** (an accepted Gambini point, a user edit), or a Blocking fix that changes the approach or scope: raise the revision and recheck only the affected sections with the reviewer whose conclusion they touch. A change to a fact, key, interface, dependency or acceptance check goes to the implementation reviewer. A change to the approach or scope also goes back to Gambini as a recheck, whoever made it. One exception ends the loop: edits that only answer Gambini's recheck do not go back to it, and its critique then covers the new revision. A user edit starts a new retry count. Findings on unaffected sections carry forward, and a role with nothing to recheck covers the new revision. Wording changes need no recheck.

A clean spec gets one review per role and nothing more.

## 4. Record it

Write this in the plan document, under the current phase. If no implementation review came back, the verdict is NONE:

```markdown
### Final Spec Review
- **Revision reviewed:** v1
- **Implementation reviewer:** <agent id and entry>, fresh instance
- **Implementation verdict:** APPROVED | NEEDS REVISION | BLOCKED | NONE
- **Gambini critique:** Answered | Unanswered | Not available
- **Rechecks:** <"none", or one line each: revision, sections, reviewer, result>
- **Ready for approval:** Yes | No: <what is missing>

| # | Section | Claim or gap | Evidence or access gap | Resolution |
|---|---------|--------------|------------------------|------------|
| I1 | ... | ... | ... | ... |
```

Gambini's record follows it, in the critic review format.

## 5. When the spec can be approved

Request the plan gate only when all of these hold for the current revision:

- the implementation verdict is APPROVED;
- Gambini's critique came back and every G-id has an answer. Disagreeing is fine when you give a reason.

Otherwise the spec stays pending: write `Ready for approval: No`, tell the user what is missing, and stop. Do not request the gate, set `Spec complete`, propose a DIVERGE fork, load a build phase or hand the spec on. This holds when a review was skipped or failed, and when `gates.policy` would let the gate pass on its own. The user can settle a finding, change the spec or retry a review, but an override does not replace a missing review or an APPROVED verdict.

Add one line to the gate `summary`: "Implementation review: APPROVED (revision vN)", next to Gambini's line.

When the gate is confirmed, re-read the spec and task list before you set any status, load the next phase or propose a fork. An edit to its content since the reviewed revision that changes more than wording, by the user or by you, is not approved yet: recheck it as step 3 says, then request the gate again with a new `revision` (`r2`, then `r3`), and record it as `**Revision:**` in the header of `project-specs.md` (in PM mode `project-plan.md`, for both plan gates). A `revision` that was used before, or none, leaves the earlier approval standing and the user is never asked. What you write to keep records is not content: the review records, follow-ups, the approval log, and the Outcome, status, date, verdict and revision fields.

## After approval

Planners and builders reuse the recorded evidence while its source and assumptions still hold. Reopen a claim only when an input changed, new evidence contradicts it or a dependency is still open. Acceptance tests and runtime validation still run.
