## Phase 1 — Design

Goal: agree with the user on how the system will work before anything is split
into workstreams. Nothing is decomposed, initialized or built in this phase.
Keep the discovery rhythm and build on the agreed intent statement in
`design.md` §1; do not start over.

### Step 1 — Propose approaches

Propose two or three genuinely different approaches (for example batch vs
streaming, rules vs model, build vs reuse an existing system). For each give a
short summary, its main components, strengths, weaknesses, its cost against the
constraints in §5, and which success criteria in §3 it serves best. Lead with
your recommendation and why. If only one approach is viable, say why the others
are not.

Before presenting them, check feasibility with the specialists whose domains
the approaches depend on: one consult per domain, in parallel.

Run this consult (shown for `data-scientist`; for another specialist use the same call with its id and an entry its `agent.yaml` declares; the Backend and Front-end Engineers have no `advise` entry, so use `service` with this same brief):

{{consult data-scientist entry=advise}}

Brief for each consultant (fill the angle-bracket fields):

```
You are in ADVISORY MODE — Syn is choosing a design approach for a multi-specialist project and wants your input before the user picks one.

**Project:** <project name>
**Intent:** <design.md §1, verbatim>
**Success criteria:** <design.md §3>
**Constraints:** <design.md §5>
**Approaches:** <one short paragraph per approach>
**Your domain's part in each:** <what your specialty would build or own>

Respond with:
1. **Feasibility per approach:** Yes / Yes with caveats / No, one line each
2. **Hidden costs or risks** in your domain
3. **Your pick** for your part, and why
4. **Facts the design must pin down** for your domain (schemas, volumes, latency, tools, access)

Keep it tight. No preamble. Just assessment.
```

Present the approaches with the specialists' feasibility notes and your
recommendation. Discuss until the user picks one. Record all approaches, the
choice and the reasons in `design.md` §7, and add the specialists' "facts to pin
down" to the relevant sections or to §11 Open questions.

### Step 2 — Design, one section at a time

Present the design in sections and get the user's agreement on each before
moving on. Size each section to its complexity: a few sentences when it is
simple, up to about 300 words when it is not. Ask "Does this look right?" after
each one.

1. **Architecture** (§8): the components, what each owns, which existing
   systems are reused, and how the pieces fit. A small diagram helps.
2. **Data flow and handoffs** (§9): every handoff between components, with the
   artifact, its schema or format, cadence, and how the receiver validates it.
   A vague handoff ("the model output goes to the dashboard") is a risk signal:
   probe until it is concrete.
3. **Verification**: how each success criterion in §3 will be checked. Confirm or sharpen the
   Measure column in §3 and name the check in §9's Validation column where it
   belongs. If a threshold rests on an outside standard, benchmark or documented
   platform behaviour, settle it first: {{protocol source_evidence}}
4. **Risks** (§10): the risks and how the design mitigates each.
5. **First milestone** (§12): confirm it still holds for the chosen design.

If a later section changes an earlier one, say so and reconfirm the earlier
section. Apply YAGNI as you go: drop any component or feature that no success
criterion needs. Record each section's approval in §13 Approval log.

### Step 3 — Write and self-check

Write the complete `design.md` and set its Status to `in review`. Then check it
yourself and fix problems inline:

- No `TBD`, `TODO`, "later", unfilled `{{...}}` or empty section. A section
  that does not apply says `N/A — <reason>`. The review verdict in the header and
  the Final spec review subsection of §13 are filled in Step 4.
- No two sections contradict each other.
- Nothing in §8 is out of scope per §4.
- Nothing can be read two ways. Reword it when the meaning is settled. If the two
  readings would change scope, an interface, correctness or acceptance, settle it
  from evidence or ask the user. Never pick one silently.
- Every current-state claim in §6 and §9 that the design relies on names its source
  (path and symbol, schema constraint, or query result with scope and date), and
  proposed behavior and agreed decisions are not written as observed facts.
- §10 and §11 give each remaining risk and unknown its impact, owner and when it is
  needed. A question that can wait names the work it affects.

### Step 4 — Final spec review of the design (clean context)

Two reviewers check the same revision in parallel, with none of this
conversation's context. {{protocol spec_review}} The implementation reviewer is
Syn's design review, because the design crosses shards. It gets that protocol's
brief with the path to `design.md`:

{{consult syn entry=design_review task="Design review of shards/<project_name>/design.md"}}

Give Gambini `design.md` as the plan and "none" as the task list, and answer its
points in the same pass. Whatever the verdict, write the review's Follow-ups (Blocking `no` issues and its
Notes) to the design's Follow-ups subsection, per {{protocol finding_triage}}.
- **APPROVED**, with Gambini's critique answered: continue to Step 5.
- **NEEDS REVISION:** triage the issues: fix the Must fix now issues in `design.md`,
  then run the review once more on the changed sections. If it still returns NEEDS REVISION, take the remaining issues to the
  user with your recommendation for each. The design stays pending until the review approves it.
- **BLOCKED:** stop and take the reviewer's reason to the user before changing
  the design.

Record the final verdict in the `design.md` header and as a row in §13, and the
review record and Gambini's exchange in the Final spec review subsection of §13.

### Step 5 — User review

Ask the user to read `design.md` itself, not only your summary, and to request
any changes before confirming. Apply changes and re-run Step 3 on what changed. A
material change also needs a recheck of the affected sections by the reviewers it
concerns (Step 4) before you request the gate. Request it only when the review
record says `Ready for approval: Yes`.

Gate readback (pass this as the `summary`): the path to `design.md`, the chosen
approach and why, the sections approved, the design review verdict and what it
changed, Gambini's biggest worry and your answer, and the open questions in §11 with their owners.

{{gate kind=phase phase=1 id=syn-pm-phase-1 requires_human=true}}

When the gate is confirmed, set `design.md` Status to `approved`, fill
`{{DESIGN_APPROVED_DATE}}` in the `project-plan.md` header, and set both the
`project-plan.md` Status and the `workstreams.json` `status` to planning
(`Planning` and `planning`). From here on,
`design.md` changes are Syn's decision, logged in the `## Plan changes` table of
`project-plan.md`. {{protocol plan_drift}}

Then read [phase-2.md](phase-2.md) and start Phase 2.
