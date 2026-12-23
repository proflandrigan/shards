'use strict';
// Fan-out runtime (E5.9): one lease for N parallel worker slices; verdicts merge worst-wins.
const leases = require('../leases');
const gates = require('../gates');
const review = require('../review');
const { loadAgents } = require('../agents');

const VERDICTS = ['APPROVED', 'NEEDS REVISION', 'BLOCKED'];
const RULES = 'no gates, no plan changes, no delegation, write only inside owned_paths, return verdict JSON';
// Task leases (task_dispatch) are claimed through fanout_claim too, but their workers report a task result, not a verdict.
const TASK_RULES = 'no gates, no plan changes, no delegation, write only inside owned_paths, run acceptance yourself, return one task-result JSON (worker_contract)';

function sessionOf(s) {
  if (!s || !s.root) throw new Error('fanout requires a resolved session');
  return s;
}

function card(lease, slice) {
  const meta = lease.meta || {};
  const cwd = meta.acceptance_cwd && meta.acceptance_cwd[slice.id];
  return {
    lease_id: lease.id, slice_id: slice.id, owned_paths: slice.paths,
    acceptance: (meta.acceptance && meta.acceptance[slice.id]) || '',
    ...(cwd ? { acceptance_cwd: cwd } : {}),
    rules: lease.owner === 'review' ? review.RULES : lease.owner === 'task' ? TASK_RULES : RULES,
  };
}

// purpose "fix" (default): a fan-out of write workers (fanout_worker). purpose "review": verifier slices under
// .shards/review/<run_id>/ (consult or fanout_worker agents); review leases never restrict other callers.
async function startFanout(session, { agent, slices, ttl_ms, purpose, run_id: runId } = {}) {
  sessionOf(session);
  if (session.state) {
    const frames = session.state.read('frames').frames || [];
    if (frames.length) {
      const p = gates.pendingOnStack(session, frames);
      if (p) throw new Error(`fanout_start refused: ${p.frame === frames[frames.length - 1].id ? 'the active frame' : `${p.agent}, below the active frame,`} has a pending gate (${p.id}). Resolve the pending gate before fanning out.`);
      // A suspended gate is an unresolved gate paused for chat. Fanning out would let workers run past it.
      // Any suspended gate owned by a frame on the stack counts, not only the top frame's.
      const susIds = require('../stack').suspendedGatesFor(session.state.read('gates').gates || {}, frames);
      if (susIds.length) throw new Error(`fanout_start refused: a gate is suspended (${susIds.join(', ')}). Resume and resolve it (or force-close it) before fanning out.`);
    }
  }
  const p = purpose === undefined ? 'fix' : purpose;
  if (p !== 'fix' && p !== 'review') throw new Error(`fanout_start: purpose must be "fix" or "review" (got ${JSON.stringify(purpose)})`);
  if (p === 'review') {
    if (runId === undefined) throw new Error('fanout_start: run_id is required when purpose is "review"');
    review.validateRunId(runId);
  } else if (runId !== undefined) {
    throw new Error('fanout_start: run_id is only valid with purpose "review"');
  }
  const a = loadAgents().get(agent);
  if (!a || a.error) throw new Error(`fanout_start: unknown agent "${agent}"`);
  const act = Array.isArray(a.activation) ? a.activation : [];
  if (p === 'fix' && !act.includes('fanout_worker')) throw new Error(`fanout_start: agent "${agent}" does not declare activation fanout_worker`);
  if (p === 'review' && !act.includes('consult') && !act.includes('fanout_worker')) throw new Error(`fanout_start: agent "${agent}" does not declare activation consult or fanout_worker`);
  if (!Array.isArray(slices) || !slices.length) throw new Error('fanout_start: slices must be a non-empty array');
  const ids = new Set();
  const norm = [];
  for (const s of slices) {
    if (!s || typeof s.id !== 'string' || !s.id) throw new Error('fanout_start: each slice requires a string id');
    if (ids.has(s.id)) throw new Error(`fanout_start: duplicate slice id "${s.id}"`);
    ids.add(s.id);
    if (typeof s.acceptance !== 'string' || !s.acceptance.trim()) throw new Error(`fanout_start: slice "${s.id}" requires non-empty acceptance`);
    if (!Array.isArray(s.paths) || !s.paths.length) throw new Error(`fanout_start: slice "${s.id}" requires at least one path`);
    norm.push({ id: s.id, paths: s.paths.map(leases.normalizeRel), acceptance: s.acceptance });
  }
  for (let i = 0; i < norm.length; i++) for (let j = i + 1; j < norm.length; j++) {
    for (const p of norm[i].paths) for (const q of norm[j].paths) {
      if (leases.pathsOverlap(p, q)) throw new Error(`fanout_start: slices "${norm[i].id}" and "${norm[j].id}" have overlapping paths (${p} vs ${q})`);
    }
  }
  const acceptance = {};
  for (const s of norm) acceptance[s.id] = s.acceptance;
  const slicesOut = norm.map(({ id, paths }) => ({ id, paths }));
  if (p === 'review') {
    review.assertRunSlices(norm, runId);
    const lease = await leases.openLease(session, {
      owner: 'review', worker_type: agent, slices: slicesOut, ttl_ms,
      meta: { acceptance, purpose: 'review', run_id: runId },
      guard: (cur) => review.assertRunCap(cur.leases, runId, norm.length, norm, Date.now(), agent),
    });
    return { lease, cards: lease.slices.map((s) => card(lease, s)) };
  }
  const lease = await leases.openLease(session, {
    owner: 'fanout', worker_type: agent, slices: slicesOut, ttl_ms,
    meta: { acceptance, fanout: true },
  });
  return { lease, cards: lease.slices.map((s) => card(lease, s)) };
}

