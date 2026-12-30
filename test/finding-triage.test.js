import { describe, it, expect, beforeAll } from 'vitest';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { createRequire } from 'module';
import { modeText } from './syn-mode-files.js';
const require = createRequire(import.meta.url);
const { compile } = require('../build/compile.js');
const root = path.join(__dirname, '..');
const read = (rel) => fs.readFileSync(path.join(root, rel), 'utf8');
const slice = (s, a, b) => s.slice(s.indexOf(a), s.indexOf(b));
const pmFile = (name) => read(`core/agents/syn/modes/pm/${name}.md`);
const panelPhase = (n) => read(`core/agents/syn/modes/panel_review/phase-${n}.md`);
const wholePm = () => modeText(path.join(root, 'core/agents/syn'), 'pm');
let out;
beforeAll(() => {
  out = fs.mkdtempSync(path.join(os.tmpdir(), 'shards-triage-'));
  const r = compile({ bundleDeps: false, target: 'claude', outDir: out, strict: true });
  expect(r.errors).toEqual([]);
});

const REFERENCING = [
  'core/protocols/reviewer_verdict.md',
  'core/protocols/consult_mode.md',
  'core/protocols/syn_review_resolution.md',
  'core/protocols/critic_review.md',
  'core/protocols/review_panel.md',
  'core/protocols/behavioral_rules.md',
  'core/protocols/delegated_build.md',
  'core/agents/syn/modes/pm/phase-1.md',
  'core/agents/syn/modes/pm/phase-2.md',
  'core/agents/syn/modes/pm/phase-4.md',
  'core/agents/syn/modes/pm/phase-5.md',
  'core/agents/syn/modes/final_review.md',
];

const RENDERED = [
  'content/protocols/reviewer_verdict.md',
  'content/protocols/consult_mode.md',
  'content/protocols/syn_review_resolution.md',
  'content/protocols/critic_review.md',
  'content/protocols/review_panel.md',
  'content/protocols/behavioral_rules.md',
  'content/protocols/delegated_build.md',
  'content/agents/syn/modes/pm/phase-1.md',
  'content/agents/syn/modes/pm/phase-2.md',
  'content/agents/syn/modes/pm/phase-4.md',
  'content/agents/syn/modes/pm/phase-5.md',
  'content/agents/syn/modes/final_review.md',
];

describe('finding triage protocol', () => {
  it('defines three buckets and the default rule', () => {
    const t = read('core/protocols/finding_triage.md');
    expect(t).toContain('name: finding-triage');
    expect(t).toContain('Must fix now');
    expect(t).toContain('Follow-up');
    expect(t).toContain('Reject');
    expect(t).toContain('If a finding cannot name');
    expect(t).toContain('| # | Source (reviewer, finding id) | Suggestion | Why deferred | Proposed ticket title | Size |');
    expect(t).toContain('N findings: F fixed now, U follow-ups, R rejected.');
    expect(t).not.toContain('{{protocol finding_triage}}');
  });

  it.each(REFERENCING)('%s references the protocol', (f) => {
    expect(read(f)).toContain('{{protocol finding_triage}}');
  });

  it('compiles into the build and is linked from rendered files', () => {
    expect(fs.existsSync(path.join(out, 'content/protocols/finding_triage.md'))).toBe(true);
    for (const rel of RENDERED) {
      const c = fs.readFileSync(path.join(out, rel), 'utf8');
      expect(c, rel).toContain('content/protocols/finding_triage.md');
      expect(c, rel).not.toContain('{{protocol');
    }
  });
});

