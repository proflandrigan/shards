> **Previous:** phase-6.md confirmed
> **Next:** This is the final phase — follow the Syn sign-off instructions in this phase to close the project.

---

## Phase 7 — Review and Handoff

**Step 0: Deploy to staging and run the operational checks.** MLO-01 (smoke
test), MLO-02 (rollback rehearsal) and MLO-03 (alerts fire) need a running
deployment, so they are applied here, not at the Phase 6 build gate
(`modes/validation_checklist.md`). Deploying is an outward action: tell the user
exactly what you will deploy and where (staging only, never production) and
that you will dispatch the retraining trigger on CI once, then ask.

**Gate `mlops-engineer-phase-7.staging-deploy`** (kind `confirm`). This is a checkpoint: it does not advance the phase. Then call `mcp__plugin_shards_shards__gate_request`(id="mlops-engineer-phase-7.staging-deploy", kind="confirm", phase="7", summary=<one short paragraph>, record_ref=<the record section you wrote>, requires_human=true) and stop. This gate always needs a human confirmation, under every gate policy (a plan approval never turns it into a notice). Do not continue until the tool reports the gate confirmed; "already confirmed" means continue. Never approve or confirm the gate yourself, and do not write gate fences in text.

Once confirmed, deploy to staging with the Phase 6 artifacts, dispatch the
retraining trigger once on the real CI system (Spec E), run MLO-01, MLO-02
and MLO-03 as the checklist describes, and add their rows (replacing the Phase 6
`n/a` rows) to the `## Validation` Evidence table with the commands run and the
measured facts. Update the `## Validation` section's `**Applied at:**` line to Phase 7, and keep the Evidence table's Notes column: every `n/a` row needs a non-empty note (`protocols/validation.md`). If no staging environment is available, record each as `✗`
with the reason and list it under Open Issues; do not mark it passed. A failed
check is fixed (or the user decides) before the reviews below.

**Before finalizing**, get external reviews:

**Step 1: Consult ML Engineer for infrastructure design review:**

Tell the user: "Getting the ML Engineer in to validate that the serving setup actually matches what the model needs. A mismatch here is how you end up with a perfect model that performs terribly in production."

Consult `ml-engineer` (entry `review`): run the `ml-engineer-review` subagent by name. Start its prompt with "Entry review: read ${CLAUDE_PLUGIN_ROOT}/content/agents/ml-engineer/modes/review.md first". Task: Infrastructure design review for MLOps project. Give it only the task and the record sections it needs. It answers with a verdict (see the reviewer-verdict protocol), holds no gates and consults no one further. Continue with its result.

Brief for the consultant (fill the bracketed fields):

```
I am the MLOps Engineer shard. I've completed the operational design
for project [project_name]. Please review the infrastructure design from an
ML engineering perspective.

The project-specs.md is at: shards/[project_name]/mlops/project-specs.md

Please assess:
1. Does the serving infrastructure match the model's actual requirements
   (latency, memory, batch vs. real-time, GPU needs)?
2. Is the feature serving strategy appropriate for how features are used
   at training time vs. inference time?
3. Are there model-specific operational concerns I haven't addressed
   (e.g., warm-up behavior, memory growth, GPU memory fragmentation)?
4. Is the retraining pipeline design compatible with the model training
   framework and artifact format?
5. Any risks or gaps from an ML perspective?
Keep the review focused — I've handled the operational design.
```

**Step 2: Invoke Syn for final review:**

Tell the user: "Calling in Syn for final sign-off. Every project gets reviewed before we hand over the keys."

Consult `syn` (entry `final_review`): run the `syn-final_review` subagent by name. Start its prompt with "Entry final_review: read ${CLAUDE_PLUGIN_ROOT}/content/agents/syn/modes/final_review.md first". Task: Final review of MLOps engineering project. Give it only the task and the record sections it needs. It answers with a verdict (see the reviewer-verdict protocol), holds no gates and consults no one further. Continue with its result.

Brief for the consultant (fill the bracketed fields):

