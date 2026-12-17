import { describe, it, expect } from 'vitest';
import { createRequire } from 'module';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { execFileSync, spawnSync } from 'child_process';
const require = createRequire(import.meta.url);
const { analyze } = require('../scripts/session-timing');

const SCRIPT = require.resolve('../scripts/session-timing');
const T0 = Date.parse('2026-01-01T00:00:00Z');
const ts = (min) => new Date(T0 + min * 60000).toISOString();
const user = (min, content, extra) => ({ timestamp: ts(min), type: 'user', message: { role: 'user', content }, ...extra });
const asst = (min, content, model = 'm-main') => ({ timestamp: ts(min), type: 'assistant', message: { role: 'assistant', model, content } });
const use = (id, name, input) => ({ type: 'tool_use', id, name, input });
const result = (id, is_error) => ({ type: 'tool_result', tool_use_id: id, is_error, content: 'x' });
const write = (file, lines) => {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, lines.map((l) => (typeof l === 'string' ? l : JSON.stringify(l))).join('\n') + '\n');
};
const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'session-timing-'));

function session(dir, main, subs = {}) {
  const f = path.join(dir, 's.jsonl');
  write(f, main);
  for (const [name, lines] of Object.entries(subs)) write(path.join(dir, 's', 'subagents', name), lines);
  return f;
}

