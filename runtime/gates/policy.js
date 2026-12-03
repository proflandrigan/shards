'use strict';
// Gate policies (E11.8): advisory | strict | phase | plan. Decides who must confirm a gate and records
// evidence / plan notices through the public machine API. Never confirms a gate that needs a human.
//
//  advisory (default): execute/final gates, plan approvals, plan amendments and requires_human gates need a human. Every other
//          kind (phase, handoff, checkpoint, confirm) is recorded as a checkpoint notice (proof tier
//          'advisory-notice') and the agent continues; evidence that fails or shows an anomaly needs a human,
//          and stays in force across re-requests until a human decides (a reopen after changes_requested starts fresh).
//  strict: every kind needs a human.
//  phase : phase/final/execute/handoff need a human. checkpoint/confirm with evidence.status 'pass'
//          are auto-recorded (proof tier 'auto-evidence'); fail/anomaly/no evidence -> human.
//  plan  : after a human confirms a plan approval, every kind becomes a notice
//          (proof tier 'plan-notice') until evidence fails/anomalies or the budget is exhausted.
//          Without a confirmed plan approval it behaves like 'phase'.
//
// Plan approvals are per run. A plan gate is the reserved id `plan-approval`, a scoped id
// `plan-approval.<run>`, or any gate requested with `plan_approval: "<run>"` (stored as
// `plan_run`; e.g. an agent's Phase 1 gate). The active plan for a gate is the most recently
// requested plan gate in the same project; it applies only once confirmed, so requesting a new
// run's plan gate suspends notices until a human confirms it. The notice budget is counted per
// plan gate (keyed by id and run).
//
// A plan gate whose run is an autonomous-research run of this session (`ar_start`, run_id == plan_run
// or the `plan-approval.<run>` suffix) gets a budget derived from the AR budget (issue #91, bug 13):
// max_gates >= iterations + 2 and max_minutes >= (AR start - plan approval) + budget.minutes + slack
// (one eval timeout + 30 min), so an overnight run cannot exhaust the plan budget before its own.
//
// A gate requested with `requires_human: true` is never a notice or auto-evidence under any policy
// (e.g. the AR Phase 3 adoption gate).
//
// Counters live in <session>/policy.json: {notices:int, plan_gate, started_at}.
const machine = require('./machine');
const { AMEND_RE } = require('../tasks/drift');

const PLAN_GATE_ID = 'plan-approval';
const NON_ADVANCING = ['checkpoint', 'confirm'];
// Under `advisory`, the kinds that still stop for a human: approving execution and the final sign-off.
const ADVISORY_HUMAN_KINDS = ['execute', 'final'];
const DEFAULT_POLICY = 'advisory';
const DEFAULT_MAX_GATES = 100;

// decide(policy, kind) -> what the policy allows for a kind in the best case.
function decide(policy, kind) {
  if (policy === 'strict') return 'human';
  if (policy === 'plan') return 'notice';
  if (policy === 'advisory') return ADVISORY_HUMAN_KINDS.includes(kind) ? 'human' : 'notice';
  return NON_ADVANCING.includes(kind) ? 'evidence' : 'human';
}

function evidenceOf(ev) {
  if (!ev || typeof ev !== 'object') return null;
  return ['pass', 'fail', 'anomaly'].includes(ev.status) ? ev : null;
}

// Stores evidence on the gate entry (any status) via the state store.
async function recordEvidence(session, entry, evidence, policy) {
  const ev = evidenceOf(evidence);
  if (!ev) return entry;
  const state = session.state || new (require('../state/store').StateStore)(session.root, session.sessionKey);
  let out = entry;
  await state.update('gates', (cur) => {
    const g = (cur.gates || {})[entry.id];
    if (g) { g.evidence = { ...ev, ts: new Date().toISOString(), ...(policy ? { policy } : {}) }; out = g; }
    return cur;
  });
  return out;
}

function isPlanGate(g) {
  if (!g || typeof g.id !== 'string') return false;
  return g.id === PLAN_GATE_ID || g.id.startsWith(`${PLAN_GATE_ID}.`) || !!g.plan_run;
}

function planKey(g) { return g.plan_run ? `${g.id}:${g.plan_run}` : g.id; }

// The plan gate governing `entry`: the most recently requested plan gate in the same project
// (unscoped legacy entries match any project). null when there is none.
function activePlan(session, entry) {
  const project = entry ? (entry.project || null) : undefined;
  let best = null;
  for (const g of machine.listGates(session)) {
    if (!isPlanGate(g)) continue;
    if (project !== undefined && g.agent && (g.project || null) !== project) continue;
    if (!best || String(g.requested_at || '') >= String(best.requested_at || '')) best = g;
  }
  return best;
}

function stateOf(session) {
  return session.state || new (require('../state/store').StateStore)(session.root, session.sessionKey);
}

const AR_SLACK_MINUTES = 30;

