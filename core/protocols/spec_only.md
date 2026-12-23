---
name: spec-only
description: Shared protocol — record whether the work ends with a spec or a build, stop at the approved spec, and start a build later only on request
type: reference
---

# Outcome: Spec or Build

Every project records where its work stops, as `**Outcome:** Spec | Build` in the `project-specs.md` header (`project-plan.md` in PM mode). Routing picks the shard; the outcome picks the end. A record with no Outcome line is a Build.

## Set it (Phase 0)

- **Spec:** the user asks for a plan, spec, proposal or design doc, including "plan a fix for X".
- **Build:** the user asks for the result: build, implement, fix, analyze, or a question to answer. Do not ask a clear build request about its outcome.
- **Unclear:** ask once, with your other Phase 0 questions: "Do you want a spec to review, or should I build it too?"

**Existing project:** a new request sets the Outcome again (add the line if it is missing) and Status to `In Progress`. A request only to continue keeps what is recorded. A request to build a spec whose Status is `Spec complete` goes to "Build it later" instead, and a request to change that spec goes to "Revise it".

The user can change it at any time. Update the header when they do.

## When the Outcome is Spec

1. Run the track's planning phases as written, with their consults, task list and final spec review (both reviewers, `protocols/spec_review.md`). Do not write deliverables, dispatch tasks, create tasks in an external tracker, or propose a DIVERGE fork. `tasks_set` still validates the task list, and with the git binding it writes the local `TASKS.md` checklist.
2. At the plan gate, say in the summary that approval covers the spec only and nothing will be built. The gate must wait for the user: pass `requires_human: true`.
3. Once it is confirmed, the review record says `Ready for approval: Yes` and its content has no unreviewed edit (`protocols/spec_review.md` says what counts), set the header's Status to `Spec complete` and stop. Load no build phase, whatever the phase file says next.
4. Give the path to the spec and offer the next steps without starting any:
   - **Stop here.**
   - **Turn it into an epic:** Syn's Epic Planning takes the spec's path.
   - **Build it:** now or in a later session.

`project-specs.md` is the spec. Write a separate stakeholder document only if the user asks for one: {{protocol report_style}}

## Revise it

To change an approved spec, set Status to `In Progress`, redo only the planning the change affects, and update the spec and task list. Raise the review revision and recheck the affected sections, as the final spec review says. Then request the plan gate again with `requires_human: true` and a new `revision` (`r2`, then `r3`), and record it as `**Revision:**` in the header so the next change does not reuse it. Without a new `revision` the earlier approval still counts and the user is never asked. In PM mode, follow its Phase 2 gate section for the statuses.

## Build it later

Start only on a clear request to build. Approval of the spec, "looks good" or "thanks" is not one. If the reply that approves the spec also asks for the build, that counts.

1. Set Outcome to `Build` and Status to `In Progress`. Keep the approved plan: do not repeat discovery, planning or the final spec review of an unchanged spec. If the spec has no review record that says `Ready for approval: Yes` for the current revision (it predates this step, or a review was left unfinished), run or finish the final spec review first; if it changes the plan materially, get the changed spec approved as "Revise it" says before you build. In PM mode, follow its Phase 2 gate section for the statuses and where to resume, in place of this step's status change and step 3. A PM plan without such a record still gets the review first.
2. Check what changed since the reviewed revision, first in the spec and task list themselves (their git history or diff, where they are tracked), then in the files and data the plan relies on. If the spec has an edit that no review covers and that changes more than wording, get it reviewed and approved as "Revise it" says before you build. Handle other differences per {{protocol plan_drift}}. Where a difference makes recorded evidence wrong, correct the spec and recheck only the affected sections.
3. Load the build phase. If `load_phase` refuses because the plan was approved in another session, request the plan gate again with the recorded plan, its targets and "build from the approved spec" as the summary, and `requires_human: true`, then load the phase once the user confirms.
