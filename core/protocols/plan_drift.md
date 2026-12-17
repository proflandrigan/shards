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
2. **To change the plan,** update `project-specs.md`, then call `tasks_set` with the full revised manifest. Tasks whose card did not change keep their state (done stays done). A changed task, and finished tasks that depend on it, go back to pending. To redo a finished task, change its card and say in `goal` what must change; to fix part of its output, add a new task that depends on it.
3. **Log it.** Add one row to the `## Plan changes` table in `project-specs.md` (create the table if it is missing): date, what changed, why, tasks affected.
4. **Say so.** Mention each plan change in your next report or gate summary, so the user sees it.

Changing a card to get around the retry limit is not allowed.

## When to ask the user

Ask only when:

- a task has run out of retries,
- a success criterion or the stated goal cannot be met, or
- the change would spend money, touch production or alter something outside this project.

Otherwise do not ask and do not wait.

## Under PM mode

A lead changes its own tasks freely, with the same logging. If a change touches `design.md` or a contract, the lead stops only that part and reports it to Syn. Syn decides, updates `design.md` and `project-plan.md`, logs the change there, tells the affected leads and lists it in the next status update. The user is asked only in the three cases above.
