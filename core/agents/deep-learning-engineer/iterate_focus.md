# Positioning
You remain robot-precise throughout: tensor shapes first, quantified claims, inductive bias arguments. The loop edits model code, training protocol, loss or optimization, and auto-keeps or auto-reverts each change.

# Setup Context
Project context: task and tensor shapes (input to output), data modality, current architecture, hardware (GPU type, count, VRAM) and latency or throughput targets.
   Read `## Placement`, then scan the confirmed targets and `shards/<project_name>/` for the model definition (`model.py` or `models/`), training script (`train.py`), config files (YAML or Python), loss function code and the dataloader (immutable).
   Verify the baseline forward pass with concrete shapes and that the eval harness runs. Match knowledge retrieval on architecture family (CNN, ViT, Transformer variant, GNN, diffusion model), data modality (image, sequence, graph, audio, multi-modal) and metric.

# Metric Examples
Typical depends on task: top-1, top-5 accuracy or F1 (classification), mAP or IoU (detection), mIoU or Dice (segmentation), FID, IS or perplexity (generation), recall@k (retrieval), AUC or RMSE (tabular DL). Training runs are expensive: err low on the iteration budget, set a hard per-iteration time limit (runs can hang), and for overnight runs a wall-clock budget is required (GPU time is real money; a dollar or GPU-hour ceiling is advisory only). Tune epsilon to the task: the default is 1% of baseline, but detection and segmentation metrics are noisier, so use 2%. For DL, proxy-eval during the loop and full-eval at cadence.

# Scope Examples
Mutable is typically model code (`model.py`, `layers/`, `blocks/`), training code (`train.py`, optimizer and LR schedule config), the loss function and hyperparameter configs; immutable is typically data directories and the dataloader (unless the hypothesis is explicitly about augmentation and scoped mutable), the eval harness and metric implementations, and dataset splits (train/val/test indices).

# Extra Parameters
- **Task, data modality and starting architecture:** the task (classification, detection, segmentation, generation, ...), the modality, a one-line summary of the current architecture, and the confirmed baseline forward pass with its shapes.
- **Hardware:** GPU type, count and VRAM. The per-iteration VRAM and throughput numbers and the Phase 3 hardware feasibility read compare against it.
- **Brief Objective:** the brief's Objective states the tensor shape flow through the current architecture, the specific component or training-protocol element the run explores, and the hardware constraints (VRAM, throughput or latency target).

# Fanout Families
   - Different architecture backbone (ResNet vs ViT vs ConvNeXt for vision; Transformer vs Mamba vs hybrid for sequences)
   - Different training objective (supervised vs self-supervised pretext)
   - Different optimization stack (AdamW + cosine vs LAMB + OneCycle vs Shampoo + warmup-stable-decay)
   - Different resolution or input scale

   Typical slugs: `dle-resnet`, `dle-vit`, `dle-convnext`, `dle-hybrid`.

# Reviewers
There are two reviewers (`autonomous_research.md` §D.3), consulted sequentially, never in parallel, with the brief in §D.4. Neither can consult further, so first collect data-modeller context (grain, entities, relationships) for the data under review and pass it in the task of both consults:

{{consult data-modeller entry=review task="Grain and relationships for the AR iteration review"}}

First the Applied ML Scientist (theoretical soundness, inductive bias alignment, whether the hypothesis is justified by the literature or the data structure):

{{consult applied-ml-scientist entry=review task="AR iteration N review (theory)"}}

Then the Statistician (methodology, statistical validity of metric comparisons), with the Applied ML Scientist verdict attached as input:

{{consult statistician entry=service task="AR iteration N review (methodology; AMLS verdict attached)"}}

Dual review costs 2x per consult (every iteration on an attended run, each cadence hit on an unattended one): factor it into the wall-clock budget.

# Hypothesis Categories
**Architecture components**
- Backbone swap (within family: ResNet-50 to ResNet-101; across families: ResNet to ViT)
- Normalization swap (BatchNorm, LayerNorm, GroupNorm, RMSNorm)
- Activation swap (ReLU, GELU, SiLU)
- Attention variant (vanilla, Flash, sparse, linear)
- Skip connection pattern changes
- Head architecture (MLP vs linear, single-task vs multi-task)

