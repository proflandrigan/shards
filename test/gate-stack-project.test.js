// #73: a pending gate keeps blocking after a switch to another agent.
// #74: an agent started directly (no project on its frame) still commits at its gates.
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { createRequire } from 'module';
import { execFileSync } from 'child_process';
import fs from 'fs';
import os from 'os';
import path from 'path';

const require = createRequire(import.meta.url);
const { Registry } = require('../runtime/registry');
const { loadTools } = require('../runtime/tools');
const { StateStore } = require('../runtime/state/store');
const G = require('../runtime/gates');
const { startFanout } = require('../runtime/fanout');
const { projectFromRecord } = require('../runtime/project');
const { handler: preHook } = require('../hooks/pre-tool-use');

const KEY = '55555555-5555-4555-8555-555555555555';
let root; let st; let reg; let policy;
const sess = () => ({ root, sessionKey: KEY, state: st });
const git = (...a) => execFileSync('git', a, { cwd: root, encoding: 'utf8' });
const call = async (name, args = {}) => {
  const r = await reg.call(name, args, { root, getConfig: () => ({ config: { gates: { policy } } }), state: st, sessionKey: KEY, host: 'claude-code' });
  return { err: !!r.isError, text: r.content.map((c) => c.text).join('\n') };
};
const sw = (agent, project) => call('activate', { agent, mode: 'switch', ...(project ? { project } : {}) });
const spec = (rel) => { const f = path.join(root, rel); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.appendFileSync(f, 'x\n'); return rel; };
const req = (phase, record, extra = {}) => call('gate_request', { id: `data-analyst-phase-${phase}`, kind: 'phase', phase, summary: 's', record_ref: (spec(record.split('#')[0]), record), ...extra });
const confirm = (phase) => G.confirmGate(sess(), `data-analyst-phase-${phase}`, { decision: 'confirmed', proof: { tier: 'test' } });
const gate = (phase) => G.getGate(sess(), `data-analyst-phase-${phase}`);
const frame = () => st.read('frames').frames.slice(-1)[0];
const write = async () => {
  const out = await preHook({ sessionId: KEY, toolName: 'Write', toolInput: { file_path: path.join(root, 'x.txt'), content: 'x' }, host: 'claude-code', cwd: root }, root);
  return out ? JSON.parse(out).hookSpecificOutput : null;
};

beforeEach(() => {
  root = fs.mkdtempSync(path.join(os.tmpdir(), 'gsp-'));
  git('init', '-q'); git('config', 'user.name', 't'); git('config', 'user.email', 't@example.com'); git('commit', '-q', '--allow-empty', '-m', 'init');
  st = new StateStore(root, KEY); reg = new Registry(loadTools()); policy = 'phase';
});
afterEach(() => { fs.rmSync(root, { recursive: true, force: true }); });

describe('#73 pending gate below the active frame', () => {
  it('blocks writes and fan-out after a switch, shows in the header, and lifts once confirmed', async () => {
    await sw('data-analyst', 'churn');
    await req(1, 'shards/churn/project-specs.md');
    const s = await sw('researcher');
    expect(s.err).toBe(false);
    expect(s.text).toContain('gate=data-analyst-phase-1');
    const d = await write();
    expect(d.permissionDecision).toBe('deny');
    expect(d.permissionDecisionReason).toContain('data-analyst-phase-1 is pending for data-analyst');
    await expect(startFanout(sess(), { agent: 'data-engineer', slices: [{ id: 'a', paths: ['a'] }] })).rejects.toThrow(/data-analyst, below the active frame, has a pending gate/);
    await confirm(1); // no need to return to the parent first
    expect(await write()).toBeNull();
  });
  it('a suspended gate below does not block', async () => {
    await sw('data-analyst', 'churn');
    await req(1, 'shards/churn/project-specs.md');
    await G.suspendGate(sess(), 'data-analyst-phase-1', { proof: { tier: 'test' } });
    await sw('researcher');
    expect(await write()).toBeNull();
  });
});

describe('#74 project of a directly started agent', () => {
  it('takes the project from the record and commits its folder', async () => {
    await sw('data-analyst');
    await req(1, 'shards/churn/project-specs.md#phase-1');
    expect(frame().project).toBe('churn');
    expect((await confirm(1)).commit.outcome).toBe('committed');
    expect(git('show', '--name-only', '--format=')).toContain('shards/churn/project-specs.md');
    expect((await call('load_phase', { agent: 'data-analyst', n: 2 })).err).toBe(false);
  });
  it('also under the advisory policy', async () => {
    policy = 'advisory';
    await sw('data-analyst');
    const r = await req(1, 'shards/churn/project-specs.md');
    expect(r.text).toContain('notice recorded');
    expect(gate(1).commit.outcome).toBe('committed');
  });
  it('warns when nothing was committed; a later project adopts the earlier gate', async () => {
    await sw('data-analyst');
    await req(1, 'notes/specs.md');
    const c = await confirm(1);
    expect(c.commit).toMatchObject({ outcome: 'skipped', reason: 'no_output_dirs' });
    expect(G.formatConfirmedMessage(c.entry)).toMatch(/nothing was committed.*project="<name>"/);
    await req(2, 'shards/churn/project-specs.md');
    expect(gate(1).project).toBe('churn');
    expect((await req(1, 'shards/churn/project-specs.md')).text).toContain('already_confirmed');
    await confirm(2);
    expect((await call('load_phase', { agent: 'data-analyst', n: 3 })).err).toBe(false);
  });
  it('the project argument wins; a record in another project is refused until it is passed', async () => {
    await sw('data-analyst');
    await req(1, 'notes/specs.md', { project: 'churn' });
    expect(frame().project).toBe('churn');
    const open = await req(1, 'shards/ltv/project-specs.md', { project: 'ltv' });
    expect(open.err).toBe(true);
    expect(open.text).toContain('Cannot change the project');
    await confirm(1);
    const r = await req(1, 'shards/ltv/project-specs.md');
    expect(r.err).toBe(true);
    expect(r.text).toContain('project="ltv"');
    expect((await req(1, 'shards/ltv/project-specs.md', { project: 'ltv' })).text).toContain('"result": "opened"');
    expect(gate(1).project).toBe('ltv');
  });
  it('does not adopt gates of an earlier frame that had the same id', async () => {
    await sw('syn'); await sw('data-analyst');
    await req(1, 'notes/specs.md'); await confirm(1);
    const id = frame().id;
    await call('return');
    await new Promise((r) => setTimeout(r, 5));
    await sw('data-analyst');
    expect(frame().id).toBe(id);
    expect((await req(1, 'shards/churn/project-specs.md')).text).toContain('"result": "opened"');
  });
  it('projectFromRecord reads only real project folders', () => {
    const p = (r, a = 'data-analyst') => projectFromRecord(a, r);
    expect(p('shards/churn/project-specs.md#x')).toBe('churn');
    expect(p('./shards\\churn\\a.md')).toBe('churn');
    expect(p('shards/churn/mlops/project-specs.md', 'mlops-engineer')).toBe('churn');
    for (const r of ['shards/a.md', 'shards/fixes/a.md', 'shards/../x/a.md', 'analysis/churn/a.md', '../shards/churn/a.md']) expect(p(r), r).toBeNull();
    expect(p('shards/churn/a.md', 'syn')).toBeNull();
  });
});
