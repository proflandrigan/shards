# Starting from a Jira issue or epic

This file applies only when the work comes from Jira or an `epic.md`. It supplies the
Jira inputs to the phases ([pm.md](../pm.md) lists their files). Items 1 to 3 are the
intake; come back to item 4 when Phase 4 starts and to item 6 in Phase 5. Default to finishing the work: plan it, get one
approval where the short path applies, then run to the end. Honor a narrower
request: a plan-only request has Outcome `Spec` and ends at the Phase 2 gate.

**Starting from an `epic.md`.** [Epic Planning](../epic_plan.md) writes this file.
If its Status is `published`, use the Jira epic, and take each task's shard,
dependencies and open callouts from the file. If it is `publishing`, finish that first
(Epic Planning step 5); if it cannot be finished, ask whether to run from the
file instead, and on a yes set Status to `approved`. If it is `draft` or
`approved`, the file is the epic: its
tasks are the children, task IDs stand in for issue keys and the file path for
the URL, and you skip every Jira read, refresh and write-back in this file. Either way,
work in its directory, and resume a PM project already there. Leave out a ticket
the file lists as out of scope. Record the file's path and Revision in the plan. If a
`project-specs.md` under `shards/` names one of its tasks in an `Epic task` header, a
specialist has taken that task directly: reuse its verified results, and settle
ownership with the user if it is unfinished. An unanswered
question in its callouts holds only the tasks it affects (assumptions and risks
hold nothing); an open design choice means the full path.

**1. Read the scope.** {{protocol jira_issue}}

For an epic, also list its direct children on the epic's own site with the binding's `tasks.list`:
follow pagination until exhausted, verify membership, and do not treat linked
issues as children. If a page fails, record partial coverage and resume the
listing before presenting a complete plan. If there are no visible children,
say so and propose a decomposition. Read each child's scope, acceptance
criteria, status category, assignee and directional blocker links, and the
current state of external blockers. Surface missing scope, inaccessible
blockers and dependency cycles by key, and keep planning independent work.

Look for the issue's canonical URL in existing project plans and `epic.md` files
first. If a plan has it, resume that project ([resume.md](resume.md)) instead of starting another.
If only an `epic.md` has it and that directory already has a PM project, resume
that one too. Otherwise, if it is the file's epic key, follow "Starting from an `epic.md`"
above. If it is one of that file's tasks, keep the scope to that issue and take
its shard, dependencies and open callouts from the file. When you create a
new `project-plan.md`, add the `## Jira issues` section with the URL right away, so a
later session can find it.

**2. Choose the path.** Tell the user which one, in one line.

- **Short path**, when the issues state the outcome and checkable acceptance
  criteria, and no design choice is open (no new architecture, no handoff whose
  schema is unknown). Expect this for most single issues and well-written epics.
  Phases 0 to 2 become one planning step with one approval. Read
  [phase-0.md](phase-0.md) for its Steps 1 and 4, and [phase-2.md](phase-2.md):
  1. Do Phase 0 Step 1 (look before asking). Ask only what the issues and the
     repository leave open and the plan depends on, all in one message.
  2. Pick the project name (snake_case, never a reserved name) and create the
     directory and its three files as Phase 0 Step 4 describes. Write
     `design.md` with §1, §3, §4, §8 and §9 from the issues, citing keys, and §6
     from what you found. Copy each open question callout from `epic.md`, and any
     other question still open, into §11 with the work it holds, its owner and when it
     is needed. Mark the other sections `N/A — covered by <key>` and
     the design review verdict `Covered by the plan's final spec review — Jira
     short path`. Then fill in
     `project-plan.md` and `workstreams.json` as Phase 2 describes, including
     the delivery plan and the `delivery` block. A single
     issue is usually one workstream.
  3. Skip the approaches, the specialist pre-checks, the separate Phase 1 review
     and the Phase 0 and Phase 1 gates. Do not skip the final spec review in
     Phase 2: run it once, with both reviewers reading `design.md` and
     `project-plan.md` as one revision, and record it in the plan's Plan Review.
  4. Present the plan at the Phase 2 gate. Put the Phase 5 verified-review
     question (step 3 of [phase-5.md](phase-5.md)) in the same message, so nothing stops the run later. When the gate
     is confirmed, set the `design.md` Status to `approved`, fill
     `{{DESIGN_APPROVED_DATE}}` in `project-plan.md` and set both the plan's
     Status and the `workstreams.json` `status` to planning (`Planning` and
     `planning`), then go on to Phase 3. With Outcome `Spec`, leave out the Phase 5
     question and, once confirmed, stop as the Phase 2 gate section says.
- **Full path**, when the goal or criteria are unclear or a design choice is
  open. Run Phases 0 to 2 as written, starting with [phase-0.md](phase-0.md). An issue field can answer a Phase 0
  coverage item, with its key as the source; ask only about what is left. The
  design covers the whole epic.

If short-path planning turns up an open design choice, say so and switch to the
full path: clear the short-path review verdict in the `design.md` header, so a
resumed session does not take it for a short-path plan.

**3. Map issues to workstreams.** In `project-plan.md`, under `## Jira issues`,
record the canonical URL and a table of key, workstream, specialist,
dependencies, acceptance checks, local evidence and observed Jira status.
Include done, blocked and externally owned issues so coverage is visible. Issues
can share a workstream if each one's checks stay individually verifiable. Each
workstream owns its deliverables alone. Copy the issue references and checks
into each `project-specs.md` and lead brief. List proposed missing tickets in
the plan for backlog refinement. On either path, the Phase 2 gate summary also
shows this table, the blocked or unresolved issues and any proposed tickets.

**4. Run and reconcile.** Before starting a workstream, refresh its issues,
owners and blockers.

- A verified handoff can satisfy a local dependency while Jira is still open.
  When a dependency needs an external approval, deployment or Jira transition,
  wait for that observed event. An inaccessible external prerequisite stays
  blocked.
- If one issue in a workstream is blocked, changed, removed or taken by another
  owner, hold the entire workstream. To run its other issues separately, split
  its brief, ownership, dependencies and checks first. Keep independent
  workstreams going. Coordinate with existing assignees before taking over
  in-flight work.
- A change to which tickets are in scope, or to a ticket's scope, dependencies
  or ownership in Jira, needs the user's yes, because other people work from
  those tickets. Syn asks in chat, names the issue keys and the change, ends its
  turn, and applies it only after a clear yes. No gate call. Leads on unaffected
  workstreams keep running meanwhile. Other changes follow the plan drift rules
  in Phase 4.
- Update the issue table when each workstream is approved. Keep local status
  separate from observed Jira status. Leads return evidence per assigned key;
  Syn owns Jira communication.

**5. Resume.** See [resume.md](resume.md).

**6. Close.** In Phase 5, check every included issue's acceptance criteria and,
for an epic, its overall outcome. A finished lead alone does not satisfy an
issue. Report verified, externally completed, blocked and outstanding work by
key. If `jira_context` reports writeback enabled, offer a progress comment in
the Phase 6 gate and post it with `tasks.update` once that gate is confirmed. When writeback is enabled, also propose follow-up tickets from `## Follow-ups` in the same gate (title, one-line description, link to the parent issue) and create them only after it is confirmed; when it is not, list them in the report as a ready-to-paste ticket list and create nothing.
{{protocol external_writes}}

On the short path, skip the Phase 6 gate when there is no write-back
candidate, no Jira comment, no follow-up ticket and no branch push to approve: give the report and finish. Any delivery plan row (single or stacked) is a PR to open, so its branch push needs the gate; skip it only when the user asked to keep the work local.
