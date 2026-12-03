// Long-session scenario under the DEFAULT gate policy (advisory): no gates config at all.
// Real registry tools, real gate machine and the real PreToolUse / UserPromptSubmit hooks (same style as
// long-session-a.test.js, which is pinned to policy 'phase').
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { createRequire } from 'module';
import fs from 'fs';
import os from 'os';
import path from 'path';

const require = createRequire(import.meta.url);
const { Registry } = require('../runtime/registry');
const { loadTools } = require('../runtime/tools');
const { StateStore } = require('../runtime/state/store');
const G = require('../runtime/gates');
const host = require('../hooks/lib/host');
const { handler: preHook } = require('../hooks/pre-tool-use');
const { handler: promptHook } = require('../hooks/user-prompt-submit');

const KEY = '55555555-5555-4555-8555-555555555555';
const OLD_HOME = process.env.HOME;
const AGENT = 'data-analyst';

let root; let home; let st; let reg;
const sess = () => ({ root, sessionKey: KEY, state: st });
const ctx = () => ({ root, getConfig: () => ({ config: {} }), state: st, sessionKey: KEY, host: 'claude-code' });
const call = (name, args = {}) => reg.call(name, args, ctx());
const text = (r) => r.content.map((c) => c.text).join('\n');
const data = (r) => { const t = r.content[r.content.length - 1].text; return JSON.parse(t.slice(t.indexOf('{'))); };
const say = (t) => promptHook({ sessionId: KEY, prompt: t, host: 'claude-code' }, root);
const gate = (id) => G.getGate(sess(), id);
const W = (f = 'out.txt') => ({ file_path: path.join(root, f), content: 'x' });

async function pre(tool, input = {}) {
  const n = host.normalize({ session_id: KEY, cwd: root, hook_event_name: 'PreToolUse', permission_mode: 'default', tool_name: tool, tool_input: input }, { SHARDS_HOST: 'claude-code' });
  const out = await preHook(n, root);
  return out ? JSON.parse(out).hookSpecificOutput : null;
}
const denied = (o) => !!o && o.permissionDecision === 'deny';

async function req(id, kind, phase, extra = {}) {
  const r = await call('gate_request', { id, kind, phase, summary: `s-${id}`, record_ref: 'r.md', ...extra });
  expect(r.isError, text(r)).toBeFalsy();
  return data(r);
}
async function humanConfirm(id, words) {
  await say(words);
  const r = await call('gate_confirm', { id, decision: 'confirmed', user_reply: words });
  expect(r.isError, text(r)).toBeFalsy();
  return data(r);
}
async function loadPhase(n) {
  const r = await call('load_phase', { agent: AGENT, n });
  return r;
}

beforeEach(async () => {
  root = fs.mkdtempSync(path.join(os.tmpdir(), 'lsadv-'));
  home = fs.mkdtempSync(path.join(os.tmpdir(), 'lsadvh-'));
  process.env.HOME = home;
  st = new StateStore(root, KEY);
  reg = new Registry(loadTools());
  for (const a of ['syn', AGENT]) {
    const r = await call('activate', { agent: a, mode: 'switch', project: 'p' });
    expect(r.isError, text(r)).toBeFalsy();
  }
});
afterEach(() => {
  process.env.HOME = OLD_HOME;
  fs.rmSync(root, { recursive: true, force: true });
  fs.rmSync(home, { recursive: true, force: true });
});

