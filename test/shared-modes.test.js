import { describe, it, expect } from 'vitest';
import { createRequire } from 'module';
import fs from 'fs';
import path from 'path';
const require = createRequire(import.meta.url);
const { compile } = require('../build/compile.js');
const { parseSlots } = require('../build/core.js');
const { makeCore, tmpDir } = require('./build-fixture.js');

const read = (...p) => fs.readFileSync(path.join(...p), 'utf8');

const TPL = '# {{AGENT_NAME}} Review Mode\n\nFor {{#SLOT:PURPOSE}}a system{{/SLOT:PURPOSE}}.\n\n{{#SLOT:CONSULT_NOTE}}{{/SLOT:CONSULT_NOTE}}\n\n## Assessment Checklist\n\n{{SLOT:ASSESSMENT_CHECKLIST}}\n\nAgent {{AGENT_ID}}. {{protocol validation}}\n';

const DOMAIN = '# Purpose\n\nan ML pipeline\n\n# Assessment Checklist\n\n### Group\n- Check one with $1 and {{SYSTEM_NAME}}.\n';
const DOMAIN_REQ_ONLY = '# Assessment Checklist\n\n- Only item.\n';

const ALPHA_CUSTOM = 'id: alpha\ndisplay_name: "alpha"\ndescription: "Agent alpha."\nrole: specialist\nactivation: [switch, consult, fanout_worker]\nconsult_entries:\n  review: modes/review.md\n  worker: modes/worker.md\nreview_mode: custom\ncapabilities: [read, write, delegate]\nreviewers: []\noutput_dir: "alpha/{project}/"\njobs: [record]\n';

const build = (files) => {
  const out = tmpDir();
  const r = compile({ bundleDeps: false, target: 'claude', coreDir: makeCore(files), outDir: out });
  return { r, out };
};

