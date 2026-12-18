# Delegated Build

In build and execute phases the specialist stays in the main session as the **lead** and delegates each discrete task to a worker subagent (ADR 0009). The lead owns the plan, the gates and the conversation with you. Workers own only their task.

## Plan phase: the task list

Before the plan gate, the lead turns the agreed plan into `<output_dir>/tasks.yaml`. Each task has an `id`, `goal`, `plan_ref` (a section of `project-specs.md`), `inputs`, `owned_paths`, `acceptance` (`command` and `expected`), `depends_on`, `worker`, `size` (1 to 60 minutes) and optional `delegate: inline`.

- One task is one tested component.
- Tasks that can run in parallel must have disjoint `owned_paths`. Tasks that share a path are ordered with `depends_on`.
- No acceptance command, no task. A task may be `inline` (the lead does it itself) only in a phase of at most 2 tasks.
- `tasks_set` validates the list and refuses overlaps, cycles, unknown workers and missing acceptance.
- You approve plan and tasks together at the plan gate.

## Build phase: the lead loop

1. `tasks_set` loads the approved list.
2. `task_dispatch` hands each ready task to a worker, in parallel up to the thread cap. Each worker holds a lease on its owned paths.
3. The worker returns one result through `task_report`.
4. **Lead verification.** The lead re-runs the acceptance command or checks the evidence itself, then calls `task_verify`. That appends a row to the `## Validation` evidence table. A task is done only through `task_verify`, never on the worker's word.
5. A failed verification re-dispatches the task with the failure as feedback. After 2 retries the task is blocked and the lead asks you.
6. Deviations are logged and need no approval; the lead decides what to do (see Plan drift below).
7. Repeat for newly unblocked tasks. When all are verified, the lead runs the final integration checks and requests the phase gate with the evidence table.

Where parallel workers are unavailable, the lead works the same cards one at a time inline. Cards, checks and evidence rows are identical.

## Delivery slicing

A large change (roughly more than 400 changed lines, 15 files, or more than one workstream touching production code) is delivered as a stack of PRs, each reviewable and testable on its own and leaving `main` working. The plan gate shows the stack (`### Delivery plan` in `project-specs.md`, or `## Delivery plan` in `project-plan.md` under PM mode, where Syn owns it). Branches are cut per PR from the owned paths at the final gate and pushed only after that gate is confirmed. Follow-ups never go into the stack. See `core/protocols/delegated_build.md`.

## Worker contract

A worker receives one task card and returns one JSON result: `status` (`done`, `failed`, `blocked`), `files_changed`, `check` (command, exit code, output excerpt), `deviations` and `open_questions`. Workers:

- write only inside `owned_paths` (lease-enforced for fan-out slices; see [Gate Pattern](gate-pattern.md));
- run the acceptance command themselves and never fabricate output;
- never call `gate_request`, change the plan, delegate or talk to the user;
- report anything that differs from `plan_ref` as a deviation instead of improvising: a small difference that still meets the goal is finished as `done` with the deviation listed; if the goal cannot be met they stop and report `blocked` or `failed`.

## Plan drift

A deviation needs no approval and opens no gate. The runtime logs it, and the lead decides: accept the result, re-dispatch the task, or change the plan. To change the plan the lead updates `project-specs.md` and calls `tasks_set` with the full revised manifest. Tasks whose card did not change keep their state (done stays done); a changed task, and finished tasks that depend on it, go back to pending. Each plan change gets a row in the `## Plan changes` table of `project-specs.md`, and the lead mentions it in its next report or gate summary, so you see it.

You are asked only when a task has run out of retries, a success criterion or the stated goal cannot be met, or the change would spend money, touch production or alter something outside the project.

## Tools

`tasks_set`, `task_dispatch`, `task_report`, `task_status`, `task_verify`. `TASKS.md` is generated from `tasks.yaml` through the `tasks` job in `shards.config.yaml` (default: git binding).

## See also

- [Activation Modes](activation-modes.md)
- [Incremental Testing](incremental-testing.md)
- [Validation](validation.md)
- Source: `core/protocols/delegated_build.md`, `core/protocols/worker_contract.md`, `core/protocols/plan_drift.md`, `docs/delegation.md`
