'use strict';
// Series grants: a human's "approve this and the rest of the series" in one confirm-gate form lets later
// confirm gates of the same series (same agent/project/track) pass without a prompt. State: <session>/series.json.
const { StateStore } = require('../state/store');
const { sameScope } = require('./machine');

const DEFAULT_MAX = 50;
const DEFAULT_TTL_MS = 2 * 60 * 60 * 1000;

function storeOf(session) {
  if (!session || !session.root) throw new Error('session.root required');
  if (session.state) return session.state;
  if (!session.sessionKey) throw new Error('session.sessionKey required');
  return new StateStore(session.root, session.sessionKey);
}

async function grant(session, name, { gateId, frame, max = DEFAULT_MAX, ttlMs = DEFAULT_TTL_MS }) {
  const t = Date.now();
  const g = {
    name, gate_id: gateId, agent: frame.agent, project: frame.project || null, track: frame.track || null,
    used: 0, max, granted_at: new Date(t).toISOString(), expires_at: new Date(t + ttlMs).toISOString(),
  };
  await storeOf(session).update('series', (cur) => { (cur.series = cur.series || {})[name] = g; return cur; });
  return g;
}

// -> the grant copy (with used incremented) or null.
async function consume(session, name, frame) {
  let out = null;
  await storeOf(session).update('series', (cur) => {
    const all = cur.series = cur.series || {};
    const g = all[name];
    if (!g) return cur;
    if (Date.parse(g.expires_at) <= Date.now()) { delete all[name]; return cur; }
    if (!sameScope(g, frame) || g.used >= g.max) return cur;
    g.used += 1;
    out = { ...g };
    return cur;
  });
  return out;
}

async function revoke(session, name) {
  let had = false;
  await storeOf(session).update('series', (cur) => {
    if (cur.series && cur.series[name]) { delete cur.series[name]; had = true; }
    return cur;
  });
  return had;
}

function get(session, name) { return (storeOf(session).read('series').series || {})[name] || null; }

module.exports = { DEFAULT_MAX, DEFAULT_TTL_MS, grant, consume, revoke, get };
