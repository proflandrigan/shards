## Phase 3 — Coalescence

Once all leads have returned, read all `<output_dir>/findings/*.md` files.

### Step 3a: Coverage and format check

- **Coverage.** Every file in every bucket (Step 1b of
  [phase-1.md](phase-1.md)) must be marked reviewed by each reviewer assigned to that bucket. In the Python bucket, check the Statistician only
  against the scripts under "Claims and statistical files" in the report. For gaps, or for a response that has no
  severities, no locations or no Status, re-launch that reviewer's lead **once** with
  only the missing files or a request to restate its findings in the panel format (launch, brief and format in
  [phase-2.md](phase-2.md)). Count
  this as the reviewer's one resubmit (reviewer verdict protocol). Gaps that
  remain are listed under "Coverage gaps" in the report — never silently dropped.
- **Verdicts.** Record each reviewer's verdict. A word outside APPROVED / NEEDS
  REVISION / BLOCKED is handled per {{protocol reviewer_verdict}}.
- **Snapshot.** If code execution was not approved there is no snapshot: record
  `not run`. Otherwise run `review_snapshot(action="check", run_id)` (section 2 of
  {{protocol review_panel}}). Record `clean`, or the added, modified and deleted paths.
  Each changed path is a High finding in the table: Type `snapshot`, Status CONFIRMED,
  Evidence = the check output, Blocking `yes — review ran against a changing tree`, Owning specialist `unowned`. The review ran against a
  changing tree, so the user decides at Phase 4 whether to rerun it.
- **Delegation.** Keep each lead's `Delegation` line verbatim for the report.

### Step 3b: Normalize

- **Status and Evidence.** Keep each lead's Status (CONFIRMED | PLAUSIBLE | REFUTED)
  and its Evidence, for every reviewer, lens-only included.
- **REFUTED rows** leave the findings table. List them under "Refuted findings" with
  their repro paths. They are still logged.
- **Unverified High.** A High finding that is not CONFIRMED shows as `High (unverified)`
  in the Severity column. Medium and Low keep their severity and status as returned.
- Domain reviewer findings keep their High/Medium/Low severity.
- **Blocking.** Keep each lead's Blocking value. For a row with no Blocking value,
  assign one yourself with the Must fix now test of {{protocol finding_triage}}:
  `yes — <reason>` when the row names a success criterion, correctness defect or
  safety risk, otherwise `no`. Do not re-launch a lead for it.
- Statistician findings map: INVALIDATES → High and Blocking `yes — the claim does
  not follow from the evidence`, WEAKENS → Medium and Blocking `yes — the claim overstates the evidence`; for a
  method finding write `yes — the method does not support the result` instead (the
  Statistician's format has no Blocking column; a claim that ships unreworded is a
  correctness defect). FOLLOW-UP →
  Low and Blocking `no`. OFFENDS
  findings are non-blocking: list them under "Statistician style notes
  (non-blocking)" and keep them out of the findings table unless the user asks.
  For an INVALIDATES or WEAKENS claim, the suggested fix is the Statistician's
  "What the evidence actually supports" wording; for a method finding, its
  recommended fix.
- With two Statistician reviews, merge per Step 4 of
  `protocols/stats_review_routing.md`: the same problem becomes one row marked
  "both Statistician reviews", every other finding is kept, and a contradiction
  is a `contradiction-<n>` pair.
- Academic concerns keep their severity; the suggested fix is the mitigation.
- Open questions from all reviewers are gathered into one "Open questions"
  list for the Phase 4 gate.

### Step 3c: Coalescence rules

1. **Same issue, same location, multiple reviewers** → merge into one row. List
   all reviewers in "Reviewer(s)" and note the agreement. Severity is the
   **highest** any of them gave; agreement raises priority within a group, not
   severity.
2. **Related but distinct issues, same file, multiple reviewers** (e.g.,
   "extract this SQL into a builder" + "rewrite this SQL query") → keep as
   separate rows, tagged with a shared `conflict-group` ID (e.g., `cg-1`) so
   Phase 4 can serialize or merge them.
