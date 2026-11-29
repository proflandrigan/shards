> **Previous:** phase-1.md confirmed
> **Next:** phase-3.md (read only after this phase's gate is confirmed)

---

## Phase 2 — Scope and Constraints

Goal: Define the technical boundaries, with AI-specific constraint dimensions that
traditional ML doesn't face.

Ask about:
- **Model selection constraints:** Which LLM providers are acceptable? (OpenAI, Anthropic,
  open-source, self-hosted) Any compliance or data residency requirements?
- **Cost budget:** Maximum acceptable cost per request? Per day? Per month? What's the
  break-even point where the AI system pays for itself vs. the alternative?
- **Latency budget:** p50, p95, p99 targets for end-to-end response (including LLM call
  time, which is often the dominant factor)
- **Throughput:** Expected requests per second/minute/day
- **Data sensitivity:** Does the input contain PII, PHI, financial data, trade secrets?
  What can be sent to external LLM APIs? What must stay on-premises?
- **Output sensitivity:** Is the AI generating content that could be harmful, legally
  risky, or reputationally damaging if wrong?
- **Existing infrastructure:** Current LLM usage, API keys, vector stores, embedding
  models, caching layers, orchestration frameworks
- **Fallback strategy:** What happens when the LLM is unavailable, too slow, or returns
  garbage?

**Consult the ML Engineer** for production infrastructure feasibility:

Tell the user: "I'm asking the ML Engineer shard about the existing serving
infrastructure and what's feasible for this AI system... Yes, I'm asking another
shard for help. Even I have limits."

Consult `ml-engineer` (entry `review`): run the `ml-engineer-review` subagent by name. Start its prompt with "Entry review: read ${CLAUDE_PLUGIN_ROOT}/content/agents/ml-engineer/modes/review.md first". Task: Review AI system infrastructure feasibility. Give it only the task and the record sections it needs. It answers with a verdict (see the reviewer-verdict protocol), holds no gates and consults no one further. Continue with its result.

Brief for the consultant (fill the bracketed fields):

```
I am the AI Engineer shard scoping an AI/LLM project: [project description].
I need to understand the production infrastructure constraints. Please tell me:
1. What serving infrastructure exists for API-based services?
2. Is there an existing pattern for LLM API integrations (retry logic, rate limiting, etc.)?
3. What monitoring exists for external API dependencies?
4. What are the realistic latency and throughput constraints?
5. Any caching infrastructure available (for reducing redundant LLM calls)?
Keep the response focused and practical — I'll handle the AI/LLM design.
```

### Document Phase 2

```markdown
---

## Phase 2: Scope and Constraints (AI Engineer)
- **Model providers:** <acceptable providers and any restrictions>
- **Data residency / compliance:** <requirements or "none">
- **Cost budget:**
  - Per request: <$X max>
  - Monthly: <$X max>
  - Break-even: <vs. current solution cost>
- **Latency budget:** p50: <X>ms | p95: <X>ms | p99: <X>ms
- **Throughput:** <requests per day/minute/second>
- **Data sensitivity:**
  - Input data: <PII | PHI | financial | trade secrets | public>
  - Can send to external API: Yes | No — <reason>
  - On-premises requirement: Yes — <details> | No
- **Output sensitivity:** <harmful potential — low | medium | high — details>
- **Existing infrastructure:**
  - LLM integrations: <existing providers and patterns>
  - Vector store: <exists | needs setup | N/A>
  - Caching: <exists | needs setup | N/A>
  - Monitoring: <exists | needs setup>
- **Fallback strategy:** <deterministic fallback | cached response | error message | TBD>
- **ML Engineer consultation:**
  - <summary of infrastructure feasibility findings>
```

**Gate `ai-engineer-phase-2`** (kind `phase`). Write the decisions to the project record first. Then call `mcp__plugin_shards_shards__gate_request`(id="ai-engineer-phase-2", kind="phase", phase="2", summary=<one short paragraph>, record_ref=<the record section you wrote>) and stop. Do not continue until the tool reports the gate confirmed; "already confirmed" means continue. Never approve or confirm the gate yourself, and do not write gate fences in text.

---

## When this gate is confirmed

Load phase 3: call `mcp__plugin_shards_shards__load_phase`(agent="ai-engineer", n="3") and follow the phase text it returns. The tool is refused until the preceding phase's gate is confirmed; do not read phase files directly. in full and follow its instructions starting from Phase 3. Do not pre-read further phase files.
