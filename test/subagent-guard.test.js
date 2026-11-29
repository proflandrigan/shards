import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { createRequire } from 'module';

const require = createRequire(import.meta.url);
const L = require('../runtime/leases');
const host = require('../hooks/lib/host');
const { handler } = require('../hooks/pre-tool-use');
const { subagentGuard } = require('../hooks/lib/enforce');

const SID = '33333333-3333-4333-8333-333333333333';
const PFX = 'mcp__plugin_shards_shards__';
const SUB_MSG = 'subagents never';
let tmp; let sess;
beforeEach(() => {
  tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'shards-subg-'));
  sess = { root: tmp, sessionKey: SID };
});
afterEach(() => { fs.rmSync(tmp, { recursive: true, force: true }); delete process.env.SHARDS_GATE_ENFORCE; });

const call = async (tool, input, extra = {}, env = { SHARDS_HOST: 'claude-code' }) => {
  const n = host.normalize({ session_id: SID, cwd: tmp, hook_event_name: 'PreToolUse', tool_name: tool, tool_input: input, ...extra }, env);
  const out = await handler(n, tmp);
  return out ? JSON.parse(out).hookSpecificOutput : null;
};
const denied = (o) => !!o && o.permissionDecision === 'deny';
const asked = (o) => !!o && o.permissionDecision === 'ask';

describe('subagent guard: gate tools and the agent stack', () => {
  for (const t of ['gate_request', 'gate_advance', 'gate_confirm', 'gate_resume', 'return']) {
    it(`denies ${t} from a subagent`, async () => {
      const o = await call(PFX + t, {}, { agent_id: 'ag1' });
      expect(denied(o)).toBe(true);
      expect(o.permissionDecisionReason).toContain(t);
      expect(o.permissionDecisionReason).toContain('Open questions for the caller');
    });
  }

  it('denies activate mode=switch from a subagent', async () => {
    const o = await call(PFX + 'activate', { agent: 'x', mode: 'switch' }, { agent_id: 'ag1' });
    expect(denied(o)).toBe(true);
    expect(o.permissionDecisionReason).toContain('activate');
  });

  it('does not deny activate mode=consult from a subagent', async () => {
    const o = await call(PFX + 'activate', { agent: 'x', mode: 'consult' }, { agent_id: 'ag1' });
    expect(denied(o)).toBe(false);
    expect(o).toBeNull();
  });

  it('denies AskUserQuestion from a subagent', async () => {
    const o = await call('AskUserQuestion', { questions: [] }, { agent_id: 'ag1' });
    expect(denied(o)).toBe(true);
    expect(o.permissionDecisionReason).toContain('never ask the user directly');
  });

  it('does not deny load_phase or fanout_claim from a subagent on the guard', async () => {
    expect(subagentGuard({ agentId: 'ag1', toolName: PFX + 'load_phase', toolInput: {} })).toBeNull();
    expect(subagentGuard({ agentId: 'ag1', toolName: PFX + 'fanout_claim', toolInput: {} })).toBeNull();
    expect(subagentGuard({ agentId: 'ag1', toolName: PFX + 'fanout_start', toolInput: {} })).toBeNull();
    expect(subagentGuard({ agentId: 'ag1', toolName: PFX + 'fanout_collect', toolInput: {} })).toBeNull();
    expect(subagentGuard({ agentId: 'ag1', toolName: PFX + 'task_update', toolInput: {} })).toBeNull();
    const o = await call(PFX + 'load_phase', { agent: 'x' }, { agent_id: 'ag1' });
    expect(String((o && o.permissionDecisionReason) || '')).not.toContain(SUB_MSG);
    const c = await call(PFX + 'fanout_claim', { lease_id: 'nope', slice_id: 's1' }, { agent_id: 'ag1' });
    expect(String((c && c.permissionDecisionReason) || '')).not.toContain(SUB_MSG);
  });

  it('main thread (no agent_id) may call gate_request and AskUserQuestion', async () => {
    expect(await call(PFX + 'gate_request', {})).toBeNull();
    expect(await call('AskUserQuestion', { questions: [] })).toBeNull();
    expect(subagentGuard({ toolName: 'AskUserQuestion', toolInput: {} })).toBeNull();
  });

  it('SHARDS_GATE_ENFORCE=0 disables the guard', async () => {
    process.env.SHARDS_GATE_ENFORCE = '0';
    expect(await call(PFX + 'gate_request', {}, { agent_id: 'ag1' })).toBeNull();
    expect(await call('AskUserQuestion', { questions: [] }, { agent_id: 'ag1' })).toBeNull();
  });

  it('denies a Codex-shaped gate call from a subagent', async () => {
    const o = await call('mcp__shards__gate_request', {}, { agent_id: 'ag1', agent_type: 'default' }, { SHARDS_HOST: 'codex' });
    expect(denied(o)).toBe(true);
    expect(o.permissionDecisionReason).toContain('gate_request');
  });
});

