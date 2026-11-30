'use strict';
// Tier 1 (E11.3): MCP elicitation form. Approve / Request changes + optional note.
const fs = require('fs');
const path = require('path');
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

const slug = (t) => t.toLowerCase().trim().replace(/[^a-z0-9 _-]/g, '').replace(/ /g, '-');

// Markdown headings outside fenced code (a `# comment` line in a quoted diff is not a heading).
function headings(text) {
  const out = []; let fence = null; let at = 0;
  for (const line of text.split('\n')) {
    const f = line.match(/^\s*(`{3,}|~{3,})/);
    if (f) { if (!fence) fence = f[1][0]; else if (f[1][0] === fence) fence = null; }
    else if (!fence) { const m = line.match(/^(#{1,6})\s+(.*)$/); if (m) { m.index = at; out.push(m); } }
    at += line.length + 1;
  }
  return out;
}

// Text of the record the gate refers to (whole file, or the `#anchor` section), so the form is self-contained.
function recordExcerpt(root, recordRef, max = 1500) {
  try {
    if (!root || typeof recordRef !== 'string' || !recordRef) return '';
    const i = recordRef.indexOf('#');
    const rel = i < 0 ? recordRef : recordRef.slice(0, i);
    const anchor = i < 0 ? '' : recordRef.slice(i + 1);
    if (!rel) return '';
    const rootAbs = path.resolve(root);
    const abs = path.resolve(rootAbs, rel);
    const r = path.relative(rootAbs, abs);
    if (r === '' || r.startsWith('..') || path.isAbsolute(r) || !fs.statSync(abs).isFile()) return '';
    let text = fs.readFileSync(abs, 'utf8');
    if (anchor) {
      const want = anchor.toLowerCase();
      const heads = headings(text);
      const k = heads.findIndex((h) => slug(h[2]) === want);
      if (k < 0) return '';
      const start = heads[k].index + heads[k][0].length;
      const next = heads.slice(k + 1).find((h) => h[1].length <= heads[k][1].length);
      text = text.slice(start, next ? next.index : undefined);
    }
    text = text.trim();
    return text.length > max ? `${text.slice(0, max)}\n… (truncated; full text in ${rel})` : text;
  } catch (_) { return ''; }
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
    ctx.root ? recordExcerpt(ctx.root, entry.record_ref) : '',
  ].filter(Boolean).join('\n\n');
  const inSeries = entry.kind === 'confirm' && typeof entry.series === 'string' && entry.series;
  const params = {
    mode: 'form', message,
    requestedSchema: {
      type: 'object',
      properties: {
        decision: { type: 'string', title: 'Decision', ...(inSeries ? { enum: ['approve', 'approve_series', 'request_changes'], enumNames: ['Approve', 'Approve this and the rest of this series', 'Request changes'] } : { enum: ['approve', 'request_changes'], enumNames: ['Approve', 'Request changes'] }) },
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
    if (c.decision === 'approve_series' && inSeries) return { outcome: 'approved', series: true, ...(note ? { note } : {}) };
    if (c.decision === 'request_changes') return { outcome: 'changes', note: note || 'Changes requested (no note given).' };
    return { outcome: 'declined' };
  } catch (e) {
    const timedOut = (e && e.shardsTimeout) || /timed? ?out/i.test(String(e && e.message));
    return { outcome: timedOut ? 'timeout' : 'error' };
  } finally { clearTimeout(timer); }
}

// outcome: the elicitGate outcome. Only 'declined' means a form was shown and dismissed.
// (Legacy callers may pass elicitation:true, which is treated as 'declined'.)
function describeConfirmHow(gateId, sessionKey, { outcome, elicitation = false, host } = {}) {
  const lines = [];
  const o = outcome || (elicitation ? 'declined' : 'unsupported');
  if (o === 'declined') lines.push('A confirmation form was shown but dismissed without a decision; the gate is still pending.');
  else if (o === 'timeout' || o === 'error') lines.push('No confirmation form could be completed in this client; the gate is still pending.');
  lines.push(
    `Gate ${gateId} is waiting for human confirmation. To confirm:`,
    '  1. The user replies in chat with their decision (approve, or what to change).',
    `  2. Only after that reply, call gate_confirm(id="${gateId}", decision="confirmed"|"changes_requested", user_reply=<their words>).`,
    'Never confirm without a fresh user reply.',
    'Operator alternative; the user can run:',
    ...operatorConfirmLines(gateId, sessionKey),
  );
  if (host === 'codex') lines.push('(Codex: forms and gate_advance are unavailable; chat reply plus gate_confirm is the path.)');
  return lines.join('\n');
}

module.exports = { elicitGate, recordExcerpt, describeConfirmHow, supportsElicitation, DEFAULT_TIMEOUT_MS };
