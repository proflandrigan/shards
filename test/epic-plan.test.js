import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createRequire } from 'node:module';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const { compile } = require('../build/compile.js');
const { Registry } = require('../runtime/registry');
const { loadTools } = require('../runtime/tools');
const { StateStore } = require('../runtime/state/store');
const { pushFrame } = require('../runtime/stack');
const gates = require('../runtime/gates');
const copies = require('../runtime/copies');
const { loadPolicy, isWriteTool, evaluateWrite } = require('../runtime/guardrails');

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const source = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');
const tmp = (prefix) => fs.mkdtempSync(path.join(os.tmpdir(), prefix));

const TASK_OWNERS = [
  'data-analyst', 'data-scientist', 'data-engineer', 'data-modeller', 'analytics-engineer', 'bi-engineer', 'ml-engineer',
  'ai-engineer', 'mlops-engineer', 'applied-ml-scientist', 'deep-learning-engineer', 'backend-engineer', 'frontend-engineer',
];

describe.each(['claude', 'codex', 'skills'])('Epic Planning build wiring on %s', (target) => {
  it('routes to the mode, which ships with its gate and template', () => {
    const out = tmp('shards-epic-build-');
    try {
      expect(compile({ target, outDir: out, bundleDeps: false }).errors).toEqual([]);
      const syn = path.join(out, 'content/agents/syn');
      const flat = (rel) => fs.readFileSync(path.join(syn, rel), 'utf8').replace(/\s+/g, ' ');
      expect(flat('AGENT.md')).toContain('modes/epic_plan.md');
      const mode = flat('modes/epic_plan.md');
      for (const s of ['syn-epic-plan-phase-5', 'external_writes.md', 'revision: "<Plan ID>', 'templates/epic.md', 'Plan only, or cancel', 'You are in ADVISORY MODE']) {
        expect(mode).toContain(s);
      }
      // Gambini runs after the shard checks and before the user reviews the epic.
      const critic = mode.indexOf('### Critic review (Gambini)');
      expect(critic).toBeGreaterThan(mode.indexOf('## 3. Have the shards check it'));
      expect(critic).toBeLessThan(mode.indexOf('## 4. Review with the user'));
      expect(mode.slice(critic, mode.indexOf('## 4. Review with the user'))).toContain('protocols/critic_review.md');
      expect(fs.readFileSync(path.join(out, 'content/templates/epic.md'), 'utf8')).toContain('## Critic review');
      // Every shard that can own a task knows how to take one directly.
      const intake = fs.readFileSync(path.join(out, 'content/protocols/jira_issue.md'), 'utf8');
      expect(intake).toContain('## One task from an `epic.md`');
      expect(intake).toContain('does not skip a phase, review or gate');
      for (const id of TASK_OWNERS) {
        const agent = fs.readFileSync(path.join(out, `content/agents/${id}/AGENT.md`), 'utf8');
        expect(agent, id).toMatch(/a task from an `epic\.md`[^\n]*protocols\/jira_issue\.md/);
      }
      const pm = flat('modes/pm/jira.md');
      expect(pm).toContain('`Epic task` header');
      expect(pm).toContain('Starting from an `epic.md`');
      expect(pm).toContain('skip every Jira read');
      expect(fs.existsSync(path.join(out, 'content/templates/epic.md'))).toBe(true);
    } finally {
      fs.rmSync(out, { recursive: true, force: true });
    }
  });
});

describe('a stakeholder report maps onto an epic', () => {
  const report = source('core/templates/stakeholder-report.md');
  const mode = source('core/agents/syn/modes/epic_plan.md');
  const epic = source('core/templates/epic.md');

  it.each(['The short version', 'The problem', 'The idea', 'Staged plan', 'Proposed tasks', 'Deferred', 'Out of scope', 'Decisions needed', 'Risks'])(
    'section "%s" exists in the report and is mapped', (title) => {
      expect(report).toMatch(new RegExp(`^#{2,3} (\\d+\\. )?${title}$`, 'm'));
      expect(mode).toContain(title);
    });

  it('the report task columns appear in the epic template', () => {
    const header = report.split('\n').find((l) => l.startsWith('| ID | What |'));
    const cells = (row) => row.split('|').map((c) => c.trim());
    const epicHeader = epic.split('\n').find((l) => l.startsWith('| ID | Task |'));
    for (const column of ['ID', 'Size', 'Depends on', 'Shard']) {
      expect(cells(header)).toContain(column);
      expect(cells(epicHeader)).toContain(column);
    }
    expect(cells(header)).toContain('Done when');
    expect(epic).toContain('- **Done when:** {{TASK_DONE_WHEN}}');
  });
});

// The agent makes the real Jira calls. This test replays the sequence documented in the jira binding's
// tasks.create against a fake Jira, so it covers the ledger, markers, guard and link direction,
// not model behaviour. The write guard, gate machine and copy_report tool are the real ones.
class FakeJira {
  constructor({ failAt, loseAt } = {}) {
    this.issues = new Map();
    this.writes = [];
    this.attempts = 0;
    this.failAt = failAt;
    this.loseAt = loseAt;
  }

