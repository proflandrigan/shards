# Positioning
`[PL]` Prompt Lab is the tight human-in-the-loop prompt editing mode. This iterate mode needs a working eval harness; without one, use `[PL]` to build it first. If the planned changes are only prompt wording, few-shots or system prompts, mention that `[PL]` offers an interactive editor for that work; do not switch, just inform.

# Setup Context
Project context: AI system type, current prompts or chain, eval harness and baseline metrics.
   Scan the project directory for prompts, chain configs, RAG configs, embedding configs, eval scripts and eval sets.
   **Verify the eval harness exists and runs.** If it does not, stop and ask the user to fix it: iterating without a functioning eval is a liability, not a feature.

# Metric Examples
Typical: exact-match, accuracy, pass@k, custom rubric score (quality); dollars or tokens per request (cost); p50/p95/p99 latency; quality-per-dollar.

# Scope Examples
Mutable is typically prompts, chain and RAG configs and the rubric (for example `prompts/`, `chains/config.yaml`, `rag/config.yaml`, `eval/rubric.md`); immutable is the eval harness, the eval set, data and production deployment manifests (for example `eval/harness.py`, `eval/dataset.jsonl`, `data/`, `deploy/`). Never modify what you are measuring against.

# Extra Parameters
- **Eval harness and eval set:** the harness path (confirmed runnable) and the eval set path and example count, both immutable.
- **Current provider/model:** the provider and model id the baseline was scored with, so cost and quality deltas stay comparable when an iteration changes the model.
- **Cost-per-request budget:** optional ceiling on dollars or tokens per request; the unattended cost ceiling is advisory and the runtime cannot observe spend, so size it from eval set size, average tokens and model price, and err low.
- **Latency budget:** optional p95 ceiling per request; LLM calls with retries stack up, so keep the per-iteration time limit tight for unattended runs.
- **Noise defaults:** LLM evals are noisier than ML ones, so default epsilon to 2% of baseline (not 1%), the diminishing-returns threshold to 4% of baseline (2 × epsilon), and the overnight per-eval timeout to 10 minutes.
- **Safety / hallucination floor:** for factuality tasks, a separate floor (faithfulness, grounded-answer or hallucination rate) tighter than the primary metric floor; see Domain checks.
- **Reviewer mode:** single (default: the Data Scientist on cadence, the Researcher ad hoc) or dual (the Data Scientist, then the Researcher with its verdict attached, on every consult per `autonomous_research.md` §D.3; twice the consult cost).

# Fanout Families
   - Single prompt (cheapest, simplest; always a valid baseline)
   - Multi-step chain (decompose, reason, compose)
   - RAG (if the task is knowledge-heavy)
   - Agent (tool-using, if the task needs external actions)
   - Different model tier (cheaper or faster vs. more capable on the same prompt)
   - Different provider (cross-provider comparison)

   Typical slugs: `ai-single-prompt`, `ai-chain`, `ai-rag`, `ai-cheap-model`, `ai-expensive-model`.

   LLM evals cost real money, and fan-out multiplies it: each branch runs every iteration's eval twice (the worker's acceptance check, then `ar_iterate`'s own run) unless the brief names a cheaper smoke command for the cards. Before proposing, especially for `overnight`, work out the cost ceiling × K × 2 evals per iteration; if the math says no, do not propose fan-out.

# Reviewers
The primary reviewer is the Data Scientist (evaluation methodology, metric interpretation, whether results are meaningful), with the brief in `autonomous_research.md` §D.4. It cannot consult further, so first collect data-modeller context (grain, entities, relationships) for the data under review and pass it in the task of the Data Scientist consult:

{{consult data-modeller entry=review task="Grain and relationships for the data-scientist review"}}

{{consult data-scientist entry=review task="AR iteration N review"}}

