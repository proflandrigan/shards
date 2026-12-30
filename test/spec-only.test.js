import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createRequire } from 'node:module';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { modeText } from './syn-mode-files.js';

const require = createRequire(import.meta.url);
const { compile } = require('../build/compile.js');
const { Registry } = require('../runtime/registry');
const { loadTools } = require('../runtime/tools');
const { StateStore } = require('../runtime/state/store');
const { pushFrame } = require('../runtime/stack');
const gates = require('../runtime/gates');

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const source = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');
const tmp = (prefix) => fs.mkdtempSync(path.join(os.tmpdir(), prefix));
const flatten = (text) => text.replace(/\s+/g, ' ');

// [agent, plan phase, build phase, track], from the `**Approved spec.**` lines in each AGENT.md.
const PLAN_GATES = [
  ['data-analyst', 2, 3, null],
  ['data-scientist', 5, 6, null],
  ['ml-engineer', 5, 6, null],
  ['ai-engineer', 5, 6, null],
  ['mlops-engineer', 5, 6, null],
  ['applied-ml-scientist', 3, 4, null],
  ['deep-learning-engineer', 3, 4, null],
  ['bi-engineer', 2, 3, null],
  ['analytics-engineer', 1, 2, 'quick'],
  ['analytics-engineer', 6, 7, 'deep'],
  ['data-engineer', 1, 2, 'quick'],
  ['data-engineer', 5, 6, 'deep'],
  ['data-modeller', 1, 2, 'quick'],
  ['data-modeller', 5, 6, 'deep'],
].map(([agent, phase, build, track]) => ({
  agent,
  phase,
  build,
  track,
  id: `${agent}${track ? `-${track}` : ''}-phase-${phase}`,
  file: `core/agents/${agent}/${track ? `phases_${track}` : 'phases'}/phase-${phase}.md`,
}));
const SPECIALISTS = [...new Set(PLAN_GATES.map((g) => g.agent))];

