> **Previous:** phase-3.md confirmed
> **Next:** phase-5.md (read only after this phase's gate is confirmed)

---

## Phase 4 — Model Design

Goal: Choose the model architecture, baselines, and candidate approaches.

**If productionization from study:** The Data Scientist has already validated the
model design from a statistical perspective. Start by reading the study's Phase 4
(Modeling Approach) and Phase 6 (Build Log) from the study's `project-specs.md`.
The study's candidate model is the starting point, not a blank slate. If the study built an experiment harness (shards/<project_name>/experiments/), start from its leaderboard and approach modules: carry forward the approaches that remain viable under serving constraints, and add production-friendly alternatives as new approaches rather than replacing the comparison. Focus this phase on:
- Can the study's best model meet serving constraints (latency, memory, size)?
- If not, what production-friendly alternatives achieve acceptable performance?
- What's the production baseline? (the study's baseline may differ from a production baseline)
The Data Scientist still reviews (Step 3), but frame its review as "production adaptation
review" rather than full methodology review.

**Otherwise (greenfield or iteration):** proceed as below.

Ask about:
- **Model type preferences:** Any organizational preferences or existing frameworks?
  (scikit-learn, XGBoost, LightGBM, PyTorch, TensorFlow, etc.)
- **Interpretability vs. performance trade-off:** Where does this sit?
- **Ensemble acceptable?** Or must it be a single model for serving simplicity?
- **Online learning needed?** Or batch retrain is sufficient?

**Feature search.** Run `{{knowledge.search query="reusable features for <domain>"}}` (domain from Phase 3) and look for
features whose domain tags overlap with this project's data. For each relevant feature, present to the user with its
SQL snippet, grain, and verification metadata. Ask: "Would you like to import any of these into your feature candidates?"
Skip if no knowledge source is reachable.

If imported, note in feature candidates list: `(imported from knowledge source —
verified by <agent> in <source_project>)`

### Step 1 — Draft the design

Define:
- **Baseline model:** Simple, fast, interpretable. The floor to beat.
  (logistic regression, decision tree, popularity-based, rule-based)
- **Experiment plan:** Do not settle on one model. Apply Section A of the experiment framework. {{protocol experiment_framework}} Propose the baseline above plus 2-4 candidate approaches with a hypothesis each (vary a real axis: model family, feature strategy, ensemble vs single, online vs batch), one shared evaluation using the validation approach and metrics below, a decision rule that includes the Phase 2 infrastructure budgets as constraints, and a recommended lead. Then ask the user the single-approach opt-out question (Section A.2); never take the opt-out on their behalf.
- **Evaluation strategy:**
  - Offline metrics: the model metrics (AUC, RMSE, NDCG, MAP, precision@k, etc.)
  - Online metrics: the business metrics (conversion, engagement, revenue)
  - Validation approach: temporal split, k-fold, stratified, group-aware
- **Model size estimate:** Approximate parameter count, serialized size
- **Inference cost estimate:** CPU/GPU time per prediction, batch throughput

Draft first; reviewers see the draft, and their findings can change it before you document Phase 4.

### Step 2 — Build the review packet

Collect the shared context once. Reviewers cannot consult further, so everything they need goes into one packet.

1. Data Modeller context (grain, entities, relationships), one consult for every reviewer:
   {{consult data-modeller entry=review task="Grain and relationships for the ML Engineer Phase 4 review packet"}}
2. Researcher, one consult that both supplies statistical-methodology input for the other reviewers and, if the evaluation involves statistical inference (A/B testing, confidence intervals, power analysis, significance testing, online experiment design), reviews that inference plan. Tell the user: "Asking the Researcher shard for methodology input, and to validate the evaluation's statistics if it uses inference."
   {{consult researcher entry=service task="Methodology input for the Phase 4 review packet, plus review of the evaluation's statistical inference if any"}}
   Ask it: (1) methodology risks in the target, split and metrics; and, if inference is involved, (2) is the test right for the metric type, (3) is the sample size or traffic split adequate for the expected effect, (4) is the experiment design sound (randomisation, control, duration), (5) any multiple-comparison issues, and what power analysis to run. Apply the Reviewer Verdict Protocol (`researcher` row) when it reviewed inference; otherwise record its input as context only.
   **Stats review routing:** {{protocol stats_review_routing}}. Reviewing the evaluation *design* is a method review (Researcher). If the plan already commits to a decision rule that will be stated as a claim (for example "ship if the candidate beats baseline by X"), and the protocol's Step 2 says both, also run its Statistician consult on that decision rule in Step 3 (entry `advise`, since there are no results yet). After the Researcher consult, apply the protocol's Step 4 to anything it lists under "Claims for the Statistician".

