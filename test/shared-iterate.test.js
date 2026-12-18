import { describe, it, expect } from 'vitest';
import { createRequire } from 'module';
import fs from 'fs';
import path from 'path';
const require = createRequire(import.meta.url);
const { compile } = require('../build/compile.js');
const { makeCore, tmpDir } = require('./build-fixture.js');
const { loadCore } = require('../build/core.js');

const ITER = '---\nname: {{AGENT_ID}}-iterate-mode\ndescription: x\n---\n# Iterate ({{AGENT_NAME}})\n\n{{SLOT:HYPOTHESIS_CATEGORIES}}\n\n{{#SLOT:DOMAIN_CHECKS}}none{{/SLOT:DOMAIN_CHECKS}}\n';
const FOCUS = '# Hypothesis Categories\n\n- Tune things.\n';

const alphaYaml = (extra = 'iterate_entry: modes/iterate.md\n') => 'id: alpha\ndisplay_name: "alpha"\ndescription: "Agent alpha."\nrole: specialist\nactivation: [switch, consult, fanout_worker]\nconsult_entries:\n  review: modes/review.md\n  worker: modes/worker.md\nlead_entry: modes/build.md\n' + extra + 'capabilities: [read, write, delegate]\nreviewers: []\noutput_dir: "alpha/{project}/"\njobs: [record]\n';

const build = (files) => {
  const out = tmpDir();
  const r = compile({ bundleDeps: false, target: 'claude', coreDir: makeCore(files), outDir: out });
  return { r, out };
};

describe('shared iterate mode', () => {
  it('renders per agent and never emits the focus file', () => {
    const { r, out } = build({ 'modes/iterate.md': ITER, 'agents/alpha/iterate_focus.md': FOCUS, 'agents/alpha/agent.yaml': alphaYaml() });
    expect(r.errors).toEqual([]);
    const text = fs.readFileSync(path.join(out, 'content/agents/alpha/modes/iterate.md'), 'utf8');
    expect(text).toContain('# Iterate (alpha)');
    expect(text).toContain('- Tune things.');
    expect(text).toContain('none');
    expect(text).not.toContain('{{');
    expect(fs.existsSync(path.join(out, 'content/agents/alpha/iterate_focus.md'))).toBe(false);
  });

  it('own copy is rejected', () => {
    const { r } = build({ 'modes/iterate.md': ITER, 'agents/alpha/iterate_focus.md': FOCUS, 'agents/alpha/agent.yaml': alphaYaml(), 'agents/alpha/modes/iterate.md': '# Mine\n' });
    expect(r.errors.join('\n')).toMatch(/has its own modes\/iterate\.md/);
  });

  it('own copy without iterate_entry is rejected', () => {
    const { r } = build({ 'modes/iterate.md': ITER, 'agents/alpha/agent.yaml': alphaYaml(''), 'agents/alpha/modes/iterate.md': '# Mine\n' });
    expect(r.errors.join('\n')).toMatch(/has its own modes\/iterate\.md/);
  });

  it('a *.schema.json template renders as a field reference, not a copy instruction', () => {
    const { r, out } = build({ 'modes/iterate.md': ITER, 'agents/alpha/iterate_focus.md': FOCUS, 'agents/alpha/agent.yaml': alphaYaml(), 'templates/x.schema.json': '{}\n', 'protocols/p.md': '---\nname: p\ndescription: x\n---\nFields: {{template x.schema.json}}\n' });
    expect(r.errors).toEqual([]);
    const text = fs.readFileSync(path.join(out, 'content/protocols/p.md'), 'utf8');
    expect(text).toMatch(/Read the field reference \(a JSON Schema, not a file to copy\) at \$\{CLAUDE_PLUGIN_ROOT\}\/content\/templates\/x\.schema\.json/);
    expect(text).not.toContain('Copy and fill in');
  });

  it('missing focus is rejected', () => {
    const { r } = build({ 'modes/iterate.md': ITER, 'agents/alpha/agent.yaml': alphaYaml() });
    expect(r.errors.join('\n')).toMatch(/needs iterate_focus\.md/);
  });

  it('focus without iterate_entry is rejected', () => {
    const { r } = build({ 'modes/iterate.md': ITER, 'agents/alpha/iterate_focus.md': FOCUS, 'agents/alpha/agent.yaml': alphaYaml('') });
    expect(r.errors.join('\n')).toMatch(/iterate_focus\.md but no iterate_entry/);
  });

  it('retired per-agent experiment and research modes are rejected', () => {
    for (const f of ['research', 'experiment']) {
      const { r } = build({ 'modes/iterate.md': ITER, 'agents/alpha/iterate_focus.md': FOCUS, 'agents/alpha/agent.yaml': alphaYaml(), [`agents/alpha/modes/${f}.md`]: '# Old\n' });
      expect(r.errors.join('\n')).toMatch(new RegExp(`has its own modes/${f}\\.md`));
    }
  });

  it('unknown slot is rejected', () => {
    const { r } = build({ 'modes/iterate.md': ITER, 'agents/alpha/iterate_focus.md': FOCUS + '\n# Bogus\n\nx\n', 'agents/alpha/agent.yaml': alphaYaml() });
    expect(r.errors.join('\n')).toMatch(/unknown slot 'BOGUS'/);
  });

  it('iterate_entry with no shared template is rejected', () => {
    const { r } = build({ 'agents/alpha/iterate_focus.md': FOCUS, 'agents/alpha/agent.yaml': alphaYaml() });
    expect(r.errors.join('\n')).toMatch(/does not exist/);
  });

  it('real core: the five iterate agents render one mode with iterate gate ids and [EX]/[AR] routing', () => {
    const core = loadCore(path.resolve('core'));
    expect(core.errors).toEqual([]);
    const agents = [...core.agents.values()].filter((a) => a.doc.iterate_entry);
    expect(agents.map((a) => a.id).sort()).toEqual(['ai-engineer', 'applied-ml-scientist', 'data-scientist', 'deep-learning-engineer', 'ml-engineer']);
    for (const a of agents) {
      const gen = a.generated['modes/iterate.md'];
      expect(gen, a.id).not.toMatch(/\{\{(#|\/)?SLOT:|\{\{AGENT_/);
      for (const n of [0, 1, 3]) expect(gen, a.id).toContain(`id=${a.id}-iterate-phase-${n}`);
      expect(gen, a.id).not.toContain(`${a.id}-iterate-phase-2`);
      expect(gen, a.id).toMatch(/`\[EX\]` starts this mode with the attended style preselected and `\[AR\]` with the unattended style/);
      expect(gen).toContain('{{consult ');
      expect(a.files).not.toContain('modes/research.md');
      expect(a.files).not.toContain('modes/experiment.md');
      const persona = fs.readFileSync(path.join(a.dir, 'AGENT.md'), 'utf8');
      expect(persona, a.id).toContain('modes/iterate.md');
      expect(persona, a.id).toMatch(/`\[IT\]`, `\[EX\]` or `\[AR\]`/);
    }
  });

  it('real core: AR protocol is slim and fan-out lives in its own file', () => {
    const ar = fs.readFileSync(path.resolve('core/protocols/autonomous_research.md'), 'utf8');
    expect(ar.split('\n').length).toBeLessThanOrEqual(400);
    expect(ar).not.toMatch(/^## Section H/m);
    expect(ar).toContain('{{protocol ar_fanout}}');
    const fan = fs.readFileSync(path.resolve('core/protocols/ar_fanout.md'), 'utf8');
    for (let i = 1; i <= 11; i++) expect(fan).toMatch(new RegExp(`^### H\\.${i} `, 'm'));
  });
});
