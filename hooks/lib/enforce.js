'use strict';
// PreToolUse enforcement (E11.6 + E5.9 lease scheduling). Runtime state only; never reads the host's
// session log. Returns {deny: reason} to block the call, or null. Fail-open: callers catch errors.
//
// Rules (write/exec tools only: Write, Edit, MultiEdit, NotebookEdit, Bash writes):
//  1. caller agent_id bound to a slice of an active lease: heartbeat the lease; writes allowed only
//     inside that slice. Exempt from the pending-gate block.
//  2. fanout_claim tool calls bind agent_id -> {lease_id, slice_id} (works even with a gate pending). Both hosts:
//     Codex 0.169 sends agent_id/agent_type on PreToolUse inside a subagent (live-verified payload; the Codex
//     binding path itself is unit-tested only, not live-verified).
//  0. (E6.11) MCP tools declared as binding write tools (runtime/guardrails): need a [shards-gate:<id>] marker
//     naming a confirmed gate, else Claude gets an `ask` (the human's yes is the explicit confirmation) and
//     Codex a deny; raw query results are always denied. Applies to every caller, ahead of the other rules.
//  3. unbound callers (lead, unleased subagent): denied while the
//     active frame has a pending gate (writes and exec: scripts, package scripts, notebook execution),
//     and denied writes into an active fan-out lease's slice paths. A write whose target can't be
//     determined (cd, sh -c, eval, find -exec, ...) while a fan-out lease is active: Claude `ask`, Codex deny.
//  Bound workers: exec-only calls (python x.py, npm test) are not write-checked; unknown-target writes are denied.
//  4. (issue #91) an active AR lease (runtime/leases openArLease): for EVERY caller, writes outside the lease's
//     mutable globs / allow prefixes / .shards, or inside its immutable paths, are denied, and destructive git
//     (reset --hard, clean -f, push --force, tag -d, checkout -b, switch, branch -D) is denied. See ar-guard.js.
//     Checked before rules 1 and 3 (both still apply afterwards).
//  5. subagent callers (agent_id set): gate tools, return, activate mode=switch and AskUserQuestion are denied; `ask` outcomes become deny
//  6. a subagent's Write/Edit/MultiEdit/NotebookEdit whose every target is inside its bound fan-out slice or an active task lease's owned paths: allow (Claude only, Bash never). Denies above still win.
// SHARDS_GATE_ENFORCE=0 disables every deny path (rules 1, 3 and 4); binding (rule 2) still records.
const fs = require('fs');
const path = require('path');
const host = require('./host');
const { writesOf } = require('./writes');

const CLAIM_RE = /__fanout_claim$/;
const EDIT_TOOLS = new Set(['Write', 'Edit', 'MultiEdit', 'NotebookEdit']);

// Rule 6: a subagent's file edit inside its approved lease paths is allowed without a host prompt (Claude only; Bash never).
function subagentAllow(n, w, where) {
  if (!n.agentId || n.host !== host.HOSTS.CLAUDE || !EDIT_TOOLS.has(n.toolName) || w.unknown || !w.paths.length) return null;
  return { allow: `shards: subagent edit inside ${where}` };
}

// Rule 5: a subagent may not touch the gate machinery, the shared agent frame stack or the user's approval prompt.
const SUBAGENT_GATE_RE = /^mcp__.*shards.*__(gate_request|gate_advance|gate_confirm|gate_force_close|gate_suspend|gate_resume|return)$/i;
const SUBAGENT_ACTIVATE_RE = /^mcp__.*shards.*__activate$/i;
function subagentGuard(n, env = process.env) {
  if (!n.agentId || String(env.SHARDS_GATE_ENFORCE) === '0') return null;
  const tool = n.toolName || '';
  const short = tool.split('__').pop();
  const stackMsg = `shards: subagents never hold gates or change the agent stack (${short}). Put the decision or question under "Open questions for the caller" (or open_questions in a worker result) and return it to the caller.`;
  if (SUBAGENT_GATE_RE.test(tool)) {
    return { deny: stackMsg };
  }
  if (SUBAGENT_ACTIVATE_RE.test(tool) && (n.toolInput || {}).mode !== 'consult') {
    return { deny: stackMsg };
  }
  if (tool === 'AskUserQuestion') {
    return { deny: 'shards: subagents never ask the user directly. Put the question under "Open questions for the caller" (or open_questions in a worker result) and return.' };
  }
  return null;
}