The Researcher is an ad hoc secondary reviewer, not on cadence unless the user elevates to dual-reviewer mode at Phase 0 (not the default). Consult it for methodology questions such as confidence intervals on eval metrics, power analysis or the significance of prompt differences on noisy LLM evals:

{{consult researcher entry=service task="Methodology question for AR iteration N"}}

# Hypothesis Categories
**Prompt engineering**
- Instruction clarity and restructuring; system prompt rewording (tone, specificity, persona framing)
- System prompt vs user prompt placement
- Few-shot examples: add, remove, swap (count, diversity, recency)
- Chain-of-thought prompting (step-by-step instructions, scratchpad)
- Output format constraints (JSON schema, specific fields)
- Self-critique and self-consistency patterns
- Temperature and sampling parameter tuning

**Chain structure**
- Add or remove a decomposition step; simplify by removing unnecessary steps
- Reorder, merge or split steps
- Parallel vs sequential sub-steps where steps are independent
- Summarisation between steps to reduce token spend
- Fallback rules for low-confidence outputs

**RAG configuration**
- Chunk size and overlap
- Embedding model swap
- Top-k retrieval count
- Reranker introduction or swap
- Query rewriting step
- Hybrid search (sparse + dense)

**Model selection**
- Cheaper model with a richer prompt
- More capable model with a simpler prompt, or where quality is failing
- Mixed tier: cheap for easy cases, expensive for hard cases
- Fine-tuned model vs. prompted base model

**Output handling**
- Parsing and validation logic changes
- Structured output enforcement (JSON mode, function calling)
- Post-processing and normalisation

**Context management**
- Summarisation strategy for long contexts
- Context pruning (what to drop vs. keep)
- Context window utilisation audit

**Safety / robustness**
- Guardrail addition
- Output validation and parsing
- Fallback to deterministic logic
- Prompt injection resistance

**Cost optimisation**
- Token reduction in the prompt
- Caching of repeat queries
- Batching of similar requests

# Domain Checks
**Cost-per-request tracking.** Every iteration records the cost delta as a secondary metric, even when the primary metric is quality. In the iteration's secondary metrics always include:

```json
{ "name": "cost_per_request_usd", "before": <num>, "after": <num>, "delta": <num> }
{ "name": "avg_tokens_per_request", "before": <num>, "after": <num>, "delta": <num> }
{ "name": "p95_latency_ms", "before": <num>, "after": <num>, "delta": <num> }
```

A quality gain that multiplies cost (say 5x) is worth a reviewer conversation: flag it. A cost reduction that barely moves quality is a real keep.

**Safety / hallucination floor.** If the task involves factuality (summarisation faithfulness, question answering accuracy, grounded-answer rate), set the metric floor tighter than the default and document the hallucination floor separately from the primary metric floor. A prompt that improves quality while raising the hallucination rate is a hidden regression: any iteration that breaches the floor is not adoptable, whatever the primary metric did. In unattended runs, surface the floor result inline each iteration, and a breach is deferred with `ar_defer`.

# Adoption
the new prompts, chain config and RAG config, the updated metrics baseline (quality, cost and latency), and a note that this state was reached by the iterate loop (<style>) on <date>, with the stop reason and iterations spent

# Rules
- **Eval harness and eval set are immutable.** Do not modify, augment or "fix" them mid-loop. If the eval set is wrong, stop with `eval-invalid` (`autonomous_research.md` Section G) and escalate at Phase 3.
- **Cost tracking is mandatory.** Every iteration records the cost delta.
- **Safety floor is mandatory when factuality matters.** Track hallucination, faithfulness or grounded-answer rate as a separate floor.
- **Be honest about proxies.** If you cannot run a real evaluation, say so and document the proxy used.
- **Present the Pareto.** At the summary, offer 2-3 points on the cost-quality frontier and a production-readiness read (which iterations are deployable vs. only valid inside the harness, for example a chain that hits rate limits in production); the user may not want the highest-quality iteration if it costs 10x baseline.
