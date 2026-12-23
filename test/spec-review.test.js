import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createRequire } from 'node:module';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const { compile } = require('../build/compile.js');

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const source = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');
const tmp = (prefix) => fs.mkdtempSync(path.join(os.tmpdir(), prefix));
const flatten = (text) => text.replace(/\s+/g, ' ');

// The build specialists of the plan gate matrix in spec-only.test.js.
const SPECIALISTS = [
  'data-analyst',
  'data-scientist',
  'ml-engineer',
  'ai-engineer',
  'mlops-engineer',
  'applied-ml-scientist',
  'deep-learning-engineer',
  'bi-engineer',
  'analytics-engineer',
  'data-engineer',
  'data-modeller',
];

describe.each(['claude', 'codex', 'skills'])('final spec review build wiring on %s', (target) => {
  let out;
  const content = (rel) => flatten(fs.readFileSync(path.join(out, 'content', rel), 'utf8'));

  beforeAll(() => {
    out = tmp('shards-spec-review-');
    expect(compile({ target, outDir: out, bundleDeps: false }).errors).toEqual([]);
  }, 120000);
  afterAll(() => { fs.rmSync(out, { recursive: true, force: true }); });

  it('ships both protocols', () => {
    for (const f of ['spec_review.md', 'spec_readiness.md']) {
      expect(fs.existsSync(path.join(out, 'content/protocols', f)), f).toBe(true);
    }
  });

  it('runs two independent reviewers that no override replaces', () => {
    const text = content('protocols/spec_review.md');
    for (const s of [
      'in parallel',
      'fresh instance',
      'an override does not replace a missing review or an APPROVED verdict',
      'Earlier consults count toward domain coverage only',
      'Give neither reviewer the drafting conversation',
      'critic_review',
    ]) {
      expect(text).toContain(s);
    }
  });

  it('a missing critique leaves the spec pending', () => {
    const text = content('protocols/critic_review.md');
    expect(text).toContain('the spec stays pending');
    expect(text).not.toContain('continue to the gate');
  });

  it('every reviewer entry reads the readiness protocol for a spec review', () => {
    for (const id of SPECIALISTS) {
      const text = content(`agents/${id}/modes/review.md`);
      const checklist = text.indexOf('## Assessment Checklist');
      expect(checklist, id).toBeGreaterThan(-1);
      const head = text.slice(0, checklist);
      expect(head, id).toContain('SPEC REVIEW');
      expect(head, id).toContain('spec_readiness');
    }
    expect(content('agents/syn/modes/design_review.md')).toContain('spec_readiness');
  });

  it('the readiness review checks facts and open items', () => {
    const text = content('protocols/spec_readiness.md');
    for (const s of [
      'does not establish uniqueness',
      '**unverified**',
      'needs no proof that it exists today',
      'A changed join key',
      'It holds only those tasks',
    ]) {
      expect(text).toContain(s);
    }
  });
});

describe('final spec review in the sources', () => {
  const read = (rel) => flatten(source(`core/${rel}`));
  const slice = (s, a, b) => {
    const from = s.indexOf(a);
    const to = s.indexOf(b, from + a.length);
    expect(from, a).toBeGreaterThan(-1);
    expect(to, b).toBeGreaterThan(from);
    return s.slice(from, to);
  };

  it('PM mode reviews before both plan gates, also on the short path', () => {
    const pm = read('agents/syn/modes/pm.md');
    for (const [from, to, id] of [
      ['## Phase 1 — ', '## Phase 2 — ', 'syn-pm-phase-1'],
      ['## Phase 2 — ', '## Phase 3 — ', 'syn-pm-phase-2'],
    ]) {
      const section = slice(pm, from, to);
      const review = section.indexOf('{{protocol spec_review}}');
      expect(review, id).toBeGreaterThan(-1);
      expect(section.indexOf(`id=${id}`), id).toBeGreaterThan(review);
    }
    expect(slice(pm, '**Short path**', '**Full path**')).toContain('Do not skip the final spec review');
    expect(slice(pm, '### Step 3 — Write and self-check', '### Step 4 — ')).toContain('Never pick one silently');
    expect(pm).not.toContain('pick one reading and write it');
  });

  it('Epic Planning reuses checked facts and accepts a legacy spec', () => {
    const text = read('agents/syn/modes/epic_plan.md');
    expect(text).toContain('Reuse what was checked');
    expect(text).toContain('A legacy spec with no record');
  });

  it('a later build reviews only a spec that has no record', () => {
    const protocol = read('protocols/spec_only.md');
    const later = protocol.slice(protocol.indexOf('## Build it later'));
    expect(later).toContain('do not repeat discovery, planning or the final spec review of an unchanged spec');
    expect(later).toContain('If the spec has no review record');
  });

  it('the verdict protocol does not let a spec proceed with caveats', () => {
    const text = read('protocols/reviewer_verdict.md');
    expect(text).toContain('protocols/spec_review.md');
    expect(text).toContain('never proceed with caveats');
  });

  it('the Data Analyst reviews before its advisory gate and still asks a human on a spec', () => {
    const text = read('agents/data-analyst/phases/phase-2.md');
    expect(text).toContain('With Outcome `Spec`, pass `requires_human: true`');
    const review = text.indexOf('{{protocol spec_review}}');
    expect(review).toBeGreaterThan(-1);
    expect(text.indexOf('{{gate kind=phase}}')).toBeGreaterThan(review);
  });

  it('the templates hold the review record and open items', () => {
    const design = read('templates/design.md');
    expect(design).toContain('### Final spec review');
    expect(design).toContain('Impact and work affected');
    for (const t of ['project-plan.md', 'project-specs.md']) {
      expect(read(`templates/${t}`), t).toContain('Ready for approval: Yes');
    }
  });
});