// Codex reports its built-in roles as agent_type (live: "default" for a plain spawned subagent; "worker"/"explorer"
// per Codex docs). They name no Shards agent, so they are not compared with the lease worker_type; the lease id and
// slice id in the claim still have to match. Custom agents (.codex/agents/<name>.toml) keep their name.
const CODEX_BUILTIN_TYPES = new Set(['default', 'worker', 'explorer']);
function claimAgentType(n) {
  if (n.host === host.HOSTS.CODEX && CODEX_BUILTIN_TYPES.has(String(n.agentType || '').toLowerCase())) return undefined;
  return n.agentType;
}

const enforceOff = (env) => String(env.SHARDS_GATE_ENFORCE) === '0';

function pendingGate(session) {
  const frames = session.state.read('frames').frames || [];
  const top = frames[frames.length - 1];
  if (!top) return null;
  return require('../../runtime/gates/machine').pendingForFrame(session, top.id);
}

async function externalWriteGuard(n, state, root, env) {
  const tool = n.toolName || '';
  if (!tool.startsWith('mcp__') || String(env.SHARDS_GUARDRAILS) === '0' || enforceOff(env)) return null;
  const gr = require('../../runtime/guardrails');
  if (gr.isShardsTool(tool)) return null;
  const policy = gr.loadPolicy(root);
  if (!policy.writeTools.length || !gr.isWriteTool(policy, tool)) return null;
  const r = gr.evaluateWrite({ toolInput: n.toolInput, gatesById: state.read('gates').gates || {}, policy });
  if (r.allow) return null;
  try { await require('../../runtime/gates/operator').logViolation(root, { tool, session: n.sessionId || null, kind: `external_write_${r.kind}`, reason: r.reason, ...(r.gates && r.gates.length ? { gate: r.gates.join(',') } : {}) }); } catch (_) { /* best effort */ }
  const msg = `shards: external write ${tool} refused: ${r.reason}.`;
  if (r.kind !== 'raw_data' && n.host === host.HOSTS.CLAUDE && !n.agentId) {
    return { ask: `${msg} Approve only if you (the human) explicitly want this written to the external system.` };
  }
  return { deny: `${msg} Write the gate summary, get the gate confirmed, then include its [shards-gate:<id>] marker in the content.` };
}

