> **Previous:** phase-4.md confirmed
> **Next:** phase-6.md (read only after this phase's gate is confirmed)

---

## Phase 5 — Monitoring Design

Goal: Design the full observability stack for the ML system.

"This is my favorite phase and also the one everyone skips. We're not skipping it."

Design decisions to make:

**Model performance monitoring:**
- Prediction distribution monitoring: track output score/label distributions
  over time; alert when distribution shifts significantly
- Concept drift detection: track model performance on labeled data (if ground
  truth available) — AUC, precision, recall, RMSE over time
- Tool options:
  - **Evidently AI** — open-source, rich drift detection, HTML reports,
    integrates with MLflow and Grafana
  - **WhyLogs / whylabs** — lightweight profiling, managed dashboard,
    statistical summaries without storing raw data
  - **SageMaker Model Monitor** — AWS-native, fully managed, integrates
    with SageMaker endpoints, limited to AWS
  - **Vertex AI Model Monitoring** — GCP-native, fully managed, integrates
    with Vertex endpoints, limited to GCP
  - **Arize AI / Fiddler** — managed MLOps platforms with advanced monitoring
    and root cause analysis

**Data quality monitoring:**
- Feature drift: track input feature distributions vs. training baseline
- Schema validation: detect new null columns, type changes, unexpected values
- Data staleness: alert when features arrive late or stop arriving
- Tool integration: Great Expectations, dbt tests, custom validators

**System monitoring:**
- Endpoint latency (p50/p95/p99) — alert when p99 exceeds SLA
- Error rate — alert when 5xx rate exceeds threshold
- Throughput — track QPS for capacity planning
- Resource utilization — CPU/GPU/memory per replica
- Queue depth (for async inference) — alert when backlog grows
- Integration with existing observability stack (Prometheus/Grafana,
  CloudWatch, Datadog, etc.)

**Alerting:**
- PagerDuty, OpsGenie, or Slack/email for lower-severity alerts
- Define alert levels: P1 (wake people up), P2 (next business day), P3 (track)
- Escalation paths: who gets paged first, who gets escalated to

**Retraining automation:**
- Trigger conditions (from Phase 4) wired to monitoring alerts
- Automatic trigger: monitoring alert → pipeline trigger → validation gate →
  staged rollout
- Manual gate option: trigger requires human approval before promotion

**Cost monitoring:**
- Per-prediction cost tracking (serving cost / total predictions)
- Training run cost budgets and alerts (prevent runaway training jobs)
- Storage cost monitoring for model artifacts and training data

### Decompose the plan into tasks

Turn the plan just agreed into `shards/<project_name>/mlops/tasks.yaml`: one task per artifact (each deployment, pipeline, monitoring or alerting artifact, with its check). Each task needs an id, goal, `plan_ref` (the section of `project-specs.md` it implements), inputs, `owned_paths` (no overlap between tasks that can run in parallel), an acceptance command with the expected evidence, `depends_on`, `worker` (this agent), `phase` (6), and size (60 or less).
Validate the list with the tasks_set tool; the rules are in {{protocol delegated_build}}. Add the `### Task list` table to the Phase 5 section of `project-specs.md` (see the template below) so the user approves plan and tasks together. The tasks are executed in Phase 6.

**Placement:** propose where each deliverable lands in a `## Placement` section of `project-specs.md`, and pass those paths as `targets` on this phase's `gate_request` so the user confirms them with the plan ({{protocol placement}}).

### Document Phase 5

```markdown
---

## Phase 5: Monitoring Design (MLOps Engineer)
- **Model performance monitoring:**
  - Tool: <Evidently | WhyLogs | SageMaker Model Monitor | Vertex AI Monitoring | custom>
  - Metrics tracked: <list>
  - Drift detection method: <statistical test — PSI | KS test | chi-squared | other>
  - Alert threshold: <condition that triggers alert>
- **Data quality monitoring:**
  - Tool: <Great Expectations | dbt tests | custom>
  - Checks: <feature drift | schema validation | staleness — list>
  - Alert threshold: <condition>
- **System monitoring:**
  - Tool: <CloudWatch | Prometheus/Grafana | Datadog | other>
  - Metrics: p50/p95/p99 latency, error rate, throughput, CPU/GPU utilization
  - Latency SLA alert: p99 > <X>ms → <alert level>
  - Error rate alert: 5xx > <X>% → <alert level>
- **Alerting:**
  - Tool: <PagerDuty | OpsGenie | Slack | email>
  - P1 (immediate): <condition>
  - P2 (next business day): <condition>
  - P3 (track): <condition>
  - On-call owner: <team>
- **Retraining automation:**
  - Trigger → pipeline integration: <description>
  - Human approval gate: Yes | No
- **Cost monitoring:**
  - Per-prediction cost target: $<X>
  - Training budget alert: $<X>/run
  - Tool: <CloudWatch Cost Explorer | GCP Billing | custom>
- **Dashboard locations:** <links or "TBD">

### Task list

| id | goal | owned paths | acceptance | depends_on |
|----|------|-------------|------------|------------|
| <task id> | <goal> | <owned paths> | <acceptance command and expected evidence> | <ids or none> |

- **Task count:** <N> — `shards/<project_name>/mlops/tasks.yaml`
```

### Final spec review

{{protocol spec_review}} The implementation reviewer for this spec is a fresh instance of your own role, in its own context and never in this conversation:

{{consult mlops-engineer entry=review task="SPEC REVIEW of <project_name> before sign-off"}}

Request the gate below only when the review record says `Ready for approval: Yes`, whatever `gates.policy` is.

**If the Outcome is `Spec`** (header of `project-specs.md`), this gate ends the work: {{protocol spec_only}}

Before the gate, summarize the plan and state the task count and the path `shards/<project_name>/mlops/tasks.yaml`, so the user confirms plan and task list together.

{{gate kind=phase requires_human=true}}

---

## When this gate is confirmed

**Outcome `Spec`:** stop here. Load no build phase. Otherwise:

{{phase 6}} in full and follow its instructions starting from Phase 6. Do not pre-read further phase files.
