## Phase 6 — Verification & Summary

### Step 6a: Verify High-severity fixes

For every **Applied** or **Applied with caveat** fix with High severity,
re-consult its originating reviewer(s) once, in parallel. This is an ordinary
consult on the reviewer's `service` entry, not a review lead: the re-check reads
the diff and runs no verifier. Send one consult per reviewer, for example `{{consult backend-engineer entry=service task="Panel re-check for <dirname>"}}`, with the original finding and the diff:
*"SERVICE MODE — PANEL REVIEW. Verify that these fixes resolve your findings
without introducing new issues in the changed lines. Answer with a verdict and,
per fix ID, Resolved / Not resolved / New issue (with location)."* This verification consult is not a resubmit under the
reviewer verdict protocol: it reviews new changes, not the original work.
Record each answer in `fix-log.md` under `## Verification`. Do not dispatch further fixes
here: a Not resolved or New issue result is reported to the user at the gate
below as a candidate for a follow-up panel.

### Step 6a-2: Rerun repro commands

Only if the Phase 4 fix-stage approval was given. For each fixed item that carries a
CONFIRMED finding, rerun that finding's repro command under
{{protocol review_execution}}, with the same timeout and no `cd`. Record the command,
the real exit code and the output excerpt in `fix-log.md` under `## Repro reruns`. A
repro must now exit 0. One that still fails is **Not resolved** and goes to the user
at the gate. Without the approval, write `not run (code execution not approved)`.

### Step 6b: Summary

Append a `## Phase 6 — Summary` section to `panel-report.md`:

```markdown
## Phase 6 — Summary

- **Reviewers convened:** <comma-separated list>
- **Reviewer verdicts:** <reviewer: verdict, ...>
- **Total findings:** N (fixes N, caveats N)
- **Triage:** N fix-type findings: B in the plan (Blocking or promoted), U follow-ups not promoted (listed in the Follow-ups section, not fixed; leave out those on a Researcher's report), R on a Researcher's report (Blocking or not; passed to the Researcher, not fixed)
- **Findings by severity:** High <n>, Medium <n>, Low <n>
- **Fixes applied:** N of M approved
- **Fixes by specialist:**
  - analytics-engineer: <n>
  - backend-engineer: <n>
  - ...
- **Refused fixes (specialist disagreement):** <n> — see `fix-log.md`
- **Failed fixes:** <n> — see `fix-log.md`
- **Skipped fixes (user excluded or dependent on a skipped fix):** <n>
- **Verification:** <n> resolved, <n> not resolved, <n> new issues
- **Repro reruns:** <n> passed, <n> failed, <n> not run
- **Coverage gaps:** <n files, or "None">
```

If the target directory contains a `project-specs.md`, append a one-line
back-reference there (the only write Syn makes inside the target):

```markdown

## Panel Review (<date>)

A multi-specialist panel review was conducted. See <output_dir>/panel-report.md
for findings and <output_dir>/fix-log.md for the applied fixes.
```

Do **not** create a `project-specs.md` in directories that don't already have one.

Gate readback (pass this as the `summary`): the summary stats, any unresolved
verification results, and pointers to `panel-report.md`, `sequencing-plan.md`
and `fix-log.md`. Ask whether the panel is complete or whether to start a
follow-up panel on the unresolved items.

{{gate kind=final phase=6 id=syn-panel-review-phase-6}}
