'use strict';
// Gate state machine (E11.1). State lives in <session>/gates.json = {gates: {<id>: Entry}}.
// Frames are owned by runtime/stack.js; gates reference them by `frame` id only.
// All mutations run inside state.update('gates', fn); fn is synchronous and does no slow work.
const path = require('path');
const { StateStore } = require('../state/store');
const { operatorConfirmLines } = require('./confirm-command');
const { parkedElsewhere } = require('../stack');

const KINDS = ['phase', 'final', 'execute', 'handoff', 'checkpoint', 'confirm'];
const ADVANCING_KINDS = ['phase', 'final', 'execute', 'handoff'];

function now() { return new Date().toISOString(); }
function storeOf(session) {
  if (!session || !session.root) throw new Error('session.root required');
  if (session.state) return session.state;
  if (!session.sessionKey) throw new Error('session.sessionKey required');
  return new StateStore(session.root, session.sessionKey);
}
function transition(e, to, by) {
  e.history = e.history || [];
  e.history.push({ ts: now(), from: e.status, to, ...(by ? { by } : {}) });
  e.status = to;
  e.updated_at = now();
}
function requireProof(proof, what) {
  if (!proof || typeof proof !== 'object' || typeof proof.tier !== 'string' || !proof.tier.trim()) {
    throw new Error(`${what} requires human proof (object with non-empty string tier)`);
  }
}

// A gate entry belongs to one agent/project/track; confirmed ids only count within that scope.
// `scope` is a frame ({agent, project, track}). Entries from older gates.json lack nothing new.
function sameScope(entry, scope) {
  // Entries with no recorded agent predate scoping (or were hand-built): treat them as unscoped.
  if (entry && !entry.agent) return true;
  return !!entry && entry.agent === scope.agent && (entry.project || null) === (scope.project || null)
    && (!entry.track || !scope.track || entry.track === scope.track);
}

// How to get back to a frame below the top one; '' when it is the top or not on the stack. Counted, because
// return(to=<agent>) stops at the topmost frame of that agent.
function returnsTo(frames, frameId) {
  const list = frames || [];
  const i = list.findIndex((f) => f.id === frameId);
  const n = list.length - 1 - i;
  if (i < 0 || n < 1) return '';
  return n === 1 ? 'call return once' : `call return ${n} times`;
}

// returnsTo, plus the gates above that must be settled first: `return` is refused while a frame it pops has a
// pending gate of its own.
function wayBack(frames, gatesObj, frameId) {
  const back = returnsTo(frames, frameId);
  if (!back) return '';
  return `${settleFirst(frames.slice(frames.findIndex((f) => f.id === frameId) + 1), gatesObj)}${back}`;
}
function settleFirst(popped, gatesObj) {
  const first = Object.values(gatesObj || {}).filter((g) => g && g.status === 'pending' && popped.some((f) => f.id === g.frame)).map((g) => g.id);
  return first.length ? `resolve or suspend ${first.join(', ')}, ` : '';
}

// The switch that makes the gate's agent and project active; '' when they already are.
function toOwner(frames, gatesObj, g) {
  if (!g.agent) return ''; // gates.json from before agents were recorded
  const top = frames[frames.length - 1];
  const sameAgent = !!top && top.agent === g.agent;
  if (sameAgent && (!g.project || !top.project || top.project === g.project)) return '';
  const leave = sameAgent ? `${settleFirst([top], gatesObj)}call return${frames.length === 1 ? ' with pop_base=true' : ''}, then ` : ''; // activate refuses the active agent
  return `${leave}activate ${g.agent} (mode=switch)${g.project ? ` with project="${g.project}"` : ''}`;
}

// What to do before gate_request can ask the user about a pending gate again; '' when it works from here. The
// gate's frame is off the stack only when frames.json was lost: gate_request then moves the gate to the new frame.
function wayToAsk(frames, gatesObj, g) {
  return frames.some((f) => f.id === g.frame) ? wayBack(frames, gatesObj, g.frame) : toOwner(frames, gatesObj, g);
}

