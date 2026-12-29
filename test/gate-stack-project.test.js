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
const { handler: promptHook } = require('../hooks/user-prompt-submit');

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
  it('the chat reply confirms it from the agent above; the block and a repeated request say how to go back', async () => {
    await sw('data-analyst', 'churn');
    await req(1, 'shards/churn/project-specs.md');
    await sw('researcher');
    const exec = await preHook({ sessionId: KEY, toolName: 'Bash', toolInput: { command: 'npm test' }, host: 'claude-code', cwd: root }, root);
    expect(JSON.parse(exec).hookSpecificOutput.permissionDecision).toBe('deny');
    expect((await write()).permissionDecisionReason).toContain('call return once and call gate_request again');
    const again = await req(1, 'shards/churn/project-specs.md');
    expect(again.err).toBe(true);
    expect(again.text).toContain('call return once, then gate_request');
    await promptHook({ sessionId: KEY, prompt: 'approved, go on', host: 'claude-code', cwd: root }, root);
    const c = await call('gate_confirm', { id: 'data-analyst-phase-1', decision: 'confirmed', user_reply: 'approved, go on' });
    expect(c.text).toContain('already confirmed');
    expect(c.err).toBe(false);
    expect(await write()).toBeNull();
  });
  it('header and block message name the same gate when two are pending below', async () => {
    await sw('data-analyst', 'churn'); await req(1, 'shards/churn/project-specs.md');
    await sw('data-scientist', 'ltv');
    await call('gate_request', { id: 'data-scientist-phase-1', kind: 'phase', phase: 1, summary: 's', record_ref: 'shards/ltv/project-specs.md' });
    expect((await sw('researcher')).text).toContain('gate=data-scientist-phase-1');
    expect((await write()).permissionDecisionReason).toContain('data-scientist-phase-1');
    const s = await sw('data-analyst', 'ltv'); // same agent as the lowest frame: still the nearest gate
    expect(s.text).toContain('gate=data-scientist-phase-1');
    // the gate in between must be resolved before the returns can work
    expect((await req(1, 'shards/ltv/project-specs.md')).text).toContain('resolve or suspend data-scientist-phase-1, call return 3 times');
  });
  it('a reply after the window is refused; returning and asking again works', async () => {
    await sw('data-analyst', 'churn'); await req(1, 'shards/churn/project-specs.md');
    await sw('researcher');
    const say = (prompt) => promptHook({ sessionId: KEY, prompt, host: 'claude-code', cwd: root }, root);
    const relay = () => call('gate_confirm', { id: 'data-analyst-phase-1', decision: 'confirmed', user_reply: 'approved' });
    for (const p of ['question one', 'question two', 'question three', 'approved']) await say(p);
    const late = await relay();
    expect(late.err).toBe(true);
    expect(late.text).toContain('call return once, then call gate_request again');
    await call('return');
    expect((await relay()).text).toContain('If outside that window, call gate_request again'); // already back: no return
    await req(1, 'shards/churn/project-specs.md');
    await say('approved');
    expect((await relay()).err).toBe(false);
    expect(gate(1).status).toBe('confirmed');
  });
  it('task_dispatch starts no workers while a gate below is pending', async () => {
    await sw('data-analyst', 'churn'); await req(1, 'shards/churn/project-specs.md');
    await sw('data-engineer', 'etl');
    const task = { id: 'a', goal: 'write a', plan_ref: 'shards/etl/project-specs.md', inputs: [], owned_paths: ['out/a'], acceptance: { command: 'node a.js', expected: 'ok' }, depends_on: [], worker: 'data-engineer', size: 10 };
    const set = await call('tasks_set', { manifest: { version: 1, tasks: [task] } });
    expect(set.err, set.text).toBe(false);
    const d = await call('task_dispatch', { ids: ['a'] });
    expect(d.err).toBe(true);
    expect(d.text).toContain('task_dispatch refused: data-analyst, below the active frame, has a pending gate');
    expect(d.text).toContain('call return once and call gate_request again');
    await confirm(1);
    const ok = await call('task_dispatch', { ids: ['a'] });
    expect(ok.err, ok.text).toBe(false);
  });
  it('a late reply names the gate in between that blocks the way back', async () => {
    await sw('data-analyst', 'churn'); await req(1, 'shards/churn/project-specs.md');
    await sw('data-scientist', 'ltv');
    await call('gate_request', { id: 'data-scientist-phase-1', kind: 'phase', phase: 1, summary: 's', record_ref: 'shards/ltv/project-specs.md' });
    for (const p of ['one', 'two', 'three', 'suspend it']) await promptHook({ sessionId: KEY, prompt: p, host: 'claude-code', cwd: root }, root);
    const r = await call('gate_suspend', { id: 'data-analyst-phase-1', user_reply: 'suspend it' });
    expect(r.err).toBe(true);
    expect(r.text).toContain('resolve or suspend data-scientist-phase-1, call return once, then call gate_request again');
  });
  it('task_dispatch is refused for the active agent\'s own pending gate too', async () => {
    await sw('data-analyst', 'churn'); await req(1, 'shards/churn/project-specs.md');
    const d = await call('task_dispatch', { ids: ['a'] });
    expect(d.err).toBe(true);
    expect(d.text).toContain('task_dispatch refused: the active frame has a pending gate (data-analyst-phase-1)');
    expect(d.text).not.toContain('call return');
  });
  it('the way back is right when the same agent is on the stack twice', async () => {
    await sw('data-analyst', 'churn'); await req(1, 'shards/churn/project-specs.md');
    await sw('researcher'); await sw('data-analyst', 'ltv');
    expect((await write()).permissionDecisionReason).toContain('call return 2 times');
    expect((await req(1, 'shards/ltv/project-specs.md')).text).toContain('call return 2 times');
    await call('return'); await call('return');
    expect((await req(1, 'shards/churn/project-specs.md')).text).toContain('already_pending');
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
  it('the advisory notice warns when nothing was committed', async () => {
    policy = 'advisory';
    await sw('data-analyst');
    const r = await req(1, 'notes/specs.md');
    expect(r.text).toContain('notice recorded');
    expect(r.text).toContain('WARNING: nothing was committed');
  });
  it('gate_confirm warns when nothing was committed', async () => {
    await sw('data-analyst');
    await req(1, 'notes/specs.md');
    await promptHook({ sessionId: KEY, prompt: 'approved', host: 'claude-code', cwd: root }, root);
    const r = await call('gate_confirm', { id: 'data-analyst-phase-1', decision: 'confirmed', user_reply: 'approved' });
    expect(r.err, r.text).toBe(false);
    expect(r.text).toContain('WARNING: nothing was committed for gate data-analyst-phase-1');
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
  it('the project argument beats the record folder', async () => {
    await sw('data-analyst');
    expect((await req(1, 'shards/ltv/project-specs.md', { project: 'churn' })).err).toBe(false);
    expect(frame().project).toBe('churn'); expect(gate(1).project).toBe('churn');
  });
  it('reads the project from an absolute record path inside the root', async () => {
    await sw('data-analyst');
    await call('gate_request', { id: 'data-analyst-phase-1', kind: 'phase', phase: 1, summary: 's', record_ref: path.join(root, spec('shards/churn/project-specs.md')) });
    expect(gate(1).project).toBe('churn');
  });
  it('a refused request changes neither the project nor the earlier gates', async () => {
    await sw('data-analyst');
    await req(1, 'notes/specs.md'); await confirm(1);
    const bad = await call('gate_request', { id: 'data-analyst-phase-2', kind: 'phase', phase: 2, summary: 's', record_ref: 'shards/chrun/missing.md', validates: 'data-analyst' });
    expect(bad.err).toBe(true);
    expect(frame().project).toBeNull(); expect(gate(1).project).toBeNull();
    await req(2, 'notes/specs.md'); // now an open gate makes the state machine refuse
    expect((await req(3, 'shards/chrun/project-specs.md')).err).toBe(true);
    expect(frame().project).toBeNull(); expect(gate(1).project).toBeNull(); expect(gate(2).project).toBeNull();
  });
  it('a gate confirmed without a project counts when it is re-requested with one', async () => {
    await sw('data-analyst');
    await req(1, 'notes/specs.md'); await confirm(1);
    const r = await req(1, 'shards/churn/project-specs.md');
    expect(r.text).toContain('already_confirmed');
    expect(r.text).not.toContain('no project is set');
    expect(frame().project).toBe('churn'); expect(gate(1).project).toBe('churn');
    expect((await call('load_phase', { agent: 'data-analyst', n: 2 })).err).toBe(false);
  });
  it('a resumed gate takes the project of the new frame', async () => {
    await sw('syn'); await sw('data-analyst');
    await req(1, 'notes/specs.md');
    await G.suspendGate(sess(), 'data-analyst-phase-1', { proof: { tier: 'test' } });
    await call('return');
    await new Promise((r) => setTimeout(r, 5));
    await sw('data-analyst');
    expect((await call('gate_resume', { id: 'data-analyst-phase-1' })).err).toBe(false);
    expect((await req(1, 'shards/churn/project-specs.md')).text).toContain('already_pending');
    expect((await confirm(1)).commit.outcome).toBe('committed');
    expect((await call('load_phase', { agent: 'data-analyst', n: 2 })).err).toBe(false);
  });
  it('a resumed gate takes the project its new frame was activated with', async () => {
    await sw('syn'); await sw('data-analyst');
    await req(1, 'notes/specs.md');
    await G.suspendGate(sess(), 'data-analyst-phase-1', { proof: { tier: 'test' } });
    await call('return'); await sw('data-analyst', 'churn');
    await call('gate_resume', { id: 'data-analyst-phase-1' });
    expect((await req(1, 'shards/churn/project-specs.md')).text).toContain('already_pending');
    expect((await confirm(1)).commit.outcome).toBe('committed');
  });
  it('a gate is not resumed into another project; the refusal says how to get back to its own', async () => {
    const id = 'data-analyst-phase-1';
    await sw('syn'); await sw('data-analyst', 'churn'); await req(1, 'shards/churn/project-specs.md');
    await G.suspendGate(sess(), id, { proof: { tier: 'test' } });
    await call('return');
    const other = await sw('data-analyst', 'ltv');
    expect(other.text).toContain(`Suspended gate ${id} belongs to this agent in project churn`);
    expect(other.text).toContain('To resume it, call return, then activate data-analyst (mode=switch) with project=');
    expect(other.text).not.toContain('call gate_resume(id) for each before continuing');
    const r = await call('gate_resume', { id });
    expect(r.err).toBe(true);
    expect(r.text).toContain('call return, then activate data-analyst (mode=switch) with project="churn", then gate_resume');
    expect(gate(1).status).toBe('suspended');
    expect(await write()).toBeNull(); // still parked, so it blocks nothing
    await call('return'); // follow the advice
    expect((await sw('data-analyst', 'churn')).text).toContain('call gate_resume(id) for each before continuing');
    expect((await call('gate_resume', { id })).err).toBe(false);
    expect((await req(1, 'shards/churn/project-specs.md')).text).toContain('already_pending');
    expect((await confirm(1)).commit.outcome).toBe('committed');
    expect((await call('load_phase', { agent: 'data-analyst', n: 2 })).err).toBe(false);
  });
  it('the way back to the gate\'s project works from the base frame and to a frame lower on the stack', async () => {
    const id = 'data-analyst-phase-1';
    await sw('data-analyst', 'churn'); await req(1, 'shards/churn/project-specs.md');
    await G.suspendGate(sess(), id, { proof: { tier: 'test' } });
    await sw('researcher'); await sw('data-analyst', 'ltv');
    expect((await call('gate_resume', { id })).text).toContain('call return 2 times, then gate_resume');
    await call('return'); await call('return');
    expect((await call('return', { pop_base: true })).err).toBe(false);
    await sw('data-analyst', 'ltv');
    expect((await call('gate_resume', { id })).text).toContain('call return with pop_base=true, then activate data-analyst');
    expect((await call('return', { pop_base: true })).err).toBe(false);
    await sw('data-analyst', 'churn');
    expect((await call('gate_resume', { id })).err).toBe(false);
  });
  it('a frame without a project takes the project of the gate it resumes', async () => {
    const id = 'data-analyst-phase-1';
    await sw('syn'); await sw('data-analyst', 'churn'); await req(1, 'shards/churn/project-specs.md');
    await G.suspendGate(sess(), id, { proof: { tier: 'test' } });
    await call('return'); await sw('data-analyst');
    expect((await call('gate_resume', { id })).err).toBe(false);
    expect(frame().project).toBe('churn');
    expect((await confirm(1)).commit.outcome).toBe('committed');
    expect((await call('load_phase', { agent: 'data-analyst', n: 2 })).err).toBe(false);
  });
  it('a gate parked in another project does not hold up a new frame that reuses its frame id', async () => {
    await sw('researcher'); await sw('data-analyst', 'churn'); await req(1, 'shards/churn/project-specs.md');
    await G.suspendGate(sess(), 'data-analyst-phase-1', { proof: { tier: 'test' } });
    const id = frame().id;
    await call('return'); await sw('data-analyst', 'ltv');
    expect(frame().id).toBe(id);
    await expect(startFanout(sess(), { agent: 'data-engineer', slices: [{ id: 'a', paths: ['a'], acceptance: 'ok' }] })).resolves.toBeTruthy();
    await sw('researcher');
    const back = await call('return');
    expect(back.text).not.toContain('back in scope');
    expect(back.text).toContain('"suspended_gates": []');
    const r = await req(2, 'shards/ltv/project-specs.md');
    expect(r.err, r.text).toBe(false);
    expect((await confirm(2)).commit.outcome).toBe('committed');
  });
  it('asking for a gate id parked in another project points to that project, not to a frame that reuses the id', async () => {
    const id = 'data-analyst-phase-1';
    await sw('syn'); await sw('data-analyst', 'churn'); await req(1, 'shards/churn/project-specs.md');
    await G.suspendGate(sess(), id, { proof: { tier: 'test' } });
    await call('return'); await sw('data-analyst', 'ltv'); await sw('researcher'); await sw('data-analyst', 'ltv');
    const r = await req(1, 'shards/ltv/project-specs.md');
    expect(r.err).toBe(true);
    expect(r.text).toContain('already suspended for data-analyst (project churn); to resume it, call return, then activate data-analyst (mode=switch) with project="churn", then gate_resume');
    await call('return'); // follow it
    expect((await sw('data-analyst', 'churn')).err).toBe(false);
    expect((await call('gate_resume', { id })).err).toBe(false);
  });
  it('asking again for a suspended gate that has no project says to resume it here', async () => {
    await sw('syn'); await sw('data-analyst'); await req(1, 'notes/specs.md');
    await G.suspendGate(sess(), 'data-analyst-phase-1', { proof: { tier: 'test' } });
    await call('return'); await sw('data-analyst', 'churn');
    expect((await req(1, 'shards/churn/project-specs.md')).text).toContain('already suspended for data-analyst; call gate_resume first');
    expect((await call('gate_resume', { id: 'data-analyst-phase-1' })).err).toBe(false);
  });
  it('an agent without a project that asks for a gate id parked in one is told what resuming does', async () => {
    await sw('syn'); await sw('data-analyst', 'churn'); await req(1, 'shards/churn/project-specs.md');
    await G.suspendGate(sess(), 'data-analyst-phase-1', { proof: { tier: 'test' } });
    await call('return'); await sw('data-analyst');
    expect((await req(1, 'shards/ltv/project-specs.md')).text).toContain('to resume it, call gate_resume, which makes churn your project');
  });
  it('the way to another project names the pending gate to settle first', async () => {
    await sw('syn'); await sw('data-analyst', 'churn'); await req(1, 'shards/churn/project-specs.md');
    await G.suspendGate(sess(), 'data-analyst-phase-1', { proof: { tier: 'test' } });
    await call('return'); await sw('data-analyst', 'ltv'); await req(2, 'shards/ltv/project-specs.md');
    expect((await req(1, 'shards/ltv/project-specs.md')).text).toContain('to resume it, resolve or suspend data-analyst-phase-2, call return, then activate data-analyst');
  });
  it('a suspended gate of the same project still holds its frame', async () => {
    await sw('data-analyst', 'churn'); await req(1, 'shards/churn/project-specs.md');
    await G.suspendGate(sess(), 'data-analyst-phase-1', { proof: { tier: 'test' } });
    expect((await req(2, 'shards/churn/project-specs.md')).text).toContain('already has suspended gate data-analyst-phase-1');
    await expect(startFanout(sess(), { agent: 'data-engineer', slices: [{ id: 'a', paths: ['a'] }] })).rejects.toThrow(/a gate is suspended/);
    await sw('researcher');
    expect((await call('return')).text).toContain('back in scope');
  });
  it('without a project, suspended gates of several projects are offered as a choice', async () => {
    await sw('syn');
    for (const [n, p] of [[1, 'churn'], [2, 'ltv']]) {
      await sw('data-analyst', p); await req(n, `shards/${p}/project-specs.md`);
      await G.suspendGate(sess(), `data-analyst-phase-${n}`, { proof: { tier: 'test' } });
      await call('return');
    }
    const s = await sw('data-analyst');
    expect(s.text).toContain('data-analyst-phase-1 (project churn), data-analyst-phase-2 (project ltv)');
    expect(s.text).toContain('Ask the user which project to work on');
    expect(s.text).not.toContain('for each before continuing');
    expect((await call('gate_resume', { id: 'data-analyst-phase-2' })).err).toBe(false);
    expect(frame().project).toBe('ltv');
  });
  it('a gate reopened in a later frame still takes its project', async () => {
    await sw('syn'); await sw('data-analyst');
    await req(1, 'notes/specs.md');
    await G.suspendGate(sess(), 'data-analyst-phase-1', { proof: { tier: 'test' } });
    await call('gate_resume', { id: 'data-analyst-phase-1' });
    await G.confirmGate(sess(), 'data-analyst-phase-1', { decision: 'changes_requested', note: 'n', proof: { tier: 'test' } });
    await call('return');
    await new Promise((r) => setTimeout(r, 5));
    await sw('data-analyst');
    expect((await req(1, 'notes/specs.md')).text).toContain('reopened');
    expect((await req(1, 'shards/churn/project-specs.md')).text).toContain('already_pending');
    expect(gate(1).project).toBe('churn');
  });
  it('a commit queued before the project was known still finds its gate', async () => {
    await sw('data-analyst');
    await req(1, 'notes/specs.md', { targets: ['notes/specs.md'] });
    fs.writeFileSync(path.join(root, '.git', 'MERGE_HEAD'), git('rev-parse', 'HEAD')); // a merge in progress queues the commit
    expect((await confirm(1)).commit.outcome).toBe('commit_pending');
    await req(2, 'shards/churn/project-specs.md');
    expect(gate(1)).toMatchObject({ project: 'churn', project_adopted: true });
    fs.rmSync(path.join(root, '.git', 'MERGE_HEAD'));
    await require('../runtime/git').replayPending(root, { force: true });
    expect(gate(1).commit.outcome).toBe('committed');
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

describe('agents that share one output folder and have no project', () => {
  it('a second Academic report in a session gets its own gates when each passes a revision', async () => {
    await sw('academic');
    const id = 'academic-report-phase-4';
    const ask = (name, revision) => call('gate_request', { id, kind: 'final', phase: 4, summary: 's', record_ref: spec(`shards/academic_reports/${name}.md`), revision });
    const ok = () => G.confirmGate(sess(), id, { decision: 'confirmed', proof: { tier: 'test' } });
    await ask('one', 'one'); await ok();
    expect((await ask('one', 'one')).text).toContain('already confirmed');
    for (const [name, rev] of [['two', 'two'], ['two', 'two-r2']]) {
      expect((await ask(name, rev)).err).toBe(false);
      expect(G.getGate(sess(), id)).toMatchObject({ status: 'pending', revision: rev });
      await ok();
    }
  });
});