describe('subagent guard: unknown-target writes become deny, not ask', () => {
  it('a subagent with an unknown write target under an active fan-out lease is denied, the lead is asked', async () => {
    await L.openLease(sess, { owner: 'fanout', worker_type: 'ml-engineer', ttl_ms: 60000, slices: [{ id: 's1', paths: ['models/a'] }, { id: 's2', paths: ['models/b'] }] });
    const cmd = { command: 'cd models && sh -c "echo x > a/y"' };
    const sub = await call('Bash', cmd, { agent_id: 'other' });
    expect(denied(sub)).toBe(true);
    expect(asked(sub)).toBe(false);
    const lead = await call('Bash', cmd);
    expect(asked(lead)).toBe(true);
  });
});

describe('subagent edit auto-allow (rule 6)', () => {
  const { StateStore } = require('../runtime/state/store');
  const CLAIM = PFX + 'fanout_claim';
  const allowed = (o) => !!o && o.permissionDecision === 'allow';
  const W = (file, extra) => call('Write', { file_path: path.join(tmp, file), content: 'x' }, extra);
  async function openTwoSlice(ttl_ms) {
    return L.openLease(sess, { owner: 'fanout', worker_type: 'ml-engineer', ttl_ms, slices: [{ id: 's1', paths: ['models/a'] }, { id: 's2', paths: ['models/b'] }] });
  }
  async function bind(lease, agent, slice, type = 'shards:ml-engineer') {
    return call(CLAIM, { lease_id: lease.id, slice_id: slice }, { agent_id: agent, agent_type: type });
  }
  async function pendGate() {
    const st = new StateStore(tmp, SID);
    await st.update('frames', () => ({ frames: [{ id: 'f1-syn', agent: 'syn', gates: ['g1'] }] }));
    await st.update('gates', () => ({ gates: { g1: { id: 'g1', frame: 'f1-syn', agent: 'syn', status: 'pending' } } }));
  }

  it('allows a subagent Write inside an active task lease path, and only that', async () => {
    await L.openLease(sess, { owner: 'task', worker_type: 'ml-engineer', slices: [{ id: 't1', paths: ['models/a'] }] });
    const ok = await W('models/a/x.py', { agent_id: 'w1' });
    expect(allowed(ok)).toBe(true);
    expect(ok.permissionDecisionReason).toContain('t1');
    const out = await W('models/b/x.py', { agent_id: 'w1' });
    expect(allowed(out)).toBe(false);
    expect(out === null || out.permissionDecision !== 'allow').toBe(true);
    expect(allowed(await W('models/a/x.py'))).toBe(false);
    expect(await W('models/a/x.py')).toBeNull();
  });

  it('never auto-allows Bash from a subagent', async () => {
    await L.openLease(sess, { owner: 'task', worker_type: 'ml-engineer', slices: [{ id: 't1', paths: ['models/a'] }] });
    const o = await call('Bash', { command: 'echo x > models/a/y' }, { agent_id: 'w1' });
    expect(allowed(o)).toBe(false);
  });

  it('allows a bound fan-out worker Write inside its slice, still denies outside', async () => {
    const l = await openTwoSlice();
    expect(await bind(l, 'ag1', 's1')).toBeNull();
    expect(allowed(await W('models/a/z.py', { agent_id: 'ag1' }))).toBe(true);
    const d = await W('models/b/z.py', { agent_id: 'ag1' });
    expect(denied(d)).toBe(true);
    expect(allowed(d)).toBe(false);
  });

  it('a Codex subagent Write inside a task lease path is not auto-allowed', async () => {
    await L.openLease(sess, { owner: 'task', worker_type: 'ml-engineer', slices: [{ id: 't1', paths: ['models/a'] }] });
    const o = await call('Write', { file_path: path.join(tmp, 'models/a/x.py'), content: 'x' }, { agent_id: 'w1', agent_type: 'default' }, { SHARDS_HOST: 'codex' });
    expect(allowed(o)).toBe(false);
  });

  it('a pending gate still denies an unbound subagent Write inside a task lease path', async () => {
    await L.openLease(sess, { owner: 'task', worker_type: 'ml-engineer', slices: [{ id: 't1', paths: ['models/a'] }] });
    await pendGate();
    const o = await W('models/a/x.py', { agent_id: 'w1' });
    expect(denied(o)).toBe(true);
    expect(allowed(o)).toBe(false);
  });
});
