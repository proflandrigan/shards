import { describe, it, expect, beforeEach } from 'vitest';
import { createRequire } from 'module';
import fs from 'fs';
import os from 'os';
import path from 'path';
const require = createRequire(import.meta.url);
const { Registry } = require('../runtime/registry');
const { loadTools } = require('../runtime/tools');
const { StateStore } = require('../runtime/state/store');
const { pushFrame } = require('../runtime/stack');
const G = require('../runtime/gates');

let root; let state; let reg;
const sess = () => ({ root, sessionKey: 's1', state });
const call = (name, args) => reg.call(name, args, { root, getConfig: () => ({ config: {} }), state, sessionKey: 's1' });
const text = (r) => r.content[1].text;
const task = (id, o = {}) => ({ id, goal: `goal ${id}`, plan_ref: 'project-specs.md#p', inputs: ['in.csv'], owned_paths: [`out/${id}/`], acceptance: { command: 'true', expected: 'exit 0' }, worker: 'bi-engineer', size: 10, ...o });
const manifest = (...t) => ({ version: 1, tasks: t });
const result = (o = {}) => ({ status: 'done', files_changed: [], check: { command: 'true', exit_code: 0, output_excerpt: 'ok' }, deviations: [], open_questions: [], ...o });
const st = () => state.read('tasks');
const yamlPath = () => path.join(root, 'shards/p/tasks.yaml');

const report = async (id, o) => { await call('task_dispatch', { ids: [id] }); await call('task_report', { id, result: result(o) }); };
const verify = (id) => call('task_verify', { id, pass: true, expected: 'exit 0', observed: 'exit 0' });
const finish = async (...ids) => { for (const id of ids) { await report(id); await verify(id); } };

beforeEach(async () => {
  root = fs.mkdtempSync(path.join(os.tmpdir(), 'dr-'));
  state = new StateStore(root, 's1');
  reg = new Registry(loadTools());
  await pushFrame(state, { agent: 'data-analyst', project: 'p' });
});

describe('plan drift', () => {
  it('logs a deviation without pausing or gating anything', async () => {
    await call('tasks_set', { manifest: manifest(task('a'), task('b', { depends_on: ['a'] }), task('c', { depends_on: ['b'] }), task('d')) });
    await call('task_dispatch', { ids: ['a', 'd'] });
    const r = await call('task_report', { id: 'a', result: result({ deviations: ['schema differs'] }) });
    expect(text(r)).toMatch(/Deviation logged for task a/);
    expect(st().tasks.b.status).toBe('pending');
    expect(st().tasks.d.status).toBe('dispatched');
    expect(st().drift).toBeUndefined();
    expect(G.listGates(sess())).toEqual([]);
    expect(st().deviations).toHaveLength(1);
    expect(st().deviations[0]).toMatchObject({ task: 'a', deviations: ['schema differs'] });
    expect((await verify('a')).isError).toBeFalsy();
    expect((await call('task_dispatch', { ids: ['b'] })).isError).toBeFalsy();
    expect(text(await call('task_status', {}))).toContain('schema differs');
  });
  it('does not ask to verify a failed or blocked task', async () => {
    await call('tasks_set', { manifest: manifest(task('a'), task('b'), task('c')) });
    await call('task_dispatch', { ids: ['a', 'b', 'c'] });
    for (const [id, status] of [['a', 'failed'], ['b', 'blocked']]) {
      const r = text(await call('task_report', { id, result: result({ status, deviations: ['d'] }) }));
      expect(r).toMatch(/The task is not done/);
      expect(r).not.toMatch(/Verify the task/);
    }
    expect(text(await call('task_report', { id: 'c', result: result({ deviations: ['d'] }) }))).toMatch(/Verify the task as usual/);
  });
  it('no deviations means no log', async () => {
    await call('tasks_set', { manifest: manifest(task('a'), task('b', { depends_on: ['a'] })) });
    await report('a');
    expect(st().tasks.b.status).toBe('pending');
    expect(st().deviations).toBeUndefined();
  });
});