async function enforce(n, root, env = process.env) {
  const key = host.toSessionKey(n.sessionId);
  if (!key) return null;
  const { StateStore } = require('../../runtime/state/store');
  const state = new StateStore(root, key);
  const session = { root, sessionKey: key, state };
  const leases = require('../../runtime/leases');
  const claim = CLAIM_RE.test(n.toolName || '');
  const hasLeases = fs.existsSync(state.file('leases'));
  const hasGates = fs.existsSync(state.file('gates'));

  if (claim) {
    if (!n.agentId) return null; // a main-thread call (no agent_id) has nothing to bind
    const i = n.toolInput || {};
    try {
      await leases.bindWorker(session, { agentId: n.agentId, agentType: claimAgentType(n), leaseId: i.lease_id || i.leaseId, sliceId: i.slice_id || i.sliceId });
    } catch (e) {
      return enforceOff(env) ? null : { deny: `shards fanout_claim refused: ${e.message}` };
    }
    return null;
  }
  const g0 = await externalWriteGuard(n, state, root, env);
  if (g0) return g0;
  if (!hasLeases && !hasGates) return null;

  const now = Date.now();
  if (hasLeases) {
    const l = state.read('leases').leases || {};
    if (Object.values(l).some((x) => x && x.status === 'active' && Date.parse(x.expires_at) <= now)) await leases.expireStale(session, now);
  }
  const bound = hasLeases ? leases.findWorkerLease(session, n.agentId, now) : null;
  if (bound) await leases.touchWorker(session, n.agentId, now);

  // Rule 4 (issue #91): an active AR lease scopes every caller's writes and guards destructive git.
  const arLease = hasLeases ? leases.getActiveArLease(session, now) : null;
  if (arLease && !enforceOff(env)) {
    await leases.touchArLease(session, now);
    const d = require('./ar-guard').arGuard(n, session, arLease, leases);
    if (d) return d;
  }

  const w = writesOf(n);
  if ((!w.write && !w.exec) || enforceOff(env)) return null;

  if (bound && w.write) {
    const { lease, slice } = bound;
    if (w.unknown && !w.paths.length) return { deny: `shards: write target could not be determined; worker for slice ${slice.id} (lease ${lease.id}) may only write inside ${slice.paths.join(', ')}` };
    for (const p of w.paths) {
      const r = leases.isPathAllowed(session, n.agentId, p, now);
      if (!r.allowed) return { deny: `shards: ${r.reason} (slice ${slice.id}; allowed: ${slice.paths.join(', ')}; path ${path.relative(root, p) || p})` };
    }
    if (w.unknown) return { deny: `shards: a write target could not be determined; worker for slice ${slice.id} may only write inside ${slice.paths.join(', ')}` };
    return subagentAllow(n, w, `fan-out slice ${slice.id}`);
  }
  if (bound) return null; // exec only (tests, scripts): bound workers keep working
  if (hasGates) {
    // An unreadable gates.json cannot prove no gate is pending: fail closed (write/exec calls only).
    try { state.read('gates'); } catch (e) {
      return { deny: `shards: gate state could not be read (${String(e.message).split('\n')[0]}); write/exec tools are blocked until it is repaired (fix or delete the session's gates.json, or set SHARDS_GATE_ENFORCE=0)` };
    }
    const g = pendingGate(session);
    if (g) {
      const tgt = w.paths.length ? ` (target: ${w.paths.map((p) => path.relative(root, p) || p).join(', ')})` : '';
      return { deny: `shards: gate ${g.id} is pending; write/exec tools are blocked until it is confirmed${tgt} (a subagent needs a fanout_claim lease binding to keep working)` };
    }
  }
  if (hasLeases && w.write) {
    for (const p of w.paths) {
      const o = leases.findSliceOwning(session, p, now);
      if (o) return { deny: `shards: ${path.relative(root, p) || p} is inside slice owned by worker ${o.slice.id} (lease ${o.lease.id}); do not edit it from the lead` };
    }
    if (w.unknown) {
      const fan = leases.listActive(session, now).filter((l) => l.owner === 'fanout');
      if (fan.length) {
        const owned = fan.flatMap((l) => l.slices.flatMap((sl) => sl.paths)).join(', ');
        const msg = `shards: write target could not be determined while fan-out lease(s) ${fan.map((l) => l.id).join(', ')} are active; it may touch worker-owned paths (${owned}).`;
        if (n.host === host.HOSTS.CLAUDE && !n.agentId) return { ask: `${msg} Approve only if you (the human) know it stays outside those paths.` };
        return { deny: `${msg} Use explicit file paths, or wait until fanout_collect closes the lease.` };
      }
    }
  }
  if (hasLeases && n.agentId && w.write) {
    const now2 = Date.now();
    const cover = w.paths.map((p) => leases.findTaskSliceCovering(session, p, now2));
    if (cover.length && cover.every(Boolean)) return subagentAllow(n, w, `task ${cover[0].slice.id} owned paths`);
  }
  return null;
}

function denyOutput(reason) {
  return JSON.stringify({ hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: 'deny', permissionDecisionReason: reason } });
}

function askOutput(reason) {
  return JSON.stringify({ hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: 'ask', permissionDecisionReason: reason } });
}

function allowOutput(reason) {
  return JSON.stringify({ hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: 'allow', permissionDecisionReason: reason } });
}

module.exports = { enforce, subagentGuard, denyOutput, askOutput, allowOutput, CLAIM_RE };
