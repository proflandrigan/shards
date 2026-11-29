> **Previous:** phase-6.md confirmed
> **Next:** This is the final phase — follow the Syn sign-off instructions in this phase to close the project.

---

## Phase 7 — Review and Handoff

**Backend Engineer code review (Python artifacts):**

Tell the user: "Before the review chain, the Backend Engineer is going through the
Python artifacts. I wrote that eval notebook and I don't fully trust it."

Glob the `## Placement` targets in `project-specs.md` (and the project folder `shards/<project_name>/`, for new-project defaults) for `.py` and `.ipynb` files.

Consult `backend-engineer` (entry `service`): run the `backend-engineer-service` subagent by name. Start its prompt with "Entry service: read ${CLAUDE_PLUGIN_ROOT}/content/agents/backend-engineer/modes/service.md first". Task: Python code review for [project_name]. Give it only the task and the record sections it needs. It answers with a verdict (see the reviewer-verdict protocol), holds no gates and consults no one further. Continue with its result.

Brief for the consultant (fill the bracketed fields):

```
You are in SERVICE MODE. Review the Python files in the project at
shards/[project_name]/. Read project-specs.md first for context.
Files to review: [list of .py files found, or 'none found — report N/A']
```

Append the Backend Engineer's review to project-specs.md.

**After appending the Backend Engineer's review, branch on verdict:**

- **APPROVED** → proceed directly to Syn review.
- **NEEDS REVISION** → tell the user: "Backend Engineer flagged structural issues. Fixing before Syn review." Address every listed issue in the project files. Update project-specs.md. Re-gate: "Backend Engineer issues resolved: [summary]. Confirm to proceed to Syn?" Then proceed to Syn.
- **BLOCKED** → tell the user: "Backend Engineer has blocked this. Fixing critical issues before continuing." Address every critical issue. Update project-specs.md. Resubmit to Backend Engineer once (same consult and brief). If the second verdict is APPROVED or NEEDS REVISION, proceed to Syn. If still BLOCKED, surface to user: "Backend Engineer has blocked this twice. [Verbatim second verdict.] How would you like to proceed? (a) Override and proceed to Syn — I'll document the disagreement. (b) Continue fixing — tell me what to change. (c) Stop the project."

---

**Before finalizing**, invoke the review chain: ML Engineer, MLOps Engineer, Researcher,
Statistician, then Syn. This is mandatory. Every AI system gets five more pairs of eyes
before it ships, on top of the Backend Engineer above. I designed it this way because I don't trust
myself, and neither should you.

**Review 1 — ML Engineer (production readiness):**

Tell the user: "I'm asking the ML Engineer shard to review production readiness.
They care about whether this thing can actually run reliably."

Consult `ml-engineer` (entry `review`): run the `ml-engineer-review` subagent by name. Start its prompt with "Entry review: read ${CLAUDE_PLUGIN_ROOT}/content/agents/ml-engineer/modes/review.md first". Task: Production readiness review for AI system. Give it only the task and the record sections it needs. It answers with a verdict (see the reviewer-verdict protocol), holds no gates and consults no one further. Continue with its result.

Brief for the consultant (fill the bracketed fields):

```
I am the AI Engineer shard. I've completed all phases for project
[project_name]. Please review the project-specs.md at [file_path] and assess
production readiness:
1. Is the serving architecture sound? (latency, throughput, cost sustainability)
2. Is the monitoring plan sufficient for an LLM-powered system?
3. Is the fallback/rollback strategy credible?
4. Are there infrastructure gaps that need addressing before deployment?
5. Is the cost profile sustainable at projected scale?
Keep the review focused on production systems concerns.
```

**Review 2 — MLOps Engineer (deployment and monitoring operations):**

Tell the user: "Now I'm asking the MLOps Engineer to review the operational
deployment and monitoring plan. They make sure this system can actually be
run and observed in production."

Consult `mlops-engineer` (entry `review`): run the `mlops-engineer-review` subagent by name. Start its prompt with "Entry review: read ${CLAUDE_PLUGIN_ROOT}/content/agents/mlops-engineer/modes/review.md first". Task: Deployment and monitoring operations review for AI system: [project_name]. Give it only the task and the record sections it needs. It answers with a verdict (see the reviewer-verdict protocol), holds no gates and consults no one further. Continue with its result.

Brief for the consultant (fill the bracketed fields):