describe.each(['claude', 'codex', 'skills'])('spec-only outcome build wiring on %s', (target) => {
  let out;
  const content = (rel) => fs.readFileSync(path.join(out, 'content', rel), 'utf8');

  beforeAll(() => {
    out = tmp('shards-spec-build-');
    expect(compile({ target, outDir: out, bundleDeps: false }).errors).toEqual([]);
  });
  afterAll(() => { fs.rmSync(out, { recursive: true, force: true }); });

  it('ships the protocol and records the outcome in both templates', () => {
    expect(fs.existsSync(path.join(out, 'content/protocols/spec_only.md'))).toBe(true);
    for (const t of ['project-specs.md', 'project-plan.md']) {
      expect(content(`templates/${t}`), t).toContain('**Outcome:** {{OUTCOME}}');
    }
  });

  it('every specialist sets the outcome and knows its plan gates', () => {
    for (const id of SPECIALISTS) {
      const agent = flatten(content(`agents/${id}/AGENT.md`));
      for (const s of ['outcome, status, directory', 'Set the outcome:', '**Existing project.**']) expect(agent, id).toContain(s);
      const setup = agent.slice(agent.indexOf('Set the outcome:'));
      expect(setup.slice(0, 200), id).toContain('spec_only');
      const approved = agent.slice(agent.indexOf('**Approved spec.**'), agent.indexOf('**Load once.**'));
      expect(approved, id).toContain('spec_only');
      for (const g of PLAN_GATES.filter((x) => x.agent === id)) expect(agent, id).toContain(g.id);
    }
  });

  it('every plan gate and update mode carries its stop rule', () => {
    for (const g of PLAN_GATES) {
      const text = content(g.file.replace('core/', ''));
      const note = text.indexOf('If the Outcome is `Spec`');
      expect(note, g.id).toBeGreaterThan(-1);
      expect(text.slice(note).split('\n')[0], g.id).toContain('spec_only');
    }
    for (const id of ['data-analyst', 'analytics-engineer', 'bi-engineer']) {
      expect(content(`agents/${id}/modes/update.md`), id).toContain('asked only for a plan');
    }
  });

  it('iterate mode does not run a plan the user only asked to see', () => {
    for (const id of ['data-scientist', 'ml-engineer', 'ai-engineer', 'applied-ml-scientist', 'deep-learning-engineer']) {
      const text = content(`agents/${id}/modes/iterate.md`);
      const rule = text.indexOf('asked only for a plan');
      expect(rule, id).toBeGreaterThan(-1);
      expect(text.indexOf(`${id}-iterate-phase-1`), id).toBeGreaterThan(rule);
    }
  });

  it('the Data Modeller handoff to the Analytics Engineer records the outcome', () => {
    const text = content('agents/analytics-engineer/AGENT.md');
    const from = text.indexOf('If arriving via a Data Modeller handoff');
    expect(from).toBeGreaterThan(-1);
    expect(text.slice(from, text.indexOf('If arriving via Syn handoff'))).toContain('spec_only');
  });

  it('clean and polish modes stop at an approved plan before the apply phase', () => {
    for (const mode of ['backend-engineer/modes/clean', 'frontend-engineer/modes/clean', 'frontend-engineer/modes/polish']) {
      const text = content(`agents/${mode}.md`);
      const gate = text.indexOf(`${mode.replace('/modes/', '-')}-phase-3`);
      const rule = text.indexOf('If the user asked only for a plan, confirming approves the plan only: stop and change no file.');
      expect(gate, mode).toBeGreaterThan(-1);
      expect(rule, mode).toBeGreaterThan(gate);
      expect(text.indexOf('## Phase 4'), mode).toBeGreaterThan(rule);
    }
  });

  it('incoming handoffs record the outcome', () => {
    for (const id of ['data-analyst', 'bi-engineer']) {
      const text = content(`agents/${id}/modes/incoming_handoff.md`);
      const from = text.indexOf("Set the header's Outcome:");
      expect(from, id).toBeGreaterThan(-1);
      expect(text.slice(from).split('\n')[0], id).toContain('spec_only');
    }
  });

  it('a mart intake carries the outcome to the Analytics Engineer', () => {
    for (const id of ['data-analyst', 'bi-engineer']) {
      expect(content(`agents/${id}/phases/phase-1.md`), id).toContain('- Outcome: <Spec | Build');
    }
    expect(flatten(content('agents/analytics-engineer/phases_deep/phase-1.md'))).toContain("if the intake's Outcome is `Spec`");
    const quick = flatten(content('agents/analytics-engineer/phases_quick/phase-1.md'));
    expect(quick).toContain('references an `ae-intake.md` file');
    expect(quick).toContain('If its Outcome is `Spec`');
  });

  it('a later build waits for the user and Syn does not triage an approved spec again', () => {
    const protocol = flatten(content('protocols/spec_only.md'));
    const later = protocol.slice(protocol.indexOf('## Build it later'));
    expect(later).toContain('`requires_human: true`');
    expect(protocol).toContain('**Existing project:** a new request sets the Outcome again');

    const routing = flatten(content('agents/syn/routing.md'));
    expect(routing).toContain('asks to build or change a project whose');
    expect(flatten(content('agents/syn/modes/pm/phase-2.md'))).toContain('request this gate again with a new `revision`');
    expect(flatten(content('agents/syn/modes/pm/phase-2.md'))).toContain('without repeating the Phase 1 gate or its status changes');
    const rule = routing.indexOf('do not triage it again');
    expect(rule).toBeGreaterThan(-1);
    expect(routing.indexOf('# Phase 0 — Intent Discovery')).toBeGreaterThan(rule);
    expect(flatten(content('agents/syn/AGENT.md'))).toContain('To build or change an approved spec, skip them: follow "Building an approved spec" in [routing.md]');
    expect(content('agents/syn/modes/pr_review.md')).toContain('**Plan-only.**');
  });

  it('Syn routes a plan request to a spec in triage, Fixer and PM mode', () => {
    const syn = (rel) => flatten(content(`agents/syn/${rel}`));
    expect(syn('routing.md')).toContain('{{OUTCOME}}');
    expect(syn('routing.md')).toContain('protocols/spec_only.md');

    const agent = syn('AGENT.md');
    const plan = agent.indexOf('plan a fix for X');
    expect(plan).toBeGreaterThan(-1);
    expect(agent.indexOf('If the request reads like a quick fix')).toBeGreaterThan(plan);

    const fixer = syn('modes/fixer.md');
    expect(fixer).toContain('**Plan-only.**');
    expect(fixer).toContain('Change no files');

    const pm = flatten(modeText(path.join(out, 'content/agents/syn'), 'pm'));
    const gate = pm.indexOf('syn-pm-phase-2');
    const stop = pm.indexOf('**Outcome `Spec`:** stop here, with or without Jira');
    expect(gate).toBeGreaterThan(-1);
    expect(stop).toBeGreaterThan(gate);
    expect(pm.indexOf('## Phase 3 — Workstream Initialization')).toBeGreaterThan(stop);
  });
});

describe('plan gates stop a spec before the build phase', () => {
  it.each(PLAN_GATES)('$id', ({ agent, file, build }) => {
    const text = source(file);
    const note = text.indexOf('If the Outcome is `Spec`');
    const gate = text.indexOf('{{gate kind=phase');
    expect(note).toBeGreaterThan(-1);
    expect(gate).toBeGreaterThan(note);

    // Both outcomes get the final spec review: it comes before the Spec-only note.
    const review = text.indexOf('{{protocol spec_review}}');
    const consult = text.indexOf(`{{consult ${agent} entry=review task="SPEC REVIEW`);
    for (const at of [review, consult]) {
      expect(at).toBeGreaterThan(-1);
      expect(gate).toBeGreaterThan(at);
      expect(note).toBeGreaterThan(at);
    }
    const ready = text.indexOf('Ready for approval: Yes');
    expect(ready).toBeGreaterThan(-1);
    expect(gate).toBeGreaterThan(ready);

    const confirmed = text.indexOf('## When this gate is confirmed');
    expect(confirmed).toBeGreaterThan(gate);
    const after = text.slice(confirmed);
    const stop = after.indexOf('**Outcome `Spec`:** stop here');
    expect(stop).toBeGreaterThan(-1);
    expect(after.indexOf(`{{phase ${build}}}`)).toBeGreaterThan(stop);

    // Data Analyst keeps its advisory gate for builds and asks for a human only on a spec.
    if (agent === 'data-analyst') expect(text).toContain('With Outcome `Spec`, pass `requires_human: true`');
    else expect(text.slice(gate).split('\n')[0]).toContain('requires_human=true');
  });
});

