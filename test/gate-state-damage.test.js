// A pending gate must keep blocking when other session state is lost or damaged: the hook may only let a write
// through when it knows no gate is waiting for the user.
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
const { handler: preHook } = require('../hooks/pre-tool-use');
const { handler: promptHook } = require('../hooks/user-prompt-submit');

const KEY = '66666666-6666-4666-8666-666666666666';
const ID = 'data-analyst-phase-1';
let root; let st; let reg;
const call = async (name, args = {}) => {
  const r = await reg.call(name, args, { root, getConfig: () => ({ config: { gates: { policy: 'phase' } } }), state: st, sessionKey: KEY, host: 'claude-code' });
  return { err: !!r.isError, text: r.content.map((c) => c.text).join('\n') };
};
const hook = async (toolName, toolInput) => {
  const out = await preHook({ sessionId: KEY, toolName, toolInput, host: 'claude-code', cwd: root }, root);
  return out ? JSON.parse(out).hookSpecificOutput : null;
};
const write = () => hook('Write', { file_path: path.join(root, 'x.txt'), content: 'x' });
const say = (prompt) => promptHook({ sessionId: KEY, prompt, host: 'claude-code', cwd: root }, root);
const relay = (reply) => call('gate_confirm', { id: ID, decision: 'confirmed', user_reply: reply });
const ask = (extra = {}) => call('gate_request', { id: ID, kind: 'phase', phase: 1, summary: 's', record_ref: 'shards/churn/project-specs.md', ...extra });
const damage = (name, text) => (text === null ? fs.rmSync(st.file(name)) : fs.writeFileSync(st.file(name), text));

beforeEach(async () => {
  root = fs.mkdtempSync(path.join(os.tmpdir(), 'gsd-'));
  st = new StateStore(root, KEY); reg = new Registry(loadTools());
  await call('activate', { agent: 'data-analyst', mode: 'switch', project: 'churn' });
  await ask();
});
afterEach(() => { fs.rmSync(root, { recursive: true, force: true }); });

const LOST = { missing: null, empty: '{"frames": []}' };
const CORRUPT = { truncated: '{"frames": [', 'an empty file': '', 'null': 'null', 'frames not a list': '{"frames": "x"}', 'a null frame': '{"frames": [null]}' };

describe('a pending gate with a lost or damaged frames.json', () => {
  for (const [name, text] of Object.entries({ ...LOST, ...CORRUPT })) {
    it(`still blocks writes and exec, not reads: ${name}`, async () => {
      damage('frames', text);
      const d = await write();
      expect(d && d.permissionDecision).toBe('deny');
      expect(d.permissionDecisionReason).toContain(ID);
      expect((await hook('Bash', { command: 'npm test' })).permissionDecision).toBe('deny');
      expect(await hook('Read', { file_path: path.join(root, 'x.txt') })).toBeNull();
    });
    it(`can still be confirmed, which lifts the block: ${name}`, async () => {
      damage('frames', text);
      await say('approved');
      const r = await relay('approved');
      expect(r.err, r.text).toBe(false);
      expect(await write()).toBeNull();
    });
  }
  for (const [name, text] of Object.entries(CORRUPT)) {
    it(`names the file to repair: ${name}`, async () => {
      damage('frames', text);
      expect((await write()).permissionDecisionReason).toMatch(/frames\.json/);
    });
  }
  it('is not hidden by starting another agent; the way back works after a late reply', async () => {
    damage('frames', null);
    const s = await call('activate', { agent: 'researcher', mode: 'switch' });
    expect(s.text).toContain(`gate=${ID}`);
    const d = await write();
    expect(d.permissionDecision).toBe('deny');
    expect(d.permissionDecisionReason).toContain('activate data-analyst (mode=switch) with project="churn" and call gate_request again');
    expect((await call('fanout_start', { agent: 'data-engineer', slices: [{ id: 'a', paths: ['a'], acceptance: 'ok' }] })).text).toContain(`has a pending gate (${ID})`);
    for (const p of ['one', 'two', 'three', 'approved']) await say(p);
    const late = await relay('approved');
    expect(late.err).toBe(true);
    expect(late.text).toContain('activate data-analyst (mode=switch) with project="churn", then call gate_request again');
    await call('activate', { agent: 'data-analyst', mode: 'switch', project: 'churn' });
    expect((await ask()).text).toContain('already_pending');
    await say('approved');
    expect((await relay('approved')).err).toBe(false);
    expect(await write()).toBeNull();
  });
  it('a late reply with a corrupt frames.json is refused, not crashed', async () => {
    for (const p of ['one', 'two', 'three', 'approved']) await say(p);
    damage('frames', '{');
    expect((await relay('approved')).text).toContain('call gate_request again');
  });
  it('does not block when no gate is pending', async () => {
    await G.confirmGate({ root, sessionKey: KEY, state: st }, ID, { decision: 'confirmed', proof: { tier: 'test' } });
    for (const text of [...Object.values(CORRUPT), null]) { if (text === null) damage('frames', null); else damage('frames', text); expect(await write()).toBeNull(); }
  });
});

describe('a pending gate with other damaged state', () => {
  it('a corrupt leases.json does not let writes through', async () => {
    damage('leases', '{');
    const d = await write();
    expect(d && d.permissionDecision).toBe('deny');
    expect(d.permissionDecisionReason).toContain(ID);
  });
  for (const [name, text] of Object.entries({ 'null': 'null', 'gates not an object': '{"gates": "x"}', 'a list': '[]' })) {
    it(`a gates.json that parses but is malformed blocks writes, not reads: ${name}`, async () => {
      damage('gates', text);
      const d = await write();
      expect(d && d.permissionDecision).toBe('deny');
      expect(d.permissionDecisionReason).toMatch(/gates\.json/);
      expect(await hook('Read', { file_path: path.join(root, 'x.txt') })).toBeNull();
    });
  }
  it('SHARDS_GATE_ENFORCE=0 still turns the block off', async () => {
    damage('frames', '{');
    const old = process.env.SHARDS_GATE_ENFORCE;
    process.env.SHARDS_GATE_ENFORCE = '0';
    try { expect(await write()).toBeNull(); } finally { if (old === undefined) delete process.env.SHARDS_GATE_ENFORCE; else process.env.SHARDS_GATE_ENFORCE = old; }
  });
});