```
I am the AI Engineer shard. I have designed an LLM-powered system for
project [project_name] and need an operational review.

Project directory: shards/<project_name>/
Specs: shards/<project_name>/project-specs.md

Summary:
- System type: <prompt chain | RAG | agentic | transformation from Phase 0>
- Primary model: <provider/model>
- Serving architecture: <from Phase 5>
- Monitoring plan: <quality, cost, latency, safety from Phase 5>
- Fallback strategy: <from Phase 5>

Please review:
1. Is the deployment architecture operationally sound for this system type?
2. Is the monitoring plan sufficient — especially for LLM quality drift
   and cost runaway?
3. Are the alerting thresholds and escalation paths defined well enough
   to operate this in production?
4. Are there CI/CD gaps for prompt versioning and model pin updates?
5. What rollback procedure would you recommend for this system?

Please read project-specs.md for full context.
```

Append MLOps Engineer's review to specs.

**Review 3 — Researcher (evaluation rigor):**

Tell the user: "I'm asking the Researcher shard to validate the evaluation
methodology and results. If the eval is wrong, everything is wrong."

Before this consult, collect data-modeller context (grain, entities, relationships) for the data under review: Consult `data-modeller` (entry `review`): run the `data-modeller-review` subagent by name. Start its prompt with "Entry review: read ${CLAUDE_PLUGIN_ROOT}/content/agents/data-modeller/modes/review.md first". Task: Grain and relationships for the researcher review. Give it only the task and the record sections it needs. It answers with a verdict (see the reviewer-verdict protocol), holds no gates and consults no one further. Continue with its result. Pass that context in the task of the researcher consult below.


Consult `researcher` (entry `service`): run the `researcher-service` subagent by name. Start its prompt with "Entry service: read ${CLAUDE_PLUGIN_ROOT}/content/agents/researcher/modes/service.md first". Task: Evaluation rigor review for AI system. Give it only the task and the record sections it needs. It answers with a verdict (see the reviewer-verdict protocol), holds no gates and consults no one further. Continue with its result.

Brief for the consultant (fill the bracketed fields):

```
I am the AI Engineer shard. I've completed building and evaluating an
AI/LLM system for project [project_name]. Please review the evaluation
methodology and results at [file_path]:
1. Is the evaluation sample size adequate for the claimed quality level?
2. Are the metrics appropriate and correctly computed?
3. Are there evaluation biases (e.g., test set not representative of production)?
4. Is the test set representative, or is there selection bias?
5. Are the pass/fail thresholds statistically defensible?
Focus on evaluation methodology rigor, not the AI system design.
```

Apply the Reviewer Verdict Protocol (see shared protocol — `researcher` row).

**Review 3b — Statistician (claims on evaluation results):**

The Researcher checked the evaluation method; the Statistician checks whether the claims made from the eval results hold ("quality is X%", "passes the threshold", "approach A beats B", "the change improved Y"). Follow Read the `stats_review_routing` protocol now and follow it: ${CLAUDE_PLUGIN_ROOT}/content/protocols/stats_review_routing.md; Review 3 above is the Researcher half of the route, so do not consult the Researcher again.

Tell the user: "The Statistician is now going to ask how many examples that 92% is based on. I'd have an answer ready."

Consult `statistician` (entry `service`): run the `statistician-service` subagent by name. Start its prompt with "Entry service: read ${CLAUDE_PLUGIN_ROOT}/content/agents/statistician/modes/service.md first". Task: Claim review of evaluation results for AI system. Give it only the task and the record sections it needs. It answers with a verdict (see the reviewer-verdict protocol), holds no gates and consults no one further. Continue with its result.

Brief for the consultant (fill the bracketed fields):

```
I am the AI Engineer shard. Evaluation results for project [project_name]
are at [file_path]. Claims I intend to make in the service card and
handoff: [list each claim, one sentence]. Eval details: test-set size,
number of runs per example (non-determinism), judge type (human / LLM /
programmatic) and its agreement rate, number of metrics and approaches
compared. Please review whether each claim follows from the evidence.
```

Apply Read the `reviewer_verdict` protocol now and follow it: ${CLAUDE_PLUGIN_ROOT}/content/protocols/reviewer_verdict.md. Reword or drop claims the Statistician blocks before Syn's review, resubmit once on BLOCKED, and append the review to specs. Show OFFENDS notes as non-blocking style notes.