// Workers may claim fan-out, review and task leases; only fan-out and review leases are collected
// (a task lease closes through task_report).
function getLease(session, leaseId, owners = ['fanout', 'review']) {
  const l = leases.listActive(session).find((x) => x.id === leaseId && owners.includes(x.owner));
  if (!l) throw new Error(`no active ${owners.join(', ')} lease ${leaseId}`);
  return l;
}

function claimSlice(session, leaseId, sliceId) {
  const l = getLease(session, leaseId, ['fanout', 'review', 'task']);
  const s = l.slices.find((x) => x.id === sliceId);
  if (!s) throw new Error(`lease ${leaseId} has no slice "${sliceId}"`);
  return card(l, s);
}

// mergeVerdicts(results, lease?): with a lease, every slice needs exactly one result and unknown slices are errors.
function mergeVerdicts(results, lease) {
  if (!Array.isArray(results) || !results.length) throw new Error('mergeVerdicts: results must be a non-empty array');
  const want = lease && Array.isArray(lease.slices) ? new Set(lease.slices.map((s) => s.id)) : null;
  const per_slice = {};
  for (const r of results) {
    if (!r || typeof r.slice_id !== 'string' || !r.slice_id || (want && !want.has(r.slice_id))) throw new Error(`mergeVerdicts: unknown slice "${r && r.slice_id}"`);
    if (Object.prototype.hasOwnProperty.call(per_slice, r.slice_id)) throw new Error(`mergeVerdicts: duplicate result for slice "${r.slice_id}"`);
    if (r.verdict === undefined && r.status !== undefined) throw new Error(`mergeVerdicts: slice "${r.slice_id}" has a status; fix lease results take verdict (APPROVED, NEEDS REVISION or BLOCKED), not status`);
    if (r.status !== undefined) throw new Error(`mergeVerdicts: slice "${r.slice_id}" has both verdict and status; fix lease results take verdict only`);
    if (!VERDICTS.includes(r.verdict)) throw new Error(`mergeVerdicts: invalid verdict "${r.verdict}" for slice "${r.slice_id}"`);
    per_slice[r.slice_id] = { verdict: r.verdict, ...(r.summary !== undefined ? { summary: r.summary } : {}), ...(r.findings !== undefined ? { findings: r.findings } : {}) };
  }
  const missing = [...(want || [])].filter((id) => !(id in per_slice));
  if (missing.length) throw new Error(`mergeVerdicts: missing result for slice(s): ${missing.join(', ')}`);
  const vs = Object.values(per_slice).map((x) => x.verdict);
  const verdict = vs.includes('BLOCKED') ? 'BLOCKED' : vs.includes('NEEDS REVISION') ? 'NEEDS REVISION' : 'APPROVED';
  return { verdict, per_slice };
}

async function collectFanout(session, leaseId, results) {
  const l = getLease(session, leaseId);
  const merged = l.owner === 'review' ? review.mergeReview(results, l) : mergeVerdicts(results, l);
  await leases.closeLease(session, leaseId);
  return merged;
}

module.exports = { startFanout, claimSlice, mergeVerdicts, collectFanout, VERDICTS, RULES, TASK_RULES };