async function requestGate(session, req) {
  const { frame, id, kind } = req || {};
  if (!frame || !frame.id) throw new Error('requestGate requires a frame object with an id');
  if (typeof id !== 'string' || !id) throw new Error('requestGate requires a gate id');
  if (!KINDS.includes(kind)) throw new Error(`Unknown gate kind ${JSON.stringify(kind)}; expected one of ${KINDS.join(', ')}`);
  const state = storeOf(session);
  let result; let entry;
  await state.update('gates', (cur) => {
    const gates = cur.gates = cur.gates || {};
    // `move`: this request also sets the frame's project (runtime/project.js). Same update, so a refusal undoes it.
    if (req.move) require('../project').moveGates(gates, req.move.from, req.move.project);
    let existing = gates[id];
    const project = req.project !== undefined ? req.project : (frame.project || null);
    const track = req.track !== undefined ? req.track : (frame.track || null);
    // Phase gate ids (`<agent>-phase-N`) repeat across runs: a closed gate only counts for the same
    // agent/project/track. Otherwise the id starts over as a fresh gate (old one kept in `previous`).
    let previous;
    // Lost stack: a pending gate without a project takes the requesting frame's, like a resumed one.
    if (existing && existing.status === 'pending' && !existing.project && project && existing.agent === frame.agent
      && !(state.read('frames').frames || []).some((f) => f.id === existing.frame)) { existing.project = project; existing.project_adopted = true; }
    const same = existing && sameScope(existing, { agent: frame.agent, project, track });
    // A plan approval is per run: a confirmed gate re-requested for a different run starts over.
    // So is an approval of one revision of a record.
    const runChanged = !!(existing && same && existing.status === 'confirmed'
      && ((req.plan_run && existing.plan_run !== req.plan_run) || (req.revision && existing.revision !== req.revision)));
    if (existing && !same && (existing.status === 'pending' || existing.status === 'suspended')) {
      const onStack = state.read('frames').frames || [];
      // A suspended gate's frame may be gone, its id reused by another frame.
      const back = wayBack(onStack, gates, existing.frame);
      const parked = existing.agent !== frame.agent || parkedElsewhere(existing, frame);
      const how = existing.status === 'suspended' ? (parked ? `to resume it, ${wayToProject(onStack, gates, existing)}` : 'call gate_resume first') : back ? `it belongs to a frame below you on the stack: ${back}, then gate_request there to ask the user again` : 'resolve it or use a different gate id';
      throw new Error(`gate ${id} is already ${existing.status} for ${existing.agent}${existing.project ? ` (project ${existing.project})` : ''}; ${how}`);
    }
    if (existing && existing.status === 'confirmed' && same && !runChanged) { result = 'already_confirmed'; entry = existing; return cur; }
    if (existing && (!same || runChanged)) {
      const { previous: older, ...rest } = existing;
      previous = [...(older || []), rest];
      existing = null;
    }
    if (existing && existing.status === 'suspended') throw new Error(`gate ${id} is suspended; resume it first`);
    const other = Object.values(gates).find((g) => g && g.id !== id && g.frame === frame.id && (g.status === 'pending' || g.status === 'suspended') && !parkedElsewhere(g, frame));
    if (other) throw new Error(`Frame ${frame.id} already has ${other.status} gate ${other.id}; resolve it before requesting ${id}`);
    const ts = now();
    const stack = (state.read('frames').frames || []).map((f) => f.id);
    const rehome = (e) => { if (e.frame !== frame.id && !stack.includes(e.frame)) { e.frame = frame.id; e.homed_at = ts; } };
    if (existing && existing.status === 'pending') {
      rehome(existing);
      if (req.summary !== undefined) existing.summary = req.summary;
      if (req.record_ref !== undefined) existing.record_ref = req.record_ref;
      if (req.targets !== undefined) existing.targets = req.targets;
      if (req.plan_run) existing.plan_run = req.plan_run;
      if (req.revision) existing.revision = req.revision;
      if (req.requires_human) existing.requires_human = true;
      existing.updated_at = ts;
      result = 'already_pending'; entry = existing; return cur;
    }
    if (existing && (existing.status === 'changes_requested' || existing.status === 'force_closed')) {
      transition(existing, 'pending');
      // Reopened from a (possibly dead) frame: it belongs to the requesting frame now.
      existing.frame = frame.id; existing.agent = frame.agent;
      delete existing.homed_at; // requested_at below is newer
      Object.assign(existing, {
        summary: req.summary !== undefined ? req.summary : existing.summary,
        record_ref: req.record_ref !== undefined ? req.record_ref : existing.record_ref,
        requested_at: ts,
      });
      if (req.targets !== undefined) existing.targets = req.targets;
      if (req.plan_run) existing.plan_run = req.plan_run;
      if (req.revision) existing.revision = req.revision;
      if (req.requires_human) existing.requires_human = true;
      result = 'reopened'; entry = existing; return cur;
    }
    entry = gates[id] = {
      id, status: 'pending', kind,
      phase: req.phase === undefined ? (frame.phase === undefined ? null : frame.phase) : req.phase,
      track, project,
      agent: frame.agent, frame: frame.id,
      summary: req.summary || '', record_ref: req.record_ref || null, validates: req.validates || null,
      // Absent (not []) when the agent passed no targets: the gate then inherits the latest confirmed list.
      ...(req.targets !== undefined ? { targets: req.targets } : {}),
      ...(req.plan_run ? { plan_run: req.plan_run } : {}),
      ...(req.revision ? { revision: req.revision } : {}),
      ...(req.requires_human ? { requires_human: true } : {}),
      requested_at: ts, updated_at: ts,
      history: [{ ts, from: null, to: 'pending' }],
      ...(previous ? { previous } : {}),
    };
    result = 'opened';
    return cur;
  });
  return { result, entry };
}

