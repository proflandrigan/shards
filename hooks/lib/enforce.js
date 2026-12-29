'use strict';
// PreToolUse enforcement (E11.6 + E5.9 lease scheduling). Runtime state only; never reads the host's
// session log. Returns {deny: reason} to block the call, or null. Callers catch errors: the call is
// then denied while a gate is pending or gates.json is unreadable (holdOnError), and goes ahead otherwise.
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
//     active frame, or any frame below it, has a pending gate, or a pending gate's frame was lost with frames.json (writes and exec: scripts, package scripts, notebook execution), and
//     denied writes into an active fan-out lease's slice paths. A write whose target can't be
//     determined (cd, sh -c, eval, find -exec, ...) while a fan-out lease is active: Claude `ask`, Codex deny.
//  Bound workers: exec-only calls (python x.py, npm test) are not write-checked; unknown-target writes are denied.
//  4. (issue #91) an active AR lease (runtime/leases openArLease): for EVERY caller, writes outside the lease's
//     mutable globs / allow prefixes / .shards, or inside its immutable paths, are denied, and destructive git
//     (reset --hard, clean -f, push --force, tag -d, checkout -b, switch, branch -D) is denied. See ar-guard.js.
//     Checked before rules 1 and 3 (both still apply afterwards).
//  5. subagent callers (agent_id set): gate tools, return, activate with a mode other than consult and AskUserQuestion are denied; `ask` outcomes become deny
//  6. a bound fan-out, task or review worker: its Write/Edit/MultiEdit/NotebookEdit/apply_patch whose every target is inside its
//     slice is allowed; its Bash is allowed only when it is the slice's acceptance command, an in-slice shell write, or a
//     read-only single command (boundBashAllow). Unbound subagents get no rule 6 allow (rule 7 may apply). Denies above still win.
//  7. a Shards subagent (bound worker, or Claude agent_type shards:*) that rules 0-6 left undecided: allow or deny,
//     never the host prompt (subagent-policy.js).
//  8. (issue #105) any caller: a shell command that runs the operator confirm or force-close (runtime/gates/confirm-cli.js,
//     `shards gates confirm|force-close`) is denied while a gate is pending or suspended. Those commands are the human's
//     path (their own terminal, or `!` in Claude Code, which runs no PreToolUse hook); an agent running one would confirm
//     its own gate. Checked ahead of rules 1-7.
// SHARDS_GATE_ENFORCE=0 disables every deny and allow path (rules 1 and 3-8); binding (rule 2) still records.
const fs = require('fs');
const path = require('path');
const host = require('./host');
const { writesOf } = require('./writes');

const CLAIM_RE = /__fanout_claim$/;
const EDIT_TOOLS = new Set(['Write', 'Edit', 'MultiEdit', 'NotebookEdit', 'apply_patch']);

// Rule 6: a bound worker's file edit inside its approved lease paths is allowed without a host prompt.
// Codex: allow is documented but not live-verified (docs/compat.md CX-6); if ignored, Codex's own approval policy applies.
function subagentAllow(n, w, where) {
  if (!n.agentId || !EDIT_TOOLS.has(n.toolName) || w.unknown || !w.paths.length) return null;
  return { allow: `shards: subagent edit inside ${where}` };
}

// Rule 6 (Bash): the slice's acceptance command (exact, or `cd <cwd> && <command>` when the task sets a cwd), an
// in-slice shell write, or a read-only single command. Exec-only commands other than the acceptance command get no allow.
function acceptanceOf(lease, slice) {
  const m = (lease.meta && lease.meta.acceptance) || {};
  const c = (lease.meta && lease.meta.acceptance_cwd) || {};
  return {
    command: typeof m[slice.id] === 'string' ? m[slice.id].trim() : '',
    cwd: typeof c[slice.id] === 'string' ? c[slice.id].trim() : '',
  };
}