describe('shared review/advise templates', () => {
  it('renders from the template and the domain file', () => {
    const { r, out } = build({
      'modes/review.md': TPL,
      'agents/alpha/modes/review.md': null,
      'agents/alpha/review_checklist.md': DOMAIN,
    });
    expect(r.errors).toEqual([]);
    const text = read(out, 'content/agents/alpha/modes/review.md');
    expect(text).toContain('For an ML pipeline.');
    expect(text).toContain('### Group');
    expect(text).toContain('- Check one with $1 and {{SYSTEM_NAME}}.');
    expect(text).toContain('Agent alpha.');
    expect(text).toContain('content/protocols/validation.md');
    expect(text).not.toContain('{{SLOT');
    expect(text).not.toContain('\n\n\n');
    expect(fs.existsSync(path.join(out, 'content/agents/alpha/review_checklist.md'))).toBe(false);
  });

  it('uses the default when an optional slot is absent', () => {
    const { r, out } = build({
      'modes/review.md': TPL,
      'agents/alpha/modes/review.md': null,
      'agents/alpha/review_checklist.md': DOMAIN_REQ_ONLY,
    });
    expect(r.errors).toEqual([]);
    expect(read(out, 'content/agents/alpha/modes/review.md')).toContain('For a system.');
  });

  it('rejects an agent that keeps its own copy', () => {
    const { r } = build({
      'modes/review.md': TPL,
      'agents/alpha/review_checklist.md': DOMAIN,
    });
    expect(r.errors.join('\n')).toMatch(/has its own modes\/review\.md/);
  });

  it('rejects a missing domain file', () => {
    const { r } = build({
      'modes/review.md': TPL,
      'agents/alpha/modes/review.md': null,
    });
    expect(r.errors.join('\n')).toMatch(/needs review_checklist\.md/);
  });

  it('rejects a missing required slot', () => {
    const { r } = build({
      'modes/review.md': TPL,
      'agents/alpha/modes/review.md': null,
      'agents/alpha/review_checklist.md': '# Purpose\n\nan ML pipeline\n',
    });
    expect(r.errors.join('\n')).toMatch(/ASSESSMENT_CHECKLIST/);
  });

  it('rejects an unknown slot', () => {
    const { r } = build({
      'modes/review.md': TPL,
      'agents/alpha/modes/review.md': null,
      'agents/alpha/review_checklist.md': DOMAIN_REQ_ONLY + '\n# Bogus Extra\n\nx\n',
    });
    expect(r.errors.join('\n')).toMatch(/BOGUS_EXTRA/);
  });

  it('rejects a duplicate slot and text before the first slot', () => {
    const dup = build({
      'modes/review.md': TPL,
      'agents/alpha/modes/review.md': null,
      'agents/alpha/review_checklist.md': DOMAIN_REQ_ONLY + '\n# Assessment Checklist\n\n- again\n',
    });
    expect(dup.r.errors.join('\n')).toMatch(/duplicate slot 'ASSESSMENT_CHECKLIST'/);
    const pre = build({
      'modes/review.md': TPL,
      'agents/alpha/modes/review.md': null,
      'agents/alpha/review_checklist.md': 'stray text\n\n' + DOMAIN_REQ_ONLY,
    });
    expect(pre.r.errors.join('\n')).toMatch(/text before the first slot heading/);
  });

  it('review_mode: custom keeps the own file', () => {
    const { r, out } = build({
      'modes/review.md': TPL,
      'agents/alpha/agent.yaml': ALPHA_CUSTOM,
    });
    expect(r.errors).toEqual([]);
    expect(read(out, 'content/agents/alpha/modes/review.md')).toContain('# Review');
  });

  it('review_mode: custom with a domain file is rejected', () => {
    const { r } = build({
      'modes/review.md': TPL,
      'agents/alpha/agent.yaml': ALPHA_CUSTOM,
      'agents/alpha/review_checklist.md': DOMAIN,
    });
    expect(r.errors.join('\n')).toMatch(/is unused/);
  });

  it('does not treat a heading inside a code fence as a slot', () => {
    const { r, out } = build({
      'modes/review.md': TPL,
      'agents/alpha/modes/review.md': null,
      'agents/alpha/review_checklist.md': '# Assessment Checklist\n\n```md\n# Not A Slot\n```\n',
    });
    expect(r.errors).toEqual([]);
    expect(read(out, 'content/agents/alpha/modes/review.md')).toContain('# Not A Slot');
  });

  it('without a shared template the own review.md is still accepted', () => {
    const { r, out } = build({});
    expect(r.errors).toEqual([]);
    expect(read(out, 'content/agents/alpha/modes/review.md')).toContain('# Review');
  });

  it('parseSlots normalises slot keys', () => {
    const { slots, errors } = parseSlots('# Review File Sections\n\nbody\n\n# Assessment Checklist\n\n### Sub\nx\n');
    expect(errors).toEqual([]);
    expect(Object.keys(slots)).toEqual(['REVIEW_FILE_SECTIONS', 'ASSESSMENT_CHECKLIST']);
    expect(slots.REVIEW_FILE_SECTIONS).toBe('body');
    expect(slots.ASSESSMENT_CHECKLIST).toBe('### Sub\nx');
  });

  it('parseSlots honours tilde and longer code fences', () => {
    expect(Object.keys(parseSlots('# A\n\n~~~\n# B\n~~~\n').slots)).toEqual(['A']);
    const nested = parseSlots('# A\n\n````md\n```\n# B\n```\n````\n\n# C\nx\n');
    expect(nested.errors).toEqual([]);
    expect(Object.keys(nested.slots)).toEqual(['A', 'C']);
    // Not fences: 4+ spaces of indent, or a backtick run followed by more backticks (inline code).
    expect(parseSlots('# A\n    ```\n# B\nz\n')).toEqual({ slots: { A: '    ```', B: 'z' }, errors: [] });
    expect(Object.keys(parseSlots('# A\n```code``` here\n# B\nz\n').slots)).toEqual(['A', 'B']);
    // A closer needs no trailing text and the same character: these stay inside the fence.
    expect(Object.keys(parseSlots('# A\n```\n``` x\n~~~\n# Not\n```\n# B\nz\n').slots)).toEqual(['A', 'B']);
  });

  it('rejects an empty required slot', () => {
    const { r } = build({
      'modes/review.md': TPL,
      'agents/alpha/modes/review.md': null,
      'agents/alpha/review_checklist.md': '# Assessment Checklist\n\n',
    });
    expect(r.errors.join('\n')).toMatch(/required slot 'ASSESSMENT_CHECKLIST' is empty/);
  });

  it('advise entries render from advise_focus.md and need it', () => {
    const yaml = ALPHA_CUSTOM.replace('review_mode: custom\n', '').replace('  worker:', '  advise: modes/advise.md\n  worker:');
    const ADV_TPL = '# {{AGENT_NAME}} Advisory Mode\n\nFor {{SLOT:PURPOSE}}.\n';
    const ok = build({
      'modes/advise.md': ADV_TPL,
      'agents/alpha/agent.yaml': yaml,
      'agents/alpha/advise_focus.md': '# Purpose\n\nmodel choices\n',
    });
    expect(ok.r.errors).toEqual([]);
    expect(read(ok.out, 'content/agents/alpha/modes/advise.md')).toContain('For model choices.');
    const missing = build({ 'modes/advise.md': ADV_TPL, 'agents/alpha/agent.yaml': yaml });
    expect(missing.r.errors.join('\n')).toMatch(/needs advise_focus\.md/);
  });

  it('rejects a domain file that no template entry uses', () => {
    const { r } = build({
      'modes/advise.md': '# Advise\n\n{{SLOT:PURPOSE}}\n',
      'agents/alpha/advise_focus.md': '# Purpose\n\nx\n',
    });
    expect(r.errors.join('\n')).toMatch(/advise_focus\.md but no advise consult entry, so the file is unused/);
  });

  it('parseSlots reports an unclosed code fence', () => {
    const { errors } = parseSlots('# Purpose\n\n```\nopen fence\n\n# Assessment Checklist\n\n- x\n');
    expect(errors.join('\n')).toMatch(/unclosed code fence/);
  });
});
