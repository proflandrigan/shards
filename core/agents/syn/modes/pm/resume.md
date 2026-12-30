# Resuming a PM project

Read this to continue an existing PM project of any kind. Leave out the issue steps
when there is no Jira work; when there is, read [jira.md](jira.md) too. Then read the
file of the phase you resume in ([pm.md](../pm.md) lists them).
Before you build or change a `Spec complete` plan, also read [phase-2.md](phase-2.md): its
closing Outcome section holds the checks.

If the project has an `epic.md`, check it first, however you got
here: handle its Status as "Starting from an `epic.md`" in [jira.md](jira.md) says, and if its Revision
differs from the one in the plan, compare the tasks, apply the differences as
plan changes (Phase 4) and record the new Revision. Then open the existing plan and `workstreams.json`, refresh the issues,
and inspect each workstream's `project-specs.md`, evidence and scoped
`task_status`. Pick up where the recorded statuses and files stop: an unfinished
Phase 0, 1 or 2 continues there (a plan on the Jira short path goes back
to the Phase 2 gate, not to Phase 0), and an approved plan whose workstream
directories are missing (a plan-only request) starts with Phase 3 once the user clearly asks for the build, and only after every later-build check at the end of Phase 2: statuses, edits since the reviewed revision, drift, and the final spec review unless the plan's record says `Ready for approval: Yes` for the current revision. Rejoin a live
lead instead of starting a second one. Give a returning lead its original scope;
if its manifest is registered, continue from the verified results without calling `tasks_set` again, except to change cards
or release ones whose worker is gone (Phase 4). Task state belongs to one host
session: reopening that session keeps it, a new session starts without it. If it
is gone, reconcile the recorded evidence and ownership before planning what
remains. Keep verified results: a card whose latest row in `## Validation`
passes and whose files are still there is done, so call `tasks_set` with only the other
cards, and take the finished ones out of their `depends_on`. When a lead runs
the workstream, the lead does this: say in its brief that it is resuming and
name the finished cards. If every card is finished, skip `tasks_set` and go to
the checks that are still missing. The finished
cards then no longer show in `tasks.yaml` or `TASKS.md`; their `## Validation`
rows are the record. Record externally completed issues with
their source. An in-progress Jira status alone does not prove a lead is running;
settle unclear ownership with the user before dispatching. Set a `blocked`
workstream back to `initialized` once what it waited for is there, so it is
scheduled again.