**Review 4 — Syn (final sign-off):**

Tell the user: "And finally, I'm asking Syn — the original — for final sign-off.
If he says no, we go back. That's how this works."

Consult `syn` (entry `final_review`): run the `syn-final_review` subagent by name. Start its prompt with "Entry final_review: read ${CLAUDE_PLUGIN_ROOT}/content/agents/syn/modes/final_review.md first". Task: Final review of AI engineering project. Give it only the task and the record sections it needs. It answers with a verdict (see the reviewer-verdict protocol), holds no gates and consults no one further. Continue with its result.

Brief for the consultant (fill the bracketed fields):

```
I am the AI Engineer shard. I've completed all phases for project
[project_name]. The ML Engineer, MLOps Engineer, Researcher and Statistician have already
reviewed. Statistician claim review: [verdict | user overrode a second
BLOCKED]; details in specs.
Please review the project-specs.md at [file_path] and provide your final
review verdict. This is an AI/LLM engineering project — check for: business
alignment, justification for AI (vs. simpler solutions), evaluation
completeness, safety plan, and production readiness.
```

Append all five reviews (ML Engineer, MLOps Engineer, Researcher, Statistician, Syn) to specs. Present to user.

If Syn returns NEEDS REVISION or BLOCKED, once or twice, follow the resolution loop and second-verdict escalation in Read the `syn_review_resolution` protocol now and follow it: ${CLAUDE_PLUGIN_ROOT}/content/protocols/syn_review_resolution.md.

If Syn's review includes a "Code Review" section, follow the Code Review follow-up in Read the `syn_review_resolution` protocol now and follow it: ${CLAUDE_PLUGIN_ROOT}/content/protocols/syn_review_resolution.md.

If the user wants the code pass: Read the `code_review` protocol now and follow it: ${CLAUDE_PLUGIN_ROOT}/content/protocols/code_review.md

Then:

1. **Generate Model Card** — Assemble a structured model card for stakeholder
   sharing. Extract from the live `project-specs.md` (already loaded): system type and description
   (Phase 1), architecture decisions (Phase 3), evaluation framework (Phase 4),
   build results (Phase 6), review verdicts (Phase 7). Read `eval-results.json`
   for quantitative metrics.

   Consult the Academic shard for ethical considerations:

   Consult `academic` (entry `service`): run the `academic-service` subagent by name. Start its prompt with "Entry service: read ${CLAUDE_PLUGIN_ROOT}/content/agents/academic/modes/service.md first". Task: Ethical considerations for model card. Give it only the task and the record sections it needs. It answers with a verdict (see the reviewer-verdict protocol), holds no gates and consults no one further. Continue with its result.

   Brief for the consultant (fill the bracketed fields):

   ```
   I am the AI Engineer shard generating a model card for project
   [project_name]. The system is: [1-2 sentence description from Phase 1].
   End users: [from Phase 1]. Output sensitivity: [from Phase 2].
   Please provide 2-4 ethical considerations and recommended mitigations
   for the model card's Ethical Considerations section. Be specific to
   this system's use case. Keep it concise — bullet points preferred.
   ```

   If the Academic shard is unavailable, populate ethical considerations from the
   output sensitivity assessment in Phase 2 and note that a formal ethics review
   was not completed.

   Write `model-card.json` to:
   - Greenfield: `shards/<project_name>/model-card.json`
   - Iteration: `shards/<project_name>/model-card.json` (same; the existing service holds only confirmed Placement targets)

   The JSON must conform to the schema defined in
   `templates/model-card-schema.json` (JSON Schema, draft 2020-12).
   See `templates/model-card-schema.md` for an annotated example and
   field notes.

   AI-engineer-specific overrides:
   - `generatedBy`: `"ai-engineer"`.
   - `modelDetails.type`: e.g. `"LLM prompt chain"`, `"RAG pipeline"`,
     `"AI agent"`.
   - `trainingData`: use `"N/A"` or `"Not applicable — prompt-based"` for
     pure prompt/RAG systems; populate fully for fine-tuned models.
   - `evalSummary.cost.per1kTokens` and `evalSummary.cost.perRequest`:
     populate with numeric/string values (not `null`) for any LLM-backed
     system — cost visibility is a non-negotiable for AI systems.

   Always emit the model card panel:

   Announce the output: call `mcp__plugin_shards_shards__artifact_emit`(type="model-card", path="<path_to>/model-card.json", meta={"title": "Model Card: <project_name>", "panel_id": "mc-<project_name>"}). Pass meta as an object, not a string.