describe('reviewers label findings', () => {
  it('consult_mode.md labels Blocking and Follow-up', () => {
    const t = read('core/protocols/consult_mode.md');
    expect(t).toContain('**Blocking**');
    expect(t).toContain('**Follow-up**');
    expect(t).not.toContain('whether it is a caveat to record or a fix to make');
  });

  it('review_lead_contract.md has a Severity column and blocking rule', () => {
    const t = read('core/protocols/review_lead_contract.md');
    expect(t).toContain('| Severity | Blocking |');
    expect(t).toContain('Only Blocking findings can make the verdict NEEDS REVISION or BLOCKED');
  });

  it('reviewer_verdict.md keeps approved with follow-ups approved', () => {
    expect(read('core/protocols/reviewer_verdict.md')).toContain('**APPROVED with follow-ups** is still APPROVED');
  });

  it('syn_review_resolution.md acts on blocking findings only', () => {
    expect(read('core/protocols/syn_review_resolution.md')).toContain('blocking findings only');
  });

  it('critic_review.md defers into Follow-ups', () => {
    expect(read('core/protocols/critic_review.md')).toMatch(/\*\*Defer\*\*[^\n]*## Follow-ups/);
  });

  it('behavioral_rules.md says build what the task needs', () => {
    expect(read('core/protocols/behavioral_rules.md')).toContain('**Build what the task needs; record the rest.**');
  });
});

describe('PM mode and final review keep scope tight', () => {

  it('Phase 2 names cuts, delivery plan and triage', () => {
    const p2 = pmFile('phase-2');
    const pm = wholePm();
    expect(p2).toContain('Also name anything in scope you think could be cut');
    expect(p2).toContain('### Delivery plan');
    expect(p2).toContain('{{protocol finding_triage}}');
    expect(pm).not.toContain('**Suggestions:** Any scope adjustments');
    expect(pm).not.toContain('Incorporate specialist feedback');
  });

  it('Phase 5 has a scope-creep check', () => {
    const p5 = pmFile('phase-5');
    expect(p5).toContain('Scope-creep check');
    expect(p5).toContain('OVERBUILT');
  });

  it('Phase 6 proposes follow-up tickets and one branch per PR', () => {
    const p6 = pmFile('phase-6');
    expect(p6).toContain('Proposed follow-up tickets');
    expect(p6).toContain('one branch per PR');
  });

  it('workstreams.json schema section shows delivery', () => {
    const s = pmFile('workstreams_json');
    expect(s).toContain('"delivery": {');
  });

  it('final_review.md checks scope creep', () => {
    const t = read('core/agents/syn/modes/final_review.md');
    expect(t).toContain('Check for scope creep');
    expect(t).toContain('OVERBUILT');
    expect(t).toContain('**Scope check:**');
  });

  it('delegated_build.md has delivery slicing before the lead loop', () => {
    const t = read('core/protocols/delegated_build.md');
    expect(t).toContain('## Delivery slicing');
    expect(t.indexOf('## Delivery slicing')).toBeLessThan(t.indexOf('## Lead loop (build phase)'));
  });
});

describe('templates carry follow-ups', () => {
  it('project-specs.md and project-plan.md have a Follow-ups section', () => {
    expect(read('core/templates/project-specs.md')).toMatch(/^## Follow-ups$/m);
    expect(read('core/templates/project-plan.md')).toMatch(/^## Follow-ups$/m);
  });

  it('project-plan.md has a delivery plan table', () => {
    const t = read('core/templates/project-plan.md');
    expect(t).toMatch(/^## Delivery plan$/m);
    expect(t).toContain('| PR # | Base | Contents (workstreams / tasks) | Acceptance | Depends on |');
  });

  it('design.md lists deferred follow-ups', () => {
    expect(read('core/templates/design.md')).toContain('### Follow-ups (deferred, not built)');
  });
});

describe('reviewer-side verdict rules follow the Blocking label', () => {
  const walk = (d) =>
    fs.readdirSync(path.join(root, d), { withFileTypes: true }).flatMap((e) =>
      e.isDirectory() ? walk(path.join(d, e.name)) : e.name.endsWith('.md') ? [path.join(d, e.name)] : [],
    );
  const files = walk('core');

  it('no agent file still says any finding means NEEDS REVISION', () => {
    expect(files.length).toBeGreaterThan(50);
    const stale = files.filter((f) =>
      /APPROVED only when there are no findings|any finding \(fix or caveat\)|NEEDS REVISION\*\* \(minor\)|NEEDS REVISION \(minor\)|unresolved High finding|"A newer method exists" alone is NEEDS REVISION/.test(
        read(f),
      ),
    );
    expect(stale).toEqual([]);
  });

  it('panel review briefs and reports carry the Blocking column and keep Follow-ups out of the fix plan', () => {
    const [p2, p3, p4] = [panelPhase(2), panelPhase(3), panelPhase(4)];
    expect(p2).toContain('| # | Severity | Blocking | Type | Location | Issue | Suggested fix | Overlaps lens | Status | Evidence |');
    expect(p3).toContain('| ID | Severity | Blocking | Type | Status |');
    expect(p3).toContain('{{protocol finding_triage}}');
    expect(p4).toMatch(/DAG over the Blocking fix-type findings/);
    expect(slice(p4, 'Gate readback', '{{gate kind=phase phase=4')).toMatch(/list the Follow-ups .* promote/s);
    const t = read('core/templates/panel-report.md');
    expect(t).toContain('| ID | Severity | Blocking | Type | Status |');
    expect(t).toMatch(/^### Follow-ups$/m);
    const report = p3.indexOf('## Phase 3 — Coalesced Findings\n\n### Summary');
    expect(report).toBeGreaterThan(-1);
    expect(p3.slice(report)).toMatch(/^### Follow-ups$/m);
    expect(read('core/agents/syn/modes/panel_review.md')).toMatch(/A Follow-up ID in the\s+list promotes it/);
    expect(p3).toMatch(/WEAKENS → Medium and Blocking `yes/);
    expect(read('core/templates/panel-sequencing-plan.md')).toMatch(/Follow-ups the user did not promote/);
  });

  it('per-file review formats carry a Blocking / Follow-up slot', () => {
    for (const f of [
      'core/agents/backend-engineer/AGENT.md',
      'core/agents/backend-engineer/modes/review.md',
      'core/agents/frontend-engineer/AGENT.md',
      'core/agents/frontend-engineer/modes/review.md',
    ]) {
      expect(read(f), f).toContain('(fix | caveat) [Blocking: <criterion, defect or risk> | Follow-up]');
    }
    expect(read('core/modes/review.md')).toContain('`[Blocking: <criterion, defect or risk>]` or `[Follow-up]`');
  });

  it('phase files that resolve reviewer findings triage them first', () => {
    for (const f of [
      'core/agents/ai-engineer/phases/phase-7.md',
      'core/agents/data-scientist/phases/phase-7.md',
      'core/agents/ml-engineer/phases/phase-7.md',
      'core/agents/data-modeller/phases_deep/phase-6.md',
      'core/agents/data-modeller/phases_quick/phase-2.md',
    ]) {
      expect(read(f), f).toContain('{{protocol finding_triage}}');
      expect(read(f), f).not.toContain('Address every listed issue');
    }
  });

  it('external writes cover branch pushes and PRs', () => {
    expect(read('core/protocols/external_writes.md')).toMatch(/Branch pushes and pull requests count/);
  });
});

describe('round 5: remaining callers follow triage', () => {
  it('code review triages before the fix gate and records the count', () => {
    const c = read('core/protocols/code_review.md');
    expect(c).toContain('{{protocol finding_triage}}');
    expect(c).not.toContain('y to fix all');
    expect(c).toMatch(/\*\*Triage:\*\* N findings: F fixed now, U follow-ups, R rejected/);
  });

  it('finding_triage maps reviewer vocabularies and design follow-ups', () => {
    const t = read('core/protocols/finding_triage.md');
    expect(t).toMatch(/INVALIDATES and WEAKENS are Blocking/);
    expect(t).toMatch(/Rebut is Reject and Defer is Follow-up/);
    expect(t).toMatch(/design\.md` §11/);
  });

  it('PM Phase 5 asks before reverting OVERBUILT work and measures after it', () => {
    const p5 = pmFile('phase-5');
    expect(p5.indexOf('**Scope-creep check.**')).toBeLessThan(p5.indexOf('Measure every `design.md` §3'));
    expect(p5).toMatch(/OVERBUILT items to the user in chat .* ask once/s);
  });

  it('the Phase 6 gate is raised without knowledge candidates', () => {
    expect(pmFile('phase-6')).toMatch(/Raise this gate even when there are no knowledge candidates/);
  });

  it('non-blocking OVERBUILT is still dropped unless the user keeps it', () => {
    expect(read('core/protocols/syn_review_resolution.md')).toMatch(/Scope check\*\* lists OVERBUILT/);
  });

  it('panel Phase 4 gate still surfaces snapshot rows', () => {
    const p = panelPhase(4);
    expect(slice(p, 'Gate readback', '{{gate kind=phase phase=4')).toMatch(/`snapshot` rows/);
  });
});
describe('round 7: last callers and delivery ownership', () => {
  it('callers that resolve reviews triage first', () => {
    const pm = wholePm();
    expect(pm).not.toContain('fix every listed issue in `design.md`');
    expect(read('core/agents/analytics-engineer/phases_quick/phase-2.md')).toContain('{{protocol finding_triage}}');
    expect(read('core/agents/ml-engineer/phases/phase-4.md')).toContain('{{protocol finding_triage}}');
    expect(read('core/agents/syn/modes/fixer.md')).toContain('{{protocol finding_triage}}');
  });

  it('every review-fix-task step triages first', () => {
    const files = [
      'core/agents/analytics-engineer/phases_quick/phase-2.md',
      'core/agents/data-modeller/phases_quick/phase-2.md',
      'core/agents/data-modeller/phases_deep/phase-6.md',
    ];
    for (const f of files) expect(read(f), f).toMatch(/finding_triage[\s\S]{0,200}get no fix task/);
  });

  it('delivery slicing names its owner in and out of PM mode', () => {
    const d = read('core/protocols/delegated_build.md');
    expect(d).toMatch(/a workstream lead skips this section/);
    expect(d).toMatch(/`### Delivery plan` table in the phase's section of `project-specs.md`/);
  });
});

describe('round 8: reviewer vocabularies agree with triage', () => {
  it('the Statistician lists WEAKENS among its Blocking findings', () => {
    expect(read('core/agents/statistician/modes/service.md')).toMatch(/Blocking findings:\*\* <S-ids labelled INVALIDATES or WEAKENS/);
  });

  it('the Academic consult format carries the label', () => {
    expect(read('core/agents/academic/modes/service.md')).toMatch(/Key points:\*\* <ordered by importance, each tagged `\[Blocking/);
    expect(read('core/agents/academic/modes/service.md')).not.toContain('but nothing that should block the work');
  });
});

describe('round 9: writeback, delivery re-check and critical review labels', () => {
  it('Jira follow-up tickets need writeback enabled', () => {
    expect(pmFile('jira')).toMatch(/When writeback is enabled, also propose follow-up tickets/);
    expect(pmFile('phase-6')).toMatch(/came from Jira and writeback is enabled, the proposed follow-up tickets/);
  });

  it('design review follow-ups are recorded whatever the verdict', () => {
    expect(pmFile('phase-1')).toMatch(/Whatever the verdict, write the review's Follow-ups/);
  });

  it('cuts and accepted critiques re-check the delivery plan', () => {
    expect(pmFile('phase-2')).toMatch(/re-check the Delivery plan after cuts/);
    expect(read('core/protocols/critic_review.md')).toMatch(/`workstreams.json` and its Delivery plan/);
  });

  it('critical review modes tag findings Blocking or Follow-up', () => {
    for (const f of ['core/agents/academic/modes/critical_review.md']) {
      expect(read(f), f).toMatch(/Severity tagging is mandatory.*`\[Blocking/);
      expect(read(f), f).toMatch(/- \*\*High:\*\* \{\{\.\.\. each ending `\[Blocking/);
    }
  });
});

describe('round 10: advisory consult callers and delivery records', () => {
  it('no caller addresses every concern without triage', () => {
    for (const f of [
      'core/agents/bi-engineer/phases/phase-2.md',
      'core/agents/data-analyst/phases/phase-2.md',
      'core/agents/ml-engineer/phases/phase-5.md',
      'core/agents/data-scientist/AGENT.md',
    ]) {
      expect(read(f), f).not.toMatch(/Address any concerns|Address any design recommendations|flags concerns, address them/);
      expect(read(f), f).toContain('{{protocol finding_triage}}');
    }
  });

  it('plan drift and Phase 6 keep the delivery plan and records in step', () => {
    expect(read('core/protocols/plan_drift.md')).toMatch(/re-checking the Delivery plan/);
    expect(pmFile('phase-6')).toMatch(/commit these final record changes/);
  });
});

describe('round 11: remaining consult callers and delivery files', () => {
  it('consult callers in DL, AMS, MLOps, DS and AI phases triage', () => {
    for (const f of [
      'core/agents/deep-learning-engineer/phases/phase-5.md',
      'core/agents/applied-ml-scientist/phases/phase-5.md',
      'core/agents/mlops-engineer/phases/phase-7.md',
      'core/agents/data-scientist/phases/phase-6.md',
      'core/agents/ai-engineer/phases/phase-5.md',
    ]) {
      expect(read(f), f).toContain('{{protocol finding_triage}}');
    }
  });

  it('scope checks accept the files the delivery plan assigns', () => {
    expect(pmFile('phase-5')).toMatch(/or a file the Delivery plan assigns/);
    expect(read('core/agents/syn/modes/final_review.md')).toMatch(/supporting file the delivery plan assigns/);
  });
});

describe('round 13: workstream follow-ups roll up', () => {
  it('an approved workstream copies its Follow-ups into project-plan.md', () => {
    expect(pmFile('phase-4')).toMatch(/copy the rows of the workstream's `project-specs.md` `## Follow-ups` into `project-plan.md`/);
  });
});

