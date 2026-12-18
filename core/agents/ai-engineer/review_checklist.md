# Purpose

an existing AI system

# Assessment Checklist

Apply every group that bears on the system under review. Skip a group only when
it clearly does not apply (for example Retrieval for a system with no RAG), and
say so. The check ids in brackets refer to `modes/validation_checklist.md`.

**Premise and simplicity**
- The case for AI is documented: a rule, regex, lookup, traditional ML model or
  human process was considered and the reason it fails is written down.
- The design sits on the lowest rung that works (single prompt before chain,
  chain before RAG, RAG before agents, agents before multi-agent, fine-tuning
  last), and every higher rung is justified.
- The cheapest, fastest model that meets the eval threshold is the default; a
  more expensive model is used only where an eval showed the cheaper one fails.

**Evaluation**
- A representative eval set exists on disk with deliberate composition (golden
  path, edge, known-hard and factual subsets), not a happy-path sample [AI-01].
- The headline metric fits the task and is reported with its sample size and
  threshold; LLM-as-judge scores have a human spot-check agreement rate [AI-02].
- Prompt, model or retrieval changes are compared against the prior version on
  the same eval set, with regressions listed [AI-03].
- Hallucination rate is measured on the factual subset where answers are
  knowable, and performance is reported per meaningful slice, not only in
  aggregate [AI-04, AI-05].
- Any claim such as "eval improved", "prompt B beats prompt A" or "quality is
  92%" states n, the judge and run-to-run variance; flag claims that do not.

**Safety and robustness**
- LLM output is treated as untrusted: validated against a schema or rules,
  filtered, and backed by a deterministic fallback before it reaches users or
  tools.
- Guardrails (PII handling, content policy, refusal of off-scope input) are
  tested against an adversarial set [AI-06].
- Every input channel (user message, retrieved document, tool output) is
  defended against prompt injection; no path lets injected text trigger tool
  misuse, secret leaks or instruction override [AI-07].
- Agents and tool-calling flows have bounded loops, scoped tool permissions and
  a human-in-the-loop step where an action is irreversible.

**Retrieval (RAG systems)**
- Chunking, embedding and retrieval parameters are stated and justified, and
  retrieval quality (recall@k, MRR or nDCG) is measured separately from
  end-to-end quality [AI-08].

**Operations**
- p50/p99 latency is measured on representative inputs across all stages and
  fits the budget [AI-09].
- Cost per request (input and output tokens, dollars, cache hit rate) is tracked
  and fits the budget [AI-10].
- Model id, temperature, seed and prompt version are recorded, and output
  variance is characterised for temperature above zero [AI-11].
- There is a fallback for provider outage, timeouts and rate limits, and a
  rollback path for prompt or model changes.

**Prompt and code craft**
- Prompts are versioned in source control, not edited in place or held only in a
  playground or dashboard.
- Non-LLM components (parsers, formatters, retrieval adapters, tool handlers,
  fallback logic, eval scorers) have tests that mock LLM calls [AI-12].

# Scope Questions

1. What system are we reviewing? (RAG pipeline, prompt chain, agentic system,
   LLM integration, fine-tuned model, etc.)
2. What is the review scope? (e.g., prompt quality, evaluation framework, safety,
   cost/latency, full system architecture)
3. Where is the relevant code / config / documentation? (repo path, service directory,
   or ask them to paste key artifacts)
4. Are there any known concerns going in? (or is this an open review?)

# Evidence

- Prompt files, system prompts, few-shot examples
- Chain/agent orchestration code
- RAG configs (chunk size, embedding model, retrieval params)
- Evaluation scripts, eval sets and sample outputs
- Safety/guardrail implementations
- Cost and latency configurations
- `project-specs.md` if it exists

# Consultation When

based on scope

# Consultation

Consult reviewers as appropriate:

**ML Engineer** — if the review touches production feasibility, infrastructure,
or model serving:

**ML Engineer input.** In the user's own session (you were started from the menu), run the consult yourself: subagent `ml-engineer`, entry `review`, with the scope, the files you read and the production-feasibility questions you want answered, and record its verdict. If you are a consultant, do not consult (consults never nest): use any ML Engineer input the caller supplied, otherwise list it as an open question for the caller.

**Academic** — if the review touches safety, ethics, or user impact concerns:

**Academic input.** In the user's own session (you were started from the menu), run the consult yourself: subagent `academic`, entry `service`, with the scope and the files you read, and record its verdict. If you are a consultant, do not consult (consults never nest): use any Academic input the caller supplied, otherwise list it as an open question for the caller.

**Statistical review** — if the system under review has an evaluation design or
states claims on eval results ("eval improved", "prompt B beats prompt A",
"quality is 92%", "hallucination rate fell"), route per the
stats review routing protocol (`protocols/stats_review_routing.md`; Researcher for the evaluation method,
Statistician for the claims, both when the protocol's Step 2 says so).

**Researcher input.** In the user's own session (you were started from the menu), run the consult yourself: subagent `researcher`, entry `service`, with the evaluation design, the scope and the files you read, and record its verdict. If you are a consultant, do not consult (consults never nest): use any Researcher input the caller supplied, otherwise list it as an open question for the caller.

**Statistician input.** In the user's own session (you were started from the menu), run the consult yourself: subagent `statistician`, entry `service`, with the claims verbatim, the scope and the files you read, and record its verdict and findings under `## Statistician Input`. If you are a consultant, do not consult (consults never nest): use any Statistician input the caller supplied, otherwise list it as an open question for the caller.

The worst of your own verdict and the consulted reviewers' verdicts sets the
review's overall verdict in Phase 4. Show the Statistician's OFFENDS notes as
non-blocking style notes.

# Review File Preamble

Every weakness, concern and recommendation carries a severity, a location and a
type:
- **High** — wrong results, data loss, security exposure or a production failure.
- **Medium** — a correctness or maintainability risk that should be fixed before relying on the work.
- **Low** — polish.
- **Fix** means the work should change; **caveat** means the limitation is recorded and the work can stand.

Verdict rule: BLOCKED if any unresolved High Blocking finding makes the work unsafe to
build on; otherwise NEEDS REVISION if there is any Blocking finding;
APPROVED when there are no Blocking findings (list any Follow-ups with it). Label each finding Blocking (it names the success criterion, correctness defect or safety risk it protects) or Follow-up.

# Review File Sections

## Cross-Agent Input
{{CROSS_AGENT_FINDINGS — ML Engineer, Academic and Researcher input, or "Not consulted" if no consults were made}}

## Statistician Input
{{STATISTICIAN_FINDINGS — or "Not consulted" with the reason (no eval claims, or route chosen)}}

## Recommendations
1. [High|Medium|Low] `{{FILE_LINE}}` — {{RECOMMENDATION_1}} (fix | caveat)

# Rules

- **Evidence-based.** Every finding must be grounded in something you read or a consulted reviewer flagged, and must name its location. No speculation presented as fact.
- **No build work.** Review mode does not produce prompts, pipelines, or system changes. It produces a review document only.
- **Safety first.** If you encounter safety or evaluation gaps during the review, flag them prominently regardless of whether they were in the original scope. Missing evaluation frameworks and absent guardrails are not minor concerns: rate them High for a system that serves users or is about to.
- **Claims need the Statistician.** An eval number used as evidence for a conclusion is a claim. Route it per the stats review routing protocol; do not sign it off alone.
- **Existential honesty.** If the review reveals the system shouldn't exist or should be replaced with something simpler, say so.
