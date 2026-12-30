## Phase 5 — Sequenced Fix Execution

If the user said "n" / stop, jump to Phase 6 with `Fixes applied: 0`.

If the user said "y" / execute (or listed specific fix IDs), proceed group by
group. Initialize `<output_dir>/fix-log.md`:

```markdown
# Fix Log: <dirname>

- **Target directory:** <target_dir>
- **Date:** <date>
- **Approved scope:** <all | specific IDs: F1, F4, F7>

---
```

### For each execution group (in order)

Announce: *"Executing Group N — M fixes in parallel."*

Owning specialists apply fixes as fan-out workers. Lens-only reviewers never
own a slice. For each owning specialist with fix items in the group, start one
fan-out whose slices are that specialist's fix items in the group (slice id =
the fix item id in lowercase with `+` replaced by `-`, e.g. `F2+F3` → `f2-f3`;
paths = every file the fix item edits; acceptance = the item's acceptance
check). Slice paths are project-root-relative: fan-out leases reject absolute
paths and paths containing `..` (see Phase 0). Shown for `data-scientist`,
owner of F7 in the sequencing-plan example:

{{fanout data-scientist slices=f7}}

Start every owner's fan-out for the group first, then launch **all** workers of
the group in a single message, giving each its card plus the fix brief below.
When they return, collect each lease with its own results.

Fill each brief from the findings table in `<output_dir>/panel-report.md` and the item's
entry in `sequencing-plan.md`. Verbatim reviewer text comes from `<output_dir>/findings/`,
and the fix-stage code execution line from the Phase 4 section of `panel-report.md`. For a
retry, the revised fix the user agreed to is the suggested fix, also in place of a verbatim
recommendation; record it in `sequencing-plan.md` first.
A merged item (`F2+F3`) carries the issue and fix of every finding in it.

Fix brief for each worker (fill the angle-bracket fields):

```
PANEL REVIEW FIX. The user has approved the following fix in <target_dir>.

**Fix ID(s):** <ID or merged IDs>
**File(s):** <paths — your owned paths>
**Issue:** <coalesced issue description>
**Suggested fix:** <fix description>
**Originating reviewer(s):** <reviewer ids>
**Acceptance check:** <command or check, or the repro command for a CONFIRMED finding>
**Code execution (fix stage):** <approved — allowed commands: <list> | not approved>

Apply only this fix (file-editing tool, or the notebook editing tool for
.ipynb). Do not exceed its scope.

Run the acceptance check only if the fix-stage line approves it, under
{{protocol review_execution}}; otherwise report acceptance as not run. A repro
acceptance check must fail before the fix and pass after it. Return verdict JSON with: APPROVED = fix applied
and acceptance passed; NEEDS REVISION = fix applied with a deviation or
caveat (describe it in summary); BLOCKED = not applied (technical
disagreement, a file outside your owned paths, or acceptance failing), with
the reason in summary. Put the before/after of each changed hunk and the
acceptance output in findings.
```

For a finding raised by a lens-only reviewer, replace its Issue and Suggested fix
lines with the reviewer's finding and recommendation **verbatim**, introduced as
"The Statistician (statistical review shard) flagged a methodological issue",
"The Statistician (statistical review shard) found this claim is not supported;
the supported wording is: …" or "The Academic (safety, ethics and efficacy
shard) raised this concern", and add: *"You are the domain owner of this
artifact. If you disagree with the recommendation on technical grounds, do not
apply it: return BLOCKED with your reasoning — Syn will resurface it to the
user."*

Map each worker's verdict JSON to a fix-log status:
- `APPROVED` → **Applied** (acceptance passed).
- `NEEDS REVISION` → **Applied with caveat** (the deviation goes in the log).
- `BLOCKED` → **Refused** (specialist disagreement) or **Failed** (acceptance
  failing, out-of-scope file); the summary says which.

### After group N completes

Append per-fix outcomes to `<output_dir>/fix-log.md`:

```markdown
## Group N

### F<ID> — <one-line summary>
- **Specialist:** <name>
- **File(s):** <paths>
- **Status:** Applied | Applied with caveat | Refused (specialist disagreement) | Failed (reason) | Skipped (reason)
- **Acceptance:** <command> — <result>
- **Diff summary:** <before/after one-liner>
```

**Wait for every worker in the group to return and every lease to be collected
before dispatching the next group.** This is the core invariant — no group N+1
dispatch until group N is complete.

If any fix in the group is **Refused** or **Failed**, stop after the group,
show the specialist's reasoning, and list the later fixes that depend on it.
Ask the user in chat: retry with a revised fix, skip it (and its dependents, or
keep them), or stop. This can happen in more than one group, so do not use a
gate here: a confirmed gate id is not asked again in the same session. Wait for
the user's reply; do not dispatch the next group, or anything else, until they
answer.

Apply the user's choice, update `sequencing-plan.md` if the dependents changed,
then continue with the next group. A retried fix gets one retry; if the retry
is also Refused or Failed, log it, show it to the user and ask again: skip it
(and its dependents, or keep them) or stop.

When the last group is done or the user stops, read [phase-6.md](phase-6.md) and start Phase 6.