function getGate(session, id) { const g = storeOf(session).read('gates').gates || {}; return g[id] || null; }
function listGates(session) { return Object.values(storeOf(session).read('gates').gates || {}); }
function pendingForFrame(session, frameId) {
  return listGates(session).find((g) => g && g.frame === frameId && g.status === 'pending') || null;
}

// The pending gate that governs a stack: the top frame's own, else the nearest one below. Switching to another
// agent never lifts a gate the user has not answered (issue #73). Nor does losing the stack: `return` never pops a
// frame with a pending gate, so a pending gate of no frame on it means frames.json was lost or reset.
function pendingOnStack(session, frames) {
  for (let i = (frames || []).length - 1; i >= 0; i--) {
    const g = pendingForFrame(session, frames[i].id);
    if (g) return g;
  }
  return listGates(session).find((g) => g && g.status === 'pending') || null;
}

// Refuse to start workers while a gate on the stack is pending: they would write past it (fanout_start, task_dispatch).
function refuseWhilePending(session, what, action) {
  const frames = storeOf(session).read('frames').frames || [];
  const p = pendingOnStack(session, frames);
  if (!p) return;
  const lost = !frames.some((f) => f.id === p.frame);
  const back = lost ? toOwner(frames, null, p) : returnsTo(frames, p.frame);
  const who = lost ? `${p.agent || 'an agent'}, no longer on the stack,` : back ? `${p.agent}, below the active frame,` : 'the active frame';
  throw new Error(`${what} refused: ${who} has a pending gate (${p.id}). Resolve the pending gate before ${action}.${back ? ` The user can confirm it from here; if their reply is refused as too late, ${back} and call gate_request again.` : ''}`);
}

function defaultResolveOutputDirs(root, entry, session) {
  const { loadAgents } = require('../agents');
  const out = [];
  const inRoot = (t) => {
    if (typeof t !== 'string' || !t) return false;
    const r = path.relative(path.resolve(root), path.resolve(root, t));
    return !!r && r !== '..' && !r.startsWith(`..${path.sep}`) && !path.isAbsolute(r);
  };
  const a = loadAgents().get(entry.agent);
  if (a && !a.error && a.output_dir) {
    const proj = entry.project;
    if (!(String(a.output_dir).includes('{project}') && !proj)) {
      const rel = String(a.output_dir).replace(/\{project\}/g, proj || '');
      if (inRoot(rel)) out.push(rel);
    }
  }
  // A gate that passes `targets` replaces the list; dropped targets stop being committed. A gate that
  // passes none inherits the list from the most recently decided confirmed gate in the same scope.
  let list = entry.targets;
  if (!Array.isArray(list)) {
    const scope = { agent: entry.agent, project: entry.project || null, track: entry.track || null };
    let best = null;
    for (const g of (session ? listGates(session) : [])) {
      if (!g || g.id === entry.id || g.status !== 'confirmed' || !Array.isArray(g.targets) || !sameScope(g, scope)) continue;
      if (!best || String(g.decided_at || '') >= String(best.decided_at || '')) best = g;
    }
    list = best ? best.targets : [];
  }
  for (const t of list) if (inRoot(t) && !out.includes(t)) out.push(t);
  return out;
}
function defaultLoadConfig(root) { return require('../config').loadOrCreateConfig(root).config; }

