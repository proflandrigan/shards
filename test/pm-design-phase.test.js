import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { createRequire } from 'module';
import fs from 'fs';
import os from 'os';
import path from 'path';

import { modeText } from './syn-mode-files.js';

const require = createRequire(import.meta.url);

const root = path.resolve(__dirname, '..');
const read = (rel) => fs.readFileSync(path.join(root, rel), 'utf8');
const slice = (s, a, b) => s.slice(s.indexOf(a), s.indexOf(b));

describe('PM mode intent discovery and design phase', () => {
  const pm = modeText(path.join(root, 'core/agents/syn'), 'pm');
  const phase = (n) => read(`core/agents/syn/modes/pm/phase-${n}.md`);

  it('phases run 0 to 6 in order', () => {
    const nums = [...pm.matchAll(/^## Phase (\d+) — /gm)].map((m) => Number(m[1]));
    expect(nums).toEqual([0, 1, 2, 3, 4, 5, 6]);
  });

  it('gate ids follow their phase numbers', () => {
    const gates = pm.match(/\{\{gate [^}]*\}\}/g) || [];
    const ids = [];
    for (const g of gates) {
      const phase = g.match(/phase=(\d+)/);
      const id = g.match(/id=syn-pm-phase-(\d+)/);
      expect(phase).not.toBeNull();
      expect(id).not.toBeNull();
      expect(id[1]).toBe(phase[1]);
      ids.push(`syn-pm-phase-${id[1]}`);
    }
    expect(ids).toEqual(['syn-pm-phase-0', 'syn-pm-phase-1', 'syn-pm-phase-2', 'syn-pm-phase-6']);
  });

  it('Phase 0 has a hard coverage list and no exchange count', () => {
    const p0 = phase(0);
    expect(p0).toContain('Coverage list (hard requirement)');
    expect(p0).toContain('Look before asking');
    for (const item of [
      'Intent', 'Users and decisions', 'Success criteria', 'Non-goals', 'Components',
      'Data landscape', 'Integration points', 'Constraints', 'Risks', 'First milestone',
      'Project name',
    ]) {
      expect(p0).toContain(item);
    }
    expect(p0).toContain('requires_human=true');
    expect(pm).not.toContain('2–4 exchanges');
  });

  it('Phase 1 designs, reviews in a clean context and waits for a human', () => {
    const p1 = phase(1);
    expect(p1).toContain('Propose approaches');
    expect(p1).toContain('one section at a time');
    expect(p1).toContain('{{consult syn entry=design_review');
    expect(p1).toContain('requires_human=true');
    const review = p1.indexOf('{{protocol spec_review}}');
    expect(review).toBeGreaterThan(-1);
    expect(p1.indexOf('id=syn-pm-phase-1')).toBeGreaterThan(review);
    expect(p1).not.toContain('{{lead ');
  });

  it('Phase 2 writes contracts and runs both reviewers', () => {
    const p2 = phase(2);
    expect(p2).toContain('### Contracts');
    expect(p2).toContain('{{protocol spec_review}}');
    expect(p2).toContain('{{consult syn entry=design_review');
    expect(p2).toContain('requires_human=true');
  });

  it('design template has 13 numbered sections', () => {
    const t = read('core/templates/design.md');
    const nums = [...t.matchAll(/^## (\d+)\. /gm)].map((m) => Number(m[1]));
    expect(nums).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13]);
  });

  it('plan template links the design and holds contracts', () => {
    const t = read('core/templates/project-plan.md');
    expect(t).toContain('## Contracts');
    expect(t).toContain('design.md');
  });

  it('Syn registers the design review entry', () => {
    expect(read('core/agents/syn/agent.yaml')).toContain('design_review: modes/design_review.md');
    const t = read('core/agents/syn/modes/design_review.md');
    for (const w of ['APPROVED', 'NEEDS REVISION', 'BLOCKED', 'TBD']) {
      expect(t).toContain(w);
    }
  });
});

describe('Syn design review entry in the build and hooks', () => {
  const out = fs.mkdtempSync(path.join(os.tmpdir(), 'shards-pm-design-'));
  beforeAll(() => {
    const { compile } = require('../build/compile');
    expect(compile({ target: 'claude', outDir: out, bundleDeps: false }).errors).toEqual([]);
  }, 120000);
  afterAll(() => { fs.rmSync(out, { recursive: true, force: true }); });

  it('emits syn-design_review and no verifier for Syn', () => {
    const agents = fs.readdirSync(path.join(out, 'agents'));
    expect(agents).toContain('syn-design_review.md');
    expect(agents).not.toContain('syn-verify.md');
    expect(agents).not.toContain('syn-review.md');
    const body = fs.readFileSync(path.join(out, 'agents/syn-design_review.md'), 'utf8');
    expect(body).toContain('# Design Review Mode');
    expect(body).not.toContain('{{template');
  });

  it('the subagent hook treats syn-design_review as a consult', () => {
    const { roleOf } = require('../hooks/lib/subagent-policy');
    expect(roleOf({ agentId: 'a1', agentType: 'shards:syn-design_review' }, false)).toBe('consult');
  });
});
