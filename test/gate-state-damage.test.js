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
  it('a gate without a project can be asked again by its agent in a project', async () => {
    await st.update('gates', (cur) => { cur.gates[ID].project = null; return cur; });
    damage('frames', null);
    await call('activate', { agent: 'data-analyst', mode: 'switch', project: 'ltv' });
    const r = await ask({ record_ref: 'shards/ltv/project-specs.md' });
    expect(r.text).toContain('already_pending');
    expect(G.getGate({ root, sessionKey: KEY, state: st }, ID)).toMatchObject({ project: 'ltv', project_adopted: true });
  });
  it('a late reply with a corrupt frames.json is refused, not crashed', async () => {
    for (const p of ['one', 'two', 'three', 'approved']) await say(p);
    damage('frames', '{');
    expect((await relay('approved')).text).toContain('call gate_request again');
  });
  for (const [name, text] of Object.entries({ ...LOST, ...CORRUPT })) {
    it(`starts no workers: ${name}`, async () => {
      damage('frames', text);
      const f = await call('fanout_start', { agent: 'data-engineer', slices: [{ id: 'a', paths: ['a'], acceptance: 'ok' }] });
      const t = await call('task_dispatch', { ids: ['a'] });
      for (const r of [f, t]) { expect(r.err).toBe(true); expect(r.text).toMatch(name in LOST ? /data-analyst, no longer on the stack, has a pending gate/ : /Corrupt state file .*frames\.json/); }
      expect(f.text).toContain(`gate=${ID}`); // the header still shows it
    });
  }
  for (const [name, text] of Object.entries(CORRUPT)) {
    it(`the stack tools name the damaged file: ${name}`, async () => {
      damage('frames', text);
      for (const r of [await call('activate', { agent: 'researcher', mode: 'switch' }), await call('return'), await ask()]) {
        expect(r.err).toBe(true);
        expect(r.text).toMatch(/Corrupt state file .*frames\.json/);
      }
    });
  }
  it('the same agent in another project does not take over the gate; the way back works', async () => {
    damage('frames', null);
    await call('activate', { agent: 'data-analyst', mode: 'switch', project: 'ltv' });
    const way = 'call return with pop_base=true, then activate data-analyst (mode=switch) with project="churn"';
    expect((await write()).permissionDecisionReason).toContain(`${way} and call gate_request again`);
    expect((await call('return', { pop_base: true })).err).toBe(false);
    await call('activate', { agent: 'data-analyst', mode: 'switch', project: 'churn' });
    expect((await ask()).text).toContain('already_pending');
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
    expect(await hook('Read', { file_path: path.join(root, 'x.txt') })).toBeNull();
  });
  it('a corrupt frames.json and leases.json together still block', async () => {
    damage('frames', '{'); damage('leases', '{');
    expect((await write()).permissionDecisionReason).toContain(`gate ${ID} is pending`);
  });
  it('a state file that is JSON but not an object reads as corrupt', () => {
    for (const text of ['5', '"x"', 'null', 'true']) { damage('session', text); expect(() => st.read('session'), text).toThrow(/Corrupt state file .*session\.json/); }
  });
  it('the block names the nearest gate, like the header, when the check itself fails', async () => {
    await call('activate', { agent: 'data-scientist', mode: 'switch', project: 'ltv' });
    const r = await call('gate_request', { id: 'data-scientist-phase-1', kind: 'phase', phase: 1, summary: 's', record_ref: 'shards/ltv/project-specs.md' });
    expect(r.err, r.text).toBe(false);
    damage('leases', '{');
    expect((await write()).permissionDecisionReason).toContain('gate data-scientist-phase-1 is pending');
  });
  it('an unreadable gates.json does not let a declared external write through', async () => {
    fs.writeFileSync(path.join(root, 'shards.config.yaml'), 'guardrails:\n  write_tools: [mcp__tracker__create_issue]\n');
    const ext = () => hook('mcp__tracker__create_issue', { title: 't' });
    expect((await ext()).permissionDecision).toBe('ask');
    for (const text of ['{', '', 'null', '{"gates": "x"}']) {
      damage('gates', text);
      const d = await ext();
      expect(d && d.permissionDecision, text).toBe('deny');
      expect(d.permissionDecisionReason).toContain('gates.json');
    }
  });
  for (const [name, text] of Object.entries({ 'a null gate': '{"gates": {"g": null}}', 'a gate without a status': '{"gates": {"g": {"id": "g"}}}', 'null': 'null', 'gates not an object': '{"gates": "x"}', 'a list': '[]' })) {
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