async function confirmGate(session, id, opts = {}, deps = {}) {
  const { decision, proof, note, reply } = opts;
  // TODO(E11.3-E11.5): Stage 5 tiers supply `proof`; `gate_confirm` (tier 3) and `gate_advance` (tier 2) exist, but each verifies human proof; no agent-callable path confirms without it (D8).
  requireProof(proof, 'confirmGate');
  if (decision !== 'confirmed' && decision !== 'changes_requested') throw new Error(`Invalid decision ${JSON.stringify(decision)}`);
  const state = storeOf(session);
  let entry; let result;
  await state.update('gates', (cur) => {
    const g = (cur.gates || {})[id];
    if (!g) throw new Error(`Unknown gate ${id}`);
    if (g.status === 'confirmed' && decision === 'confirmed') { result = 'already_confirmed'; entry = g; return cur; }
    if (g.status !== 'pending') throw new Error(`Gate ${id} is ${g.status}, not pending`);
    const ts = now();
    transition(g, decision);
    g.decided_at = ts; g.decision = decision; g.proof = proof;
    if (note !== undefined) g.note = note;
    else if (reply !== undefined) delete g.note; // A bare chat approval supersedes a prior change request.
    if (reply !== undefined) g.reply = reply;
    if (decision === 'confirmed') {
      g.commit = ADVANCING_KINDS.includes(g.kind) ? { outcome: 'in_progress' } : { outcome: 'skipped', reason: 'non_advancing_kind' };
    }
    result = decision; entry = g; return cur;
  });
  if (result !== 'confirmed') return { entry, result };
  if (entry.commit.outcome === 'skipped') return { entry, result, commit: entry.commit };

  let commit;
  try {
    const commitGate = deps.commitGate || require('../git').commitGate;
    const replayPending = deps.replayPending || (require('../git').replayPending);
    const config = (deps.loadConfig || defaultLoadConfig)(session.root);
    const gitCfg = config && config.git !== undefined ? config.git : config;
    const outputDirs = (deps.resolveOutputDirs || defaultResolveOutputDirs)(session.root, entry, session);
    if (typeof replayPending === 'function') {
      try { await replayPending(session.root, { config: gitCfg }); } catch (_) { /* ordering is also guarded by commitGate */ }
    }
    commit = await commitGate({
      root: session.root, session: state.sessionKey, gate: entry.id,
      agent: entry.agent, outputDirs, config: gitCfg,
      // Gate ids repeat across projects/tracks; the pending-commit store keys records by instance.
      project: entry.project || null, track: entry.track || null,
      // Leases need the session object (root + store), not just its key.
      getLeasedPaths: () => require('../git/leases').getLeasedPaths({ root: session.root, sessionKey: state.sessionKey, state }),
    });
    if (!commit || typeof commit !== 'object') commit = { outcome: 'commit_pending', reason: 'no_result' };
  } catch (e) {
    commit = { outcome: 'commit_pending', reason: `commit_error: ${e && e.message ? e.message : e}` };
  }
  await state.update('gates', (cur) => {
    const g = (cur.gates || {})[id];
    if (g) { g.commit = commit; g.updated_at = now(); entry = g; }
    return cur;
  });
  return { entry, result, commit };
}

async function setSuspension(session, id, proof, from, to, what, check) {
  // TODO(E5.5, E11.3-5): human-proof verification belongs to Stage 5; not exposed as a tool.
  requireProof(proof, what);
  let entry;
  await storeOf(session).update('gates', (cur) => {
    const g = (cur.gates || {})[id];
    if (!g) throw new Error(`Unknown gate ${id}`);
    if (g.status !== from) throw new Error(`Gate ${id} is ${g.status}; can only ${what} a ${from} gate`);
    if (check) check(g, cur.gates);
    if (to === 'suspended') g.suspended_from = g.status;
    transition(g, to, proof.tier);
    if (to === 'pending') delete g.suspended_from;
    entry = g; return cur;
  });
  return entry;
}
const suspendGate = (s, id, { proof } = {}) => setSuspension(s, id, proof, 'pending', 'suspended', 'suspendGate');
// How to reach the project of a suspended gate from the active frame (resumeGate refusal, activate note).
function wayToProject(frames, gatesObj, g) {
  const own = frames.find((f) => f.id === g.frame && f.agent === g.agent && f.project === g.project);
  const back = own ? wayBack(frames, gatesObj, own.id) : '';
  if (back) return `${back}, then gate_resume`;
  const to = toOwner(frames, gatesObj, g);
  return to ? `${to}, then gate_resume` : `call gate_resume, which makes ${g.project} your project`;
}
// `frame`: re-home the gate to that frame in the same update, refusing if it already has an open gate or works on
// another project (the gate would count for, and be re-requested in, the wrong one).
const resumeGate = async (s, id, { proof, frame } = {}) => {
  let adopt = null;
  const entry = await setSuspension(s, id, proof, 'suspended', 'pending', 'resumeGate', frame ? (g, all) => {
    const frames = storeOf(s).read('frames').frames || [];
    const f = frames.find((x) => x.id === frame);
    const target = f && { ...f, project: f.project || g.project }; // the project the frame has once this gate is resumed
    const other = Object.values(all).find((o) => o && o.id !== id && o.frame === frame && (o.status === 'pending' || o.status === 'suspended') && !parkedElsewhere(o, target));
    if (other) throw new Error(`Frame ${frame} already has ${other.status} gate ${other.id}; resolve it before resuming ${id}`);
    if (f && f.project && g.project && f.project !== g.project) {
      throw new Error(`Gate ${id} belongs to project ${g.project}, but the active project is ${f.project}. To resume it, ${wayToProject(frames, all, g)}.`);
    }
    // A frame without a project works on the gate's from here on, with the gates it already had.
    if (f && !f.project && g.project) { require('../project').moveGates(all, f, g.project); adopt = { frame: f, project: g.project }; }
    g.frame = frame; g.homed_at = now();
    // A gate requested before the project was known takes the project of the frame it returns to.
    if (f && f.project && !g.project) { g.project = f.project; g.project_adopted = true; }
  } : undefined);
  if (adopt) await require('../project').saveFrameProject(storeOf(s), adopt.frame, adopt.project);
  // E11.5: a chat reply sent while suspended can never confirm; move the high-water mark.
  await require('./tier3').markRequest(s, id);
  return entry;
};