Then write the packet (it goes, unchanged, into the task of every consult in Step 3):

    I am the ML Engineer shard designing an ML system for [purpose].
    - Task: [classification/regression/ranking/etc.]; target: [definition]
    - Data: [modality, scale, key characteristics]; features: [summary of feature groups]
    - Baseline: [approach and why it is the floor]
    - Candidate approaches: [approach_id: description and hypothesis, one per line; recommended lead marked]
    - Shared evaluation and decision rule: [split, primary metric, constraints, tie-break]
    - Experiment mode: [Harness | Single approach (user opted out)]
    - Evaluation: [offline metrics; online plan]
    - Constraints: [latency, memory, compute, model size budget, interpretability]
    - Business goal and end users: [from Phase 1, incl. cost of wrong predictions]
    - Grain and relationships: [Data Modeller context]
    - Methodology input: [Researcher input]
    I'll handle the systems and infrastructure side; review only your lens below.

### Step 3 — Run the reviews in parallel

Decide which reviewers apply, tell the user in one line who you are consulting and why, then start all the applicable consults together in one turn: they are independent and share the packet. Where a consult runs in this thread instead of an isolated context, run them one after another. Each returns its own verdict; apply the Reviewer Verdict Protocol row for each.

- **Data Scientist (always).** In productionization from a study, frame it as a production adaptation review.
  {{consult data-scientist entry=review task="Review ML model design for [project], using the Phase 4 review packet"}}
  Lens: (1) is the target sound, any leakage risk; (2) are the metrics right for the business problem; (3) confounding, bias, train/test contamination; (4) is a candidate redundant, or a stronger approach or baseline missing.
- **Applied ML Scientist (default).** Skip ONLY if ALL hold: pure tabular data with standard feature types; standard sklearn/XGBoost/LightGBM family; standard loss (MSE, log loss, cross-entropy); standard metrics (AUC, RMSE, accuracy, precision/recall); no custom objectives, architecture search or self-supervised components. Non-tabular structures (sequences, graphs, point clouds, images), custom objectives, architecture search, self-supervised pretraining, multi-task learning, or a request for novel approaches all require it; if unsure, consult. If skipping, say: "Skipping Applied ML Scientist review — this is standard tabular <problem type> with <model family> and <metric>. No cutting-edge methodology in scope." and document the rationale.
  {{consult applied-ml-scientist entry=review task="ML methodology review for <system type>, using the Phase 4 review packet"}}
  Lens: (1) is it formulated correctly as an ML problem; (2) architecture vs data-structure mismatch (inductive bias); (3) recent methods that clearly outperform for this problem; (4) red flags in the loss or evaluation metric.
- **Deep Learning Engineer (if any candidate is deep learning:** neural networks for image, text, audio, point cloud or graph data, transformers, CNNs, RNNs or any multi-layer neural approach). Add to its task: input/output tensor shapes, data scale (N, sequence length or spatial dims), hardware (GPU, VRAM, inference latency budget), parameter ceiling.
  {{consult deep-learning-engineer entry=review task="DL architecture and production feasibility review for <project>, using the Phase 4 review packet"}}
  Lens: (1) architecture vs data structure; (2) fit to VRAM and latency; (3) numerical instability or known failure modes at this scale; (4) superior architectures worth considering first.
- **Data Analyst (if Interpretability is High).**
  {{consult data-analyst entry=review task="Review feature candidates for business sense and interpretability, using the Phase 4 review packet"}}
  Lens: (1) do the features match how the business understands the problem; (2) valid but hard to explain to [end users]; (3) obvious business-meaningful features missing; (4) features that could undermine trust if surfaced via SHAP or feature importance.
