## Phase 4 — Sequencing Plan

Build a fix-dependency DAG over the Blocking fix-type findings (not caveats, not
Follow-ups the user has not moved into the plan, not contradictions awaiting a decision, not findings on a Researcher's
`research-report.*`) and group them into execution groups. If nothing is left to fix, write the plan with 0 fixes. At
the gate, still ask the other questions; if the plan stays empty, ask to close instead of asking to apply fixes, then go
to Phase 6.

### Merge first

Fixes with the **same owning specialist on the same file** merge into one fix
item (keep all their IDs, e.g. `F2+F3`), so one worker applies them together
instead of serializing. Merged items keep the highest severity.

### Algorithm

For each pair of fix items `(A, B)`:

1. **Contract dependency** — if A changes an interface (function signature,
   schema column, prompt template, mart column, config key, API endpoint) that
   B's file imports or references, A runs before B. Detect by string-searching
   the changed symbol across all flagged files *and* the rest of the target
   directory. When in doubt, serialize.
2. **File-level conflict** — A and B touch the same file (different owners,
   after merging) → serialize. Orient the edge so it agrees with any contract
   edges; otherwise lower fix ID first (user can reorder).
3. **Cell-level conflict** (for `.ipynb`) — same notebook is already a file
   conflict; note the cell numbers in the reason.
4. **Independent** — no shared file, no shared symbol → can parallelize.

If the edges form a cycle, merge the fixes in the cycle into one item owned by
the specialist with the highest-severity fix, and note it.

### Build execution groups

- **Group 1**: all fix items with no incoming dependencies.
- **Group N+1**: all fix items whose dependencies are entirely within Groups 1..N.
- Continue until all fix items are placed.

### Acceptance per fix item

Give every fix item an acceptance check the worker can run, e.g. "file parses
(`python -m py_compile train.py`)", "`dbt compile -s cohort` succeeds",
"notebook JSON loads and cell 12 runs the Shapiro test before the t-test",
"`pytest tests/test_serve.py` passes". Prefer an existing test command when the
target has one.

**Confirmed findings.** A fix item that carries a CONFIRMED finding uses that
finding's repro command as its acceptance check (`{{protocol review_panel}}`
section 5). The repro is the test under `.shards/review/<run_id>/<slice_id>/`. It
fails now, so it must pass after the fix. Items without a CONFIRMED finding keep
their own check. A PLAUSIBLE finding has no repro, so its item keeps its check.

### Write the plan

Write `<output_dir>/sequencing-plan.md` from {{template panel-sequencing-plan}},
structured as:

```markdown
# Sequencing Plan: <dirname>

- **Target directory:** <target_dir>
- **Date:** <date>
- **Total fixes:** N (in M fix items)
- **Total groups:** G

---

## Execution Groups

### Group 1 (parallel)
- **F1** (ml-engineer) — `train.py:42-58` — extract feature builder — accept: `pytest tests/test_train.py`
- **F4** (analytics-engineer) — `revenue.sql` — null handling — accept: `dbt compile -s revenue`
- **F7** (statistician → data-scientist) — `eda.ipynb` cell 12 — add normality check before t-test — accept: cell 12 runs

### Group 2 (blocks on Group 1)
- **F2+F3** (analytics-engineer) — `cohort.sql` — refund attribution + cohort filter
  - Reason: contract with **F1** (`refund_amount`)
- **F5** (backend-engineer) — `train.py:60-80` — Pydantic tightening
  - Reason: same file as **F1** (in Group 1)

---

## Dependency rationale

- F5 → blocks on F1 (file conflict, `train.py`)
- F2+F3 → blocks on F1 (contract dependency, `refund_amount` used in `cohort.sql:14`)

## Unowned findings
<list, or "None">

## Contradictions awaiting a decision
<list, or "None">
```

Append a `## Phase 4 — Sequencing Plan` section to `panel-report.md` with the
group counts and a pointer to `sequencing-plan.md`.

Gate readback (pass this as the `summary`): read the coalesced findings and the
sequencing plan back to the user. Then:
- if the target is outside the project root, say that fixes cannot be applied from this session (go to
  Phase 6 with `Fixes applied: 0`, or restart from a root that contains the target), and do not ask the
  two fix questions below;
- list `unowned` findings in the plan (Blocking or promoted) and ask the user to assign a specialist or skip them.
  Findings on a Researcher's `research-report.*` are never assigned or promoted: list them under Unowned findings, and
  suggest `shards:researcher` (`[WR]`) with the report's path and these findings;
- list any `snapshot` rows and ask whether to rerun the review on the current tree;
- list contradictions and ask which recommendation to keep;
- list the Follow-ups (ID, severity, one line each) and ask which, if any, to
  promote into the plan (default none);
- list open questions only the user can answer;
- ask: "Apply fixes in this order? (y to execute, n to stop, or list specific
  fix IDs to apply only those)";
- ask, default no: "May the fix stage run the repro and acceptance commands listed
  in the sequencing plan? (Code execution for the fix stage is a separate approval.)"
  Without a yes, fix workers do not run code: their acceptance is recorded as
  `not run (code execution not approved)`, and Phase 6 does not rerun the repros.

{{gate kind=phase phase=4 id=syn-panel-review-phase-4 requires_human=true}}

If the user's answer assigns owners, resolves contradictions, promotes Follow-ups or
changes the approved set, update (ask the user for an owner for any promoted Follow-up that is `unowned`) the findings table and `sequencing-plan.md` (recompute the
groups) before Phase 5, and tell the user what changed.

Record the fix-stage code execution answer in the Phase 4 section of `panel-report.md` as
`**Code execution (fix stage):** approved — allowed commands: <list>` or `not approved`.

Then read [phase-5.md](phase-5.md) and start Phase 5. If the user said stop, the plan
is empty or the target is outside the project root, read [phase-6.md](phase-6.md) instead.
