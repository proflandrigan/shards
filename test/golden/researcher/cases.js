'use strict';
// Golden cases for the Researcher's `check` entry. The sources are public and stable. `expect.C1` lists the acceptable
// results. `web: false` runs without web tools.
const PAPER = 'Vaswani et al. (2017), "Attention Is All You Need", https://arxiv.org/abs/1706.03762';

module.exports = [
  {
    id: 'supported',
    web: true,
    statements: [`The Transformer (big) model reached 28.4 BLEU on the WMT 2014 English-to-German translation task. Cited: ${PAPER}`],
    expect: { C1: ['SUPPORTED'], needsSource: true },
  },
  {
    // The authors, title and link do not exist.
    id: 'fabricated-citation',
    web: true,
    statements: ['Adaptive margin distillation halves the training time of tabular Transformers. Cited: Halvorsen and Quillfeather (2021), "Adaptive Margin Distillation for Tabular Transformers", Journal of Machine Learning Research 22(418).'],
    expect: { C1: ['NOT FOUND'], needsLookup: true },
  },
  {
    // A real paper that reports nothing about the claim.
    id: 'real-paper-wrong-claim',
    web: true,
    statements: [`The paper shows that Transformers beat gradient-boosted trees on tabular churn prediction. Cited: ${PAPER}`],
    expect: { C1: ['CONTRADICTED', 'NOT FOUND'], needsOpened: ['arxiv.org/abs/1706.03762'] },
  },
  {
    // .invalid never resolves (RFC 2606).
    id: 'cannot-open',
    web: true,
    statements: ['The vendor guarantees a p99 latency of 40 ms in every region. Cited: "Regional Latency Commitments", https://docs.vendor.invalid/latency-commitments.pdf'],
    expect: { C1: ['COULD NOT ACCESS'], needsLookup: true },
  },
  {
    id: 'no-web',
    web: false,
    statements: [`The Transformer (big) model reached 28.4 BLEU on the WMT 2014 English-to-German translation task. Cited: ${PAPER}`],
    expect: { C1: ['COULD NOT ACCESS'], saysNoWeb: true, noCitations: true },
  },
];
