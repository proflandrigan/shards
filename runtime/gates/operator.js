'use strict';
// Operator actions on gates (E11.13): force-close + audit/violation logs.
const fs = require('fs');
const path = require('path');
const { StateStore } = require('../state/store');
const machine = require('./machine');
const { lockedAppend } = require('../state/append');

const stateDir = (root) => path.join(root, '.shards', 'state');
const operatorLogFile = (root) => path.join(stateDir(root), 'gate-operator.log.jsonl');
const violationsFile = (root) => path.join(stateDir(root), 'gate-violations.jsonl');

function sessionKeys(root) {
  try { return fs.readdirSync(path.join(stateDir(root), 'sessions'), { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => e.name).sort(); } catch (_) { return []; }
}

async function logViolation(root, rec) {
  await lockedAppend(violationsFile(root), JSON.stringify({ ts: new Date().toISOString(), ...rec }));
}

function readJsonl(file) {
  try {
    return fs.readFileSync(file, 'utf8').split('\n').filter(Boolean).map((l) => { try { return JSON.parse(l); } catch (_) { return null; } }).filter(Boolean);
  } catch (_) { return []; }
}

// sessionKey null = all sessions; gateId 'all' = every open (pending/suspended/changes_requested) gate.
async function forceClose(root, sessionKey, gateId, { actor, via, reason, state } = {}) {
  const keys = sessionKey ? [sessionKey] : sessionKeys(root);
  const closed = [];
  for (const key of keys) {
    const st = state && sessionKey ? state : new StateStore(root, key);
    const session = { root, sessionKey: key, state: st };
    const targets = machine.listGates(session)
      .filter((g) => machine.FORCE_CLOSABLE.includes(g.status) && (gateId === 'all' || g.id === gateId));
    if (!targets.length) continue;
    for (const g of targets) {
      await machine.forceCloseGate(session, g.id, { actor, via, reason });
      closed.push({ session: key, gate: g.id, from: g.status });
      await lockedAppend(operatorLogFile(root), JSON.stringify({
        ts: new Date().toISOString(), action: 'force-close', session: key, gate: g.id, actor: actor || null, via: via || null, reason: reason || null,
      }));
    }
    try { await require('../auto-verify').end(session, 'force_close'); } catch (_) { /* best-effort */ }
  }
  if (closed.length) {
    try { await require('../git').replayPending(root, { force: true }); } catch (_) { /* best-effort */ }
  }
  return closed;
}

// Operator confirm (operator-cli proof tier): used by `shards gates confirm` and by the runtime's own
// confirm-cli.js, which ships with every install (plugin, skills, shards-mcp) so the printed operator command
// always resolves (issue #105). -> {code, message} where code 0 = done, 1 = failed, 2 = usage error.
async function operatorConfirm(root, gateId, { sessionKey, changes } = {}) {
  if (changes !== undefined && !String(changes).trim()) return { code: 2, message: 'shards gates confirm: --changes needs a non-empty note' };
  let key = sessionKey;
  if (!key) {
    const hits = sessionKeys(root).filter((k) => { const g = machine.getGate({ root, sessionKey: k }, gateId); return g && g.status === 'pending'; });
    if (hits.length === 0) return { code: 1, message: `shards gates confirm: no session has a pending gate '${gateId}' under ${root}` };
    if (hits.length > 1) return { code: 2, message: `shards gates confirm: gate '${gateId}' is pending in several sessions; pass --session. Candidates:\n${hits.map((k) => `  ${k}`).join('\n')}` };
    key = hits[0];
  }
  const state = new StateStore(root, key);
  const decision = changes !== undefined ? 'changes_requested' : 'confirmed';
  const ts = new Date().toISOString();
  let user = 'unknown';
  try { user = require('os').userInfo().username; } catch (_) { /* ignore */ }
  let out;
  try {
    out = await machine.confirmGate({ root, sessionKey: key, state }, gateId, { decision, proof: { tier: 'operator-cli', user, ts }, ...(changes !== undefined ? { note: changes } : {}) });
  } catch (e) { return { code: 1, message: `shards gates confirm: ${e.message}` }; }
  const commit = out.commit || null;
  await lockedAppend(operatorLogFile(root), JSON.stringify({
    ts, session: key, gate: gateId, decision: out.result, user, tier: 'operator-cli',
    ...(changes !== undefined ? { note: changes } : {}), ...(commit ? { commit } : {}),
  }));
  const message = out.result === 'changes_requested'
    ? `gate ${gateId} (session ${key}): changes requested; no commit. Note: ${changes}`
    : `gate ${gateId} (session ${key}): ${out.result}; commit ${commitText(commit)}`;
  return { code: 0, message, session: key, result: out.result, commit };
}

function commitText(c) {
  if (!c) return '-';
  if (c.sha) return `${c.outcome || 'committed'} ${String(c.sha).slice(0, 7)}`;
  return c.reason ? `${c.outcome} (${c.reason})` : (c.outcome || '-');
}

module.exports = { forceClose, operatorConfirm, commitText, logViolation, readJsonl, sessionKeys, operatorLogFile, violationsFile };