  write(name, apply) {
    const n = ++this.attempts;
    if (n === this.failAt) throw new Error('offline');
    const result = apply();
    this.writes.push(name);
    if (n === this.loseAt) throw new Error('timeout');
    return result;
  }

  createJiraIssue({ projectKey, issueTypeName, summary, description, parent }) {
    return this.write('createJiraIssue', () => {
      const key = `${projectKey}-${this.issues.size + 1}`;
      this.issues.set(key, { key, type: issueTypeName, summary, description, parent, links: [] });
      return { key };
    });
  }

  createIssueLink({ type, inwardIssue, outwardIssue }) {
    return this.write('createIssueLink', () => {
      expect(type).toBe('Blocks');
      this.issues.get(outwardIssue).links.push({ type: 'is blocked by', key: inwardIssue });
    });
  }

  search(marker) { return [...this.issues.values()].filter((i) => i.description.includes(marker)); }

  children(epicKey) { return [...this.issues.values()].filter((i) => i.parent === epicKey); }
}

const GATE = 'syn-epic-plan-phase-5';
const PLAN_ID = 'demo-20260101T0000';
const TASKS = [
  { id: 'S1', dependsOn: [] },
  { id: 'S2', dependsOn: ['S1'] },
  { id: 'B1', dependsOn: ['S1', 'S2'] },
];
const newPlan = () => ({ id: PLAN_ID, keys: {} });

async function publish({ jira, plan, gateId, state, reg, ctx }) {
  const policy = loadPolicy(ctx.root);

  const report = async (target, extra) => {
    const r = await reg.call('copy_report', { gate_id: gateId, target, scope: plan.id, ...extra }, ctx);
    expect(r.isError, r.content[1].text).toBeFalsy();
  };

  async function write(tool, target, input, apply) {
    const name = `mcp__atlassian__${tool}`;
    expect(isWriteTool(policy, name)).toBe(true);
    const verdict = evaluateWrite({ toolInput: input, gatesById: state.read('gates').gates, policy });
    if (!verdict.allow) throw new Error(verdict.reason);
    let result;
    try {
      result = apply(input);
    } catch (e) {
      await report(target, { ok: false, error: e.message });
      throw e;
    }
    await report(target, { ok: true });
    return result;
  }

  for (const task of [{ id: 'epic' }, ...TASKS]) {
    if (plan.keys[task.id]) continue;
    const marker = `[shards-epic:${plan.id}/${task.id}]`;
    const found = jira.search(marker);
    if (found.length > 1) throw new Error(`several issues carry ${marker}`);
    if (found.length === 1) {
      plan.keys[task.id] = found[0].key;
      await report(`jira:${task.id}`, { ok: true });
      continue;
    }
    const input = {
      projectKey: 'DEMO',
      issueTypeName: task.id === 'epic' ? 'Epic' : 'Task',
      summary: `Demo ${task.id}`,
      description: `[shards-gate:${gateId}] ${marker}`,
      ...(task.id === 'epic' ? {} : { parent: plan.keys.epic }),
    };
    const { key } = await write('createJiraIssue', `jira:${task.id}`, input, (i) => jira.createJiraIssue(i));
    plan.keys[task.id] = key;
  }

  for (const task of TASKS) {
    for (const blocker of task.dependsOn) {
      const outwardIssue = plan.keys[task.id];
      const inwardIssue = plan.keys[blocker];
      const target = `jira:${task.id}:blocks:${blocker}`;
      if (jira.issues.get(outwardIssue).links.some((l) => l.type === 'is blocked by' && l.key === inwardIssue)) {
        await report(target, { ok: true });
        continue;
      }
      const input = { type: 'Blocks', inwardIssue, outwardIssue, comment: `[shards-gate:${gateId}]` };
      await write('createIssueLink', target, input, (i) => jira.createIssueLink(i));
    }
  }
}

