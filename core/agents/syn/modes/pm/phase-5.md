## Phase 5 — Integration Review

If the only workstreams left are blocked on something outside this session (an
external issue, approval or deployment, an unanswered question, or a prerequisite
nobody can reach) or depend on one that is, mark them `blocked` in `workstreams.json`, run steps 1 to
4 below on the approved ones (a success criterion that needs the blocked work is
reported as outstanding), and give the user the report with the blocked work listed by name and what
each waits for. Then end your turn with the project still `executing`, so it can
be resumed. After a resume, review the newly finished workstreams and their seams
with the rest, not everything again. Phase 6 waits until the blocked work is
done or the user drops it: log dropped work in `## Plan changes`, mark a question in `design.md` §11 that only it needed as dropped, remove it from
`workstreams.json`, and treat the remaining workstreams as all of them. Ask the
user in the same message about each workstream that depends on it: drop it too, or
change its inputs so it can start.

After all workstreams are approved, set the `project-plan.md` Status to
`Integration Review` and the `workstreams.json` `status` to `integration_review`:

1. Review all workstream artifacts together as a whole
2. Cross-workstream integration checks:
   - Do not re-run contract checks that passed at handoff, unless the producer's or consumer's artifacts changed afterwards; run those again.
   - **Scope-creep check.** Every changed file or component must trace to a `design.md` §3 success criterion, an in-scope item in §4, a contract, a Must fix now finding, or a file the Delivery plan assigns (project records, lockfiles, shared config). Flag anything that does not trace as OVERBUILT. List the OVERBUILT items to the user in chat with the proposed revert and ask once; for each one they agree to, move it to `## Follow-ups` and revert it (re-task the owning workstream, or a fix card for a small one, as item 6 of [phase-4.md](phase-4.md) says; the revision cap applies). Items the user keeps stay, noted in the report. This extends the YAGNI check of the design review from the design to the delivered change.
   - Measure every `design.md` §3 success criterion end to end, as its Measure column says, after any revert. Record each result.
3. Spawn targeted review agents. Unless the user already answered at the plan gate, ask once in chat before spawning: "Run verified review for the integration review? Reviewers may run only the commands you name, for this review (default no)." Name the commands and the agent count (one review lead per reviewer, two for the Statistician when two independent reviews are due, up to 4 verifiers per reviewer).
   Leads ran no reviewers, so this is the one review pass: put every doubt a lead named in its report, and every point a small workstream (no lead) noted in its `project-specs.md`, into the matching reviewer's brief, and add that reviewer if the list below would skip it.
   Reviewers, on either path:
   - **Backend Engineer** for `.py` code quality (if Python scripts exist)
   - **Front-end Engineer** for front-end code quality, accessibility and UX workflow (if TypeScript/JavaScript, framework components or styles exist)
   - **Data Scientist** or **ML Engineer** for `.ipynb` notebook code review (if notebooks exist), using the notebook-reviewer table in `protocols/code_review.md` Step 2
   - **Analytics Engineer** for SQL queries and models: joins, grain, source layer (if `.sql` files exist that an Analytics Engineer workstream did not build)
   - **Statistician** for methodology rigor (if statistical/ML work exists) and claims on stats or metrics across workstreams (if any workstream reports results, lifts, comparisons or eval scores), in one review, or two independent ones when `protocols/stats_review_routing.md` Step 2 calls for them: passing the method, the claims verbatim and the artifact paths. A BLOCKED verdict, on the method or a claim, is a Major issue; NEEDS REVISION is Minor
   - **Data Modeller** for data model coherence (if multiple data layers touch the same entities), and for joins and grain in the SQL an Analytics Engineer workstream built (always, if there is any)

   - **Approved:** follow `{{protocol review_panel}}` with run ID `pm-<project_name>-integration-<YYYY-MM-DD>` (sanitized as the protocol says; add `-2`, `-3` and so on for a later review on the same day, because a run ID cannot be reused). Snapshot the project (`paths=["."]`) before dispatch and check it after the leads return. Launch each reviewer above as a review lead, in one message, for example `{{review_lead backend-engineer task="Integration review for <project_name>"}}`. Each brief carries the run ID, `**Code execution:** approved — allowed commands: ...` and "Where your agent has a service-mode file with a checklist for these files, apply that checklist too."
   - **Not approved:** consult each reviewer above on its `service` entry, as before, with no run ID or verification.
   If a deliverable cites outside sources, or rests on an outside fact nobody checked, also consult the Researcher per {{protocol source_evidence}} (`check` entry, never as a review lead). Skip it otherwise.
4. If issues found, triage them per {{protocol finding_triage}} first. Follow-ups go to `## Follow-ups` and are not fixed here. For the Must fix now items:
   - Minor: spawn fix agents or re-task the owning specialist, as item 6 of [phase-4.md](phase-4.md) says (revision cap applies)
   - Major: escalate to user with Syn's assessment and recommended fix

For Jira work, also do the checks in item 6 (Close) of [jira.md](jira.md). When the
review is settled and no blocked work is left, read [phase-6.md](phase-6.md) and start Phase 6.