describe('tasks_set keeps verified work', () => {
  it('re-registering the identical manifest keeps done and reported states', async () => {
    const m = manifest(task('a'), task('b', { depends_on: ['a'] }));
    await call('tasks_set', { manifest: m });
    await finish('a');
    await report('b');
    const r = await call('tasks_set', { manifest: m });
    expect(r.isError).toBeFalsy();
    expect(text(r)).toMatch(/Kept as they were: a, b/);
    expect(st().tasks.a.status).toBe('done');
    expect(st().tasks.b.status).toBe('reported');
  });
  it('changing b in a -> b -> c plus d resets only b and c', async () => {
    const m = manifest(task('a'), task('b', { depends_on: ['a'] }), task('c', { depends_on: ['b'] }), task('d'));
    await call('tasks_set', { manifest: m });
    await finish('a', 'b', 'c', 'd');
    const r = await call('tasks_set', { manifest: manifest(task('a'), task('b', { depends_on: ['a'], goal: 'new goal' }), task('c', { depends_on: ['b'] }), task('d')) });
    expect(text(r)).toMatch(/Back to pending[^.]*: b, c/);
    // A new session reads the latest evidence row per card: the reset cards must no longer show a pass.
    const rows = fs.readFileSync(path.join(root, 'shards/p/project-specs.md'), 'utf8').split('\n');
    const latest = (id) => rows.filter((l) => l.startsWith(`| ${id}: `)).pop();
    for (const id of ['b', 'c']) expect(latest(id)).toMatch(/\| n\/a \| The card or a dependency changed/);
    for (const id of ['a', 'd']) expect(latest(id)).toContain('\u2713');
    expect(st().tasks.a.status).toBe('done');
    expect(st().tasks.d.status).toBe('done');
    expect(st().tasks.b.status).toBe('pending');
    expect(st().tasks.c.status).toBe('pending');
  });
  it('adding a task to a finished manifest keeps the rest done', async () => {
    await call('tasks_set', { manifest: manifest(task('a'), task('b', { depends_on: ['a'] })) });
    await finish('a', 'b');
    const r = await call('tasks_set', { manifest: manifest(task('a'), task('b', { depends_on: ['a'] }), task('e', { depends_on: ['b'] })) });
    expect(r.isError).toBeFalsy();
    expect(st().tasks.a.status).toBe('done');
    expect(st().tasks.b.status).toBe('done');
    expect(st().tasks.e.status).toBe('pending');
    expect(text(r)).toContain('ready: e');
  });
  it('a failed task downstream of a changed task starts over', async () => {
    await call('tasks_set', { manifest: manifest(task('a'), task('b', { depends_on: ['a'] })) });
    await finish('a');
    await report('b', { status: 'failed' });
    expect(st().tasks.b).toMatchObject({ status: 'failed', attempts: 1 });
    const r = await call('tasks_set', { manifest: manifest(task('a', { goal: 'new goal' }), task('b', { depends_on: ['a'] })) });
    expect(text(r)).toMatch(/Back to pending[^.]*: a, b/);
    expect(st().tasks.b).toMatchObject({ status: 'pending', attempts: 0 });
  });
  it('a size-only change keeps done', async () => {
    await call('tasks_set', { manifest: manifest(task('a')) });
    await finish('a');
    await call('tasks_set', { manifest: manifest(task('a', { size: 30 })) });
    expect(st().tasks.a.status).toBe('done');
  });
});

describe('tasks_set and live workers', () => {
  it('keeps a dispatched task whose card is unchanged', async () => {
    await call('tasks_set', { manifest: manifest(task('a'), task('b')) });
    await call('task_dispatch', { ids: ['a'] });
    const lease = st().tasks.a.lease_id;
    const r = await call('tasks_set', { manifest: manifest(task('a'), task('b'), task('e')) });
    expect(r.isError).toBeFalsy();
    expect(st().tasks.a).toMatchObject({ status: 'dispatched', lease_id: lease });
  });
  it('refuses to change or drop a dispatched task and changes nothing', async () => {
    await call('tasks_set', { manifest: manifest(task('a'), task('b')) });
    await call('task_dispatch', { ids: ['a'] });
    const stateBefore = JSON.stringify(st());
    const yamlBefore = fs.readFileSync(yamlPath(), 'utf8');
    for (const m of [manifest(task('a', { goal: 'changed' }), task('b')), manifest(task('b'))]) {
      const r = await call('tasks_set', { manifest: m });
      expect(r.isError).toBe(true);
      expect(text(r)).toMatch(/still has a worker running/);
      expect(JSON.stringify(st())).toBe(stateBefore);
      expect(fs.readFileSync(yamlPath(), 'utf8')).toBe(yamlBefore);
    }
  });
});

