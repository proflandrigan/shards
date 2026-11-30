'use strict';
// gate_confirm (E11.5, tier 3): the agent relays the user's chat reply. The runtime checks the
// reply against the hook-recorded prompt log; the agent cannot confirm without a real reply.
const { defineTool } = require('../registry');
const gates = require('../gates');
const tier3 = require('../gates/tier3');
const series = require('../gates/series');

const APPROVE_ALL = /^\s*(y|yes|approve|ok)\s*(to\s+)?(all|the\s+rest|rest)\s*[.!]?\s*$/i;

module.exports = defineTool({
  name: 'gate_confirm',
  description: 'Relay the user\'s chat reply to a pending gate. Pass the user\'s reply VERBATIM and in full (their whole message), plus your reading of it as `confirmed` or `changes_requested`. Accepted only when the reply is the user\'s first message after the gate was requested. Never call this without a real user reply; if refused, stop and wait.',
  inputSchema: {
    type: 'object', additionalProperties: false, required: ['id', 'decision', 'user_reply'],
    properties: {
      id: { type: 'string', pattern: '^[A-Za-z0-9][A-Za-z0-9._-]*$', maxLength: 128 },
      decision: { type: 'string', enum: ['confirmed', 'changes_requested'] },
      user_reply: { type: 'string', minLength: 1, maxLength: 20000 },
    },
  },
  async handler(args, ctx) {
    if (!ctx.sessionKey || !ctx.state) throw new Error('gate_confirm requires a resolved session');
    const session = { root: ctx.root, sessionKey: ctx.sessionKey, state: ctx.state };
    const r = await tier3.confirmByReply(session, args);
    if (!r.ok) throw new Error(r.refusal);
    const e = r.entry;
    if (r.result === 'changes_requested') {
      // A chat reply can revoke a series; it grants one only when the user's own recorded message says approve-all.
      if (e.series) await series.revoke(session, e.series);
      return { text: `Gate ${e.id} recorded as changes_requested with the user's note. Address it, then call gate_request again.\n\n${JSON.stringify({ result: r.result, gate_id: e.id, status: e.status, note: e.note }, null, 2)}` };
    }
    // e.reply is the runtime-recorded prompt text, not the agent's argument.
    const granted = e.kind === 'confirm' && e.series && APPROVE_ALL.test(e.reply || '');
    if (granted) await series.grant(session, e.series, { gateId: e.id, frame: { agent: e.agent, project: e.project, track: e.track }, max: series.DEFAULT_MAX, ttlMs: series.DEFAULT_TTL_MS });
    const extra = granted ? `\nSeries ${e.series} approved: later confirm gates in it are confirmed without a prompt (max ${series.DEFAULT_MAX}, expires in 2 h, revoked by any 'request changes').` : '';
    return { text: `${gates.formatConfirmedMessage(e)}${extra}\n\n${JSON.stringify({ result: r.result, gate_id: e.id, status: e.status, commit: e.commit || null, ...(granted ? { series_granted: e.series } : {}) }, null, 2)}` };
  },
});