// The run a plan gate approves: `plan_run`, else the suffix of `plan-approval.<run>`.
function planRunOf(plan) {
  if (!plan) return null;
  if (plan.plan_run) return plan.plan_run;
  return typeof plan.id === 'string' && plan.id.startsWith(`${PLAN_GATE_ID}.`) ? plan.id.slice(PLAN_GATE_ID.length + 1) : null;
}

// The configured budget, raised to cover the AR run the plan approves (if any). Never lowers a limit.
function effectiveBudget(session, plan, budget) {
  const b = { ...(budget || {}) };
  const runId = planRunOf(plan);
  if (!runId) return b;
  let run = null;
  try {
    const runs = (stateOf(session).read('research') || {}).runs || {};
    run = runs[runId] || null;
    if (!run) {
      // AR fan-out (issue #91, H4): branch runs are keyed <run_id>/<branch>; cover the largest branch budget.
      const br = Object.values(runs).filter((r) => r && r.run_id === runId && r.budget);
      if (br.length) {
        const max = (k) => Math.max(...br.map((r) => Number(r.budget[k]) || 0));
        const first = br.slice().sort((x, y) => String(x.started_at).localeCompare(String(y.started_at)))[0];
        run = { ...first, budget: { iterations: max('iterations'), minutes: max('minutes') || null }, eval: { timeout_s: Math.max(...br.map((r) => Number(r.eval && r.eval.timeout_s) || 0)) } };
      }
    }
  } catch (_) { run = null; }
  if (!run || !run.budget) return b;
  const it = Number(run.budget.iterations);
  if (Number.isFinite(it)) b.max_gates = Math.max(b.max_gates != null ? b.max_gates : DEFAULT_MAX_GATES, it + 2);
  let mins = Number(run.budget.minutes);
  // An iterations-only AR budget still has to outlast a configured max_minutes: bound it by iterations x eval timeout
  // (x repeats), so an overnight run's gates do not fall back to human prompts mid-run.
  if (!(Number.isFinite(mins) && mins > 0) && Number.isFinite(it) && run.eval && Number(run.eval.timeout_s) > 0) {
    mins = Math.ceil((it * Number(run.eval.timeout_s) * (Number(run.eval.repeats) || 1)) / 60);
  }
  if (b.max_minutes != null && Number.isFinite(mins) && mins > 0) {
    const planStart = Date.parse(plan.decided_at || plan.updated_at);
    const runStart = Date.parse(run.started_at);
    const lead = Number.isFinite(planStart) && Number.isFinite(runStart) ? Math.max(0, (runStart - planStart) / 60000) : 0;
    const slack = AR_SLACK_MINUTES + (Number(run.eval && run.eval.timeout_s) || 0) / 60;
    b.max_minutes = Math.max(b.max_minutes, Math.ceil(lead + mins + slack));
  }
  b.ar_run = runId;
  return b;
}

// `cur`: policy state already read under the lock (apply() checks and increments in one update).
// `entry`: the gate being decided (scopes the plan to its project); omitted means any project.
function planStatus(session, budget, cur, entry) {
  const plan = activePlan(session, entry);
  if (!plan || plan.status !== 'confirmed') return { active: false };
  const key = planKey(plan);
  // Once every run of the AR plan has ended, its results are being adopted: the plan no longer covers any gate,
  // even one requested without requires_human (the Phase 3 adoption gate must reach a human).
  const arRun = planRunOf(plan);
  if (arRun) {
    let runs = [];
    try { runs = Object.values((stateOf(session).read('research') || {}).runs || {}).filter((r) => r && r.run_id === arRun); } catch (_) { runs = []; }
    if (runs.length && runs.every((r) => r.status === 'ended')) return { active: true, key, exhausted: `AR run ${arRun} has ended; adopting its results needs a human` };
  }
  budget = effectiveBudget(session, plan, budget);
  const st = cur || stateOf(session).read('policy') || {};
  // Notices count per plan gate: a counter left by another plan starts over at 0.
  const used = st.plan_gate && st.plan_gate !== key ? 0 : (Number(st.notices) || 0);
  const maxGates = budget && budget.max_gates != null ? budget.max_gates : DEFAULT_MAX_GATES;
  if (used >= maxGates) return { active: true, key, exhausted: `max_gates (${maxGates}) exhausted` };
  if (budget && budget.max_minutes != null) {
    const start = Date.parse(plan.decided_at || plan.updated_at);
    if (Number.isFinite(start) && (Date.now() - start) / 60000 >= budget.max_minutes) return { active: true, key, exhausted: `max_minutes (${budget.max_minutes}) exhausted` };
  }
  if (budget && budget.max_tool_calls != null && Number(st.tool_calls) >= budget.max_tool_calls) return { active: true, key, exhausted: `max_tool_calls (${budget.max_tool_calls}) exhausted` };
  return { active: true, key, used, maxGates, budget };
}