3. **Contradictory recommendations** (one reviewer's fix undoes or forbids
   another's) → keep both rows, tag them `contradiction-<n>`, and present both
   verbatim to the user at the Phase 4 gate with a one-sentence summary of the
   conflict. Neither is scheduled until the user picks (multi-reviewer
   arbitration, reviewer verdict protocol).
4. **Lens-only findings on the same file as a domain finding** (Statistician,
   Academic) → separate rows. They describe different concerns
   (statistics, people) even on the same lines.
5. **Caveats** (type `caveat`) appear in the table but never in the sequencing
   plan.
6. **Follow-ups.** Triage the merged rows per {{protocol finding_triage}}. A
   merged row is Blocking if any reviewer marked it `yes` with a criterion,
   defect or risk; keep that reason. A `yes` that names none of these is a
   Follow-up: set Blocking to `no` and say why in the row. A fix-type row that is not Blocking is a
   Follow-up: it stays in the table and is listed in the Follow-ups section of
   `panel-report.md`, but it goes into the sequencing plan only if the user
   promotes it at the Phase 4 gate.

### Step 3d: Assign the owning specialist

For each fix-type row:
- The file is a Researcher's `research-report.*` → `unowned`, whoever raised it. If the row also
  names another file, split it first: one row for the report, one for the other file with its own owner.
- One domain reviewer raised it → that reviewer.
- Several domain reviewers → the one whose lens the issue belongs to (Python
  structure → backend-engineer; front-end structure, accessibility or UX →
  frontend-engineer; leakage or features → the ML/DS reviewer; grain →
  analytics-engineer or data-modeller); if unclear, the bucket's primary.
- Only lens-only reviewers raised it → the bucket's primary (for reports, the
  report primary). If the bucket has no primary → `unowned`.
- The owner must be able to edit that file type: never `backend-engineer` for
  `.ipynb`; notebooks go to the notebook primary. Front-end files go to
  `frontend-engineer`, never `backend-engineer`.

### Append the coalesced report

Append a `## Phase 3 — Coalesced Findings` section to `panel-report.md`:

```markdown
## Phase 3 — Coalesced Findings

### Summary

- **Total findings:** N (fixes: N, caveats: N)
- **Blocking / Follow-ups (fix-type rows):** <n> blocking, <n> follow-ups
- **High severity:** N
- **Medium severity:** N
- **Low severity:** N
- **Conflict groups:** N (fixes that touch overlapping locations)
- **Contradictions awaiting a decision:** N
- **Refuted (dropped from the table):** N
- **Snapshot check:** clean | N paths changed (listed under Findings)

### Reviewer verdicts

| Reviewer | Verdict | Findings | Resubmitted |
|---|---|---|---|
| backend-engineer | NEEDS REVISION | 4 | no |

### Findings table

| ID | Severity | Blocking | Type | Status | Evidence | File(s) | Reviewer(s) | Issue | Cross-reviewer agreement | Suggested fix | Owning specialist | Conflict group |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| F1 | High | yes — wrong result | fix | CONFIRMED | `pytest -p no:cacheprovider .shards/review/<run_id>/f1-…/test_repro.py` exit 1; repro `.shards/review/<run_id>/f1-…/test_repro.py` | `train.py:42-58` | backend-engineer, ml-engineer | <issue> | Both flagged this section | <fix> | ml-engineer | — |
| F2 | High (unverified) | yes — broken contract | fix | PLAUSIBLE | code execution not approved | `cohort.sql` | analytics-engineer | <issue> | — | <fix> | analytics-engineer | cg-1 |
| F3 | Low | no | fix | PLAUSIBLE | repro could not run (timeout) | `cohort.sql` | statistician | <statistical issue> | — | <fix recommendation> | analytics-engineer (Statistician does not apply fixes) | cg-1 |

### Follow-ups

<fix-type rows with Blocking `no`, as the Follow-ups table of
{{protocol finding_triage}} (# | Source | Suggestion | Why deferred | Proposed
ticket title | Size), or "None". Not scheduled unless promoted at Phase 4.>

### Refuted findings

| Lead | Issue | Repro command | Exit code | Repro path |
|---|---|---|---|---|
| <reviewer> | <issue> | <command> | <n> | `.shards/review/<run_id>/<slice_id>/…` |

### Review leads and delegation

- backend-engineer: Delegation: <verifiers launched (n), consults (ids), fallback or none>

### Statistical review (Statistician's lens)

<Statistician verdict (one line per review when there were two), the Method section, INVALIDATES/WEAKENS findings with the supported wording, or "Statistician did not participate">

### Statistician style notes (non-blocking)

<OFFENDS findings, or "None">

### Coverage gaps

<files a reviewer could not review, with reason, or "None">

### Open questions

<gathered open questions, or "None">
```

No gate after Phase 3 — read [phase-4.md](phase-4.md) and move directly into Phase 4.