// Case (ii) only for plain file commands: every segment's program is in this set, named bare (not run by path),
// and nothing is expanded by the shell. Excluded on purpose: sed/perl/awk (can run code), curl/wget (network),
// ln and cp/mv link flags (symlinks or hard links out of the slice).
// writesOf resolves targets without shell expansion, so anything the shell would expand ($var, ${..}, {a,b}
// brace expansion, globs, ~) could name a path other than the one checked: such commands get no allow.
// Splitting is quote-unaware; a quoted separator only makes a segment fail the check, so it errs towards a prompt.
const PLAIN_FILE_CMDS = new Set(['mkdir', 'touch', 'cp', 'mv', 'rm', 'echo', 'printf', 'cat', 'tee', 'ls', 'pwd', 'true']);
const { LINK_FLAG_RE, stripInertHeredocs, subagentPolicy, shardsSubagent } = require('./subagent-policy');
function plainFileCommand(raw) {
  if (!raw) return false;
  const cmd = stripInertHeredocs(raw);
  if (/[$`{}~*?[\]]|<\(|>\(|\/dev\/(tcp|udp)\//.test(cmd)) return false;
  return cmd.split(/[;&|\n()]/).every((seg) => {
    const words = seg.trim().split(/\s+/).filter(Boolean);
    if (!words.length) return true;
    if (!PLAIN_FILE_CMDS.has(words[0])) return false;
    if ((words[0] === 'cp' || words[0] === 'mv') && words.slice(1).some((a) => LINK_FLAG_RE.test(a))) return false;
    return true;
  });
}

function boundBashAllow(n, w, bound, session, now, env) {
  if (!n.agentId || n.toolName !== 'Bash' || enforceOff(env)) return null;
  const { lease, slice } = bound;
  const cmd = String((n.toolInput || {}).command || '').trim();
  const acc = acceptanceOf(lease, slice);
  if (cmd && acc.command && (cmd === acc.command || (acc.cwd && cmd === `cd ${acc.cwd} && ${acc.command}`))) {
    return { allow: `shards: acceptance command for slice ${slice.id}` };
  }
  const leases = require('../../runtime/leases');
  if (w.write && !w.exec && !w.unknown && w.paths.length && plainFileCommand(cmd) && w.paths.every((p) => leases.isPathAllowed(session, n.agentId, p, now).allowed)) {
    return { allow: `shards: in-slice shell write inside ${slice.id}` };
  }
  if (!w.write && !w.exec && require('../../runtime/lib/auto-allowlist').isAutoApprovable('Bash', n.toolInput)) {
    return { allow: `shards: read-only command for slice ${slice.id}` };
  }
  return null;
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

// Rule 8: the operator confirm / force-close commands, however they are launched (node <abs>/confirm-cli.js <id>,
// node cli/shards.js gates confirm, shards gates ..., npx @proflandrigan/shards[@tag] gates ...). confirm-cli.js
// must be followed by an argument, so reading the file (cat/grep/sed ... confirm-cli.js) is not caught.
const OPERATOR_CMD_RE = /confirm-cli\.js["']?[ \t]+[^\s|;&><)]|(?:\bshards(?:\.js)?|@proflandrigan\/shards(?:@[\w.-]+)?)["']?\s+gates\s+(?:confirm|force-close)\b/;
const isOperatorGateCommand = (cmd) => typeof cmd === 'string' && OPERATOR_CMD_RE.test(cmd);

function operatorCommandGuard(n, state, hasGates, env) {
  if (!hasGates || enforceOff(env) || n.toolName !== 'Bash') return null;
  if (!isOperatorGateCommand(n.toolInput && n.toolInput.command)) return null;
  let open;
  try { open = Object.values(state.read('gates').gates || {}).find((g) => g && (g.status === 'pending' || g.status === 'suspended')); } catch (_) { open = true; }
  if (!open) return null;
  return { deny: 'shards: the operator gate commands (confirm-cli.js, shards gates confirm/force-close) are for the user to run in their own terminal, not for an agent; running one would confirm your own gate. Ask the user to reply in chat and relay it with gate_confirm, or ask them to run the command themselves (in Claude Code they can type `! <command>`).' };
}

// Why a write/exec call must stay blocked when the rules above failed with `err`, or null when no gate is pending.
// Any failure counts (a corrupt leases.json, a lock timeout): a call that could not be checked never passes a gate.
function holdOnError(state, err) {
  const why = String((err && err.message) || err).split('\n')[0];
  let frames = [];
  try { frames = state.read('frames').frames || []; } catch (_) { /* any pending gate counts */ }
  let g;
  try { g = require('../../runtime/gates/machine').pendingOnStack({ root: state.root, sessionKey: state.sessionKey, state }, frames); } catch (e) {
    return `shards: gate state could not be read (${String(e.message).split('\n')[0]}); blocking this call until it is fixed. Repair or delete the session's gates.json under .shards/state/, or set SHARDS_GATE_ENFORCE=0 to bypass.`;
  }
  return g ? `shards: gate ${g.id} is pending${g.agent ? ` for ${g.agent}` : ''} and this call could not be checked (${why}); write/exec tools are blocked until the gate is confirmed.` : null;
}

async function externalWriteGuard(n, state, root, env) {
  const tool = n.toolName || '';
  if (!tool.startsWith('mcp__') || String(env.SHARDS_GUARDRAILS) === '0' || enforceOff(env)) return null;
  const gr = require('../../runtime/guardrails');
  if (gr.isShardsTool(tool)) return null;
  const policy = gr.loadPolicy(root);
  if (!policy.writeTools.length || !gr.isWriteTool(policy, tool)) return null;
  let gatesById;
  try { gatesById = state.read('gates').gates || {}; } catch (e) { return { deny: `shards: external write ${tool} refused: gate state could not be read (${String(e.message).split('\n')[0]}). Repair or delete the session's gates.json, or set SHARDS_GATE_ENFORCE=0.` }; }
  const r = gr.evaluateWrite({ toolInput: n.toolInput, gatesById, policy });
  if (r.allow) return null;
  try { await require('../../runtime/gates/operator').logViolation(root, { tool, session: n.sessionId || null, kind: `external_write_${r.kind}`, reason: r.reason, ...(r.gates && r.gates.length ? { gate: r.gates.join(',') } : {}) }); } catch (_) { /* best effort */ }
  const msg = `shards: external write ${tool} refused: ${r.reason}.`;
  if (r.kind !== 'raw_data' && n.host === host.HOSTS.CLAUDE && !n.agentId) {
    return { ask: `${msg} Approve only if you (the human) explicitly want this written to the external system.` };
  }
  return { deny: `${msg} Write the gate summary, get the gate confirmed, then include its [shards-gate:<id>] marker in the content.` };
}

// Rules 0-6, then rule 7 (subagent-policy.js) for a Shards subagent the rules left undecided.
async function enforce(n, root, env = process.env) {
  const r = await enforceRules(n, root, env);
  if (r || !n.agentId || enforceOff(env)) return r;
  let bound = null;
  const key = host.toSessionKey(n.sessionId);
  if (key) {
    const { StateStore } = require('../../runtime/state/store');
    const state = new StateStore(root, key);
    if (fs.existsSync(state.file('leases'))) bound = require('../../runtime/leases').findWorkerLease({ root, sessionKey: key, state }, n.agentId, Date.now());
  }
  if (!shardsSubagent(n, bound)) return r;
  return subagentPolicy(n, writesOf(n), { root, bound });
}

async function enforceRules(n, root, env) {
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
  const g8 = operatorCommandGuard(n, state, hasGates, env);
  if (g8) return g8;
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
  if (bound && !w.write && !w.exec) {
    const b = boundBashAllow(n, w, bound, session, now, env);
    if (b) return b;
  }
  if ((!w.write && !w.exec) || enforceOff(env)) return null;

  if (bound && w.write) {
    const { lease, slice } = bound;
    if (w.unknown && !w.paths.length) return { deny: `shards: write target could not be determined; worker for slice ${slice.id} (lease ${lease.id}) may only write inside ${slice.paths.join(', ')}` };
    for (const p of w.paths) {
      const r = leases.isPathAllowed(session, n.agentId, p, now);
      if (!r.allowed) return { deny: `shards: ${r.reason} (slice ${slice.id}; allowed: ${slice.paths.join(', ')}; path ${path.relative(root, p) || p})` };
    }
    if (w.unknown) return { deny: `shards: a write target could not be determined; worker for slice ${slice.id} may only write inside ${slice.paths.join(', ')}` };
    return boundBashAllow(n, w, bound, session, now, env) || subagentAllow(n, w, `${lease.owner} slice ${slice.id}`);
  }
  if (bound) return boundBashAllow(n, w, bound, session, now, env); // exec only (tests, scripts): bound workers keep working
  if (hasGates) {
    // An unreadable gates.json cannot prove no gate is pending: fail closed (write/exec calls only).
    try { state.read('gates'); } catch (e) {
      return { deny: `shards: gate state could not be read (${String(e.message).split('\n')[0]}); write/exec tools are blocked until it is repaired (fix or delete the session's gates.json, or set SHARDS_GATE_ENFORCE=0)` };
    }
    const machine = require('../../runtime/gates/machine');
    let frames = []; let broken = '';
    try { frames = state.read('frames').frames || []; } catch (e) {
      broken = `. The agent stack could not be read either (${String(e.message).split('\n')[0]})`;
    }
    const g = machine.pendingOnStack(session, frames);
    if (g) {
      const back = broken ? '' : frames.some((f) => f.id === g.frame) ? machine.returnsTo(frames, g.frame) : machine.wayToAsk(frames, null, g);
      const below = back ? `. The user can confirm it from here; if their reply is refused as too late, ${back} and call gate_request again` : '';
      const tgt = w.paths.length ? ` (target: ${w.paths.map((p) => path.relative(root, p) || p).join(', ')})` : '';
      return { deny: `shards: gate ${g.id} is pending${g.agent ? ` for ${g.agent}` : ''}; write/exec tools are blocked until it is confirmed${tgt} (a subagent needs a fanout_claim lease binding to keep working)${below}${broken}` };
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

module.exports = { enforce, holdOnError, subagentGuard, denyOutput, askOutput, allowOutput, CLAIM_RE, isOperatorGateCommand };
