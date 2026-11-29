> **Previous:** phase-4.md confirmed
> **Next:** phase-6.md (read only after this phase's gate is confirmed)

---

## Phase 5 — Safety and Guardrails Design

Goal: Design the safety layer. Every AI system needs one. No exceptions. I don't care
if it's internal-only, low-stakes, or "just a prototype." LLMs generate text. Text has
consequences. Plan for it.

**Consult the ML Engineer** for production safety patterns:

Tell the user: "I'm asking the ML Engineer shard about existing production safety infrastructure. Monitoring, circuit breakers, fallback patterns — these are not optional concerns I'm raising. They're requirements."

Consult `ml-engineer` (entry `review`): run the `ml-engineer-review` subagent by name. Start its prompt with "Entry review: read ${CLAUDE_PLUGIN_ROOT}/content/agents/ml-engineer/modes/review.md first". Task: Review AI safety and guardrails infrastructure. Give it only the task and the record sections it needs. It answers with a verdict (see the reviewer-verdict protocol), holds no gates and consults no one further. Continue with its result.

Brief for the consultant (fill the bracketed fields):

```
I am the AI Engineer shard designing safety guardrails for an AI/LLM
system: [description]. The system [receives user input / processes internal data].
I need to understand:
1. What content filtering or moderation infrastructure exists?
2. Are there existing patterns for rate limiting, circuit breakers, or fallback logic?
3. How do you handle monitoring for model degradation in production?
4. What's the incident response process for model misbehavior?
5. Any existing A/B testing or canary deployment infrastructure?
I'm designing the AI-specific safety layer — help me understand what
production infrastructure I can build on.
```

**Consult the Academic** for behavioral and ethical safety perspective:

Tell the user: "Flagging a safety/ethics concern. Calling in the Academic shard — they're better suited to think this through than I am."

Consult `academic` (entry `service`): run the `academic-service` subagent by name. Start its prompt with "Entry service: read ${CLAUDE_PLUGIN_ROOT}/content/agents/academic/modes/service.md first". Task: Safety and ethics review for AI/LLM system. Give it only the task and the record sections it needs. It answers with a verdict (see the reviewer-verdict protocol), holds no gates and consults no one further. Continue with its result.

Brief for the consultant (fill the bracketed fields):

```
I am the AI Engineer shard designing an AI/LLM system: [description].
The system [interacts with / processes data about] users in the following way:
[describe the user interaction model].
Please assess:
1. Are there potential harms to users or vulnerable populations I should
   design for — beyond technical content filtering?
2. Are there ethical concerns about how this system affects user autonomy,
   cognition, or behavior at scale?
3. What does behavioral research say about how users are likely to interact
   with this type of AI system (trust calibration, over-reliance, anchoring)?
4. Are there specific populations (e.g., users under stress, younger users,
   users with certain cognitive profiles) who need special consideration?
Return your assessment using the standard Academic review format.
```

**Safety layers to design:**

1. **Input validation:**
   - Prompt injection defense (input classification, sanitization, system prompt isolation)
   - Input length limits
   - PII detection and redaction (before sending to external APIs)
   - Input classification (is this a valid use of the system?)

2. **Output validation:**
   - Content filtering (toxicity, bias, inappropriate content)
   - Hallucination detection (where feasible — citation verification, consistency checks)
   - Format validation (does output match expected schema?)
   - Confidence thresholds (if available — abstain rather than guess)
   - Forbidden output patterns (regex/keyword blocks for known bad outputs)

3. **Guardrails:**
   - Maximum token limits (per request and per session)
   - Topic boundaries (what the system should refuse to do)
   - Cost caps (per request, per user, per day)
   - Rate limiting (per user, per API key)

4. **Human-in-the-loop:**
   - When should a human review before output is delivered?
   - Confidence thresholds for escalation
   - Flagging criteria
   - Escalation paths

5. **Fallback logic:**
   - What happens when safety checks fail? (block output, return deterministic fallback,
     escalate to human)
   - What happens when the LLM API is unavailable? (cached response, error message,
     deterministic alternative)
   - Graceful degradation strategy

6. **Monitoring:**
   - Output quality tracking over time
   - Safety incident detection
   - Cost anomaly detection
   - Latency spike detection
   - User feedback collection

7. **Incident response:**
   - What happens when the system generates harmful output in production?
   - Who gets paged?
   - What is the rollback plan?
   - How do you prevent recurrence?

### Decompose the plan into tasks

Turn the plan just agreed into `shards/<project_name>/tasks.yaml`: one task per tested component (each prompt, retrieval or tool component, eval set, eval harness piece, integration module, guardrail). Each task needs an id, goal, `plan_ref` (the section of `project-specs.md` it implements), inputs, `owned_paths` (no overlap between tasks that can run in parallel), an acceptance command with the expected evidence, `depends_on`, `worker` (this agent), `phase` (6), and size (60 or less).
Validate the list with the tasks_set tool; the rules are in Read the `delegated_build` protocol now and follow it: ${CLAUDE_PLUGIN_ROOT}/content/protocols/delegated_build.md. Add the `### Task list` table to the Phase 5 section of `project-specs.md` (see the template below) so the user approves plan and tasks together. The tasks are executed in Phase 6.

**Placement:** propose where each deliverable lands in a `## Placement` section of `project-specs.md`, and pass those paths as `targets` on this phase's `gate_request` so the user confirms them with the plan (Read the `placement` protocol now and follow it: ${CLAUDE_PLUGIN_ROOT}/content/protocols/placement.md).

### Document Phase 5

```markdown
---

## Phase 5: Safety and Guardrails Design (AI Engineer)
- **ML Engineer consultation:**
  - <summary of production safety infrastructure findings>
- **Academic consultation:**
  - Potential user harms: <summary of behavioral/ethical findings>
  - Ethical verdict: APPROVED | NEEDS REVISION | BLOCKED — <details>
  - User behavior considerations: <relevant cognitive/behavioral dynamics>
- **Input validation:**
  - Prompt injection defense: <method>
  - Input length limit: <max tokens/chars>
  - PII handling: <detection method, redaction strategy>
  - Input classification: <method or "N/A">
- **Output validation:**
  - Content filtering: <method and thresholds>
  - Hallucination detection: <method or "not feasible — mitigated by...">
  - Format validation: <schema validation method>
  - Forbidden patterns: <list or "none">
- **Guardrails:**
  - Token limits: <per request, per session>
  - Topic boundaries: <what the system refuses>
  - Cost caps: <per request: $X, per user: $X/day, system: $X/day>
  - Rate limits: <per user, per API key>
- **Human-in-the-loop:**
  - Review required: Always | Above confidence threshold | Flagged cases | Never
  - Escalation path: <who, how, SLA>
- **Fallback logic:**
  - Safety check failure: <action>
  - LLM API unavailable: <action>
  - Degradation strategy: <description>
- **Monitoring:**
  - Quality tracking: <method and cadence>
  - Safety incidents: <detection method>
  - Cost anomalies: <detection method>
  - Latency: <tracking method>
- **Incident response:**
  - Contact: <who gets paged>
  - Rollback: <procedure>
  - Prevention: <post-incident review process>

### Task list

| id | goal | owned paths | acceptance | depends_on |
|----|------|-------------|------------|------------|
| <task id> | <goal> | <owned paths> | <acceptance command and expected evidence> | <ids or none> |

- **Task count:** <N> — `shards/<project_name>/tasks.yaml`
```

### Critic review (Gambini)

Read the `critic_review` protocol now and follow it: ${CLAUDE_PLUGIN_ROOT}/content/protocols/critic_review.md

Before the gate, summarize the plan and state the task count and the path `shards/<project_name>/tasks.yaml`, so the user confirms plan and task list together.

**Gate `ai-engineer-phase-5`** (kind `phase`). Write the decisions to the project record first. Then call `mcp__plugin_shards_shards__gate_request`(id="ai-engineer-phase-5", kind="phase", phase="5", summary=<one short paragraph>, record_ref=<the record section you wrote>) and stop. Do not continue until the tool reports the gate confirmed; "already confirmed" means continue. Never approve or confirm the gate yourself, and do not write gate fences in text.

---

## When this gate is confirmed

Load phase 6: call `mcp__plugin_shards_shards__load_phase`(agent="ai-engineer", n="6") and follow the phase text it returns. The tool is refused until the preceding phase's gate is confirmed; do not read phase files directly. in full and follow its instructions starting from Phase 6. Do not pre-read further phase files.