describe('publishing an approved epic to a mocked Jira', () => {
  let roots = [];

  async function setup() {
    const root = tmp('shards-epic-publish-');
    roots.push(root);
    fs.writeFileSync(path.join(root, 'shards.config.yaml'), 'version: 1\njobs:\n  tasks: jira\n');
    fs.mkdirSync(path.join(root, 'shards/demo'), { recursive: true });
    fs.writeFileSync(path.join(root, 'shards/demo/epic.md'), `# Epic: Demo\n\n**Plan ID:** ${PLAN_ID}\n`);
    const state = new StateStore(root, 's1');
    const reg = new Registry(loadTools());
    await pushFrame(state, { agent: 'syn' });
    const ctx = { root, getConfig: () => ({ config: {} }), state, sessionKey: 's1' };
    return { root, state, reg, ctx, gateId: GATE };
  }

  async function request(env, revision) {
    const r = await env.reg.call('gate_request', {
      id: GATE, kind: 'execute', phase: 5, requires_human: true, revision: `${PLAN_ID}.r${revision}`,
      summary: 'publish the demo epic', record_ref: 'shards/demo/epic.md',
    }, env.ctx);
    const text = r.content[1].text;
    expect(r.isError, text).toBeFalsy();
    return JSON.parse(text.slice(text.lastIndexOf('\n\n{') + 2));
  }

  const decide = (env, decision) => gates.confirmGate(
    { root: env.root, sessionKey: 's1', state: env.state }, GATE,
    { decision, proof: { tier: 'test' }, ...(decision === 'changes_requested' ? { note: 'cancel' } : {}) },
    {
      commitGate: async () => ({ outcome: 'skipped' }), replayPending: async () => [],
      loadConfig: () => ({}), resolveOutputDirs: () => [],
    },
  );

  async function approved() {
    const env = await setup();
    await request(env, 1);
    await decide(env, 'confirmed');
    return env;
  }

  function expectPublished(jira) {
    const all = [...jira.issues.values()];
    expect(all).toHaveLength(4);
    const epic = all.find((i) => i.type === 'Epic');
    expect(jira.children(epic.key)).toHaveLength(3);
    const keyOf = (id) => jira.search(`[shards-epic:${PLAN_ID}/${id}]`)[0].key;
    const blockers = (id) => jira.issues.get(keyOf(id)).links.map((l) => l.key).sort();
    expect(blockers('S1')).toEqual([]);
    expect(blockers('S2')).toEqual([keyOf('S1')]);
    expect(blockers('B1')).toEqual([keyOf('S1'), keyOf('S2')].sort());
    expect(all.flatMap((i) => i.links)).toHaveLength(3);
  }

  beforeEach(() => { roots = []; });
  afterEach(() => { for (const r of roots) fs.rmSync(r, { recursive: true, force: true }); });

  it('writes nothing while the gate is pending', async () => {
    const env = await setup();
    expect((await request(env, 1)).status).toBe('pending');
    const jira = new FakeJira();
    await expect(publish({ jira, plan: newPlan(), ...env })).rejects.toThrow(/not confirmed/);
    expect(jira.writes).toEqual([]);
  });

  it('writes nothing after a cancel or revise', async () => {
    const env = await setup();
    await request(env, 1);
    await decide(env, 'changes_requested');
    const jira = new FakeJira();
    await expect(publish({ jira, plan: newPlan(), ...env })).rejects.toThrow(/not confirmed/);
    expect(jira.writes).toEqual([]);
  });

  it('creates the epic, its tasks and the blocker links once confirmed', async () => {
    const env = await approved();
    const jira = new FakeJira();
    await publish({ jira, plan: newPlan(), ...env });
    expectPublished(jira);
    expect(jira.writes).toHaveLength(7);
  });

  it.each(['failAt', 'loseAt'])('resumes without duplicates after %s on any write', async (fault) => {
    for (let n = 1; n <= 7; n++) {
      const env = await approved();
      const jira = new FakeJira({ [fault]: n });
      const plan = newPlan();
      await expect(publish({ jira, plan, ...env })).rejects.toThrow(fault === 'failAt' ? 'offline' : 'timeout');
      const session = { root: env.root, sessionKey: 's1', state: env.state };
      expect(copies.queued(session)).toHaveLength(1);
      await publish({ jira, plan, ...env });
      expectPublished(jira);
      expect(copies.queued(session)).toEqual([]);
    }
  }, 60000);

  it('makes no writes on a second publish', async () => {
    const env = await approved();
    const jira = new FakeJira();
    const plan = newPlan();
    await publish({ jira, plan, ...env });
    const before = jira.writes.length;
    await publish({ jira, plan, ...env });
    expect(jira.writes).toHaveLength(before);
  });

  it('approving the publish does not relax later gates under the plan policy', async () => {
    const env = await setup();
    env.ctx.getConfig = () => ({ config: { gates: { policy: 'plan' } } });
    await request(env, 1);
    await decide(env, 'confirmed');
    const r = await env.reg.call('gate_request', {
      id: 'syn-pm-phase-6', kind: 'final', phase: 6, summary: 'push and open PRs', record_ref: 'shards/demo/epic.md',
    }, env.ctx);
    const text = r.content[1].text;
    expect(JSON.parse(text.slice(text.lastIndexOf('\n\n{') + 2)).status).toBe('pending');
  });

  it('a new revision needs a fresh approval', async () => {
    const env = await approved();
    expect((await request(env, 1)).result).toBe('already_confirmed');
    expect((await request(env, 2)).status).toBe('pending');
    const jira = new FakeJira();
    await expect(publish({ jira, plan: newPlan(), ...env })).rejects.toThrow(/not confirmed/);
    expect(jira.writes).toEqual([]);
  });
});
