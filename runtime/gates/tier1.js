'use strict';
// Tier 1 (E11.3): MCP elicitation form. Approve / Request changes + optional note.
const { operatorConfirmLines } = require('./confirm-command');
const DEFAULT_TIMEOUT_MS = 60000;

function supportsElicitation(ctx) {
  try {
    const caps = typeof ctx.clientCapabilities === 'function' ? ctx.clientCapabilities() : null;
    const e = caps && caps.elicitation;
    if (!e || typeof e !== 'object') return false;
    return !!e.form || Object.keys(e).length === 0;
  } catch (_) { return false; }
}

// -> {outcome:'approved'|'changes'|'declined'|'unsupported'|'timeout'|'error', note?}
// 'declined' only for a real decline/cancel answer from a shown form; 'timeout'/'error' mean the
// form may never have been shown (headless hosts fail or time out immediately).
async function elicitGate(ctx, entry) {
  if (typeof ctx.elicit !== 'function' || !supportsElicitation(ctx)) return { outcome: 'unsupported' };
  const timeout = Number.isFinite(ctx.elicitTimeoutMs) ? ctx.elicitTimeoutMs : DEFAULT_TIMEOUT_MS;
  const message = [
    `Gate ${entry.id} (kind ${entry.kind}, phase ${entry.phase}) is waiting for your decision.`,
    entry.summary ? `Summary: ${entry.summary}` : '',
  ].filter(Boolean).join('\n');
  const params = {
    mode: 'form', message,
    requestedSchema: {
      type: 'object',
      properties: {
        decision: { type: 'string', title: 'Decision', enum: ['approve', 'request_changes'], enumNames: ['Approve', 'Request changes'] },
        note: { type: 'string', title: 'Note (optional; what to change)' },
      },
      required: ['decision'],
    },
  };
  let timer;
  try {
    const res = await Promise.race([
      ctx.elicit(params, { timeout }),
      new Promise((_, rej) => { timer = setTimeout(() => { const e = new Error('elicitation timed out'); e.shardsTimeout = true; rej(e); }, timeout); if (timer.unref) timer.unref(); }),
    ]);
    if (!res || typeof res !== 'object') return { outcome: 'error' };
    if (res.action === 'decline' || res.action === 'cancel') return { outcome: 'declined' };
    if (res.action !== 'accept') return { outcome: 'error' };
    const c = res.content || {};
    const note = typeof c.note === 'string' && c.note.trim() ? c.note.trim() : undefined;
    if (c.decision === 'approve') return { outcome: 'approved', ...(note ? { note } : {}) };
    if (c.decision === 'request_changes') return { outcome: 'changes', note: note || 'Changes requested (no note given).' };
    return { outcome: 'declined' };
  } catch (e) {
    const timedOut = (e && e.shardsTimeout) || /timed? ?out/i.test(String(e && e.message));
    return { outcome: timedOut ? 'timeout' : 'error' };
  } finally { clearTimeout(timer); }
}

// outcome: the elicitGate outcome. Only 'declined' means a form was shown and dismissed. 'chat' means no form
// was tried on purpose (amendment gates: chat approval is the path, issue #105).
// (Legacy callers may pass elicitation:true, which is treated as 'declined'.)
function describeConfirmHow(gateId, sessionKey, { outcome, elicitation = false, host, root } = {}) {
  const lines = [];
  const o = outcome || (elicitation ? 'declined' : 'unsupported');
  if (o === 'declined') lines.push('A confirmation form was shown but dismissed without a decision; the gate is still pending.');
  else if (o === 'timeout' || o === 'error') {
    lines.push('No confirmation form could be completed in this client; the gate is still pending.',
      `Chat reply (below) is the normal path now. To show the form again later, call gate_request for ${gateId} again with the same arguments; it re-prompts the pending gate and does not open a new one.`);
  }
  lines.push(
    `Gate ${gateId} is waiting for human confirmation. To confirm:`,
    '  1. Ask the user in chat for their decision (approve, or what to change), then end your turn.',
    `  2. When they reply, call gate_confirm(id="${gateId}", decision="confirmed"|"changes_requested", user_reply=<their whole message, verbatim>).`,
    '     Background task notifications are not replies and are skipped; only the user\'s own first message counts.',
    'Never confirm without a fresh user reply. Do not offer the terminal command below unless chat confirmation was refused for a reason you cannot fix.',
    'Operator alternative; the user can run:',
    ...operatorConfirmLines(gateId, sessionKey, { root }),
  );
  if (host === 'codex') lines.push('(Codex: forms and gate_advance are unavailable; chat reply plus gate_confirm is the path.)');
  return lines.join('\n');
}

module.exports = { elicitGate, describeConfirmHow, supportsElicitation, DEFAULT_TIMEOUT_MS };