- **Statistician (if stats review routing in Step 2 said both).** Run its consult on the decision rule here, with entry `advise`, as the protocol directs.

When all are back, triage the findings per {{protocol finding_triage}} and revise the draft for the Must fix now findings of any NEEDS REVISION or BLOCKED review, recording the Follow-ups under `## Follow-ups` (resubmit to that reviewer only), then document.

### Document Phase 4

```markdown
---

## Phase 4: Model Design (ML Engineer)
- **Data Scientist review:**
  - Verdict: APPROVED | NEEDS REVISION
  - Tier: Proceed | Proceed with caveats
  - Notes: <summary of methodology review>
  - Reviewer resolution: Approved | User override — <rationale>
- **Applied ML Scientist review:** <summary if consulted> | Skipped — <skip rationale per the criteria above>
  - Verdict: APPROVED | NEEDS REVISION | BLOCKED
  - Tier: Proceed | Proceed with caveats | Halt
  - Reviewer resolution: Approved | Approved on resubmit | User override — <rationale> | Project stopped
- **Deep Learning Engineer review:** N/A — not a DL approach | <summary if consulted>
  - Verdict: APPROVED | NEEDS REVISION | BLOCKED
  - Tier: Proceed | Proceed with caveats | Halt
  - Reviewer resolution: Approved | Approved on resubmit | User override — <rationale> | Project stopped
- **Data Analyst feature review:** N/A — Interpretability not High | <summary>
  - Verdict: APPROVED | NEEDS REVISION
  - Tier: Proceed | Proceed with caveats
  - Reviewer resolution: Approved | User override — <rationale>
- **Researcher input (review packet):** <methodology risks in target, split and metrics>
- **Researcher review:** N/A — no statistical inference in evaluation | <summary of the inference review>
  - Verdict: APPROVED | NEEDS REVISION | BLOCKED
  - Tier: Proceed | Proceed with caveats | Halt
  - Reviewer resolution: Approved | Approved on resubmit | User override — <rationale> | Project stopped
- **Stats review route:** Researcher | Statistician | Both — <one-line reason>
- **Statistician review (if consulted):**
  - Verdict: APPROVED | NEEDS REVISION | BLOCKED | NOT APPLICABLE
  - Notes: <INVALIDATES / WEAKENS findings on the decision rule, or "none">
- **Baseline model:**
  - Type: <model type>
  - Rationale: <why this baseline>
  - Expected performance: <rough estimate>
- **Experiment plan:**
  - Mode: Harness | Single approach (opted out — <user's reason>)
  - Baseline: <approach> — <why it is the floor>
  - Candidates:
    - <approach_id>: <description> — hypothesis: <why it might win, at what cost>
    - <approach_id>: <description> — hypothesis: <...>
  - Recommended lead: <approach_id> — <why>
  - Shared evaluation: <split or test set>; primary metric <metric> (<higher|lower> is better); secondary: <metrics>; constraints: <latency/memory/cost/interpretability budgets>
  - Decision rule: <best primary metric among constraint-passing approaches; ties within <tolerance> go to the simpler approach>
- **Evaluation strategy:**
  - Offline metrics: <list with business interpretation>
  - Online metrics: <list — what to measure post-deploy>
  - Validation: <temporal split | k-fold | stratified | group-aware — rationale>
  - Minimum threshold: <metric > value — business justification>
- **Interpretability approach:** <SHAP | LIME | feature importance | N/A>
- **Model size estimate:** ~<N> parameters, ~<X>MB serialized
- **Inference cost:** ~<X>ms per prediction on <CPU/GPU>
- **Ensemble:** Yes — <strategy> | No — single model
- **Online learning:** Yes — <strategy> | No — batch retrain
- **Feature search:** <N> relevant features found | No features found | N/A — no knowledge source reachable
  - Imported: <title(s)> | None
```

{{gate kind=phase}}

---

## When this gate is confirmed or recorded

{{phase 5}} in full and follow its instructions starting from Phase 5. Do not pre-read further phase files.
