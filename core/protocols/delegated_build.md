---
name: delegated-build
description: Shared protocol — decompose the plan into a task list, then run the build as a lead loop that dispatches, verifies and records each task
type: reference
---

# Delegated Build Protocol

A build or execute phase is a loop run by the lead (the specialist agent). The plan phase before it turns the agreed plan into a task list. The build phase dispatches those tasks, verifies each result itself and records evidence. The lead owns the plan; workers own only their task (`{{protocol worker_contract}}`).

## Task list format

The task list is `<output_dir>/tasks.yaml` (the agent's own output directory). Top level: `version: 1` and `tasks`. Each task has `id`, `goal`, `plan_ref` (a section of `project-specs.md`), `inputs` (read-only context), `owned_paths`, `acceptance` (`command` and `expected`), `depends_on`, `worker` (the specialist's own agent id), `size` (minutes, 1 to 60), optional `phase`, optional `delegate` (`inline` or `worker`) and optional `tier` (`small`, `standard` or `large`; default `standard`).

```yaml
version: 1
tasks:
  - id: stg-orders
    goal: Staging model for orders with its tests
    plan_ref: project-specs.md#phase-6-component-specifications
    inputs: [shards/shop/project-specs.md]
    owned_paths: [models/staging/stg_orders.sql]   # a confirmed Placement target
    acceptance:
      command: dbt build --select stg_orders
      expected: all tests pass, row count equals source
    depends_on: []
    worker: analytics-engineer
    size: 20
    phase: 6
```

## Decompose the plan into tasks (plan phase)

Before the plan gate, turn the plan just agreed into the task list.

- One task is one tested component: the smallest unit whose correctness can be checked on its own (see `{{protocol incremental_testing}}`).
- Tasks that can run in parallel must have disjoint `owned_paths`. Tasks that touch the same path must be ordered with `depends_on`.
- Every task has an acceptance command and the evidence it should produce. No acceptance, no task.
- Give a mechanical card `tier: small` and one with tricky logic, money, security or statistics `tier: large`; leave the rest at the default `standard`. This only matters when the user has mapped tiers.
- Keep `size` at 60 or less. Split larger components.
- A task may use `delegate: inline` (the lead does it itself) only when its `phase` value has at most 2 tasks in total, inline or not. Give inline tasks a `phase` of their own.
- Validate with the `tasks_set` tool. It refuses overlaps, cycles, unknown workers and missing acceptance. Fix every listed problem.
- Add a `### Task list` table (id, goal, owned paths, acceptance, depends_on) to the phase's section of `project-specs.md`. {{record.write section="Task list"}} The user approves plan and tasks together at the plan gate; the gate summary names the task count and the `tasks.yaml` path.
- For the Jira tasks binding, keep implementation steps in the scoped local task list and record their existing Jira issue reference when available. The coordinating agent handles authorized Jira comments through the binding. For other bindings, once the plan gate is confirmed (with Outcome `Spec`, only when a build starts), mirror each task to the bound task tracker (for the default git binding this keeps `TASKS.md` in step with `tasks.yaml`). For each task: {{tasks.create title="<task goal>" owns="<owned_paths>" accept="<acceptance command>"}}

## Delivery slicing

Size the delivery, not just the tasks. A 60-minute card limit still lets a big project land as one PR nobody can review.

**Who does this.** Under PM mode, Syn owns delivery (`modes/pm/phase-2.md` and `modes/pm/phase-6.md`): a workstream lead skips this section. Outside PM mode, the specialist does it, records the stack as a `### Delivery plan` table in the phase's section of `project-specs.md` beside the `### Task list`, and lists the branch pushes and PRs in its final gate summary.

- **When to stack.** Plan delivery as a stack of PRs when the planned change is large. Rough guide: more than about 400 changed lines excluding generated files, more than about 15 files, or more than one workstream that touches production code. Otherwise deliver a single PR.
- **Each PR is one step.** Every PR in the stack is reviewable on its own, independently testable, and leaves `main` working. A typical order: contracts and schemas, then the data layer, then the service, then the UI or consumer, then cleanup.
- **Map work to PRs.** Every workstream (or group of task cards) belongs to exactly one PR, so `owned_paths` line up with PR boundaries. A card that spans two PRs is split.
- **Record it.** Write the stack to the delivery plan table (`## Delivery plan` in `project-plan.md` under PM mode, `### Delivery plan` in `project-specs.md` otherwise): `PR # | Base | Contents (workstreams / tasks) | Acceptance | Depends on`. Under PM mode also set `delivery` in `workstreams.json`. Show the stack at the plan gate so the user approves the slicing with the plan.
- **Deliver as stacked branches.** Prepare one branch per PR, each based on the one before it and holding only the `owned_paths` of that PR's workstreams or cards, plus the files no card owns (shared config, records) that the plan assigns to it, in the first PR that needs them. Generated shared files such as lockfiles are regenerated on each branch for that PR's changes. Check each branch passes its acceptance check on its own. If a file belongs to two PRs, the slicing is wrong: fix the plan (move the work or merge the PRs), do not split the file by hand. Keep the branches local until the gate that approves the push is confirmed (the Phase 6 gate under PM mode, the final phase gate otherwise). Pushing branches and opening PRs are external writes: do them only after a confirmed gate ({{protocol external_writes}}).
- **Small first.** Prefer a small first PR that ships the core path over one PR that ships everything.
- **Follow-ups never go into the stack.** Findings triaged as Follow-up per {{protocol finding_triage}} are recorded, not delivered.