describe('advisory (default policy) long session', () => {
  it('walks phases 1 -> 4: notices need no human, a requires_human plan gate and the final gate do', async () => {
    // Phase 1: kind=phase gate is a notice; load_phase serves phase 2 with no human step.
    expect((await loadPhase(1)).isError).toBeFalsy();
    const g1 = `${AGENT}-phase-1`;
    const d1 = await req(g1, 'phase', 1);
    expect(d1).toMatchObject({ result: 'notice', status: 'confirmed', tier: 'advisory-notice' });
    expect(gate(g1).proof).toMatchObject({ tier: 'advisory-notice', policy: 'advisory' });
    expect(await pre('Write', W('a.txt'))).toBeNull(); // a notice never blocks writes
    const p2 = await loadPhase(2);
    expect(p2.isError, text(p2)).toBeFalsy();
    expect((await req(g1, 'phase', 1)).result).toBe('already_confirmed');

    // Phase 2: a requires_human plan gate stays pending; writes blocked; load_phase 3 refused.
    const g2 = `${AGENT}-phase-2`;
    const d2 = await req(g2, 'phase', 2, { requires_human: true });
    expect(d2).toMatchObject({ result: 'opened', status: 'pending' });
    expect(gate(g2).status).toBe('pending');
    expect(gate(g2).proof || null).toBeNull();
    expect(denied(await pre('Write', W('b.txt')))).toBe(true);
    expect(denied(await pre('Bash', { command: 'echo hi > out.txt' }))).toBe(true);
    expect((await loadPhase(3)).isError).toBe(true);
    await say('chatter, not a confirmation');
    expect(gate(g2).status).toBe('pending');
    expect((await req(g2, 'phase', 2, { requires_human: true })).result).toBe('already_pending');
    const c2 = await humanConfirm(g2, 'plan approved, go ahead');
    expect(c2.result).toBe('confirmed');
    expect(gate(g2).proof).toMatchObject({ tier: 'chat-reply' });
    expect(await pre('Write', W('c.txt'))).toBeNull();
    const p3 = await loadPhase(3);
    expect(p3.isError, text(p3)).toBeFalsy();

    // Phase 3's kind=phase gate is a notice too; load_phase 4 follows with no human step.
    const g3 = `${AGENT}-phase-3`;
    expect(await req(g3, 'phase', 3)).toMatchObject({ result: 'notice', status: 'confirmed', tier: 'advisory-notice' });
    expect(await pre('Write', W('c2.txt'))).toBeNull();
    const p4 = await loadPhase(4);
    expect(p4.isError, text(p4)).toBeFalsy();

    // Phase 4: kind=final stays pending until a human confirms it.
    const g4 = `${AGENT}-phase-4`;
    expect(await req(g4, 'final', 4)).toMatchObject({ result: 'opened', status: 'pending' });
    expect(denied(await pre('Write', W('d.txt')))).toBe(true);
    expect((await req(g4, 'final', 4)).result).toBe('already_pending');
    expect((await call('return', {})).isError).toBe(true); // pending blocks leaving
    await humanConfirm(g4, 'ship it');
    expect(gate(g4)).toMatchObject({ status: 'confirmed', proof: { tier: 'chat-reply' } });
    expect(await pre('Write', W('e.txt'))).toBeNull();

    // Audit: only the notice gate carries a non-human proof; the rest map to recorded prompts.
    const tiers = Object.fromEntries(G.listGates(sess()).map((g) => [g.id, g.proof && g.proof.tier]));
    expect(tiers).toEqual({ [g1]: 'advisory-notice', [g2]: 'chat-reply', [g3]: 'advisory-notice', [g4]: 'chat-reply' });
    expect((await call('return', {})).isError).toBeFalsy();
  });

  it('other non-final kinds (handoff, checkpoint, confirm) are notices too; execute stays pending', async () => {
    for (const [i, kind] of ['handoff', 'checkpoint', 'confirm'].entries()) {
      const id = `${AGENT}-${kind}-${i}`;
      expect(await req(id, kind, 1)).toMatchObject({ result: 'notice', tier: 'advisory-notice' });
      expect(gate(id).proof.tier).toBe('advisory-notice');
    }
    expect(await pre('Write', W())).toBeNull();
    expect(await req(`${AGENT}-execute-3`, 'execute', 3)).toMatchObject({ result: 'opened', status: 'pending' });
    expect(denied(await pre('Write', W()))).toBe(true);
  });

  it('failing evidence is sticky across re-requests until a human confirms', async () => {
    const id = `${AGENT}-phase-1`;
    const d = await req(id, 'phase', 1, { evidence: { status: 'fail', summary: 'row counts do not reconcile' } });
    expect(d.status).toBe('pending');
    expect(d.result).not.toBe('notice');
    expect(gate(id).evidence).toMatchObject({ status: 'fail' });
    expect(denied(await pre('Write', W()))).toBe(true);

    const again = await req(id, 'phase', 1);
    expect(again).toMatchObject({ result: 'already_pending', status: 'pending' });
    expect(gate(id).status).toBe('pending');

    const pass = await req(id, 'phase', 1, { evidence: { status: 'pass', summary: 'rechecked' } });
    expect(pass.status).toBe('pending');
    expect(gate(id).status).toBe('pending');
    expect(gate(id).evidence.status).toBe('fail'); // a later pass does not overwrite the failure
    const third = await req(id, 'phase', 1);
    expect(third.status).toBe('pending');
    expect(denied(await pre('Write', W()))).toBe(true);

    await humanConfirm(id, 'I looked, the counts are fine');
    expect(gate(id)).toMatchObject({ status: 'confirmed', proof: { tier: 'chat-reply' } });
    expect(await pre('Write', W())).toBeNull();
    expect((await req(id, 'phase', 1)).result).toBe('already_confirmed');
  });

  it('an anomaly evidence status also needs a human', async () => {
    const id = `${AGENT}-phase-1`;
    const d = await req(id, 'phase', 1, { evidence: { status: 'anomaly', summary: 'odd nulls' } });
    expect(d.status).toBe('pending');
    expect(denied(await pre('Write', W()))).toBe(true);
  });

  it('a plan amendment gate (<agent>-amend-1) stays pending even as kind=phase', async () => {
    const id = `${AGENT}-amend-1`;
    const d = await req(id, 'phase', 3);
    expect(d).toMatchObject({ result: 'opened', status: 'pending' });
    expect(denied(await pre('Write', W()))).toBe(true);
    await humanConfirm(id, 'amendment accepted');
    expect(gate(id)).toMatchObject({ status: 'confirmed', proof: { tier: 'chat-reply' } });
  });
});
