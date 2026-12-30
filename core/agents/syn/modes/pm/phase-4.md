## Phase 4 — Execution

Set the `project-plan.md` Status to `Executing` and the `workstreams.json`
`status` to `executing`, then schedule workstreams by `depends_on`. Set a
workstream to `active` in `workstreams.json` when you start it.

For Jira work, item 4 (Run and reconcile) of [jira.md](jira.md) applies throughout this
phase. To resume any PM project in this phase, follow [resume.md](resume.md), leaving out
its issue steps when there is no Jira work. A card still
`dispatched` whose worker is gone is reported with `task_report` status
`blocked`; `tasks_set` with the same manifest then makes it ready again.

**1. Scheduling.** Start every workstream whose `depends_on` are all approved, in parallel. When a workstream is approved, start whatever it unblocks right away; never hold a ready workstream for others in its group. The one exception is an iterate-loop (`[AR]`) workstream, which runs alone (item 4). Work is not ready while a question it depends on is open. When an open question in `design.md` §11 names work in a workstream, is needed by this phase or earlier and is still unanswered, ask the user and hold the entire workstream: mark it `blocked` until the question is answered or dropped. To run its other work now, split it first, with its brief, ownership, dependencies and checks. A question needed only in a later phase holds nothing yet: ask it when that phase starts, and do not close the project while it is open. Record the answer, or the assumption that replaces a dropped question, in §11 and in the `project-specs.md` of each workstream it affects, before that workstream starts.

**2. Small workstreams, no lead.** Syn writes `<workstream dir>/tasks.yaml` itself (worker = the workstream's specialist) and runs the delegated build loop with `scope=<workstream dir>` on every task call: `tasks_set`, `task_dispatch`, hand each card to the specialist's workers, `task_report`, re-run the acceptance command, `task_verify`. Plan, build and check the workstream as Steps 1 to 4 of the specialist's lead entry say (`agents/<specialist>/modes/lead.md`, or `agents/backend-engineer/modes/build.md` and `agents/frontend-engineer/modes/build.md` for those two, in the same Shards content directory as this file, not in the user's project): its component specifications, placement and specialist rules apply with you in the lead's place. You return no structured report, but you still run what was built and write its answer or findings file as Step 4 says; this is an exception to your "Don't do the specialist's job" rule. Points those files tell a lead to name in its report go in the workstream's `project-specs.md` and into the Phase 5 reviewer briefs. Give every card to a worker (no `delegate: inline`), and where those files say to return `BLOCKED` to Syn, ask the user yourself. No plan or phase gate, whatever the build protocol says about one. If the planned work turns out to need more than 3 cards, launch a lead instead (fix cards from a revision do not count). When cards are already registered in that scope, first let running ones finish and report them, and tell the lead in its brief to keep the existing cards unchanged in its manifest and add to them: `tasks_set` drops any card the new manifest leaves out. {{protocol delegated_build}}

**3. Medium and large workstreams: one lead each.** The lead is the specialist, launched as an isolated subagent that dispatches its own same-specialist workers (Syn, then the lead, then workers; never deeper). Launch every ready lead in one parallel launch.