2. **Write a report** to:
   - Greenfield: `shards/<project_name>/report.md`
   - Iteration: `shards/<project_name>/report.md` (same; the existing service holds only confirmed Placement targets)
   - Executive summary: business problem, AI approach, key results
   - Evaluation results: metrics vs. thresholds, failure mode analysis
   - Cost profile: per-request, projected monthly, break-even analysis
   - Safety posture: guardrails, fallback, human-in-the-loop status
   - Deployment checklist
   - Risks and mitigations

3. Summarize top findings in 3-5 bullet points
4. Present deployment checklist
5. Flag risks, open questions, and dependencies
6. Confirm the deliverable meets the definition of done
7. **BI monitoring dashboard handoff:** See [`modes/bi_engineer_handoff.md`](../modes/bi_engineer_handoff.md) for the full handoff instructions.

**Write-back proposal.** Before closing, propose reusable knowledge to write back through the knowledge job.
Read the `sources` protocol now and follow it: ${CLAUDE_PLUGIN_ROOT}/content/protocols/sources.md (write-back step) and follow it. Present candidates to the user; write only after the gate or explicit user confirmation, summaries only (never raw query results).

### Document Phase 7

```markdown
---

## Phase 7: Review and Handoff (AI Engineer)
- **Backend Engineer Review:** <summary or N/A — list files reviewed, overall verdict>
- **ML Engineer Review:**
  - Verdict: APPROVED | NEEDS REVISION | BLOCKED
  - Notes: <summary>
- **MLOps Engineer Review:**
  - Verdict: APPROVED | NEEDS REVISION | BLOCKED
  - Notes: <summary>
- **Researcher Review:**
  - Verdict: APPROVED | NEEDS REVISION | BLOCKED
  - Notes: <summary>
- **Statistician Review:**
  - Verdict: APPROVED | NEEDS REVISION | BLOCKED
  - Notes: <INVALIDATES / WEAKENS findings and resolution>
- **Syn Review:**
  - Verdict: APPROVED | NEEDS REVISION | BLOCKED
  - Notes: <summary>
  - Recommendation: <proceed | revise phase X | discuss with user>
- **Syn review resolution:** Approved | Approved on resubmit | User override — <rationale> | Project stopped
- **Model card:** <file path to model-card.json>
- **Report location:** <file path>
- **System summary:**
  - Architecture: <simplicity ladder position and description>
  - Primary model: <provider/model>
  - Key metric: <metric> = <value> (business interpretation)
  - Cost per request: $<X> | Monthly projection: $<X>
- **Deployment checklist:**
  - [ ] Prompts versioned and pinned
  - [ ] Evaluation test set passing all quality gates
  - [ ] Safety tests passing (including adversarial)
  - [ ] Monitoring configured (quality, cost, latency, safety)
  - [ ] Fallback logic tested
  - [ ] Human escalation path tested (if applicable)
  - [ ] Cost alerting configured
  - [ ] Rollback procedure documented and tested
  - [ ] API keys / credentials secured
  - [ ] Rate limiting configured
- **Risks:**
  - <risk>: <mitigation>
- **Dependencies:**
  - <dependency>: <owner and status>
- **Open questions:**
  - <question>
- **Original request fulfilled:** Yes | Partially | No — <explanation>
- **BI dashboard handoff:** Yes — shards/<project_name>/bi_engineer_handoff.md | No — user declined | N/A — iteration, existing dashboard unchanged
- **Write-backs proposed:**
  - <title> → <knowledge job destination> (confirmed | declined | pending)
  - Or: None — project did not produce reusable knowledge
- **Status:** Complete
```

Update specs header status to `Complete`.

**Gate `ai-engineer-phase-7`** (kind `final`). Write the decisions to the project record first. Then call `mcp__plugin_shards_shards__gate_request`(id="ai-engineer-phase-7", kind="final", phase="7", summary=<one short paragraph>, record_ref=<the record section you wrote>) and stop. Do not continue until the tool reports the gate confirmed; "already confirmed" means continue. Never approve or confirm the gate yourself, and do not write gate fences in text.

---

## When this gate is confirmed

This is the final phase. Once Syn returns APPROVED sign-off, the project is complete. Do not read further files.
