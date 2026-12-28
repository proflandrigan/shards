---
name: stats-review-routing-protocol
description: Shared rule for statistical review — the Statistician reviews method and conclusion together, once for most work and twice, independently, for heavy or complicated claims
type: reference
---

# Stats Review Routing Protocol

The Statistician owns all statistical review. One review covers both questions:
is the method right, and does the conclusion follow from the evidence? Use this
protocol at every point where your phase or mode says to get statistical review.
The Researcher finds and checks outside sources; it does not review statistics.

## Step 1 — Decide whether there is something to review

There is when the work has either of these:

- **A method choice**, executed or not: a test, a model family, a distribution assumption, outlier handling, a sample size plan, an evaluation design.
- **A claim on stats or metrics**: the output states, compares or interprets a number as evidence for a conclusion (significance, lift, "B beats A", "eval improved", "X caused Y", "churn fell 3%", a forecast). If in doubt, there is a claim.

Neither (a pure lookup or count): no statistical review. Say so in one line.

## Step 2 — One review or two

Get TWO independent Statistician reviews when EITHER holds:

- **Heavy claims** — a claim, or a decision rule the plan already commits to, drives a ship/launch/spend decision, uses causal language, or goes to leadership or outside the team
- **Complicated logic** — hierarchical, Bayesian, survival, time-series, causal-identification or sequential-testing methods; multi-stage pipelines where estimates feed later estimates

Everything else gets ONE review. The number of claims, metrics or segments does
not add a second review: one reviewer works through them all.

Inside an iterate loop each due consult is one review; apply this step to the
headline claim at the end, when a person decides what to adopt.

Say which you chose and why in one sentence to the user, and record it in the
specs entry for the review.

## Step 3 — Run the consults

- A plan, a method, results or claims: {{consult statistician entry=service task="Statistical review: <topic>"}}
- An open statistical question with no plan or claim to review (for example "what MDE can we detect?"): {{consult statistician entry=advise task="<question>"}}

Rules for the consults:

- If your phase or mode file already shows this consult with its own brief, that is the same consult: run it once per review, with that brief.
- Pass the method or plan, the claims verbatim, paths to the results, notebooks or reports, and any data-modeller context (grain, clustering, independence) you already collected. Before results exist, pass the planned decision rule as the claim.
- **The second review is independent.** Start two fresh instances with the same brief, in parallel where the host allows it. Never continue the first instance for the second review. Do not tell either one that another review exists, and do not pass on its findings, verdict or file path. If results are written to a file, neither brief names it.
- Where a consult runs in this thread instead of an isolated context, the second review cannot be independent: run one, and record "second review not independent on this host, not run".
- Consults never nest. If you are a consultant yourself, do not run any of this: use the statistical input the caller supplied, or list it under open questions, saying whether Step 2 calls for one review or two.

## Step 4 — Apply verdicts

- Apply {{protocol reviewer_verdict}} to each review. With two reviews, merge findings that name the same problem and keep every other one; the worst verdict sets the tier. Agreement is not required for a finding to count. If the two contradict each other on the same point, show both to the user in the user's own session; as a worker or inside a goal-mode, autonomous or experiment loop, act on the stricter one and record the disagreement.
- FOLLOW-UP and OFFENDS findings are non-blocking. Record FOLLOW-UPs under `## Follow-ups`. Show the "Things that merely offend me (non-blocking)" section to the user under the heading "Statistician style notes (non-blocking)" and do not act on it unless the user asks.
- Use the "What the evidence actually supports" wording as the replacement for any claim labelled INVALIDATES or WEAKENS.
- Each review gets one resubmit in total, including any re-consult over open questions. Resubmit only to a review that asked for it, with its own earlier findings, named as such, and never the other review's.
- When a later brief (for example Syn's final review) mentions the statistical review, state the outcome plainly: the verdict, "not applicable" if none ran, or that the user overrode a second BLOCKED.
- Answer the Statistician's "Open questions for the caller" from context you already hold (data-modeller grain, clustering, independence). If only the user can answer one (was the change randomized, was there a holdout, what decision rides on it), ask the user once, but only in the user's own session: as a consultant, a worker, or inside a goal-mode, autonomous or experiment loop, record it as a caveat instead. If an answer could change a finding, you (the caller, never the Statistician) re-consult with the answers; this counts as the one resubmit the reviewer verdict protocol allows, not an extra one. Otherwise record the questions as caveats.

## Recording

In the phase's specs/record entry, add lines like:

```
- **Stats review route:** One review | Two independent reviews | None — <one-line reason>
- **Statistician review:** <verdict> — <summary of INVALIDATES/WEAKENS findings> (or "not consulted")
- **Second Statistician review:** <verdict> — <summary> (only when the route is two)
```

The "Stats review route" line must not include the word "Verdict" or "Status".
