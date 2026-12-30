import { describe, it, expect } from 'vitest';
import { createRequire } from 'module';
import fs from 'fs';
import path from 'path';
const require = createRequire(import.meta.url);
const { compile } = require('../build/compile.js');
const { loadCore } = require('../build/core.js');
const { makeCore, tmpDir } = require('./build-fixture.js');

const read = (...p) => fs.readFileSync(path.join(...p), 'utf8');

const SHARED = '---\nname: {{AGENT_ID}}-worker-mode\ndescription: x\n---\n# Worker Mode ({{AGENT_NAME}})\n\n{{protocol validation}}\n\n## Specialist rules\n\n{{WORKER_RULES}}\n';

const ALPHA_BASE = 'id: alpha\ndisplay_name: "Alpha Agent"\ndescription: "Agent alpha."\nrole: specialist\nactivation: [switch, consult, fanout_worker]\nconsult_entries:\n  review: modes/review.md\n  worker: modes/worker.md\n';
const ALPHA_TAIL = 'capabilities: [read, write, delegate]\nreviewers: []\noutput_dir: "alpha/{project}/"\njobs: [record]\n';
const RULES = "worker_rules:\n  - 'Rule one.'\n  - 'Rule two with `code`.'\n";

const alphaYaml = (withRules = true) => ALPHA_BASE + (withRules ? RULES : '') + ALPHA_TAIL;

const BETA_YAML = 'id: beta\ndisplay_name: "beta"\ndescription: "Agent beta."\nrole: specialist\nactivation: [switch, consult, fanout_worker]\nconsult_entries:\n  service: modes/service.md\nworker_rules:\n  - \'x\'\nreviewers: []\noutput_dir: "beta/{project}/"\njobs: [record]\n';

const build = (files) => {
  const out = tmpDir();
  const r = compile({ bundleDeps: false, target: 'claude', coreDir: makeCore(files), outDir: out });
  return { r, out };
};

describe('shared worker template', () => {
  it('fixture renders per agent', () => {
    const { r, out } = build({
      'modes/worker.md': SHARED,
      'agents/alpha/modes/worker.md': null,
      'agents/alpha/agent.yaml': alphaYaml(),
    });
    expect(r.errors).toEqual([]);
    const text = read(out, 'content/agents/alpha/modes/worker.md');
    expect(text).toContain('# Worker Mode (Alpha Agent)');
    expect(text).toContain('- Rule one.');
    expect(text).toContain('- Rule two with `code`.');
    expect(text).toContain('content/protocols/validation.md');
    expect(text).not.toContain('{{');
    expect(read(out, 'agents/alpha-worker.md')).toContain('- Rule one.');
  });

  it('own copy is rejected', () => {
    const { r } = build({
      'modes/worker.md': SHARED,
      'agents/alpha/agent.yaml': alphaYaml(),
    });
    expect(r.errors).toHaveLength(1);
    expect(r.errors[0]).toMatch(/has its own modes\/worker\.md/);
  });

  it('missing worker_rules is rejected', () => {
    const { r } = build({
      'modes/worker.md': SHARED,
      'agents/alpha/modes/worker.md': null,
      'agents/alpha/agent.yaml': alphaYaml(false),
    });
    expect(r.errors.join('\n')).toMatch(/needs a non-empty worker_rules list/);
  });

  it('worker_rules without worker entry is rejected', () => {
    const { r } = build({
      'modes/worker.md': SHARED,
      'agents/alpha/modes/worker.md': null,
      'agents/alpha/agent.yaml': alphaYaml(),
      'agents/beta/agent.yaml': BETA_YAML,
    });
    expect(r.errors.join('\n')).toMatch(/worker_rules is set but consult_entries has no worker entry/);
  });

  it('links to the generated file are valid', () => {
    const { r } = build({
      'modes/worker.md': SHARED,
      'agents/alpha/modes/worker.md': null,
      'agents/alpha/agent.yaml': alphaYaml(),
      'agents/alpha/modes/review.md': '# Review\nSee [worker](worker.md).\n',
    });
    expect(r.errors).toEqual([]);
  });

  it('real core: every worker entry is generated from the shared template', () => {
    const core = loadCore(path.resolve('core'));
    expect(core.errors).toEqual([]);
    const workers = [...core.agents.values()].filter((a) => a.doc.consult_entries && a.doc.consult_entries.worker);
    expect(workers.length).toBeGreaterThanOrEqual(13);
    for (const a of workers) {
      expect(fs.existsSync(path.join(a.dir, 'modes/worker.md'))).toBe(false);
      const gen = a.generated['modes/worker.md'];
      expect(gen).toContain(`# Worker Mode (${a.doc.display_name})`);
      for (const rule of a.doc.worker_rules) expect(gen).toContain(`- ${rule}`);
      expect(gen).not.toContain('{{AGENT_');
      expect(gen).not.toContain('{{WORKER_RULES}}');
    }
  });

  it('real core: workers get the short evidence rules, not the lead validation protocol', () => {
    const core = loadCore(path.resolve('core'));
    const workers = [...core.agents.values()].filter((a) => a.doc.consult_entries && a.doc.consult_entries.worker);
    expect(workers.length).toBeGreaterThanOrEqual(13);
    for (const a of workers) {
      const gen = a.generated['modes/worker.md'];
      expect(gen).not.toContain('{{protocol validation}}');
      expect(gen).not.toContain('protocols/validation.md');
      expect(gen).toContain('Evidence is measured output, not a claim');
      expect(gen).toContain('A command that ran without error does not prove the result is correct');
      expect(gen).toContain('A test that would pass against a broken implementation proves nothing');
      expect(gen).toContain('If something cannot be measured, say what you inspected');
      expect(gen).toContain('name the dependents you did not check in `open_questions`');
      expect(gen).toContain('Never write it.');
      expect(gen).toContain('validation_checklist.md');
      expect(gen).toContain('do not open the validation protocol it cites');
      // The entry sends the worker to its checklist, so that file must not order the full protocol either.
      const checklist = path.join(a.dir, 'modes/validation_checklist.md');
      if (fs.existsSync(checklist)) {
        expect(fs.readFileSync(checklist, 'utf8'), a.doc.id).not.toContain('{{protocol validation}}');
      }
    }
    for (const file of ['protocols/worker_contract.md', 'protocols/engineering_guidelines.md']) {
      // No read order at all: lead_contract would lead a worker on to the validation protocol.
      expect(read(path.resolve('core'), file), file).not.toContain('{{protocol ');
    }
    for (const file of [
      'protocols/delegated_build.md',
      'agents/backend-engineer/modes/build.md',
      'agents/frontend-engineer/modes/build.md',
    ]) {
      expect(read(path.resolve('core'), file)).toContain('{{protocol validation}}');
    }
  });
});