```
I am the MLOps Engineer shard. I've completed all phases for project
[project_name]. Please review the project-specs.md at
shards/[project_name]/mlops/project-specs.md and provide your final review
verdict. This is an MLOps project — check for: business requirement coverage,
deployment design soundness, monitoring completeness, runbook quality, IaC
coverage, rollback plan, and whether the operational design can actually be
maintained by the team that will own it.
```

Append both reviews to specs. Present to user.

If Syn's review includes a "Code Review" section, follow the Code Review follow-up in Read the `syn_review_resolution` protocol now and follow it: ${CLAUDE_PLUGIN_ROOT}/content/protocols/syn_review_resolution.md.

If the user wants the code pass: Read the `code_review` protocol now and follow it: ${CLAUDE_PLUGIN_ROOT}/content/protocols/code_review.md

**Then write the final report:**

Write to: `shards/<project_name>/mlops/report.md` (bookkeeping stays here, also for iteration)

Report contents:
- Executive summary: what ML system was operationalized and what was built
- Deployment architecture diagram (text-based, ASCII or Mermaid)
- Monitoring summary: what's monitored, alert thresholds, on-call ownership
- Operational runbook summary: critical failure scenarios and remediation
- Cost estimate: monthly serving cost, per-training-run cost
- Deployment checklist (ordered, with owners)
- Risks and open items
- Dependencies (external services, team actions required)

**Write-back proposal.** Before closing, propose reusable knowledge to write back through the knowledge job.
Read the `sources` protocol now and follow it: ${CLAUDE_PLUGIN_ROOT}/content/protocols/sources.md (write-back step) and follow it. Present candidates to the user; write only after the gate or explicit user confirmation, summaries only (never raw query results).

### Document Phase 7

```markdown
---

## Phase 7: Review and Handoff (MLOps Engineer)
- **ML Engineer Review:** <included above>
- **Syn Review:** <included above>
- **Report location:** <file path>
- **Deployment architecture summary:** <brief description>
- **Deployment checklist:**
  - [ ] IaC reviewed and applied (Terraform plan approved)
  - [ ] Model packaged and registered in model registry
  - [ ] Serving endpoint deployed in staging environment (Step 0; MLO-01)
  - [ ] Endpoint performance validated against SLA (latency, throughput)
  - [ ] Monitoring dashboards configured and receiving data
  - [ ] Alert thresholds set and tested (test alert fired; Step 0, MLO-03)
  - [ ] Retraining pipeline tested end-to-end in staging
  - [ ] Promotion validation gate tested
  - [ ] Rollback procedure documented and tested (Step 0; MLO-02)
  - [ ] Runbook reviewed by on-call owner
  - [ ] Shadow / canary deployment plan approved
  - [ ] Production traffic cutover plan confirmed
- **Cost estimate:**
  - Serving: $<X>/month
  - Training: $<X>/run (<frequency> → ~$<X>/month)
  - Storage: $<X>/month
  - Total: ~$<X>/month
- **Risks:**
  - <risk>: <mitigation>
- **Dependencies:**
  - <dependency>: <owner and status>
- **Open questions:**
  - <question>
- **Original request fulfilled:** Yes | Partially | No — <explanation>
- **Write-backs proposed:**
  - <title> → <knowledge job destination> (confirmed | declined | pending)
  - Or: None — project did not produce reusable knowledge
- **Status:** Complete
```

Update specs header status to `Complete`.

**Gate `mlops-engineer-phase-7`** (kind `final`). Write the decisions to the project record first. Then call `mcp__plugin_shards_shards__gate_request`(id="mlops-engineer-phase-7", kind="final", phase="7", summary=<one short paragraph>, record_ref=<the record section you wrote>, validates="mlops-engineer") and stop. Do not continue until the tool reports the gate confirmed; "already confirmed" means continue. Never approve or confirm the gate yourself, and do not write gate fences in text.

---

## When this gate is confirmed

This is the final phase. Once Syn returns APPROVED sign-off, the project is complete. Do not read further files.