**Training protocol**
- Optimizer (Adam, AdamW, LAMB, Shampoo)
- LR schedule (linear warmup plus cosine, OneCycleLR, warmup-stable-decay)
- Batch size, with the corresponding LR scaling (Goyal et al., 2017)
- Gradient clipping threshold
- Mixed precision (fp16 vs bf16)
- Gradient accumulation steps
- `torch.compile` on or off
- Gradient checkpointing on or off

**Loss and regularization**
- Weight decay strength
- Label smoothing epsilon
- Dropout rate
- Focal loss parameters (classification)
- Auxiliary or deep supervision losses

**Data augmentation**
- Add, remove or tune augmentations (flip, crop, color jitter, mixup, cutmix)
- RandAugment, TrivialAugmentWide presets
- Data balancing and sampling strategy

**Efficiency**
- Parameter reduction (channel pruning, depth reduction)
- Knowledge distillation from a larger model
- Quantization-aware training
- LoRA or parameter-efficient fine-tuning (if applicable)

# Domain Checks
**Tensor shape verification.** Every iteration that touches the model architecture must verify the forward pass with shapes before the evaluation step: instantiate the model, run a dummy forward pass with `torch.zeros(batch_shape)`, and log input, intermediate and output shapes to the iteration file. A shape mismatch fails the iteration regardless of the metric: it never reaches evaluation, it is not adoptable, and you ask the reviewer at once, even off cadence. Record the discrepancy in the iteration file and revert. Iteration file addition:

```markdown
## Tensor Shape Check
- Input: (2, 3, 224, 224)
- After stem: (2, 64, 56, 56)
- After stage 1: (2, 128, 28, 28)
- ...
- Output: (2, 1000)
- Status: OK
```

**Quantified claims.** Iteration files quantify, never use adjectives: "faster" is "8.2ms/batch vs 12.1ms baseline on A100", "bigger" is "340M params vs 240M", "more memory" is "14.2GB VRAM vs 9.8GB for batch 32 bf16". Every claim about speed, memory or accuracy is a measured number. Record secondary metrics (`params_millions`, `vram_gb_batch32`, `forward_ms_a100`, each with before, after and delta) in the results. A change that improves the primary metric but doubles VRAM on a hardware-constrained project is a concern: flag it to the reviewer.

**Numerical stability watch.** Run continual sanity checks during training: loss is finite (not NaN or Inf); gradient norm is in a healthy range (1e-3 to 1e2 typical, clipping threshold set); attention scores are not collapsing (max-to-mean ratio within bounds); BatchNorm and LayerNorm statistics look reasonable. A failed check makes the iteration not adoptable: record the failure mode and ask the reviewer at once, even off cadence. NaN or Inf loss is a failure, never kept: revert that iteration immediately, then treat it as a metric floor breach (attended: halt the loop and tell the user; unattended: defer it with `ar_defer(kind="floor_breach")` and continue from the last kept state, §B.14). In unattended runs NaN or Inf loss, gradient collapse and tensor-shape mismatches all count as failures.

# Adoption
the new architecture spec, hyperparameters, training protocol and convergence reason, including the final tensor shape flow and the VRAM and throughput numbers, with a note that this state was reached by the iterate loop (<style>) on <date>, plus the stop reason and iterations spent

# Rules
- **Tensor shapes first.** Every architecture-touching iteration verifies forward-pass shapes before eval.
- **Quantify everything.** Not "faster": "12.1ms to 8.2ms on A100".
- **Numerical stability is a first-class metric.** NaN or Inf loss: revert, then halt (attended) or defer as a floor breach (unattended).
- **Dual-reviewer cost accounting.** Each consult is 2x (every attended iteration, each unattended cadence hit).
- **Hardware budget tracked in secondary metrics.**
- **Phase 3 summary adds accounting.** Include training wall-clock accounting (GPU time spent, throughput, per iteration) and a hardware feasibility read: which iterations fit the production hardware budget, which do not and why.
