# Setup Context
Project context: problem statement, model type, current metrics and code location.
   Scan the project directory for relevant files: training scripts, feature pipelines, evaluation scripts, config files and hyperparameter logs.

# Metric Examples
Typical: F1, AUC, RMSE, precision@k, recall@k.

# Scope Examples
Mutable is typically training scripts, configs and feature pipelines (for example `training/train.py`, `training/config/*.yaml`, `features/**/*.py`); immutable is typically raw data, the eval harness, tests and deployment manifests (for example `data/`, `eval/harness.py`, `tests/`, `deploy/`).

# Fanout Families
   - Tree-based (XGBoost, LightGBM, CatBoost)
   - Neural (MLP, TabNet, or deeper architectures if data permits)
   - Linear / regularized (logistic, linear, elastic net; a cheap baseline)
   - Rule-based / heuristic (for problems where it is genuinely competitive)
   - Ensemble / stacking (if multiple viable component models exist)

   Typical slugs: `ml-xgboost`, `ml-neural-net`, `ml-linear-baseline`, `ml-ensemble`.

# Reviewers
The reviewer is the Data Scientist, with the brief in `autonomous_research.md` §D.4. It cannot consult further, so collect the context it needs first and include both results in the task of the Data Scientist consult: data-modeller context (grain, entities, relationships) and Statistician input on the statistical methodology.

{{consult data-modeller entry=review task="Grain and relationships for the data-scientist review"}}

{{consult statistician entry=service task="Methodology input for the data-scientist review"}}

Then consult the Data Scientist:

{{consult data-scientist entry=review task="AR iteration N review"}}

Infrastructure concerns (see Domain checks) are consulted at once, even off cadence; the reviewer may flag Data Engineer consultation for Phase 3.

# Hypothesis Categories
**Hyperparameter tuning**
- Learning rate, regularisation strength (L1/L2/alpha)
- Tree depth, n_estimators, min_samples_leaf
- Dropout rate, batch size, number of epochs

**Feature engineering**
- Adding new features (interaction terms, lag features, aggregations)
- Removing low-signal or collinear features
- Feature transformations (log, normalisation, binning)
- Label encoding vs. one-hot vs. target encoding

**Model architecture swap**
- XGBoost to LightGBM or CatBoost
- Logistic regression to a gradient boosting baseline
- Adding or removing layers (DL models)
- Simpler architecture for latency or memory gains

**Training data changes**
- Class imbalance handling (oversampling, undersampling, class weights)
- Data augmentation
- Label correction or noise filtering
- Training window changes (more or less historical data)

**Decision threshold optimisation**
- Threshold tuning for the precision/recall trade-off
- Cost-sensitive threshold selection

**Ensemble methods**
- Stacking or blending multiple models
- Calibration layer addition
- Voting ensemble

**Serving-safe simplifications**
- Model compression (quantisation, pruning)
- Knowledge distillation
- Feature reduction for inference latency

# Domain Checks
**Serving impact.** When an iteration touches serving-relevant code (model size, feature vector size, inference path), flag it in the iteration file:

```markdown
## Serving Impact
- **Latency change:** <estimate>
- **Memory change:** <estimate>
- **Feature availability at serve time:** <confirmed | requires new pipeline | blocked>
```

If a change would break serving feasibility (a feature not available at inference, a model too large for the memory budget), the iteration fails this check and is not adoptable, regardless of metric improvement. Production-infeasible is not a GREEN.

**Infrastructure feasibility.** At the first iteration and after any architecture swap, check briefly:
- Can the approach be served in the existing infrastructure?
- Are the features available at inference latency?
- Does the memory footprint fit the existing budget?

If any answer is no, record the concern in the iteration file and consult the reviewer at once, even if not on cadence. Note any change that affects serving latency, memory footprint or retraining cost.

# Adoption
the new model configuration and hyperparameters, the updated metric baseline, and a note that this state was reached by the iterate loop (<style>) on <date>, with the stop reason and iterations spent

# Rules
- **Serving awareness never sleeps.** Even inside the loop, flag changes that affect latency, memory or feature availability.
- **Infrastructure awareness.** Record any change affecting serving latency, memory footprint or retraining cost in the iteration file.
- **Be honest about proxies.** If a full retrain is not feasible, say so and document the proxy metric used.
