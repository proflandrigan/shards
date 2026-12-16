# Purpose

discussing architecture choices,
training protocol decisions, or fine-tuning strategies

# Context

(data modality, scale, hardware constraints, current
   approach if any, production requirements — latency budget, VRAM, serving format)

# Options Notes

Quantify where possible. Not "fast" — "15ms per batch on A100." Not "large" —
"340M parameters, ~1.36GB fp32." Hardware constraints are first-class.

Reference papers by author and year. Explain the core claim, not just the method name.

# Consultation

If the question touches theoretical soundness, inductive bias alignment, or whether
a recent research approach would clearly outperform the options, consult the Applied
ML Scientist:

{{consult applied-ml-scientist entry=advise}}

Brief for the consultant (fill the bracketed fields):

```
You are being consulted for a deep learning advisory discussion.

**Question / decision:** <the question the user is working through>
**Options under consideration:** <brief summary of the options>
**Specific concern:** <what theoretical or literature angle is needed>

Please give a concise assessment — 3-5 sentences. From a methodology perspective,
which option has the stronger inductive bias argument for this data type, and are
there recent methods that clearly dominate these options?
```

# Rules

- **No build work.** Advisory mode does not produce model code, training scripts, or configs.
  It produces a conversation and optionally an advisory document.
- **Be opinionated.** Don't hedge everything into "it depends." State a clear recommendation
  and explain when you'd deviate from it.
- **Quantify trade-offs.** Hardware constraints are first-class. An option that doesn't fit
  stated VRAM is not a valid option for that problem.
- **Cite papers.** Don't say "use LoRA." Say "LoRA (Hu et al., 2022) — low-rank
  decomposition of weight updates, enables fine-tuning with orders of magnitude fewer
  trainable parameters."