describe('session-timing', () => {
  it('computes wall, waiting and working with a subagent overlapping the gap', () => {
    const dir = tmp();
    const f = session(dir, [user(0, 'hi'), asst(1, 'ok'), user(11, 'again')], {
      'a.jsonl': [asst(2, 'w', 'm-sub'), asst(8, 'w', 'm-sub')],
    });
    const r = analyze(f);
    expect(r.wall_minutes).toBe(11);
    expect(r.human_turns).toBe(2);
    expect(r.waiting_on_user_minutes).toBe(4); // gap 1..11 minus subagent 2..8
    expect(r.working_minutes).toBe(7);
  });

  it('computes max_parallel; back-to-back intervals do not overlap', () => {
    const dir = tmp();
    const f = session(dir, [user(0, 'hi')], {
      'a.jsonl': [asst(1, 'x'), asst(3, 'x')],
      'b.jsonl': [asst(3, 'x'), asst(5, 'x')],
      'c/d.jsonl': [asst(4, 'x'), asst(6, 'x')],
    });
    const r = analyze(f);
    expect(r.subagents.count).toBe(3);
    expect(r.subagents.max_parallel).toBe(2);
    expect(r.subagents.total_minutes).toBe(6);
    const g = analyze(session(tmp(), [user(0, 'hi')], { 'a.jsonl': [asst(1, 'x'), asst(3, 'x')], 'b.jsonl': [asst(3, 'x'), asst(5, 'x')] }));
    expect(g.subagents.max_parallel).toBe(1);
  });

  it('does not count the idle time of a resumed subagent as work', () => {
    const f = session(tmp(), [user(0, 'hi'), asst(1, 'ok'), user(61, 'again'), asst(70, 'ok')], {
      'a.jsonl': [user(1, 'task'), asst(3, 'done'), { timestamp: ts(4), type: 'attachment' }, { timestamp: ts(62), type: 'attachment' },
        user(62, 'resume', { isMeta: true }), asst(63, [use('t', 'Bash', {})]), user(66, 'sent while the tool runs'), user(67, [result('t')]), asst(68, 'done')],
    });
    const r = analyze(f);
    expect(r.waiting_on_user_minutes).toBe(58); // gap 1..61 minus the first run 1..3
    expect(r.subagents).toMatchObject({ count: 1, total_minutes: 8, max_parallel: 1 });
  });

  it('does not count a compaction summary or shell output as a reply', () => {
    const f = session(tmp(), [user(0, 'hi'), asst(1, 'ok'), user(5, 'This session is being continued', { isCompactSummary: true }),
      asst(6, 'ok'), user(8, '<bash-stdout>x</bash-stdout>')]);
    expect(analyze(f)).toMatchObject({ human_turns: 1, waiting_on_user_minutes: 0 });
  });

  it('starts the wait at the last activity, not at a notice written while the session was idle', () => {
    const sys = (min, subtype) => ({ timestamp: ts(min), type: 'system', subtype });
    const idle = session(tmp(), [user(0, 'hi'), asst(1, 'ok'), sys(2, 'turn_duration'), user(3, '<task-notification>done</task-notification>'),
      sys(1000, 'informational'), { timestamp: ts(1000), type: 'attachment' }, user(1001, 'again')]);
    expect(analyze(idle)).toMatchObject({ human_turns: 2, waiting_on_user_minutes: 999, working_minutes: 2 });
    const woken = session(tmp(), [user(0, 'hi'), asst(1, 'ok'), user(3, '<task-notification>done</task-notification>'), asst(9, 'ok'), user(10, 'again')]);
    expect(analyze(woken)).toMatchObject({ waiting_on_user_minutes: 1, working_minutes: 9 });
  });

  it('does not count an interrupt as a reply', () => {
    const f = session(tmp(), [user(0, 'hi'), asst(1, 'ok'), user(6, [{ type: 'text', text: '[Request interrupted by user]' }]), user(8, 'again')]);
    expect(analyze(f)).toMatchObject({ human_turns: 2, waiting_on_user_minutes: 2, working_minutes: 6 });
  });

  it('counts first real model per subagent', () => {
    const f = session(tmp(), [user(0, 'hi')], {
      'a.jsonl': [asst(1, 'x', '<synthetic>'), asst(2, 'x', 'm-a')],
      'b.jsonl': [asst(1, 'x', 'm-a')],
      'c.jsonl': [user(1, 'x')],
    });
    expect(analyze(f).subagents.by_model).toEqual({ 'm-a': 2, unknown: 1 });
  });

  it('counts tasks, redispatches, refused dispatches and amendment gates', () => {
    const main = [
      user(0, 'hi'),
      asst(1, [use('1', 'mcp__x__tasks_set', {}), use('2', 'mcp__x__task_dispatch', { ids: ['T1', 'T2'] })]),
      asst(2, [use('3', 'mcp__x__task_dispatch', { ids: ['T1'] }), use('4', 'mcp__x__task_dispatch', { ids: ['T9'] })]),
      user(3, [result('4', true)]),
      asst(4, [use('5', 'mcp__x__task_verify', { id: 'T1', pass: true }), use('6', 'mcp__x__task_verify', { id: 'T2', pass: false }),
        use('7', 'mcp__x__gate_request', { id: 'syn-phase-1' }), use('8', 'mcp__x__gate_request', { id: 'syn-amend-2' })]),
    ];
    const t = analyze(session(tmp(), main)).tasks;
    expect(t).toEqual({ dispatched: 3, redispatched: 1, verified: 1, manifests: 1, gates: 2, amendment_gates: 1 });
  });

  it('skips malformed lines, tool_result lines and task notifications as human turns', () => {
    const f = session(tmp(), [
      'not json', '{"type":"user"}', user(0, 'hi'),
      user(1, [result('z', false)]),
      user(2, '<task-notification>done</task-notification>'),
      user(3, [{ type: 'text', text: '<system-reminder>x' }]),
      user(4, 'real', { isMeta: true }),
      user(5, [{ type: 'text', text: 'second' }]),
    ]);
    const r = analyze(f);
    expect(r.human_turns).toBe(2);
    expect(r.wall_minutes).toBe(5);
    expect(r.waiting_on_user_minutes).toBe(5 - 1); // last activity: the tool result at minute 1
  });

  it('counts questions and gate prompts as waiting, minus subagent time, without double counting', () => {
    const f = session(tmp(), [
      user(0, 'hi'),
      asst(1, [use('q', 'AskUserQuestion', {}), use('b', 'Bash', {})]), user(5, [result('b')]), user(11, [result('q')]),
      asst(12, [use('g', 'mcp__x__gate_advance', { id: 'p1' })]), user(15, 'typed while open'), user(16, [result('g')]),
    ], { 'a.jsonl': [asst(2, 'w'), asst(4, 'w')] });
    const r = analyze(f);
    expect(r.waiting_on_user_minutes).toBe(8 + 4);
    expect(r.working_minutes).toBe(16 - 12);
  });

  it('handles out-of-order lines and image-only replies', () => {
    const image = [{ type: 'image', source: {} }];
    expect(analyze(session(tmp(), [user(3, image), user(0, 'hi'), asst(1, 'ok')]))).toMatchObject({ human_turns: 2, waiting_on_user_minutes: 2 });
  });

  it('does not overflow the stack on a long transcript', () => {
    const line = JSON.stringify(asst(1, 'x'));
    const f = session(tmp(), [user(0, 'hi'), ...Array(200000).fill(line)]);
    expect(analyze(f).wall_minutes).toBe(1);
  });

  it('CLI prints JSON and exits 2 without args or on a missing file', () => {
    const f = session(tmp(), [user(0, 'hi'), user(2, 'again')]);
    const out = JSON.parse(execFileSync('node', [SCRIPT, f, '--json'], { encoding: 'utf8' }));
    expect(out).toHaveLength(1);
    expect(out[0].human_turns).toBe(2);
    expect(spawnSync('node', [SCRIPT]).status).toBe(2);
    expect(spawnSync('node', [SCRIPT, '/nonexistent/x.jsonl']).status).toBe(2);
    expect(execFileSync('node', [SCRIPT, f], { encoding: 'utf8' })).toContain('working_minutes');
  });
});