describe('tasks_set edge cases', () => {
  it('refuses when a done dependency of a live task changed', async () => {
    await call('tasks_set', { manifest: manifest(task('a'), task('b', { depends_on: ['a'] })) });
    await finish('a');
    await call('task_dispatch', { ids: ['b'] });
    const r = await call('tasks_set', { manifest: manifest(task('a', { goal: 'changed' }), task('b', { depends_on: ['a'] })) });
    expect(text(r)).toMatch(/tasks_set refused: b still has a worker running/);
    expect(st().tasks.a.status).toBe('done');
  });
  it('protects a live inline task, which holds no lease', async () => {
    await call('tasks_set', { manifest: manifest(task('a', { delegate: 'inline' })) });
    await call('task_dispatch', { ids: ['a'] });
    const r = await call('tasks_set', { manifest: manifest(task('a', { delegate: 'inline', goal: 'changed' })) });
    expect(text(r)).toMatch(/tasks_set refused/);
  });
  it('resets a reported task whose dependency changed and keeps the deviation log', async () => {
    await call('tasks_set', { manifest: manifest(task('a'), task('b', { depends_on: ['a'] })) });
    await finish('a');
    await report('b', { deviations: ['schema differs'] });
    await call('tasks_set', { manifest: manifest(task('a', { goal: 'changed' }), task('b', { depends_on: ['a'] })) });
    expect(st().tasks.b).toMatchObject({ status: 'pending', attempts: 0, result: null });
    expect(st().deviations).toHaveLength(1);
  });
  // Runs `between` after the tool has read the state but before it takes the state lock.
  const interleave = (between) => {
    const update = state.update.bind(state);
    state.update = async (...a) => { state.update = update; await between(); return update(...a); };
  };
  it('a verify that loses a race with tasks_set records nothing', async () => {
    await call('tasks_set', { manifest: manifest(task('a')) });
    await report('a');
    interleave(() => call('tasks_set', { manifest: manifest(task('a', { goal: 'changed' })) }));
    const r = await verify('a');
    expect(text(r)).toMatch(/changed concurrently\); nothing was recorded/);
    expect(st().tasks.a.status).toBe('pending');
    expect(fs.existsSync(path.join(root, 'shards/p/project-specs.md'))).toBe(false);
  });
  it('a dispatch that loses a race with tasks_set hands out no stale card', async () => {
    const m = (goal) => manifest(task('a', { delegate: 'inline', goal }));
    await call('tasks_set', { manifest: m('old') });
    interleave(() => call('tasks_set', { manifest: m('new') }));
    const r = await call('task_dispatch', { ids: ['a'] });
    expect(text(r)).toMatch(/its card was changed by tasks_set/);
    expect(st().tasks.a.status).toBe('pending');
  });
  it('an AR append that loses a race with a same-length tasks_set does not restore the old cards', async () => {
    await call('tasks_set', { manifest: manifest(task('a'), task('b')) });
    interleave(() => call('tasks_set', { manifest: manifest(task('a', { goal: 'changed' }), task('b')) }));
    const r = await call('tasks_set', { append: true, manifest: manifest(task('c', { ar: { run_id: 'r1', iteration: 1 } })) });
    expect(text(r)).toMatch(/changed concurrently; nothing was appended/);
    expect(st().manifest.tasks.map((t) => t.goal)).toEqual(['changed', 'goal b']);
    expect(fs.readFileSync(yamlPath(), 'utf8')).toContain('changed');
  });
});

