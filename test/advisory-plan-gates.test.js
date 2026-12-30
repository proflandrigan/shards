import { describe, it, expect } from 'vitest';
import fs from 'fs';
import path from 'path';

// Under the default `advisory` policy a kind=phase gate is a notice unless it carries requires_human=true.
// These gates are where the user approves a plan, a fix list or a fork before files are written: they must stay human.
const ROOT = path.resolve(__dirname, '..');
const HUMAN_GATES = {
  'core/agents/syn/modes/pm/phase-0.md': 'syn-pm-phase-0',
  'core/agents/syn/modes/pm/phase-1.md': 'syn-pm-phase-1',
  'core/agents/syn/modes/pm/phase-2.md': 'syn-pm-phase-2',
  'core/agents/syn/modes/fixer.md': 'syn-fixer-phase-0',
  'core/agents/syn/modes/panel_review/phase-4.md': 'syn-panel-review-phase-4',
  'core/agents/syn/modes/panel_review/phase-1.md': 'syn-panel-review-phase-1',
  'core/agents/syn/modes/epic_plan.md': 'syn-epic-plan-phase-5',
  'core/agents/backend-engineer/modes/clean.md': 'backend-engineer-clean-phase-3',
  'core/agents/frontend-engineer/modes/clean.md': 'frontend-engineer-clean-phase-3',
  'core/agents/frontend-engineer/modes/polish.md': 'frontend-engineer-polish-phase-3',
};

describe('approval gates stay human under advisory', () => {
  for (const [file, id] of Object.entries(HUMAN_GATES)) {
    it(`${id} is requires_human`, () => {
      const line = fs.readFileSync(path.join(ROOT, file), 'utf8').split('\n').find((l) => l.includes(`id=${id}`) && l.includes('{{gate'));
      expect(line, `${file}: no gate ${id}`).toBeTruthy();
      expect(line).toMatch(/requires_human=true/);
    });
  }
  it('DIVERGE proposals ask for requires_human', () => {
    expect(fs.readFileSync(path.join(ROOT, 'core/protocols/diverge.md'), 'utf8')).toMatch(/gate_request\(kind=phase, requires_human=true\)/);
    expect(fs.readFileSync(path.join(ROOT, 'core/protocols/plan_drift.md'), 'utf8')).not.toMatch(/gate_request/);
  });
});

describe('read-only modes raise no gates', () => {
  const agentsDir = path.join(ROOT, 'core/agents');
  // Own copies (custom modes), the shared templates (#120) and the per-agent domain files they render from.
  const files = [
    ...fs.readdirSync(agentsDir).flatMap((id) => [
      ...['review.md', 'advise.md', 'explain.md'].map((m) => path.join(agentsDir, id, 'modes', m)),
      ...['review_checklist.md', 'advise_focus.md'].map((m) => path.join(agentsDir, id, m)),
    ]),
    path.join(ROOT, 'core/modes/review.md'),
    path.join(ROOT, 'core/modes/advise.md'),
  ].filter((f) => fs.existsSync(f));
  it('covers the shared review and advise templates', () => {
    expect(files).toContain(path.join(ROOT, 'core/modes/review.md'));
    expect(files).toContain(path.join(ROOT, 'core/modes/advise.md'));
  });
  it('finds the read-only mode files', () => {
    expect(files.length).toBeGreaterThan(20);
  });
  for (const file of files) {
    const rel = path.relative(ROOT, file);
    it(`${rel} has no gate`, () => {
      expect(fs.readFileSync(file, 'utf8')).not.toMatch(/\{\{gate\b/);
    });
  }
});

// Critical Review keeps its final gate on purpose: in file mode, confirming it commits the review file.
// Guard that it stays the only final gate, so no other closing gate creeps back in.
describe('critical review keeps exactly one final gate', () => {
  for (const id of ['academic']) {
    const rel = `core/agents/${id}/modes/critical_review.md`;
    it(`${rel} has one final gate, ${id}-critical-review-phase-5`, () => {
      const gates = fs.readFileSync(path.join(ROOT, rel), 'utf8').match(/\{\{gate[^}]*kind=final[^}]*\}\}/g) || [];
      expect(gates).toHaveLength(1);
      expect(gates[0]).toContain(`id=${id}-critical-review-phase-5`);
    });
  }
});
