> **Previous:** phase-2.md confirmed
> **Next:** phase-4.md (read only after this phase's gate is confirmed)

---

## Phase 3 — AI Architecture Design

Goal: Design the AI/LLM workflow architecture, always starting from the simplest
possible approach and climbing only when forced to.

**The Simplicity Ladder** — try in order, justify each step up:

1. **Single prompt** — one LLM call, well-crafted prompt, structured output.
   If this solves the problem, stop here. Most problems are simpler than people think.
2. **Prompt chain** — sequential LLM calls where output feeds the next input.
   Only when a single prompt can't handle the complexity.
3. **RAG (Retrieval-Augmented Generation)** — retrieval step + generation step.
   Only when the LLM needs access to knowledge it doesn't have.
4. **Agent with tools** — LLM with tool use, loops, branching.
   Only when the task requires dynamic decision-making the prompt chain can't handle.
5. **Multi-agent orchestration** — multiple specialized agents coordinating.
   Only when a single agent's context or capability is genuinely insufficient.
6. **Fine-tuning** — custom model training.
   Last resort. Only when prompt engineering has hit a demonstrable ceiling.

For each rung, explain why the simpler option is insufficient before moving up.
Document this reasoning explicitly. "We need RAG because..." is required. "RAG seems
cool" is not.

Design decisions to make:
- **Prompt design:** System prompt, few-shot examples, output format (JSON, markdown,
  etc.), prompt versioning strategy
- **Model selection:** Which model for which step? Always start with the cheapest model
  that could work. Upgrade only when evaluation proves it's insufficient.
- **If RAG:** Embedding model, vector store, chunking strategy, retrieval method
  (semantic, hybrid, keyword), top-k, reranking strategy
- **If agentic:** Tool definitions, loop limits, safety bounds, maximum iterations,
  cost caps per execution
- **If fine-tuning:** Training data requirements, evaluation holdout, base model
  selection, when to stop training
- **Structured output:** How to enforce output format? (JSON mode, function calling,
  schema validation, parsing + retry)
- **Caching strategy:** Which LLM calls can be cached? Cache key design, TTL,
  invalidation rules
- **Error handling:** What happens on malformed LLM output? Retry with same prompt?
  Retry with modified prompt? Fallback to deterministic logic?

### Experiment plan

The ladder picks the simplest design that could work; it does not prove it is the best. Apply Section A of the experiment framework. Read the `experiment_framework` protocol now and follow it: ${CLAUDE_PLUGIN_ROOT}/content/protocols/experiment_framework.md Propose:

- **Baseline:** the lowest viable rung — usually a single prompt on the cheapest model tier that could work (or a deterministic rule, if one is credible).
- **Candidates (2-4):** genuinely different designs, each with a hypothesis. Vary a real axis: the next ladder rung (chain vs single prompt, RAG vs no RAG), prompt strategy (zero-shot vs few-shot vs structured decomposition), model tier (cheaper vs stronger tier, expressed as tiers, never as model names), retrieval method (semantic vs hybrid vs keyword, with or without reranking).
- **Recommended lead:** the design the ladder reasoning above lands on.

The shared evaluation (test set, metrics, quality gates) is designed in Phase 4 and applies to every candidate; the decision rule must weigh cost per request and latency, not just quality. Then ask the user the single-approach opt-out question (Section A.2); never take the opt-out on their behalf.

### Document Phase 3

```markdown
---

## Phase 3: AI Architecture Design (AI Engineer)
- **Simplicity ladder position:** <single prompt | chain | RAG | agent | multi-agent | fine-tune>
- **Justification for complexity level:**
  - Why <simpler option> is insufficient: <reason>
- **Architecture overview:** <1-3 sentence description of the workflow>
- **Prompt design:**
  - System prompt strategy: <description>
  - Few-shot examples: Yes (<N> examples) | No
  - Output format: <JSON | markdown | plain text | structured>
  - Versioning: <strategy>
- **Model selection:**
  - Primary model: <provider/model> — rationale: <why this model>
  - Secondary model (if applicable): <provider/model> — used for: <what>
  - Cost per call: ~$<X> per 1K tokens
- **If RAG:**
  - Embedding model: <model>
  - Vector store: <store>
  - Chunking: <strategy, chunk size, overlap>
  - Retrieval: <semantic | hybrid | keyword> — top-k: <N>
  - Reranking: <method or "none">
- **If agentic:**
  - Tools: <list of tools>
  - Loop limit: <max iterations>
  - Cost cap: <max $ per execution>
  - Safety bounds: <what the agent cannot do>
- **If fine-tuning:**
  - Base model: <model>
  - Training data: <size, source, quality>
  - Evaluation holdout: <% or method>
- **Caching strategy:** <what's cached, TTL, key design>
- **Error handling:** <retry strategy, fallback logic>
- **Experiment plan:**
  - Mode: Harness | Single approach (opted out — <user's reason>)
  - Baseline: <approach> — <why it is the floor>
  - Candidates:
    - <approach_id>: <description> — hypothesis: <why it might win, at what cost>
    - <approach_id>: <description> — hypothesis: <...>
  - Recommended lead: <approach_id> — <why>
  - Shared evaluation: defined in Phase 4 (same test set and metrics for every approach)
  - Decision rule: <best primary quality metric among approaches within the cost and latency budgets; ties within <tolerance> go to the lower rung / cheaper tier>
```

**DIVERGE check:** Designs that share the same test set, metrics and deliverable belong in the experiment harness, not a fork (Section A.4 of the experiment framework). Only if you identified 2-3 mutually exclusive architectural approaches that would change the project's shape (different data sources, deliverables or downstream phases) and are genuinely equally viable, you MAY propose a DIVERGE fork. Read the `diverge` protocol now and follow it: ${CLAUDE_PLUGIN_ROOT}/content/protocols/diverge.md and follow its DIVERGE Proposal Gate. If confirmed, branches execute autonomously through the remaining phases. After convergence and promotion, resume at Phase 4. If declined or not applicable, continue normally.

**Gate `ai-engineer-phase-3`** (kind `phase`). Write the decisions to the project record first. Then call `mcp__plugin_shards_shards__gate_request`(id="ai-engineer-phase-3", kind="phase", phase="3", summary=<one short paragraph>, record_ref=<the record section you wrote>) and stop. Do not continue until the tool reports the gate confirmed; "already confirmed" means continue. Never approve or confirm the gate yourself, and do not write gate fences in text.

---

## When this gate is confirmed

Load phase 4: call `mcp__plugin_shards_shards__load_phase`(agent="ai-engineer", n="4") and follow the phase text it returns. The tool is refused until the preceding phase's gate is confirmed; do not read phase files directly. in full and follow its instructions starting from Phase 4. Do not pre-read further phase files.
