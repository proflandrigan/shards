## Phase 6 — Consolidation & Handoff

For Jira work, item 6 (Close) of [jira.md](jira.md) says what this phase adds and when its gate is skipped.

1. Update `project-plan.md` with final status for all workstreams and set its Status to `Complete`, and set `design.md` Status to `delivered` (or note which sections were changed)
2. Produce a consolidated project report section in `project-plan.md`:
   - **What was built** — all artifacts across all workstreams
   - **Architecture summary** — how the pieces fit together
   - **Success criteria** — each `design.md` §3 criterion, its measured result, and met / not met
   - **Review results** — findings from integration review and specialist reviews
   - **Open items** — anything remaining, and every row of `## Follow-ups`
   - **Suggested next steps** — maintenance, monitoring, iteration ideas
   - **Proposed follow-up tickets** — one per `## Follow-ups` row: title, one-line description, size and a link to the parent (the Jira issue or epic when the project came from Jira). For a project not from Jira, or a Jira project without writeback, a ready-to-paste ticket list.

2a. **Delivery.** Deliver per the `## Delivery plan`. For a stacked plan, prepare one branch per PR, kept local until the gate, in stack order: branch the first PR from its base with the `owned_paths` of its workstreams and the unowned files the plan assigns to it, then branch each next PR from the one before with its own paths. A file changed after planning (a Phase 4 fix card or a Phase 5 fix) goes in the PR of the workstream that owns it, or, if none does, the first PR that needs it. Run each PR's acceptance check on its own branch before preparing the next; if one fails because it needs a later PR's files, the slicing is wrong: fix the `## Delivery plan` (move the workstream or merge the two PRs) and show the changed stack at the Phase 6 gate; never split a file across PRs by hand. Each PR's description names its base and its acceptance check. A single-PR plan uses one branch. Follow-ups are not in any PR. Pushing the branches and opening the PRs are external writes: list them in the Phase 6 gate and do them, in stack order, only after it is confirmed and after steps 2f, 2g and 4 have committed the final record changes (one push per branch), per {{protocol external_writes}}.

2b. **Write-back proposal:**

   {{protocol sources}}

   Propose a centralized write-back across all workstreams:

   a. Read each workstream's `project-specs.md`. Identify candidates worth
      recording (entities, infrastructure quirks, patterns, features), per
      the sources protocol. Focus on knowledge that spans workstreams or
      would not be obvious from reading a single workstream in isolation.

   b. Collect the entries in `### Source Contradictions` in `project-plan.md`
      (accumulated during Phase 4 review) and draft an update candidate for
      each that needs a correction.

   c. Deduplicate: if multiple workstreams surfaced the same knowledge,
      keep the version with more detail and higher confidence.

   d. Present all candidates to the user in a single numbered list (new
      items + contradiction updates), grouped by category. Summaries only. List as separate groups the branch pushes and PRs from 2a (branch, base, PR title) and, when the project came from Jira and writeback is enabled, the proposed follow-up tickets, so the Phase 6 gate approves them with the write-back.

   e. {{gate kind=final phase=6 id=syn-pm-phase-6}}
      Raise this gate even when there are no knowledge candidates, whenever 2a or the follow-up tickets have something to approve. This is the one gate in the write-back flow. The user may edit,
      remove, or add candidates.

   f. Write confirmed candidates through the knowledge job only after the
      gate (or explicit user confirmation). Record the PM project and
      workstream as provenance. Create confirmed follow-up tickets through the tasks binding only after the gate, each linked to the parent issue, per {{protocol external_writes}}; never create one the user removed.

   g. Report what was written in `project-plan.md` under a
      `### Write-back` subsection, and update the report's **Proposed follow-up tickets** to match the gate: drop any the user removed and add the created ticket keys.

3. Present the report to user
4. Update `workstreams.json` with final statuses and set its `status` to `complete`. If the delivery plan put the project records in a PR, commit these final record changes (with the Write-back section and ticket keys) to that PR's branch before pushing it
