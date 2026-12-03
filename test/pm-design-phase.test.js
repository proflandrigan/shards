import { describe, it, expect } from 'vitest';
import fs from 'fs';
import path from 'path';

const root = path.resolve(__dirname, '..');
const read = (rel) => fs.readFileSync(path.join(root, rel), 'utf8');
const slice = (s, a, b) => s.slice(s.indexOf(a), s.indexOf(b));

describe('PM mode intent discovery and design phase', () => {
  const pm = read('core/agents/syn/modes/pm.md');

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
    const p0 = slice(pm, '## Phase 0', '## Phase 1');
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
    const p1 = slice(pm, '## Phase 1', '## Phase 2');
    expect(p1).toContain('Propose approaches');
    expect(p1).toContain('one section at a time');
    expect(p1).toContain('{{consult syn entry=review');
    expect(p1).toContain('requires_human=true');
    expect(p1).not.toContain('{{lead ');
  });

  it('Phase 2 writes contracts and runs the critic', () => {
    const p2 = slice(pm, '## Phase 2', '## Phase 3');
    expect(p2).toContain('### Contracts');
    expect(p2).toContain('{{protocol critic_review}}');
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
    expect(read('core/agents/syn/agent.yaml')).toContain('review: modes/design_review.md');
    const t = read('core/agents/syn/modes/design_review.md');
    for (const w of ['APPROVED', 'NEEDS REVISION', 'BLOCKED', 'TBD']) {
      expect(t).toContain(w);
    }
  });
});