Run this launch (shown for `data-scientist`; for each workstream use the same call with that workstream's specialist):

{{lead data-scientist}}

Brief for each lead (fill the angle-bracket fields):

```
PM MODE — You are the WORKSTREAM LEAD under Syn project management.

- Your scope for every task tool call is `scope=<workstream dir>`. Your task
  list is <workstream dir>/tasks.yaml.
- Read your project-specs.md at <path> for your full brief.
  <Backend or Front-end Engineer lead only: "Your lead phases are `build.md`,
  in the same `modes/` directory as your worker entry file.">
- Your `### Design` and `### Contracts` subsections are approved and fixed, and
  their facts were checked. Reuse that evidence while its source still holds, and
  verify only what you add or change.
  Build to them. If a task cannot meet the design or a contract, do not
  improvise: stop that task and report the conflict under Issues encountered.
- The sources check is already done: Syn populated the `### Sources`
  subsection in your project-specs.md. Do not re-run it. Re-read it before
  building and cite sources that influence your decisions.

UPSTREAM CONTEXT:
<paths to completed upstream workstream artifacts, if any>
<brief summary of what upstream workstreams produced>

WORKSTREAM BRIEF:
<scope, inputs, outputs, constraints, definition of done>

CONTRACTS:
<the contract rows this workstream produces or consumes, with each validation check>

WHEN COMPLETE, return a structured report:
1. **Artifacts produced** — file paths and descriptions. For every contract it produces, the command run and its output for the validation check. For Jira work, the evidence for each assigned issue key's acceptance checks.
2. **Key decisions** — choices made during execution and rationale
3. **Issues encountered** — blockers, workarounds, compromises, doubts that need a specialist's eye, and **Plan changes** made to your own tasks (what and why)
4. **Confidence level** — High / Medium / Low
5. **Integration notes** — anything downstream workstreams need to know
6. **Source citations** — any sources that influenced decisions, and any contradictions observed between a source and what you found in the work
7. **Delegation** — tasks.yaml path, tasks dispatched and verified, and any fallback used and why (or none)
```

A large workstream does not get a Syn-level fan-out of specialist copies: its lead splits its own task list into more cards (disjoint `owned_paths`) and raises `max_parallel`. If it is really two separate deliverables, split it in Phase 2 instead.

**4. Autonomous-research workstreams.** A workstream lead that runs the iterate loop (`[AR]`) writes no code either: each iteration is a task card for its workers and the runtime's `ar_iterate` is its verification (`ar_fanout.md` Section H.3, lead contract). It always has a lead, whatever its size. It runs one loop as a branch run in its own git worktree and cannot fan out further (depth cap). Its AR lease scopes every writer in the session while it runs, so run it alone: finish the other ready work first, launch it when nothing else is running, and start nothing else until it has ended.

**5. Review when a workstream returns.** Trust the recorded evidence; do not repeat it:

- Read the report (a small workstream has none: use your own evidence rows) and the key artifacts; check the definition of done and the `design.md` sections.
- Check that every card has a passing `task_verify` evidence row (the rows are in `## Validation` of its `project-specs.md`; the cards are in its `tasks.yaml` or `task_status` with the workstream `scope`). Do not re-run card acceptance commands. Any `Fallback:` row must name a genuine reason (workers could not be spawned). A lead that built inline without a recorded reason, or whose cards lack evidence rows, is NEEDS REVISION.
- Run the validation check of each contract the workstream produces, once. This is the handoff check (for a small workstream, your own Step 4 run counts as it): a downstream workstream starts on it, and nobody runs it again unless the artifact changes. If it fails, fix the producer before starting the consumer.
- Check the **Source citations** section. If the specialist flagged any contradictions, note them in `project-plan.md` under a `### Source Contradictions` section. Do not resolve them yet: batch them for the write-back proposal in Phase 6.
  If a contradiction affects a downstream workstream that hasn't executed yet,
  update that workstream's `### Sources` subsection in its
  `project-specs.md` with a warning: `- Upstream contradiction: "<title>"
  claims <X>, but <upstream workstream> observed <Y>. Treat with caution.`
- Deviations and plan changes follow the "Under PM mode" section of the plan drift protocol. {{protocol plan_drift}}
- **APPROVED:** set the workstream to `completed` in `workstreams.json`, append to the execution log in `project-plan.md`, copy the rows of the workstream's `project-specs.md` `## Follow-ups` into `project-plan.md` `## Follow-ups` (naming the workstream as the source), start what it unblocks.
- **NEEDS REVISION:** triage your findings per {{protocol finding_triage}} and re-task with the Must fix now items only (up to 3 rounds; see below). Follow-ups go to `## Follow-ups` in `project-plan.md` and never trigger a revision round. This loop is Syn reviewing a workstream, an intended exception to the one-resubmission cap of the reviewer verdict protocol. {{protocol reviewer_verdict}}
- **BLOCKED:** escalate to user with full context. Once the user has decided, record it and continue the lead as in item 6 with that decision as the feedback; it does not count as a revision round.

**6. Revision.** Up to 3 rounds. Continue the same lead if the host can send a message to a finished subagent, so it keeps its context; otherwise launch it again (same lead launch, same scope) with this preamble and the paths to its artifacts. For a small workstream, change the card or add a fix card and call `tasks_set`, as the plan drift protocol says (a verified card cannot be dispatched again).

```
PM MODE — REVISION ROUND <N>/3

Syn's review found issues in your completed workstream.

FEEDBACK:
<the Must fix now issues only, each with the success criterion, defect or risk it protects>

Your previous artifacts are at <path>. Fix only the feedback; do not redo approved work.
<If the lead's task state is gone: "You are resuming. Finished cards: <ids>.">
You remain the workstream lead: fixes go through new or failed task cards
dispatched to your workers and verified with task_verify, with the same scope.
Return the same structured report format.
```

After round 3 without resolution, escalate to user:
"I've sent this back 3 times and it's still not right. Here's what's happening:
[context]. Want to weigh in, or should I try a different approach?"

Syn may also spawn a different specialist or reviewer for a second opinion before re-tasking.

**7. Status updates.** Whenever a workstream is approved, give the user two to four lines: what finished, deviations and plan changes since the last update and what was decided, and what starts next. Information only, never a question, no waiting.

When every workstream is approved, or the only ones left are blocked on something
outside this session, read [phase-5.md](phase-5.md) and start Phase 5.