// Operator force-close (E11.13): terminal, NOT confirmed (never satisfies a phase gate), not open.
const FORCE_CLOSABLE = ['pending', 'suspended', 'changes_requested'];
async function forceCloseGate(session, id, { actor, via, reason } = {}) {
  let entry;
  await storeOf(session).update('gates', (cur) => {
    const g = (cur.gates || {})[id];
    if (!g) throw new Error(`Unknown gate ${id}`);
    if (!FORCE_CLOSABLE.includes(g.status)) throw new Error(`Gate ${id} is ${g.status}; only pending, suspended or changes_requested gates can be force-closed`);
    transition(g, 'force_closed', via || actor);
    delete g.suspended_from;
    g.force_closed = { actor: actor || null, via: via || null, ts: now(), reason: reason || null };
    entry = g; return cur;
  });
  return entry;
}

function formatConfirmedMessage(entry) {
  const c = entry.commit || {};
  let what;
  if (c.outcome === 'in_progress') what = 'commit in progress';
  else if (c.sha) what = String(c.sha).slice(0, 7);
  else if (c.outcome === 'skipped') what = 'nothing committed';
  else what = 'commit_pending';
  const warning = skippedCommitWarning(entry);
  return `Gate ${entry.id} already confirmed (${what}), continue.${warning ? `\n${warning}` : ''}`;
}

// A confirmed gate whose commit was skipped only because no project is known. '' for every other outcome.
function skippedCommitWarning(entry) {
  const c = (entry && entry.commit) || {};
  if (c.outcome !== 'skipped' || c.reason !== 'no_output_dirs' || !require('../project').needsProject(entry.agent)) return '';
  // Adopted later (runtime/project.js): the project is known now.
  if (entry.project) return `WARNING: nothing was committed for gate ${entry.id}, because it was confirmed before the project was known. The next gate you commit covers the whole project folder.`;
  return `WARNING: nothing was committed for gate ${entry.id}, because no project is set. Tell the user, and pass project="<name>" on your next gate_request: its commit then covers the whole project folder.`;
}

function describeInterimConfirm(gateId, sessionKey, { root } = {}) {
  return [
    `Gate ${gateId} is waiting for human confirmation. Ask the user to run (add --changes "<note>" to request changes instead):`,
    ...operatorConfirmLines(gateId, sessionKey, { root }),
    `(Interim Milestone A operator CLI; replaced by Stage 5 confirmation tiers.)`,
  ].join('\n');
}

function confirmedGates(session) {
  return listGates(session).filter((g) => g.status === 'confirmed')
    .map((g) => ({ id: g.id, sha: (g.commit && g.commit.sha) || null, outcome: (g.commit && g.commit.outcome) || null }));
}

module.exports = {
  KINDS, ADVANCING_KINDS, sameScope, defaultResolveOutputDirs, requestGate, getGate, listGates, pendingForFrame, pendingOnStack, refuseWhilePending, returnsTo, wayBack, wayToAsk, confirmGate,
  suspendGate, resumeGate, wayToProject, forceCloseGate, FORCE_CLOSABLE, formatConfirmedMessage, skippedCommitWarning, describeInterimConfirm, confirmedGates,
};
