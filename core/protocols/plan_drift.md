---
name: plan-drift-protocol
description: Lead-side procedure for deviations and plan changes — log them, decide, change the plan when needed, and ask the user only in three cases
type: reference
---

# Plan Drift Protocol

For the lead. Workers never change the plan; they report deviations. A deviation needs no approval and opens no gate. The runtime logs it (`task_report`), and `task_status` lists it. You decide what happens next.

## Triggers

- A worker result with non-empty `deviations`.
- You discover the plan cannot be met as written.
- A failed acceptance check that points to a plan flaw rather than a worker error.

## What the lead does

1. **Decide.** Accept the result (verify the task as usual), re-dispatch the task, or change the plan.
2. **To change the plan,** update `project-specs.md`, then call `tasks_set` with the full revised manifest. Tasks whose card did not change keep their state (done stays done). A changed task, and finished tasks that depend on it, go back to pending. To redo a finished task, change its card and say in `goal` what must change; to fix part of its output, add a new task that depends on it. Give added tasks a new `phase` value: a phase with a `delegate: inline` card may hold only 2 tasks, and `tasks_set` refuses a third.
   A drifted fact also reopens the evidence recorded for it: correct the claim and its source, and leave the rest of the reviewed spec alone.
3. **Log it.** Add one row to the `## Plan changes` table in `project-specs.md` (create the table if it is missing): date, what changed, why, tasks affected.
4. **Say so.** Mention each plan change in your next report or gate summary, so the user sees it.

Changing a card to get around the retry limit is not allowed. Once the user has decided how to go on with a task that ran out of retries, put that decision in the card's `goal` and call `tasks_set`; the changed card starts with fresh attempts.

## When to ask the user

Ask only when:

- a task has run out of retries,
- a success criterion or the stated goal cannot be met, or
- the change would spend money, touch production or alter something outside this project.

Otherwise do not ask and do not wait.

## Under PM mode

A lead changes its own tasks freely, with the same logging. If a change touches `design.md` or a contract, the lead stops only that part and reports it to Syn. Syn decides, updates `design.md` and `project-plan.md` (re-checking the Delivery plan and the `delivery` block of `workstreams.json` when the set of workstreams changes), logs the change there and lists it in the next status update. Syn also updates the copied `### Design` and `### Contracts` rows in the `project-specs.md` of every workstream that produces or consumes the changed part, then re-tasks those already built or stopped (PM mode Phase 4 item 6) with the change as the feedback. A lead that is still running gets the change by message if the host allows it, otherwise when it returns; its own cards stay its to change. Such a re-task is not a revision round. The producer goes first, its contract check runs again, and finished cards built on the old contract are changed so they run again. The user is asked only in the three cases above.
