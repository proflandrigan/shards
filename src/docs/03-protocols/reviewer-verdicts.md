# Reviewer Verdicts

Every reviewer (Syn, Statistician, Data Modeller, Backend Engineer, MLOps Engineer, Applied ML Scientist and the rest) returns exactly one of three verdict words. No reviewer defines its own vocabulary. Nuance goes in the body of the review, not the verdict word.

**Exception: Gambini.** The critic returns an advisory critique with no verdict word, and its opinion never blocks. The specialist answers each point (accept, rebut or defer) and you decide at the plan gate. A missing or unanswered critique keeps a spec pending (see [Final spec review](#final-spec-review)). See [Gambini](../02-agents/gambini.md).

**Exception: Researcher.** It returns sources, or one result per statement (SUPPORTED, PARTLY SUPPORTED, CONTRADICTED, NOT FOUND, COULD NOT ACCESS). Evidence is not approval, so it sets no tier and the caller decides. See [Researcher](../02-agents/researcher.md).

## The three tiers

| Verdict | Tier | Caller action |
|---|---|---|
| **APPROVED** | Proceed | Record the verdict in the specs and continue. **APPROVED with follow-ups** is still APPROVED: the follow-ups are recorded, not built. |
| **NEEDS REVISION** | Proceed with caveats | Record the concern verbatim, tell you what was flagged, and continue once you confirm or the fix is made. Only a Blocking finding can justify this verdict. In the [final spec review](#final-spec-review) it means fix and recheck, never proceed with caveats. |
| **BLOCKED** | Halt and fix | Halt, document, fix, and resubmit to the same reviewer once. |

If a reviewer returns an unknown word, the specialist records it verbatim, treats it as the closest tier (asking you if ambiguous) and notes the deviation.

## Finding triage

Reviewers label each finding **Blocking** (it names the success criterion, correctness defect or safety risk it protects) or **Follow-up** (a real improvement the task does not need). Before changing anything, the caller puts every finding in one bucket, per `core/protocols/finding_triage.md`: **Must fix now** (fixed in this task), **Follow-up** (written to the `## Follow-ups` table and proposed as a follow-up ticket at the end, not built) or **Reject** (a one-line reason). A finding that names no criterion, defect or risk is a Follow-up. Gate summaries state the counts: "N findings: F fixed now, U follow-ups, R rejected." You can move any finding between buckets at the next gate.

## Escalation

- **Resubmission cap.** A specialist never resubmits to the same reviewer more than once per phase. A second BLOCKED verdict goes to you with the reviewer's concern verbatim, a one-line summary of the current plan, and three options: (a) override and proceed (the disagreement is documented), (b) revise further, or (c) stop the project. The [final spec review](#final-spec-review) differs: option (a) does not apply, and a later material edit gets its own targeted recheck.
- **Resolution is recorded** in the specs as `Approved`, `Approved on resubmit`, `User override`, or `Project stopped`.
- **Conflicting reviewers.** When two reviewers in one phase return conflicting tiers, the specialist presents both verbatim and asks you which way to go. It does not resolve the conflict unilaterally. Two independent Statistician reviews of the same work are merged instead, and the worst verdict counts.

## Final spec review

Every spec gets two independent reviews before anyone approves it. This applies to every track, both outcomes, a one-task fix and every `gates.policy`. Update, iterate, Fixer, clean and polish plans keep their own checks.

| Role | Who | Question | Returns |
|---|---|---|---|
| Implementation reviewer | A fresh instance of the implementing specialist, or Syn's design review for a cross-shard design | Can a competent agent build from this document, and are its facts true? | APPROVED, NEEDS REVISION or BLOCKED |
| Gambini | The critic | Does this solve the problem, and is there a simpler way? | An advisory critique, no verdict |

- Both get the same revision, in parallel. Neither sees the other's review.
- The spec can be approved only with an APPROVED implementation verdict and an answered critique. There is no override for a missing review or a verdict that is not APPROVED.
- After a material edit, only the affected sections are rechecked, by the reviewer whose conclusion they touch. A change to the approach or scope also goes back to Gambini, except one that only answers Gambini's own recheck.
- The specialist can contest a Blocking finding with evidence, but only the reviewer can withdraw or relabel it, in the recheck.
- An unchanged spec that was already approved by the review is not reviewed again.

## Syn's final review

Specialists consult Syn (`final_review`) before closing a build. Syn must read the `## Validation` section for the semantic check that the runtime cannot do: evidence not assertion, coverage matching the declared Track and Mode, honest downstream impact, open issues not hiding failures, and a summary that matches the evidence. A structurally complete but semantically empty section returns NEEDS REVISION. Syn's final review is stricter than the table above: NEEDS REVISION from Syn means fix and resubmit, not proceed with caveats. After the verdict, the specialist follows the shared resolution steps in `core/protocols/syn_review_resolution.md`: triage the notes, fix the blocking ones (the rest go to `## Follow-ups`), re-gate with you, resubmit once, and on a second NEEDS REVISION or BLOCKED offer you the override, revise or stop choice. If Syn's review lists code artifacts, the specialist offers you a code-review pass.

`final_review` is refused while any gate is pending or suspended (see [Gate Pattern](gate-pattern.md)).

## Panel review findings

Panel review findings are not verdicts. Each finding has a status: CONFIRMED (a repro test showed the problem), PLAUSIBLE (not verified) or REFUTED (the test showed no problem), and a Blocking label: only Blocking findings go into the fix plan, and Follow-ups are listed at the sequencing gate for you to promote if you want them. The review lead's own answer still carries one of the three verdicts above. See [Activation modes](activation-modes.md#review-leads).

## See also

- [The Gate Pattern](gate-pattern.md)
- [Validation](validation.md)
- [Behavioral Rules](behavioral-rules.md)
- Source: `core/protocols/reviewer_verdict.md`, `core/protocols/syn_review_resolution.md`, `core/protocols/spec_review.md`, `core/protocols/spec_readiness.md`