// apply(session, entry, evidence, {policy, budget}, deps) ->
//   { handled:false, reason? }                          (needs a human: fall through to normal tiers)
//   { handled:true, mode:'evidence'|'notice', entry, commit }
async function apply(session, entry, evidence, cfg = {}, deps = {}) {
  const policy = cfg.policy || DEFAULT_POLICY;
  const ev = evidenceOf(evidence);
  // Failing evidence already recorded on this pending request is sticky: re-requesting the gate with no
  // evidence (or with a later pass) must not turn it into a notice. Evidence older than the request
  // (a gate reopened after changes_requested) does not count.
  const prior = entry.status === 'pending' && entry.evidence && entry.evidence.status !== 'pass'
    && !(Date.parse(entry.evidence.ts) < Date.parse(entry.requested_at)) ? entry.evidence : null;
  // A later pass never overwrites the failing evidence of the same pending request (else a third re-request would wash it out).
  if (ev && !(prior && ev.status === 'pass')) entry = await recordEvidence(session, entry, ev, policy);
  if (entry.status !== 'pending') return { handled: false };
  if (isPlanGate(entry)) return { handled: false, reason: 'plan-approval needs a human' };
  if (entry.requires_human) return { handled: false, reason: 'requires_human: a human must confirm this gate' };
  // A plan amendment (`<agent>-amend-<n>`) changes the approved plan: always a human, whatever the flag says.
  if (AMEND_RE.test(String(entry.id))) return { handled: false, reason: 'plan amendment: a human must confirm this gate' };
  if (policy === 'strict') return { handled: false, reason: 'strict policy: human required' };
  const failedEv = prior || (ev && ev.status !== 'pass' ? ev : null);
  const failed = !!failedEv;

  if (policy === 'advisory') {
    if (failed) return { handled: false, reason: `evidence ${failedEv.status}: human required` };
    if (ADVISORY_HUMAN_KINDS.includes(entry.kind)) return { handled: false, reason: `advisory policy: a human confirms ${entry.kind} gates` };
    const { entry: done, commit } = await machine.confirmGate(session, entry.id, { decision: 'confirmed', proof: { tier: 'advisory-notice', level: 0, ts: new Date().toISOString(), policy: 'advisory' }, ...(ev && ev.summary ? { note: ev.summary } : {}) }, deps);
    return { handled: true, mode: 'notice', entry: done, commit: commit || done.commit || null };
  }

  if (policy === 'plan') {
    const ps = planStatus(session, cfg.budget, undefined, entry);
    if (ps.active) {
      if (failed) return { handled: false, reason: `evidence ${failedEv.status}: human required` };
      if (ps.exhausted) return { handled: false, reason: `budget exhausted: ${ps.exhausted}` };
      // Re-check the budget under the policy lock so concurrent gates cannot overspend it.
      let exhausted = null; let key = ps.key;
      await stateOf(session).update('policy', (cur) => {
        const inner = planStatus(session, cfg.budget, cur, entry);
        exhausted = !inner.active ? 'plan approval no longer active' : (inner.exhausted || null);
        if (exhausted) return cur;
        key = inner.key;
        if (cur.plan_gate && cur.plan_gate !== key) cur.notices = 0;
        cur.notices = (Number(cur.notices) || 0) + 1; cur.plan_gate = key; return cur;
      });
      if (exhausted) return { handled: false, reason: `budget exhausted: ${exhausted}` };
      const { entry: done, commit } = await machine.confirmGate(session, entry.id, { decision: 'confirmed', proof: { tier: 'plan-notice', level: 0, plan_gate: key, ts: new Date().toISOString() }, ...(ev && ev.summary ? { note: ev.summary } : {}) }, deps);
      return { handled: true, mode: 'notice', entry: done, commit: commit || done.commit || null };
    }
  }
  // phase behaviour (also plan without a confirmed plan approval)
  if (decide('phase', entry.kind) === 'evidence' && ev && ev.status === 'pass' && !failed) {
    const { entry: done, commit } = await machine.confirmGate(session, entry.id, { decision: 'confirmed', proof: { tier: 'auto-evidence', level: 0, ts: new Date().toISOString(), policy: 'phase' }, ...(ev.summary ? { note: ev.summary } : {}) }, deps);
    return { handled: true, mode: 'evidence', entry: done, commit: commit || done.commit || null };
  }
  return { handled: false, reason: NON_ADVANCING.includes(entry.kind) ? (ev ? `evidence ${ev.status}: human required` : 'no evidence: human required') : 'human required' };
}

// Resolve the gates config for a tool call. Fails closed: if the config cannot be loaded or
// validated, the policy is `strict` (every gate needs a human) and the error is returned so the
// tool result can surface it. A missing getConfig (no config in play) keeps the defaults.
function resolveGatesConfig(ctx) {
  if (!ctx || typeof ctx.getConfig !== 'function') return { gates: {}, error: null };
  try {
    const c = ctx.getConfig();
    return { gates: (c && c.config && c.config.gates) || {}, error: null };
  } catch (e) {
    return { gates: { policy: 'strict' }, error: (e && e.message) || String(e) };
  }
}

module.exports = { resolveGatesConfig, PLAN_GATE_ID, DEFAULT_POLICY, ADVISORY_HUMAN_KINDS, DEFAULT_MAX_GATES, decide, recordEvidence, isPlanGate, activePlan, planRunOf, effectiveBudget, planStatus, apply };
