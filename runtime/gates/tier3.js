'use strict';
// Confirmation tier 3 (E11.5): chat reply. The agent relays the user's reply via gate_confirm;
// the runtime verifies it against the hook-recorded prompts.jsonl (the agent cannot forge it).
// State: <session>/confirm.json = {marks:{<gate>:{prompt_hwm,marked_at,refusal_shown}}, used:{<prompt_id>:{gate,ts}}}
const fs = require('fs');
const path = require('path');
const { StateStore } = require('../state/store');
const { normalizeText } = require('../../hooks/lib/common');
const { isSyntheticPrompt } = require('../../hooks/lib/host');

const FIXED_REFUSAL = 'Reply to the gate in chat with your approval as its own message, or approve in the form/prompt; shards cannot confirm on your behalf.';
const SHORT_REFUSAL = 'Gate still waiting for the user. Stop and wait.';

function storeOf(session) {
  if (!session || !session.root) throw new Error('session.root required');
  if (session.state) return session.state;
  if (!session.sessionKey) throw new Error('session.sessionKey required');
  return new StateStore(session.root, session.sessionKey);
}

function readPrompts(state) {
  let text;
  try { text = fs.readFileSync(path.join(state.sessionDir, 'prompts.jsonl'), 'utf8'); } catch (_) { return []; }
  const out = [];
  for (const line of text.split('\n')) {
    if (!line.trim()) continue;
    try { const r = JSON.parse(line); if (r && Number.isInteger(r.prompt_id) && typeof r.text === 'string') out.push(r); } catch (_) { /* skip torn line */ }
  }
  return out;
}
const maxPromptId = (ps) => ps.reduce((m, r) => Math.max(m, r.prompt_id), 0);

async function markRequest(session, gateId) {
  const state = storeOf(session);
  await state.update('confirm', (cur) => {
    cur.marks = cur.marks || {}; cur.used = cur.used || {};
    cur.marks[gateId] = { prompt_hwm: maxPromptId(readPrompts(state)), marked_at: new Date().toISOString(), refusal_shown: false };
    return cur;
  });
}

// Host envelopes (background task notifications, `!` command output) are recorded in prompts.jsonl but are
// not human messages; they never count as the reply (issue #105). Older records lack the flag, so the text is
// checked too.
const isHuman = (r) => !r.synthetic && !isSyntheticPrompt(r.text);

// Refusal reasons the agent may see. They never reveal the user's text.
const REASONS = {
  not_pending: (id, g) => `gate ${id} is ${g ? g.status : 'unknown'}, not pending`,
  no_mark: (id) => `gate ${id} has no open reply window; call gate_request for it first`,
  empty: () => 'user_reply is empty',
  no_reply: () => 'the user has not replied since the gate was requested',
  mismatch: (id) => `the user's first message since gate ${id} was requested is not the text you relayed. Relay that message verbatim and in full. If it was not an answer to the gate, call gate_request again for ${id} (this re-opens the reply window) and wait for the user's answer`,
  used: () => 'that message was already used for another gate',
};

// Shared proof check for confirm and suspend: the user's first, whole, unused human message after the
// request mark must equal the relayed reply. Runs inside the confirm.json update; returns the cur object.
function checkReply(cur, state, sess, id, user_reply, out) {
  const machine = require('./machine');
  cur.marks = cur.marks || {}; cur.used = cur.used || {};
  const refuse = (reason) => {
    const m = cur.marks[id] || (cur.marks[id] = { prompt_hwm: null, marked_at: null, refusal_shown: false });
    const first = !m.refusal_shown;
    m.refusal_shown = true;
    out.refusal = { ok: false, reason, refusal: first ? `${FIXED_REFUSAL}\nWhy: ${reason}.` : `${SHORT_REFUSAL} (${reason}.)`, first };
    return cur;
  };
  const g = machine.getGate(sess, id);
  if (!g || g.status !== 'pending') return refuse(REASONS.not_pending(id, g));
  const mark = cur.marks[id];
  if (!mark || !Number.isInteger(mark.prompt_hwm)) return refuse(REASONS.no_mark(id));
  const reply = typeof user_reply === 'string' ? normalizeText(user_reply) : '';
  if (!reply) return refuse(REASONS.empty());
  const cand = readPrompts(state).filter((r) => r.prompt_id > mark.prompt_hwm && isHuman(r)).sort((a, b) => a.prompt_id - b.prompt_id)[0];
  if (!cand) return refuse(REASONS.no_reply());
  if (cand.text !== reply) return refuse(REASONS.mismatch(id));
  if (cur.used[String(cand.prompt_id)]) return refuse(REASONS.used());
  const ts = new Date().toISOString();
  cur.used[String(cand.prompt_id)] = { gate: id, ts };
  out.accepted = { prompt_id: cand.prompt_id, sha256: cand.sha256, ts, text: cand.text };
  return cur;
}

async function release(state, accepted) {
  await state.update('confirm', (cur) => { if (cur.used) delete cur.used[String(accepted.prompt_id)]; return cur; });
}

async function confirmByReply(session, { id, decision, user_reply } = {}, deps = {}) {
  const machine = require('./machine');
  if (decision !== 'confirmed' && decision !== 'changes_requested') throw new Error(`Invalid decision ${JSON.stringify(decision)}`);
  const state = storeOf(session);
  const sess = { ...session, state };
  const out = {};
  await state.update('confirm', (cur) => checkReply(cur, state, sess, id, user_reply, out));
  if (out.refusal) return out.refusal;
  const { accepted } = out;
  try {
    const r = await machine.confirmGate(sess, id, {
      decision,
      proof: { tier: 'chat-reply', level: 3, ts: accepted.ts, prompt_id: accepted.prompt_id, sha256: accepted.sha256 },
      reply: accepted.text,
      ...(decision === 'changes_requested' ? { note: accepted.text } : {}),
    }, deps);
    return { ok: true, result: r.result, entry: r.entry, ...(r.commit ? { commit: r.commit } : {}) };
  } catch (e) {
    // Confirmation did not happen: release the reservation so the reply is not burned.
    await release(state, accepted);
    throw e;
  }
}

// Suspend with the same chat-reply proof as a confirmation (E5.5): first, whole, unused user
// message after the request mark. The reply is consumed; the gate becomes `suspended`.
async function suspendByReply(session, { id, user_reply } = {}) {
  const machine = require('./machine');
  const state = storeOf(session);
  const sess = { ...session, state };
  const out = {};
  await state.update('confirm', (cur) => checkReply(cur, state, sess, id, user_reply, out));
  if (out.refusal) return out.refusal;
  const { accepted } = out;
  try {
    const entry = await machine.suspendGate(sess, id, { proof: { tier: 'chat-reply', level: 3, ts: accepted.ts, prompt_id: accepted.prompt_id, sha256: accepted.sha256 } });
    return { ok: true, entry };
  } catch (e) {
    await release(state, accepted);
    throw e;
  }
}

module.exports = { markRequest, confirmByReply, suspendByReply, isHuman, FIXED_REFUSAL, SHORT_REFUSAL };
