'use strict';
// External copy queue (E6.8). The runtime never writes externally (D4): the agent writes through the host's
// MCP tools and reports each outcome with copy_report. State: <session>/copies.json = {copies: {"<gate>|<target>": Entry}},
// or "<gate>|<scope>|<target>" when the caller names a scope (gate ids repeat, so two epics would share a target).
//   status: queued (failed, retry at the next gate) | done | stuck (MAX_ATTEMPTS failures; stop retrying)
//           | dropped (no longer wanted, never written)
const fs = require('fs');
const path = require('path');
const { StateStore } = require('../state/store');
const machine = require('../gates/machine');

const MAX_ATTEMPTS = 5;
const key = (gateId, target, scope) => (scope ? `${gateId}|${scope}|${target}` : `${gateId}|${target}`);
const now = () => new Date().toISOString();
const storeOf = (s) => s.state || new StateStore(s.root, s.sessionKey);

const isOpen = (e) => !!e && (e.status === 'queued' || e.status === 'stuck');
function sessionKeys(root) {
  try {
    return fs.readdirSync(path.join(root, '.shards', 'state', 'sessions'), { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name).sort();
  } catch (_) { return []; }
}

function close(e, status) {
  e.status = status; e.last_error = null; e.completed_at = now(); e.updated_at = e.completed_at;
}

// A scope (for example an epic's Plan ID) names the same copy in every session of the project, so its outcome
// also closes the entry another session left open. Unscoped entries belong to their own session. -> entries closed
async function closeElsewhere(session, k, status) {
  const root = session.root || storeOf(session).root;
  const own = session.sessionKey || storeOf(session).sessionKey;
  const closed = [];
  for (const sessionKey of sessionKeys(root)) {
    if (sessionKey === own) continue;
    try {
      const store = new StateStore(root, sessionKey);
      if (!isOpen((store.read('copies').copies || {})[k])) continue;
      await store.update('copies', (cur) => {
        const e = (cur.copies || {})[k];
        if (isOpen(e)) { close(e, status); closed.push(e); }
        return cur;
      });
    } catch (_) { /* unreadable session state: its entry stays open */ }
  }
  return closed;
}

// session: {root, sessionKey, state?}. Records one copy result; returns {entry, result}.
async function report(session, { gate_id: gateId, target, ok, error, scope, dropped } = {}) {
  if (!gateId || !target) throw new Error('copy_report requires gate_id and target');
  const k = key(gateId, target, scope);
  if (dropped) {
    if (ok) throw new Error('copy_report: dropped means the copy was not written; pass ok=false');
    return drop(session, k);
  }
  const gate = machine.getGate(session, gateId);
  if (!gate) throw new Error(`copy_report: unknown gate ${gateId}`);
  if (gate.status !== 'confirmed') throw new Error(`copy_report: gate ${gateId} is ${gate.status}; external copies are only made for confirmed gates`);
  let entry; let result;
  await storeOf(session).update('copies', (cur) => {
    const all = cur.copies = cur.copies || {};
    const e = all[k] || { gate_id: gateId, target, ...(scope ? { scope } : {}), status: 'queued', attempts: 0, first_reported_at: now() };
    if (ok) {
      close(e, 'done');
      result = 'done';
    } else {
      if (e.status === 'done' || e.status === 'dropped') e.attempts = 0; // a new copy, not a retry
      e.attempts += 1;
      e.last_error = String(error || 'unspecified error').slice(0, 1000);
      if (e.status === 'stuck' || e.attempts >= MAX_ATTEMPTS) { e.status = 'stuck'; result = 'stuck'; } else { e.status = 'queued'; result = 'queued'; }
      e.updated_at = now();
    }
    all[k] = e; entry = e;
    return cur;
  });
  if (ok && scope) await closeElsewhere(session, k, 'done');
  return { entry, result };
}

// Retire an open entry whose copy is no longer wanted. Nothing is written externally, so no confirmed gate is needed.
async function drop(session, k) {
  let entry = null;
  if (isOpen((storeOf(session).read('copies').copies || {})[k])) {
    await storeOf(session).update('copies', (cur) => {
      const e = (cur.copies || {})[k];
      if (isOpen(e)) { close(e, 'dropped'); entry = e; }
      return cur;
    });
  }
  const others = k.split('|').length === 3 ? await closeElsewhere(session, k, 'dropped') : [];
  entry = entry || others[0];
  if (!entry) throw new Error(`copy_report: no queued or stuck copy matches ${k}; nothing to drop`);
  return { entry, result: 'dropped' };
}

function list(session) {
  const all = storeOf(session).read('copies').copies || {};
  return Object.values(all).filter((e) => e && e.gate_id);
}
const row = (e) => ({ gate_id: e.gate_id, target: e.target, ...(e.scope ? { scope: e.scope } : {}), status: e.status, attempts: e.attempts, last_error: e.last_error || null });
function queued(session) { return list(session).filter((e) => e.status === 'queued').map(row); }
function stuck(session) { return list(session).filter((e) => e.status === 'stuck').map(row); }

// Never throws: used by the state header on every response.
function counts(store) {
  try {
    const all = Object.values(store.read('copies').copies || {});
    return { queued: all.filter((e) => e && e.status === 'queued').length, stuck: all.filter((e) => e && e.status === 'stuck').length };
  } catch (_) { return { queued: 0, stuck: 0 }; }
}

// Queue across every session of a project (for the CLI and doctor). -> [{session, ...row}]
function listAll(root) {
  const out = [];
  for (const k of sessionKeys(root)) {
    let es = [];
    try { es = list({ root, sessionKey: k }); } catch (_) { /* corrupt file: skip */ }
    for (const e of es) out.push({ session: k, ...row(e), updated_at: e.updated_at || null });
  }
  return out;
}

const label = (r) => `${r.gate_id}->${r.target}${r.scope ? ` [${r.scope}]` : ''}`;

module.exports = { MAX_ATTEMPTS, isOpen, label, report, list, queued, stuck, counts, listAll };
