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
