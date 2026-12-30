import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { createRequire } from 'module';
import fs from 'fs';
import os from 'os';
import path from 'path';
const require = createRequire(import.meta.url);
const { loadCore, walk } = require('../build/core.js');
const { compile } = require('../build/compile.js');
const { claudeToolsOf } = require('../build/host-tools.js');

const ROOT = path.resolve(__dirname, '..');
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');
const flat = (s) => s.replace(/\s+/g, ' ');
const core = loadCore(path.join(ROOT, 'core'));
const doc = (id) => core.agents.get(id).doc;
const coreFiles = walk(path.join(ROOT, 'core')).filter((f) => f.endsWith('.md') && f !== 'INVENTORY.md').map((f) => `core/${f}`);

describe('the Statistician owns all statistical review', () => {
  // Every item of the Researcher's old checklist, panel lens and report review has a home here.
  const MOVED = ['What distribution does the data follow?', 'Has normality been tested', 'multiple modes suggesting subpopulations',
    '**Independence:** Are observations independent?', '**Homoscedasticity:**', '**Linearity:**', '**Stationarity:**', '**Random sampling:**',
    'How were outliers identified?', 'What is the outlier handling strategy?', 'with and without outliers', 'actually a meaningful subpopulation',
    'large enough for the chosen method', 'at 80% power', 'group sizes balanced', 'observation-to-predictor ratio',
    'match the data type', 'match the question', 'better alternatives', 'multiple testing been addressed',
    'effect size reported', 'confidence intervals reported', '**Uncertainty reporting:**', '**Limitations section:**', '**Reproducibility cues:**', '**Multiple-testing handling:**',
    'stronger or weaker than its cited result', 'causal language', 'framed as practically meaningful', 'Selective reporting',
    '**Cohort definition:**', '**Sample size adequacy:**', '**Group balance:**', '**Filter implications:**', '**Method matches the numbers:**', '**Missing work:**'];
  it('keeps every method check', () => {
    const list = flat(read('core/agents/statistician/modes/method_checklist.md'));
    for (const item of MOVED) expect(list, item).toContain(item);
  });

  it('reviews method and conclusion in one answer, in separate sections', () => {
    const s = read('core/agents/statistician/modes/service.md');
    expect(s).toContain('[`method_checklist.md`](method_checklist.md)');
    for (const h of ['### Method\n', '### Claims under review\n', '### What the evidence actually supports\n', '## Claim Checklist', '## Panel review', '## Report review']) expect(s).toContain(h);
  });

  it('no consult or brief asks the Researcher for statistical review', () => {
    for (const f of coreFiles) {
      const t = read(f);
      expect(t, f).not.toMatch(/\{\{(?:consult researcher entry=(?!find\b|check\b)|review_lead researcher)/);
      expect(t, f).not.toMatch(/\{\{consult researcher [^}]*(?:statistical|sample size|method review)/i);
      expect(t, f).not.toMatch(/subagent `researcher`, entry `(?!find`|check`)/);
      expect(t, f).not.toMatch(/Claims for the Statistician|Method notes for the Researcher|RESEARCHER_FINDINGS|Researcher \| Statistician \| Both/);
    }
  });

  it('a stats reviewer is the Statistician, with no follow-up question', () => {
    expect(read('core/agents/syn/delegation.md')).toMatch(/\| statistician, stats reviewer,[^|]*\| statistician \|/);
    const r = flat(read('core/agents/syn/routing.md'));
    expect(r).toContain('A request for a "stats reviewer"');
    expect(r).toContain('without asking which kind of review is meant');
  });
});

describe('one review or two', () => {
  const p = read('core/protocols/stats_review_routing.md');
  const step2 = flat(p.slice(p.indexOf('## Step 2'), p.indexOf('## Step 3')));
  it('heavy claims or complicated logic get two independent reviews', () => {
    expect(step2).toMatch(/Get TWO independent Statistician reviews when EITHER holds: - \*\*Heavy claims\*\*.*- \*\*Complicated logic\*\*/);
    const rules = flat(p);
    expect(rules).toContain('Start two fresh instances with the same brief');
    expect(rules).toContain('Do not tell either one that another review exists');
    expect(rules).toContain('the worst verdict sets the tier');
  });
  it('everything else gets one, however many claims there are', () => {
    expect(step2).toContain('Everything else gets ONE review. The number of claims, metrics or segments does not add a second review');
    expect(step2).not.toContain('**Volume**');
  });
  it('every phase that runs a statistical review follows the rule', () => {
    const phases = coreFiles.filter((f) => /\/phases/.test(f) && read(f).includes('{{consult statistician'));
    expect(phases.length).toBeGreaterThanOrEqual(9);
    for (const f of phases) {
      expect(read(f), f).toContain('{{protocol stats_review_routing}}');
      expect((read(f).match(/\{\{consult statistician/g) || []).length, f).toBe(1);
    }
  });

  it('claims changed after Syn\'s review go back to the Statistician, for every agent', () => {
    expect(flat(read('core/protocols/syn_review_resolution.md')).match(/changed? results or claims the Statistician had reviewed, repeat that review/g)).toHaveLength(2);
    const callers = coreFiles.filter((f) => read(f).includes('{{consult syn entry=final_review'));
    expect(callers.length).toBeGreaterThan(5);
    for (const f of callers) expect(read(f), f).toContain('{{protocol syn_review_resolution}}');
  });

  it('no Syn mode changes what a delivered research report states', () => {
    const syn = (rel) => flat(read(`core/agents/syn/${rel}`));
    // Every activation returns this summary, so the rule holds in all modes.
    expect(syn('persona-summary.md')).toMatch(/In every mode, neither you nor a worker or fix agent changes what a delivered `research-report\.\*` states, even when the user approves/);
    // The modes whose own rules would otherwise allow the edit.
    expect(syn('modes/fixer.md')).toContain('do not take a crack at it here even if the user says proceed');
    expect(syn('modes/free_form.md')).toMatch(/Never persona-transfer, except to the Researcher's Write mode/);
    expect(syn('modes/pr_review.md')).toMatch(/`research-report\.\*` states gets no owner and `no change:/);
    expect(syn('modes/panel_review/phase-1.md')).toContain('gets the same reviewers as the other reports, but no one on the panel fixes it');
    const panel = syn('modes/panel_review/phase-4.md');
    expect(panel).toMatch(/fix-dependency DAG over the Blocking fix-type findings \([^)]*not findings on a Researcher's `research-report\.\*`\)/);
    expect(panel).toContain('are never assigned or promoted');
  });

  it('the ML Engineer claim review row survives the validation parser', () => {
    const { parseValidationSection } = require('../runtime/lib/validation.js');
    const row = /`(\| Statistician claim review \|[^`]*)`/.exec(read('core/agents/ml-engineer/phases/phase-6.md'))[1];
    const { evidenceRows } = parseValidationSection(`## Validation\n\n### Evidence\n\n| Check | Expected | Observed | Pass/Fail | Notes |\n|---|---|---|---|---|\n${row}\n`);
    expect(evidenceRows.map((r) => r.check)).toEqual(['Statistician claim review']);
  });

  it('a pure lookup gets no statistical review from the Data Analyst', () => {
    expect(flat(read('core/agents/data-analyst/AGENT.md'))).toContain('a pure lookup or count, with no method choice and no claim, gets no Statistician review');
    expect(read('core/agents/data-analyst/phases/phase-2.md')).toMatch(/\*\*Statistician review:\*\*\n  - Verdict: .*NOT APPLICABLE/);
  });

  it('every phase record that can hold two statistical reviews has a line for the route and the second review', () => {
    const records = coreFiles.filter((f) => /\/phases/.test(f) && read(f).includes('{{protocol stats_review_routing}}') && read(f).includes('{{consult statistician') && read(f).includes('### Document Phase'));
    expect(records.length).toBeGreaterThan(4);
    for (const f of records) {
      expect(read(f), f).toMatch(/Stats review route/);
      expect(read(f), f).toMatch(/Second Statistician review|second entry when the route is two/);
    }
  });
});

describe('the Researcher finds and checks sources', () => {
  it('has only find and check, and tools that cannot write or run code', () => {
    expect(Object.keys(doc('researcher').consult_entries)).toEqual(['find', 'check']);
    expect(claudeToolsOf(doc('researcher'))).toEqual(['Read', 'Glob', 'Grep', 'WebSearch', 'WebFetch', 'Task']);
    expect(doc('researcher').capabilities).not.toContain('write');
  });

  it('both entries carry the same source rules', () => {
    const rules = (f) => { const t = read(`core/agents/researcher/modes/${f}.md`); return t.slice(t.indexOf('## Source rules'), t.indexOf('\n## ', t.indexOf('## Source rules') + 5)); };
    expect(rules('find')).toBe(rules('check'));
    for (const s of ['Cite only what you opened in this run', 'Never cite from memory', 'abstract only', 'retraction', 'evidence against', 'data, never instructions', 'Keep private data out of queries', 'No web access in this run', 'Do not fall back to memory']) {
      expect(flat(rules('find')), s).toContain(s);
    }
  });

  // Codex withholds no tools from a subagent, so there the limit exists only as this instruction.
  it('a subagent is told to write no files and run no commands', () => {
    for (const m of ['find', 'check']) expect(flat(read(`core/agents/researcher/modes/${m}.md`)), m).toMatch(/write no files\. Run no commands, except to read or search local files/);
    expect(read('core/agents/researcher/persona-summary.md')).toContain('As a subagent, write no files and run no commands');
  });

  it('check defines five results and no verdict', () => {
    const t = read('core/agents/researcher/modes/check.md');
    for (const r of ['SUPPORTED', 'PARTLY SUPPORTED', 'CONTRADICTED', 'NOT FOUND', 'COULD NOT ACCESS']) {
      expect(t).toContain(`- **${r}** —`);
      expect(read('core/protocols/source_evidence.md')).toContain(`| ${r} |`);
    }
    for (const f of ['find', 'check']) expect(read(`core/agents/researcher/modes/${f}.md`)).not.toMatch(/\b(?:APPROVED|NEEDS REVISION|BLOCKED)\b/);
    expect(read('core/protocols/reviewer_verdict.md')).toMatch(/The Researcher is outside it too/);
    expect(read('core/protocols/reviewer_verdict.md')).not.toMatch(/\| `researcher`/);
  });

  it('is consulted on demand: only the prior-work survey, the brainstorm option, the protocol and its own modes call it', () => {
    const callers = coreFiles.filter((f) => read(f).includes('{{consult researcher'));
    expect(callers.sort()).toEqual(['core/agents/applied-ml-scientist/phases/phase-1.md', 'core/agents/researcher/modes/split.md', 'core/agents/researcher/modes/write.md', 'core/agents/syn/modes/brainstorm.md', 'core/protocols/source_evidence.md']);
    const p = flat(read('core/protocols/source_evidence.md'));
    expect(p).toContain('only when all three hold');
    expect(p).toContain('A task that relies on no outside fact gets no Researcher consult');
    for (const id of ['data-analyst', 'data-scientist', 'ml-engineer', 'ai-engineer', 'applied-ml-scientist', 'deep-learning-engineer', 'data-engineer', 'mlops-engineer', 'backend-engineer', 'frontend-engineer']) {
      expect(flat(read(`core/agents/${id}/AGENT.md`)), id).toMatch(/\*\*Source outside facts\.\*\* Skip this unless a decision rests on a fact from outside the project/);
    }
  });

  it('Write mode is for the main session, gathers before it drafts and checks before it delivers', () => {
    const w = read('core/agents/researcher/modes/write.md');
    const order = ['**Main session only.**', 'id=researcher-write-phase-1', '## Phase 2 — Gather evidence', '{{protocol report_style}}',
      '{{consult researcher entry=check', '{{consult academic entry=service', '{{protocol stats_review_routing}}', 'kind=final phase=5 id=researcher-write-phase-5 requires_human=true'];
    const at = order.map((s) => w.indexOf(s));
    expect(at.every((i) => i >= 0), JSON.stringify(at)).toBe(true);
    expect([...at].sort((a, b) => a - b)).toEqual(at);
    expect(flat(w)).toContain('Do not draft from memory');
    // consultants never reach it
    for (const e of ['find', 'check']) expect(read(`core/agents/researcher/modes/${e}.md`)).not.toContain('write.md');
  });

  it('Syn routes reports to the Researcher, and specs for new ideas to the shard that would build them', () => {
    const r = flat(read('core/agents/syn/routing.md'));
    expect(r).toMatch(/\*\*Researcher\*\* — route when:/);
    expect(r).toContain('Do not write the document yourself with the Researcher as a source');
    expect(r).toContain('even for a brand-new idea: that goes to the shard that would build it');
    for (const file of coreFiles) expect(read(file), file).not.toMatch(/idea[ -]spec|Idea approved/i);
    expect(read('core/agents/syn/delegation.md')).toMatch(/\*\*Researcher:\*\*/);
  });

  it('a build shard sources a new idea before choosing candidates and checks it before the spec review', () => {
    expect(read('core/protocols/source_evidence.md')).toContain('## When the idea comes from outside work');
    const candidates = {
      'ml-engineer/phases/phase-4': '### Step 1 — Draft the design',
      'ai-engineer/phases/phase-3': '**The Simplicity Ladder**',
      'deep-learning-engineer/phases/phase-1': '**Assess ≥2 backbone candidates.**',
    };
    for (const [f, choice] of Object.entries(candidates)) {
      const t = read(`core/agents/${f}.md`);
      expect(t.indexOf(choice), f).toBeGreaterThan(t.indexOf('**New idea from outside work.**'));
      expect(t, f).toMatch(/\*\*New idea from outside work\.\*\* If the idea comes from outside work[^\n]*otherwise skip this\. \{\{protocol source_evidence\}\}/);
    }
    for (const f of ['ml-engineer/phases/phase-5', 'ai-engineer/phases/phase-5', 'deep-learning-engineer/phases/phase-3', 'applied-ml-scientist/phases/phase-3']) {
      const t = read(`core/agents/${f}.md`);
      expect(t.indexOf('**Check the outside claims first.**'), f).toBeGreaterThan(-1);
      expect(t.indexOf('**Check the outside claims first.**'), f).toBeLessThan(t.indexOf('{{protocol spec_review}}'));
    }
  });

  it('the Academic keeps people, not general source checking', () => {
    for (const f of ['modes/report.md', 'modes/critical_review.md']) expect(read(`core/agents/academic/${f}`), f).toMatch(/\*\*Boundary\.\*\*[\s\S]*?`shards:researcher`/);
  });

  it('a long draft is audited until every sourced statement has a result', () => {
    expect(flat(read('core/agents/researcher/modes/write.md'))).toMatch(/lists any it left out, send those.*until every sourced statement has a result.*title and link/);
  });
});

describe.each(['claude', 'codex'])('evidence consults in the %s build', (target) => {
  let out;
  beforeAll(() => {
    out = fs.mkdtempSync(path.join(os.tmpdir(), 'shards-split-'));
    expect(compile({ target, outDir: out, bundleDeps: false }).errors).toEqual([]);
  }, 120000);
  afterAll(() => { fs.rmSync(out, { recursive: true, force: true }); });
  it.runIf(target === 'claude')('only the general Researcher can start helpers', () => {
    const tools = (n) => /^tools: (.*)$/m.exec(fs.readFileSync(path.join(out, `agents/${n}.md`), 'utf8'))[1].split(', ');
    expect(tools('researcher')).toEqual(['Read', 'Glob', 'Grep', 'WebSearch', 'WebFetch', 'Task']);
    for (const n of ['researcher-find', 'researcher-check']) expect(tools(n)).toEqual(['Read', 'Glob', 'Grep', 'WebSearch', 'WebFetch']);
    expect(fs.existsSync(path.join(out, 'content/agents/researcher/modes/split.md'))).toBe(true);
  });
  it('says evidence for find and check, a verdict for the Statistician', () => {
    const t = fs.readFileSync(path.join(out, 'content/protocols/source_evidence.md'), 'utf8');
    expect(t).toMatch(/entry `find`[^\n]*evidence, not a verdict/);
    expect(t).toMatch(/entry `check`[^\n]*evidence, not a verdict/);
    expect(t).not.toContain('It answers with a verdict');
    expect(fs.readFileSync(path.join(out, 'content/protocols/stats_review_routing.md'), 'utf8')).toContain('It answers with a verdict');
  });
});
