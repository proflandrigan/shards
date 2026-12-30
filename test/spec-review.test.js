import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createRequire } from 'node:module';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { modeText } from './syn-mode-files.js';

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

  it('approves only on an APPROVED verdict and an answered critique for the current revision', () => {
    const text = content('protocols/spec_review.md');
    const rule = text.slice(text.indexOf('## 5. When the spec can be approved'), text.indexOf('## After approval'));
    for (const s of [
      'only when all of these hold for the current revision',
      'the implementation verdict is APPROVED',
      'every G-id has an answer. Disagreeing is fine when you give a reason',
      'Otherwise the spec stays pending',
      'Do not request the gate',
      'when `gates.policy` would let the gate pass on its own',
    ]) {
      expect(rule).toContain(s);
    }
  });

  it('reuses an unchanged review and rechecks only what a material edit touches', () => {
    const text = content('protocols/spec_review.md');
    expect(text).toContain('**Unchanged and already reviewed.**');
    expect(text).toContain('raise the revision and recheck only the affected sections');
    expect(text).toContain('A clean spec gets one review per role and nothing more');
    expect(content('protocols/plan_drift.md')).toContain('A drifted fact also reopens the evidence recorded for it');
  });

  it('never lets the author review inline, and keeps a greenfield spec approvable', () => {
    const text = content('protocols/spec_review.md');
    expect(text).toContain('do not activate a reviewer in this conversation, even where the consult text offers that');
    expect(text).toContain('write each premise as an assumption the user accepted, with why it cannot be checked');
    expect(content('protocols/spec_readiness.md')).toContain('An assumption the user accepted because the data does not exist (greenfield)');
    expect(content('agents/data-engineer/phases_quick/phase-1.md')).toContain('never in this conversation');
  });

  it('judges a recorded query for a source the reviewer cannot reach, and still lists it as unverified', () => {
    expect(content('protocols/spec_review.md')).toContain('put its full text, result, scope and date in the spec');
    const text = content('protocols/spec_readiness.md');
    expect(text).toContain('when the spec records the query, its result, scope and date');
    expect(text).toContain('If you cannot open a source and no such record exists, call the claim **unverified**');
    expect(text).toContain('If the data exists, still list it under **Unverified**');
  });

  it('isolates Gambini and answers a pasted brief as a consultant', () => {
    expect(content('protocols/critic_review.md')).toContain('in its own context, never in this conversation');
    expect(content('agents/data-engineer/modes/review.md')).toContain('or given a `SPEC REVIEW` brief?');
  });

  it('a design counts as checked only with a review record', () => {
    const review = content('agents/syn/modes/design_review.md');
    expect(review).toContain('checked only if its Final spec review record says `Ready for approval: Yes`');
    expect(review).toContain('Sections the brief lists as changed since approval are not checked yet');
    expect(review).toContain('a missing decider in §3 or non-goal in §4 is not a finding');
    const pm = content('agents/syn/modes/pm/phase-2.md');
    expect(pm).toContain('If `design.md` has no such record');
    expect(pm).toContain('correct any recorded evidence it makes wrong in `design.md` and the plan and have the affected sections rechecked');
    expect(content('agents/syn/modes/pm/resume.md')).toContain('only after every later-build check at the end of Phase 2: statuses, edits since the reviewed revision, drift, and the final spec review unless the plan\'s record says `Ready for approval: Yes` for the current revision');
  });

  it('a recheck is bounded and can settle a rejected finding', () => {
    const text = content('protocols/spec_review.md');
    expect(text).toContain('Rejected findings: <recheck only');
    expect(text).toContain('goes back to Gambini as a recheck, whoever made it');
    expect(text).toContain("edits that only answer Gambini's recheck do not go back to it");
    expect(content('protocols/spec_readiness.md')).toContain('withdraw the finding if it was wrong');
    expect(content('protocols/critic_review.md')).toContain('Earlier findings: <recheck only: every G-id with your answer>');
    expect(content('agents/gambini/modes/critique.md')).toContain('With `Mode: recheck` in the brief');
  });

  it('keeps the review that is already done when only one role is missing', () => {
    expect(content('protocols/spec_review.md')).toContain('keep that review and run only the missing one');
  });

  it('a later build checks the spec itself for edits, and an empty review record is not a finding', () => {
    expect(content('protocols/spec_only.md')).toContain('get it reviewed and approved as "Revise it" says before you build');
    expect(content('agents/syn/modes/pm/phase-2.md')).toContain('edits since the reviewed revision that no review covers and that change more than wording');
    expect(content('agents/syn/modes/design_review.md')).toContain('they are filled in after your answer');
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
      expect(head, id).toContain('That rule replaces every other verdict rule in this file, including one that makes a finding BLOCKED');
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
    const phase1 = read('agents/syn/modes/pm/phase-1.md');
    const phase2 = read('agents/syn/modes/pm/phase-2.md');
    const jira = read('agents/syn/modes/pm/jira.md');
    for (const [section, heading, id] of [
      [phase1, '## Phase 1 — ', 'syn-pm-phase-1'],
      [phase2, '## Phase 2 — ', 'syn-pm-phase-2'],
    ]) {
      expect(section.startsWith(heading), heading).toBe(true);
      const review = section.indexOf('{{protocol spec_review}}');
      expect(review, id).toBeGreaterThan(-1);
      const consult = section.indexOf('{{consult syn entry=design_review');
      expect(consult, id).toBeGreaterThan(review);
      expect(section.indexOf(`id=${id}`), id).toBeGreaterThan(consult);
      expect(section.slice(0, section.indexOf(`id=${id}`)), id).toMatch(/Request (?:it|the gate below) only when the review record says `Ready for approval: Yes`/);
    }
    expect(slice(jira, '**Short path**', '**Full path**')).toMatch(/Do not skip the final spec review.*with both reviewers reading `design.md` and `project-plan.md` as one revision/);
    expect(slice(jira, '**Short path**', '**Full path**')).toContain('Copy each open question callout from `epic.md`');
    expect(slice(phase1, '### Step 3 — Write and self-check', '### Step 4 — ')).toContain('Never pick one silently');
    expect(flatten(modeText(path.join(ROOT, 'core/agents/syn'), 'pm'))).not.toContain('pick one reading and write it');
    expect(phase2).toContain('Name in both briefs, with the path to `design.md`, every section of it changed since that review, by decomposition or by a hand edit');
  });

  it('Epic Planning reuses checked facts and accepts a legacy spec', () => {
    const text = read('agents/syn/modes/epic_plan.md');
    expect(text).toContain('Reuse what was checked');
    expect(text).toContain('A legacy spec with no record');
  });

  it('a later build reviews only a spec whose record does not approve the current revision', () => {
    const protocol = read('protocols/spec_only.md');
    const later = protocol.slice(protocol.indexOf('## Build it later'));
    expect(later).toContain('do not repeat discovery, planning or the final spec review of an unchanged spec');
    expect(later).toContain('If the spec has no review record that says `Ready for approval: Yes` for the current revision');
    expect(later).toContain('get the changed spec approved as "Revise it" says before you build');
    expect(read('agents/syn/modes/pm/phase-2.md')).toContain('If the plan has no final spec review record that says `Ready for approval: Yes` for the current revision, run or finish that review first');
  });

  it('an edit made after the review is not approved by confirming the gate', () => {
    const review = read('protocols/spec_review.md');
    expect(review).toContain('When the gate is confirmed, re-read the spec and task list before you set any status, load the next phase or propose a fork.');
    expect(review).toContain('request the gate again with a new `revision` (`r2`, then `r3`), and record it as `**Revision:**`');
    expect(review).toContain('What you write to keep records is not content');
    const only = read('protocols/spec_only.md');
    expect(only).toContain('the review record says `Ready for approval: Yes` and its content has no unreviewed edit (`protocols/spec_review.md` says what counts), set');
    expect(only).toContain('Check what changed since the reviewed revision');
    expect(only).toContain('run or finish the final spec review first');
    expect(only).toContain('correct the spec and recheck only the affected sections');
  });

  it('an unanswered question holds the work it names when workstreams are scheduled', () => {
    const scheduling = slice(read('agents/syn/modes/pm/phase-4.md'), '**1. Scheduling.**', '**2. Small workstreams');
    expect(scheduling).toContain('Work is not ready while a question it depends on is open');
    expect(scheduling).toContain('hold the entire workstream: mark it `blocked`');
    expect(scheduling).toContain('A question needed only in a later phase holds nothing yet: ask it when that phase starts');
    expect(scheduling).toContain('in the `project-specs.md` of each workstream it affects');
    expect(read('protocols/delegated_build.md')).toContain('A task that an open question in the spec names is not ready until that question is answered');
    expect(read('protocols/delegated_build.md')).toContain('Ask any question that is still open before the final phase gate.');
    expect(read('protocols/delegated_build.md')).toContain('returns `BLOCKED` to Syn only for a question that holds a card now');
  });

  it('keeps the rules that decide a verdict or a hold', () => {
    for (const [file, ...rules] of [
      ['protocols/spec_readiness.md',
        'Do not ask for the drafting conversation or for another reviewer\'s opinion.',
        'Before you open any other file, list what you would have to guess',
        'says why it cannot be checked, names the work that depends on it and says how it will be validated',
        'It is Blocking if one of those is missing, it is written as a fact, evidence contradicts it, or a source you can open would settle it.',
        'A fixable error is never BLOCKED.'],
      ['protocols/spec_review.md', "Give neither reviewer the drafting conversation, your own doubts, or the other's review."],
      ['protocols/critic_review.md',
        'Do not mention that review or pass on its findings.',
        'explain that the spec then stays pending: record "Critic review skipped at user request" and do not request the gate.'],
      ['modes/review.md', 'including one that makes a finding BLOCKED: a fixable error is NEEDS REVISION, never BLOCKED. For any other consult'],
      ['agents/syn/modes/epic_plan.md',
        'the missing evidence and the affected tasks. It holds only those tasks.',
        'record that in the Critic review section, say so when you show the epic and go on.'],
    ]) for (const rule of rules) expect(read(file), file).toContain(rule);
  });

  it('only the reviewer clears a contested Blocking finding', () => {
    expect(read('protocols/spec_review.md')).toContain('Only the reviewer can withdraw or relabel a Blocking finding.');
  });

  it('a fork at the plan gate offers only approaches the reviewers saw', () => {
    for (const id of ['applied-ml-scientist', 'deep-learning-engineer']) {
      const text = read(`agents/${id}/phases/phase-3.md`);
      const rule = text.indexOf('The reviewed revision must describe the approach of every branch');
      expect(rule, id).toBeGreaterThan(-1);
      expect(text.indexOf('{{protocol diverge}}'), id).toBeGreaterThan(rule);
    }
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