## Lead loop (build phase)

1. Load the task list approved at the plan gate and call `tasks_set`.
2. Call `task_dispatch` for every ready task (dependencies satisfied), in parallel up to the thread cap. A task that an open question in the spec names is not ready until that question is answered, unless the spec says the answer is needed only later: ask the user once, run the other tasks meanwhile, then put the answer in the spec and in the card (`tasks_set`) and dispatch it. If only held tasks are left, stop and wait for the answer. Ask any question that is still open before the final phase gate. A lead under PM mode never answers a question itself: it returns `BLOCKED` to Syn only for a question that holds a card now, and names one that is needed later in its report. Tell each worker to claim the card's lease first: `fanout_claim(lease_id, slice_id=<card id>)`. Start the worker on the card's `model` when it has one and the host allows it. You, the lead, still check every result.
3. Each worker returns one task-result JSON (`{{protocol worker_contract}}`); pass it to `task_report`.
4. LEAD VERIFICATION. A task counts only after the lead has checked it. Re-run the acceptance command (or check the evidence independently), compare the outcome with the `plan_ref` section, and record a per-task evidence row in the `## Validation` Evidence table of `project-specs.md` (Check = task id and component, Expected, Observed, Pass/Fail). Record the outcome with `task_verify` (pass or fail, with expected and observed); it appends the evidence row. A task becomes done only through `task_verify`, never on the worker's word. For the Jira binding, return verified evidence to the coordinating agent. For other bindings, after a passing `task_verify`, mirror the status to the tracker. This mid-phase mirror is allowed only for a binding that writes locally (the git binding's `TASKS.md`); an external tracker gets the statuses after the phase gate is confirmed (`external_writes.md`). {{tasks.update id="<task id>" status=done}}
5. On a failed `task_verify`, re-dispatch with the failure output as feedback (the card carries it). Allow at most 2 retries; then the task is blocked and escalated: stop and ask the user, with a summary of what failed.
6. Deviations or a plan that cannot be met: log them, decide, and follow `{{protocol plan_drift}}`. No gate and no approval; the user is asked only in the cases that protocol lists.
7. Dispatch the tasks that the verified tasks have unblocked. Repeat from step 2.
8. The lead is the orchestrator. It writes no build code itself, except for tasks marked `delegate: inline`. Everything else goes to its own workers.

When all tasks are verified, run the final integration checks (for example Restart and Run All, or the full project build). Outside PM mode, with a stacked `### Delivery plan`, prepare the branches as Delivery slicing says when you reach the final phase gate (re-derive them there if later phases changed files), not at an earlier build gate. Only then request the phase gate, with the evidence table as its evidence. See `{{protocol validation}}`.

## Leads under PM mode

When Syn's PM mode launched you as a workstream lead, `{{protocol lead_contract}}` also applies: pass `scope=<workstream dir>` on every task tool call, and never call `gate_request`. Where this protocol says to request a gate or stop and ask the user, record the decision in `project-specs.md` or return `BLOCKED` to Syn instead.

**Scope outside PM mode.** If your instructions give you a `scope` (because another lead's task manifest is already registered in this session, for example an Analytics Engineer after a Data Modeller handoff, or Syn Free Form), pass it on every `tasks_set`, `task_dispatch`, `task_report`, `task_verify` and `task_status` call.

## Sequential or inline fallback

Use a fallback only when worker subagents genuinely cannot be spawned on the host. Convenience is not a reason. In that case the lead works through the same task cards one at a time (sequential, or inline in its own session). Name the reason in the report to your caller and add a `Fallback: <sequential|inline> — <reason>` row to the `## Validation` Evidence table of `project-specs.md`. Never fall back silently. The cards, acceptance checks, `task_verify` calls and evidence rows are identical, and verification still means running the acceptance command and recording the observed result before the next task starts.
