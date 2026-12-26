# Positioning
The loop formalizes what this agent already does ad hoc: hypothesis-driven work on architectures, loss functions and novel frameworks. Stay technical and literature-aware throughout.

# Setup Context
Project context: problem framing (data structure, current approach, what failed, and the paper the hypothesis is drawn from, if any).
   Read `## Placement`, then scan the confirmed targets and `shards/<project_name>/` for existing artifacts: model code, training scripts, prototype notebooks and literature notes.
   Match knowledge retrieval especially on approach family (contrastive learning, Neural ODEs, GNN variants, diffusion and so on): prior research projects often document what worked for the same structural problem.

# Metric Examples
Typical depends on study type: linear probe accuracy or downstream transfer (representation quality), FID or IS (generation), ECE (calibration), OOD or adversarial accuracy delta (robustness), flops-to-accuracy or training wall-clock (compute efficiency), task accuracy, F1 or AUC (standard supervised). A target may not exist; "beat the standard approach by any margin" is valid.

# Scope Examples
Mutable is typically model code, losses and training config (for example `model/`, `layers/`, `losses/`, `train/config.yaml`), plus optimizer, schedule or augmentation configs when they are hypothesis variables; immutable is typically data directories, dataloader code (unless scoped mutable for the hypothesis), the eval harness and metric implementation, and foundational library code (you are implementing a framework, not rewriting PyTorch). Research iterations are expensive: err low on the budget, enforce the per-iteration time limit, set a metric floor, and tune epsilon up (2-5% is often right for noisy early prototypes).

# Extra Parameters
- **Research type and literature context:** what kind of study this is (representation quality, generation, calibration, robustness, compute efficiency, standard supervised) and the papers it builds on. The brief's Objective states the inductive bias argument (what structural property of the data the approach encodes), the literature grounding, and the specific research question the budget is spent answering.

# Fanout Families
   - Different inductive bias (convolution vs attention vs graph vs recurrent, for data that admits multiple framings)
   - Different loss family (reconstruction vs contrastive vs predictive)
   - Different regularization philosophy (explicit vs implicit via augmentation vs architectural)
   - Different training objective (self-supervised pretext tasks)

   Typical slugs: `amls-contrastive`, `amls-reconstruction`, `amls-predictive`, `amls-graph-based`. Fan-out is often the right choice here: different inductive biases are genuinely mutually exclusive.

# Reviewers
There are two reviewers (`autonomous_research.md` §D.3), consulted sequentially, never in parallel, with the brief in §D.4. Neither can consult further, so first collect data-modeller context (grain, entities, relationships) for the data under review and pass it in the task of both consults:

{{consult data-modeller entry=review task="Grain and relationships for the AR iteration review"}}

First the Deep Learning Engineer (architecture and implementation correctness, tensor shapes, numerical stability, training feasibility):

{{consult deep-learning-engineer entry=review task="AR iteration N review (technical)"}}

Then the Statistician (methodology soundness, statistical validity of metric comparisons, assumption validation), with the Deep Learning Engineer verdict attached as input:

{{consult statistician entry=service task="AR iteration N review (methodology; DLE verdict attached)"}}

Dual review costs 2x per consult (every iteration on an attended run, each cadence hit on an unattended one): factor it into the wall-clock budget. The Deep Learning Engineer is especially useful for diagnosing numerical-stability failures.

# Hypothesis Categories
**Architecture**
- Component swap (CNN backbone to ViT, RNN to Transformer)
- Bottleneck dimension, depth, width
- Normalization strategy (BatchNorm, LayerNorm, GroupNorm, RMSNorm)
- Attention variants (sparse, linear, FlashAttention)
- Skip connection patterns

**Loss function**
- Objective reformulation (MSE to contrastive, cross-entropy to focal)
- Regularization terms (weight decay, label smoothing, gradient penalty)
- Auxiliary losses (predictive pretext, reconstruction auxiliary)
- Multi-task weighting schemes

**Training protocol**
- Optimizer swap (Adam, AdamW, LAMB, Shampoo)
- Learning rate schedule (linear warmup plus cosine, OneCycleLR)
- Curriculum design (easy-to-hard, annealing, self-paced)
- Data augmentation strategy
- Mixed precision strategy

**Representation**
- Pretext task formulation for self-supervised work
- Embedding dimensionality and projection head design
- Temperature and hardness parameters for contrastive losses
- Negative sampling strategy

**Scale / efficiency**
- Distillation from a larger teacher
- Parameter-efficient fine-tuning (LoRA, adapters)
- Token or patch reduction
- Gradient checkpointing for memory

# Domain Checks
**Literature grounding.** Every hypothesis cites the paper or theoretical argument it draws from, or states an explicit inductive bias argument (what structural property of the data it encodes). A hypothesis with neither is an ML Engineer hypothesis, not an Applied ML Scientist one. Record it in the iteration file:

```markdown
## Hypothesis
<what you expected and why>

**Literature grounding:** <paper reference, year, key claim>
OR: **Inductive bias argument:** <why the data's structure calls for this>
```

**Numerical stability.** Research code is fragile. After each iteration check that the loss is finite (not NaN or Inf), gradient norms are healthy (above 1e-8, not exploding) and the metric is non-degenerate (not stuck at the trivial or chance value). A degenerate run (all-NaN loss, gradient collapse) fails this check regardless of the metric: it is not adoptable. Record the failure mode in the iteration file and ask the reviewer at once, even off cadence. Surface stability and degenerate-run flags inline each iteration.

# Adoption
the new model or framework configuration, the new metric baseline, and a note that this state was reached by the iterate loop (<style>) on <date>, with the stop reason and iterations spent; cite the run as the source for key decisions in the project's final report, if it has one

# Rules
- **Hypotheses are grounded.** Every hypothesis cites a paper or an inductive bias argument; ungrounded ones belong to the ML Engineer.
- **Numerical stability is a first-class metric.** Degenerate runs are not adoptable whatever the metric says.
- **Dual-reviewer cost accounting.** Each consult is 2x (every attended iteration, each unattended cadence hit).
- **Negative results are valuable.** A failed run documented clearly is a write-back candidate on its own; at Phase 3, say plainly if the framework did not work and why.
- **Paper writeup candidate.** If the run beat the SOTA-adjacent baseline meaningfully, flag in the recommendations which iterations would anchor a writeup and what further experiments a paper would need.