describe('update modes do not implement a plan request', () => {
  it.each(['data-analyst', 'analytics-engineer', 'bi-engineer'])('%s', (id) => {
    const text = source(`core/agents/${id}/modes/update.md`);
    const plan = text.indexOf('asked only for a plan');
    expect(plan).toBeGreaterThan(-1);
    expect(text.indexOf('If yes, and the user asked for the change itself → implement')).toBeGreaterThan(plan);
  });
});

describe('spec-only gates at runtime', () => {
  const DEPS = { commitGate: async () => ({ outcome: 'committed', sha: 'abcdef1234567' }), replayPending: async () => [], loadConfig: () => ({}), resolveOutputDirs: () => ['x'] };
  let root; let reg;

  const ctx = (key) => ({ root, sessionKey: key, state: new StateStore(root, key), getConfig: () => ({ config: {} }), gateDeps: DEPS });
  const sess = (key) => ({ root, sessionKey: key, state: new StateStore(root, key) });
  const push = (key, agent) => pushFrame(new StateStore(root, key), { agent, project: 'p' });
  const request = (key, args) => reg.call('gate_request', { kind: 'phase', summary: 's', record_ref: 'project-specs.md', ...args }, ctx(key));
  const load = (key, args) => reg.call('load_phase', args, ctx(key));

  beforeEach(() => {
    root = tmp('shards-spec-rt-');
    fs.writeFileSync(path.join(root, 'project-specs.md'), '# specs\n\n- **Outcome:** Spec\n');
    reg = new Registry(loadTools());
  });
  afterEach(() => { fs.rmSync(root, { recursive: true, force: true }); });

  it('requires_human makes the data-analyst plan gate wait under the default policy', async () => {
    await push('s1', 'data-analyst');
    const r = await request('s1', { id: 'data-analyst-phase-2', phase: 2, requires_human: true });
    expect(r.isError).toBeFalsy();
    expect(gates.getGate(sess('s1'), 'data-analyst-phase-2').status).toBe('pending');
    const refused = await load('s1', { agent: 'data-analyst', n: 3 });
    expect(refused.isError).toBe(true);
    expect(refused.content[1].text).toContain('load_phase refused: gate data-analyst-phase-2');
  });

  it('without requires_human the same gate does not wait', async () => {
    await push('s1', 'data-analyst');
    const r = await request('s1', { id: 'data-analyst-phase-2', phase: 2 });
    expect(r.isError).toBeFalsy();
    expect(gates.getGate(sess('s1'), 'data-analyst-phase-2').status).not.toBe('pending');
  });

  it('a revised spec needs a fresh approval, and only a new revision asks for it', async () => {
    const protocol = source('core/protocols/spec_only.md');
    expect(protocol.slice(protocol.indexOf('## Revise it'), protocol.indexOf('## Build it later'))).toContain('a new `revision`');

    const id = 'data-scientist-phase-5';
    await push('s3', 'data-scientist');
    await request('s3', { id, phase: 5, requires_human: true });
    await gates.confirmGate(sess('s3'), id, { decision: 'confirmed', proof: { tier: 'test' } }, DEPS);

    const same = await request('s3', { id, phase: 5, requires_human: true });
    expect(same.content.map((c) => c.text).join('\n')).toContain('already_confirmed');
    expect(gates.getGate(sess('s3'), id).status).toBe('confirmed');

    await request('s3', { id, phase: 5, requires_human: true, revision: 'r2' });
    expect(gates.getGate(sess('s3'), id).status).toBe('pending');
    expect((await load('s3', { agent: 'data-scientist', n: 6 })).isError).toBe(true);
  });

  it('a later session builds after confirming the plan gate again, with no earlier phase loaded', async () => {
    await push('s2', 'data-engineer');
    const refused = await load('s2', { agent: 'data-engineer', n: 6, track: 'deep' });
    expect(refused.isError).toBe(true);
    expect(refused.content[1].text).toContain('gate data-engineer-deep-phase-5');

    const r = await request('s2', { id: 'data-engineer-deep-phase-5', phase: 5, requires_human: true });
    expect(r.isError).toBeFalsy();
    await gates.confirmGate(sess('s2'), 'data-engineer-deep-phase-5', { decision: 'confirmed', proof: { tier: 'test' } }, DEPS);
    const ok = await load('s2', { agent: 'data-engineer', n: 6, track: 'deep' });
    expect(ok.isError).toBeFalsy();
  });
});
