// PM and Panel Review modes: a short core file that links one file per phase.
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

const MODES = path.resolve(__dirname, '..', 'core/agents/syn/modes');
const read = (rel) => fs.readFileSync(path.join(MODES, rel), 'utf8');
const links = (text) => [...text.matchAll(/\]\(([^)#\s]+)(?:#[^)]*)?\)/g)].map((m) => m[1]).filter((l) => !/^[a-z]+:/.test(l));

describe.each([
  ['pm', 'syn-pm', [0, 1, 2, 6]],
  ['panel_review', 'syn-panel-review', [0, 1, 4, 6]],
])('%s mode split', (mode, prefix, gatePhases) => {
  const core = read(`${mode}.md`);
  const files = fs.readdirSync(path.join(MODES, mode)).filter((f) => f.endsWith('.md')).sort();
  const phaseFiles = files.filter((f) => /^phase-\d+\.md$/.test(f));

  it('links every phase and side file from the core file', () => {
    expect(phaseFiles).toEqual([0, 1, 2, 3, 4, 5, 6].map((n) => `phase-${n}.md`));
    for (const f of files) expect(links(core), f).toContain(`${mode}/${f}`);
  });

  it('has no dead link in the core file', () => {
    expect(links(core).length).toBeGreaterThan(0);
    for (const l of links(core)) expect(fs.existsSync(path.join(MODES, l)), l).toBe(true);
  });

  it('links each phase file to the next one', () => {
    for (let n = 0; n < phaseFiles.length - 1; n++) {
      expect(links(read(`${mode}/phase-${n}.md`)), `phase-${n}.md`).toContain(`phase-${n + 1}.md`);
    }
  });

  it('raises each gate in its own phase file and nowhere else', () => {
    const found = [`${mode}.md`, ...files.map((f) => `${mode}/${f}`)].flatMap((rel) =>
      (read(rel).match(/\{\{gate [^}]*\}\}/g) || []).map((g) => [rel, /\bid=([^\s}]+)/.exec(g)?.[1]]),
    );
    expect(found.sort()).toEqual(gatePhases.map((n) => [`${mode}/phase-${n}.md`, `${prefix}-phase-${n}`]));
  });

  it('keeps the core file under 8 KB', () => {
    expect(Buffer.byteLength(core)).toBeLessThan(8 * 1024);
  });
});

describe('PM Phase 0 coverage table', () => {
  const rows = [...read('pm/phase-0.md').matchAll(/^\| (\d+) \| ([^|]+?) \|/gm)].map(([, n, item]) => ({ n: Number(n), item }));

  it('has 11 numbered rows', () => {
    expect(rows.map((r) => r.n)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]);
  });

  it('marks exactly the core set', () => {
    expect(rows.filter((r) => r.item.endsWith('(Core)')).map((r) => r.item.replace(' (Core)', ''))).toEqual(
      ['Intent', 'Success criteria', 'Non-goals', 'Data landscape', 'Project name'],
    );
  });
});

describe('rules that must survive loading one file at a time', () => {
  it.each(['pm.md', 'panel_review.md'])('%s says to read another phase file when a step needs it', (f) => {
    expect(read(f).replace(/\s+/g, ' ')).toContain("from another phase's file that is not in your context, read that part first");
  });

  it('steps that reuse another phase link its file', () => {
    expect(links(read('pm/phase-5.md'))).toContain('phase-4.md');
    expect(links(read('pm/phase-2.md'))).toContain('phase-1.md');
    expect(links(read('panel_review/phase-3.md'))).toContain('phase-2.md');
  });

  it('rules that take effect in a later phase are stated where they apply', () => {
    const flat = (f) => read(f).replace(/\s+/g, ' ');
    expect(flat('pm.md')).toMatch(/Never close the project while one is open: get an answer, or the user's yes to drop the question and the assumption to go on with instead\. Record either in §11; both release the work the question held/);
    expect(flat('pm/phase-2.md')).toContain('must differ from the parent project name and from the reserved names');
    for (const f of ['phase-2.md', 'phase-3.md']) expect(flat(`panel_review/${f}`)).toContain('Step 1b of [phase-1.md](phase-1.md)');
    expect(flat('pm/phase-3.md')).toContain('every §11 row that affects this workstream with its answer or replacing assumption');
    expect(flat('pm/phase-4.md')).toContain('Record the answer, or the assumption that replaces a dropped question, in §11 and in the `project-specs.md`');
    expect(flat('panel_review/phase-4.md')).toContain('Record the fix-stage code execution answer in the Phase 4 section of `panel-report.md`');
    expect(flat('panel_review/phase-5.md')).toContain('the fix-stage code execution line from the Phase 4 section of `panel-report.md`');
    expect(flat('panel_review/phase-5.md')).toContain('Verbatim reviewer text comes from `<output_dir>/findings/`');
    expect(flat('pm/phase-5.md')).toContain('every point a small workstream (no lead) noted in its `project-specs.md`');
    expect(flat('panel_review/phase-4.md')).toContain('the target is outside the project root, read [phase-6.md](phase-6.md) instead');
    expect(flat('panel_review/phase-3.md')).toContain('check the Statistician only against the scripts under "Claims and statistical files"');
  });

  it('the panel report keeps the claims that Phase 2 puts in the Statistician brief', () => {
    const heading = /### Claims and statistical files\n+(?:<each claim verbatim|\{\{CLAIMS_AND_STATISTICAL_FILES\}\})/;
    expect(read('panel_review/phase-1.md')).toMatch(heading);
    expect(fs.readFileSync(path.resolve(MODES, '../../../templates/panel-report.md'), 'utf8')).toMatch(heading);
    expect(read('panel_review/phase-2.md').replace(/\s+/g, ' ')).toContain('"Claims and statistical files" in `panel-report.md`: copy them from there into the brief');
  });

  it('agreed Phase 0 assumptions reach the design as user decisions, under one marker', () => {
    expect(read('pm/phase-0.md').replace(/\s+/g, ' ')).toContain('an assumed row is a decision the user made: write it in `design.md` as `Agreed <date>, assumed in Phase 0');
    expect(read('pm/phase-2.md')).toContain('assumed in Phase 0');
  });

  it('an unexplained check result stops the gate, and a lead records skipped checks', () => {
    const core = path.resolve(MODES, '../../..');
    expect(fs.readFileSync(path.join(core, 'protocols/validation.md'), 'utf8')).toContain('Stop and escalate it instead of proceeding');
    const validation = fs.readFileSync(path.join(core, 'protocols/validation.md'), 'utf8');
    expect(validation).toMatch(/run is still going:\*\* `ar_defer` it and continue\. Once the run has ended, present it at the Phase 3 gate/);
    expect(validation).toMatch(/cannot explain is never `✓`\. Record `✗`/);
    expect(validation).toMatch(/You talk to the user:\*\* ask before you request the gate/);
    expect(validation).toMatch(/workstream lead:\*\* always name it in your report, also when you deferred it, and return `BLOCKED`/);
    const lead = fs.readFileSync(path.join(core, 'modes/lead.md'), 'utf8').replace(/\s+/g, ' ');
    expect(lead).toContain('A check your track or mode skips also gets an `n/a` row');
    expect(lead).toContain('A result you cannot explain is never `✓`');
  });
});