describe('tasks_set and failed or blocked tasks', () => {
  it('TASKS.md shows the new manifest when a report races with tasks_set', async () => {
    await call('tasks_set', { manifest: manifest(task('a'), task('b')) });
    await call('task_dispatch', { ids: ['a'] });
    const update = state.update.bind(state);
    state.update = async (...x) => { state.update = update; await call('tasks_set', { manifest: manifest(task('a'), task('d')) }); return update(...x); };
    expect((await call('task_report', { id: 'a', result: result() })).isError).toBeFalsy();
    const md = fs.readFileSync(path.join(root, 'TASKS.md'), 'utf8');
    expect(md).toContain('goal d');
    expect(md).not.toContain('goal b');
  });
  it('TASKS.md shows the new manifest when tasks_set finishes before the report does', async () => {
    await call('tasks_set', { manifest: manifest(task('a'), task('b')) });
    await call('task_dispatch', { ids: ['a'] });
    const update = state.update.bind(state);
    state.update = async (...x) => { state.update = update; const r = await update(...x); await call('tasks_set', { manifest: manifest(task('a'), task('d')) }); return r; };
    const out = text(await call('task_report', { id: 'a', result: result({ deviations: ['x'] }) }));
    expect(out).toContain('Ready now: d');
    const md = fs.readFileSync(path.join(root, 'TASKS.md'), 'utf8');
    expect(md).toContain('goal d');
    expect(md).not.toContain('goal b');
  });
  it('a fix task for a phase with inline cards is accepted in a phase of its own, and the finished cards stay done', async () => {
    const inline = [task('a', { delegate: 'inline', phase: 2 }), task('b', { delegate: 'inline', phase: 2 })];
    const fix = (phase) => task('fix-a', { owned_paths: ['out/a/'], depends_on: ['a'], phase });
    await call('tasks_set', { manifest: manifest(...inline) });
    await finish('a', 'b');
    expect(text(await call('tasks_set', { manifest: manifest(...inline, fix(2)) }))).toMatch(/only allowed when its phase has <= 2 tasks/);
    expect((await call('tasks_set', { manifest: manifest(...inline, fix('2-fix')) })).isError).toBeFalsy();
    expect(st().tasks.a.status).toBe('done');
    expect((await call('task_dispatch', { ids: ['fix-a'] })).isError).toBeFalsy();
  });
  it('resume: a card whose worker is gone is reported blocked, then the same manifest makes it ready again', async () => {
    const m = manifest(task('a'));
    await call('tasks_set', { manifest: m });
    await call('task_dispatch', { ids: ['a'] });
    await call('task_report', { id: 'a', result: result({ status: 'blocked' }) });
    await call('tasks_set', { manifest: m });
    expect(st().tasks.a.status).toBe('pending');
    expect((await call('task_dispatch', { ids: ['a'] })).isError).toBeFalsy();
  });
  it('an escalated card starts with fresh attempts once its goal carries the decision', async () => {
    await call('tasks_set', { manifest: manifest(task('a')) });
    for (let i = 0; i < 3; i += 1) await report('a', { status: 'failed' });
    expect(st().tasks.a).toMatchObject({ status: 'blocked', escalated: true });
    await call('tasks_set', { manifest: manifest(task('a', { goal: 'goal a, using the fallback source' })) });
    expect(st().tasks.a).toMatchObject({ status: 'pending', attempts: 0 });
    expect((await call('task_dispatch', { ids: ['a'] })).isError).toBeFalsy();
  });
  it('a failed task keeps its attempts over a re-register', async () => {
    const m = manifest(task('a'));
    await call('tasks_set', { manifest: m });
    await report('a', { status: 'failed' });
    expect(st().tasks.a.status).toBe('failed');
    await call('tasks_set', { manifest: m });
    expect(st().tasks.a).toMatchObject({ status: 'failed', attempts: 1 });
  });
  it('an escalated blocked task stays blocked, and replacing it warns', async () => {
    const m = manifest(task('a'));
    await call('tasks_set', { manifest: m });
    await report('a', { status: 'blocked' });
    await state.update('tasks', (cur) => { cur.tasks.a = { ...cur.tasks.a, escalated: true }; return cur; });
    await call('tasks_set', { manifest: m });
    expect(st().tasks.a.status).toBe('blocked');
    const r = await call('tasks_set', { manifest: manifest(task('a', { goal: 'different' })) });
    expect(text(r)).toMatch(/run out of retries/);
    expect(st().tasks.a.status).toBe('pending');
  });
  it('a non-escalated blocked task goes back to pending with attempts kept', async () => {
    const m = manifest(task('a'));
    await call('tasks_set', { manifest: m });
    await report('a', { status: 'blocked' });
    expect(st().tasks.a.status).toBe('blocked');
    await call('tasks_set', { manifest: m });
    expect(st().tasks.a).toMatchObject({ status: 'pending', attempts: 1, result: null });
  });
  it('a legacy paused state without a lease becomes pending', async () => {
    const m = manifest(task('a'));
    await call('tasks_set', { manifest: m });
    await state.update('tasks', (cur) => { cur.tasks.a = { ...cur.tasks.a, status: 'paused', paused_reason: 'dependency x reported deviation', lease_id: null }; return cur; });
    expect(text(await call('task_dispatch', { ids: ['a'] }))).toMatch(/call tasks_set with the current manifest to clear the pause/);
    await call('tasks_set', { manifest: m });
    expect(st().tasks.a).toMatchObject({ status: 'pending', paused_reason: null });
  });
});
