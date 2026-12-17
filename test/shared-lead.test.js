import { describe, it, expect } from 'vitest';
import { createRequire } from 'module';
import fs from 'fs';
import path from 'path';
const require = createRequire(import.meta.url);
const { compile } = require('../build/compile.js');
const { loadCore } = require('../build/core.js');
const { makeCore, tmpDir } = require('./build-fixture.js');

const read = (...p) => fs.readFileSync(path.join(...p), 'utf8');

const LEAD = '---\nname: {{AGENT_ID}}-lead-mode\ndescription: x\n---\n# Lead Mode ({{AGENT_NAME}})\n\nSee [{{LEAD_BUILD_PHASE}}]({{LEAD_BUILD_PHASE_LINK}}).\n\n{{protocol validation}}\n\n{{WORKER_RULES}}\n';

const alphaYaml = (extra = 'lead_entry: modes/lead.md\nlead_build_phase: phases/phase-1.md\n') => 'id: alpha\ndisplay_name: "Alpha Agent"\ndescription: "Agent alpha."\nrole: specialist\nactivation: [switch, consult, fanout_worker]\nconsult_entries:\n  review: modes/review.md\n  worker: modes/worker.md\nworker_rules:\n  - \'Rule one.\'\n' + extra + 'capabilities: [read, write, delegate]\nreviewers: []\noutput_dir: "alpha/{project}/"\njobs: [record]\n';

const WORKER = '---\nname: {{AGENT_ID}}-worker-mode\ndescription: x\n---\n# Worker\n\n{{WORKER_RULES}}\n';

const build = (files) => {
  const out = tmpDir();
  const r = compile({ bundleDeps: false, target: 'claude', coreDir: makeCore({ 'modes/worker.md': WORKER, 'agents/alpha/modes/worker.md': null, 'agents/alpha/modes/build.md': null, ...files }), outDir: out });
  return { r, out };
};

describe('shared lead template', () => {
  it('fixture renders per agent', () => {
    const { r, out } = build({ 'modes/lead.md': LEAD, 'agents/alpha/agent.yaml': alphaYaml() });
    expect(r.errors).toEqual([]);
    const text = read(out, 'content/agents/alpha/modes/lead.md');
    expect(text).toContain('# Lead Mode (Alpha Agent)');
    expect(text).toContain('[phases/phase-1.md](../phases/phase-1.md)');
    expect(text).toContain('- Rule one.');
    expect(text).not.toContain('{{');
  });

  it('own copy is rejected', () => {
    const { r } = build({ 'modes/lead.md': LEAD, 'agents/alpha/agent.yaml': alphaYaml(), 'agents/alpha/modes/lead.md': '# Mine\n' });
    expect(r.errors.join('\n')).toMatch(/has its own modes\/lead\.md/);
  });

  it('missing lead_build_phase is rejected', () => {
    const { r } = build({ 'modes/lead.md': LEAD, 'agents/alpha/agent.yaml': alphaYaml('lead_entry: modes/lead.md\n') });
    expect(r.errors.join('\n')).toMatch(/needs lead_build_phase/);
  });

  it('nonexistent lead_build_phase file is rejected', () => {
    const { r } = build({ 'modes/lead.md': LEAD, 'agents/alpha/agent.yaml': alphaYaml('lead_entry: modes/lead.md\nlead_build_phase: phases/phase-9.md\n') });
    expect(r.errors.join('\n')).toMatch(/phase-9\.md' does not exist/);
  });

  it('lead_build_phase without the shared lead entry is rejected', () => {
    const { r } = build({ 'modes/lead.md': LEAD, 'agents/alpha/modes/build.md': '# Build\n', 'agents/alpha/agent.yaml': alphaYaml('lead_entry: modes/build.md\nlead_build_phase: phases/phase-1.md\n') });
    expect(r.errors.join('\n')).toMatch(/lead_build_phase is set but lead_entry is not/);
  });

  it('empty worker_rules and a nonexistent lead_entry file are rejected', () => {
    const noRules = alphaYaml().replace(/worker_rules:\n.*\n/, '');
    expect(build({ 'modes/lead.md': LEAD, 'agents/alpha/agent.yaml': noRules }).r.errors.join('\n')).toMatch(/lead entry 'modes\/lead\.md' .*needs a non-empty worker_rules list/);
    expect(build({ 'modes/lead.md': LEAD, 'agents/alpha/agent.yaml': alphaYaml('lead_entry: modes/build.md\n') }).r.errors.join('\n')).toMatch(/lead_entry file 'modes\/build\.md' does not exist/);
  });

  it('real core: every worker agent has a lead entry; shared ones render', () => {
    const core = loadCore(path.resolve('core'));
    expect(core.errors).toEqual([]);
    const workers = [...core.agents.values()].filter((a) => (a.doc.activation || []).includes('fanout_worker'));
    expect(workers.length).toBeGreaterThanOrEqual(13);
    let shared = 0;
    for (const a of workers) {
      expect(a.doc.lead_entry).toBeTruthy();
      expect(a.files).toContain(a.doc.lead_entry);
      if (a.doc.lead_entry !== 'modes/lead.md') continue;
      shared++;
      const gen = a.generated['modes/lead.md'];
      expect(gen).not.toMatch(/\{\{(AGENT|LEAD|WORKER)/);
      expect(gen).toContain(a.doc.lead_build_phase);
      expect(read(a.dir, a.doc.lead_build_phase)).toMatch(/^(#{2,4} Component specifications|\*\*Component specifications\.\*\*)/m);
    }
    expect(shared).toBe(11);
  });
});
