# Setup Context
Project context: study question, data, current approach and baseline metrics. The project directory may be an existing study directory (`<study_dir>`) instead of `shards/<project_name>/`.
   Scan for relevant artifacts: queries, notebooks, feature engineering code, model configs and evaluation output.

# Metric Examples
Typical: AUC, log-loss, RMSE, MAE, F1, R-squared, lift@k, or effect-size magnitude for causal studies.

# Scope Examples
Mutable is typically notebooks, queries, feature engineering code and model config (for a causal study, the model specification rather than query logic); immutable is typically raw data, the eval harness and the study spec itself (`project-specs.md`), plus any variable used as an outcome or treatment in a causal study.

# Extra Parameters
- **Study type:** predictive modeling, causal study, EDA-driven exploration or other. Ask if `project-specs.md` does not say; the causal checks below apply only to a causal study.

# Fanout Families
   - Tree-based (gradient boosting family)
   - Linear (regularized regression, logistic, GLM)
   - Neural (simple MLP or deeper, if the data supports it)
   - Causal methods (DiD, instrumental variables, synthetic control), only if the study is causal
   - Feature-heavy vs. model-heavy (same model family, different feature strategies)

   Typical slugs: `ds-gbdt`, `ds-linear`, `ds-neural`, `ds-features-heavy`.

# Reviewers
The primary reviewer is the Statistician (statistical methodology, assumption validation, outlier handling, distribution claims, and any claim on the outcome metric), with the brief in `autonomous_research.md` §D.4. It cannot consult further, so collect the data-modeller context first (grain, entities, relationships) and pass it in the task of the Statistician consult:

{{consult data-modeller entry=review task="Grain and relationships for the statistical review"}}

Then consult the Statistician:

{{consult statistician entry=service task="AR iteration N review (method, and the claim on this iteration's result)"}}

The Statistician is especially likely to return BLOCKED with action `retro_revert` for leakage: data leakage (a feature computed from post-outcome information), target leakage (a feature that is a near-deterministic function of the target), temporal leakage (cross-validation folds that ignore time ordering) and sample contamination (training on examples that appear in holdout).

Ad hoc, consult the ML Engineer when an iteration touches production-relevant modeling (latency, model size, serving feasibility):

{{consult ml-engineer entry=review task="Production feasibility of AR iteration N"}}

**Claims in the same review.** When an iteration's result will be reported as a win, a loss or a ranking (any claim on the outcome metric), put the claim, the metrics table and the paths to the iteration file and `experiments/results.json` in that same consult: one review covers the method and the claim. Record its verdict in the iteration file's `## Reviewer Note` under a `Statistician:` line and in the entry's `statisticianVerdict` field (leave it empty when no claim was reviewed). On BLOCKED, also rewrite the claim to the Statistician's "What the evidence actually supports" wording. When every INVALIDATES finding is about the claim and none about the method, that rewrite is the whole fix: treat the verdict as NEEDS REVISION in the loop, neither pause nor `retro_revert`, and let the runtime's keep or revert decision stand. At Phase 3, on either style, get the headline claim reviewed per {{protocol stats_review_routing}}: two independent reviews when its Step 2 calls for them. Mention the expected Phase 3 consults when presenting the plan in Phase 1.

# Hypothesis Categories
**Feature engineering**
- New features: interactions, lags, rolling aggregations, ratios
- Removing low-signal, collinear or leaky / target-contaminated features
- Transformations: log, sqrt, Box-Cox, normalisation, binning, polynomial
- Encoding: label, one-hot, target, mean, frequency, embedding-based
- Dimensionality reduction (PCA, selection via importance or LASSO)

**Model selection and architecture**
- Model family swap: linear / regularized (logistic, elastic net, lasso), tree-based (XGBoost, LightGBM, CatBoost, random forest), neural (shallow MLP, embeddings for categoricals)
- Simpler model for interpretability or as a baseline
- Ensemble methods (stacking, blending, voting)
- Regularisation strategy (L1/L2/ElasticNet)

**Hyperparameter tuning**
- Learning rate, regularisation strength, batch size (neural)
- Tree depth, n_estimators, min_samples_leaf
- Class weights, threshold tuning for the precision/recall trade-off

**Data preprocessing and handling**
- Missing value imputation (mean, median, KNN, model-based)
- Outlier treatment (cap, winsorise, remove, transform, robust scaling)
- Scaling and normalisation (standard, min-max, robust)
- Categorical variable handling

**Sampling and class balance**
- Class imbalance: weights, SMOTE, undersampling
- Training window changes (more or less history)
- Stratified sampling adjustments
- Bootstrap or subsample for stability testing

**Evaluation refinements**
- Split strategy (temporal vs. random) and split ratio
- Cross-validation scheme (k-fold, stratified, time-series split, grouped) and fold count
- Holdout period adjustments
- Metric refinement (accuracy to F1 if imbalanced)
- Calibration assessment and correction

**Statistical methodology**
- Alternative hypothesis tests (parametric vs. non-parametric)
- Different confidence interval methods
- Causal inference approaches (matching, IV, DiD, synthetic control)

**Causal-specific** (when the study type is causal)
- Confounder adjustment (new controls)
- Specification robustness (linear vs. flexible functional form)
- Sensitivity analysis and robustness checks (different instrument, different cutoff, placebo tests)

# Domain Checks
**Causal honesty.** Never conflate correlation and causation inside the loop: an iteration that improves a predictive metric does not automatically improve the causal estimate. If the study is causal:
- The primary metric must be a causal estimate (effect size, confidence interval coverage) or a model-fit diagnostic valid for causal inference (out-of-sample R-squared on matched or weighted data, not raw predictive accuracy on contaminated samples).
- A GREEN on a predictive metric that breaks an identifying assumption is a hidden RED: the iteration is not adoptable; ask the reviewer at once.

**Methodology over metric.** A GREEN on the metric that breaks an assumption (leakage, invalid CV, violated distributional assumption) is a RED. Call it out.

**Explainability tracking.** When `project-specs.md` requires interpretability, record in every iteration file:

```markdown
## Interpretability
- **Feature importance top-5 / coefficient magnitudes:** <values>
- **SHAP or permutation importance summary:** <summary, if used>
```

A GREEN that trades interpretability for opacity (for example deep interactions added to a required-interpretable model) fails this check: flag it as a concern in the iteration file and ask the reviewer at once.

At Phase 3, add to the summary the feature importance trajectory (which features survived the run, which were dropped, how importance shifted) and a methodology audit (does the best iteration pass the methodology checks: no leakage, valid CV, assumptions met).

# Adoption
the new model configuration or feature set, the updated metric baseline, a note that this state was reached by the iterate loop (<style>) on <date> with the stop reason and iterations spent, and any methodology caveats surfaced by the Statistician

# Rules
- **Causal honesty.** Never treat a predictive metric improvement as a causal improvement inside a causal study.
- **Methodology over metric.** A GREEN on the metric that breaks an assumption is a RED.
- **Interpretability tracking** when the study requires it.
- **Reviewer is the Statistician.** Never skip a due Statistician review (every iteration attended, the §D.1 cadence unattended), even when results look obvious; ML Engineer ad hoc for production questions.
- **Be honest about proxies.** If a full retrain is not feasible, say so and document the proxy metric used.
