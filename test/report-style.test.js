import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(__dirname, '..');
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

const styleOf = (html) => html.match(/<style>([\s\S]*?)<\/style>/)[1].replace(/\/\*[\s\S]*?\*\//g, '');
// The print rules: the style block without @media screen, whose rules apply only on screen.
const printCss = (css) => css.replace(/@media screen\s*\{(?:[^{}]*\{[^{}]*\})*[^{}]*\}/g, '');
// Declarations of every rule whose selector list names `sel` exactly, joined.
const decls = (css, sel) =>
  [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)]
    .filter((r) => r[1].split(',').map((x) => x.trim()).includes(sel))
    .map((r) => r[2])
    .join(';');

const PROTOCOL = 'core/protocols/report_style.md';
const HTML = 'core/templates/stakeholder-report.html';
const MD = 'core/templates/stakeholder-report.md';

const WIRED = [
  'core/protocols/communication.md',
  'core/agents/data-scientist/phases/phase-7.md',
  'core/agents/data-analyst/phases/phase-4.md',
  'core/agents/syn/modes/final_review.md',
  'core/agents/data-scientist/modes/explain.md',
  'core/agents/data-analyst/modes/explain.md',
  'core/agents/researcher/modes/write.md',
  'core/agents/academic/modes/report.md',
  'core/agents/ml-engineer/phases/phase-7.md',
];

describe('stakeholder report style', () => {
  it('the protocol asks kind and output first and names every format', () => {
    const s = read(PROTOCOL);
    expect(s).toMatch(/^name: stakeholder-report-style$/m);
    expect(s).toContain('## 1. Ask first: kind and output');
    for (const fmt of ['PDF', 'HTML', 'Markdown']) expect(s).toContain(fmt);
    expect(s).toMatch(/report.*spec/i);
  });

  it('the protocol requires evidence labels on every number', () => {
    const s = read(PROTOCOL);
    expect(s).toContain('## 4. Evidence labels (required)');
    for (const label of ['**verified**', '**reported**', '**estimate**', '**illustrative**']) expect(s).toContain(label);
    expect(s).toMatch(/Every number we claim/);
    expect(s).toMatch(/not evidence and takes none of the four labels/);
  });

  it('the protocol has a jargon-versus-plain before/after example', () => {
    const s = read(PROTOCOL);
    expect(s).toContain('### Before and after');
    expect(s).toContain('**Jargon:**');
    expect(s).toContain('**Plain:**');
  });

  it('the protocol cross-references sections, never pages, and gives the render command and QA checklist', () => {
    const s = read(PROTOCOL);
    expect(s).toMatch(/section numbers, never page numbers/i);
    expect(s).toContain('--print-to-pdf');
    expect(s).toContain('### QA checklist');
  });

  it('the protocol says where the document goes and never overwrites the working draft', () => {
    const s = read(PROTOCOL);
    expect(s).toContain('**Where it goes.**');
    expect(s).toContain('shards/<project_name>/');
    expect(s).toMatch(/Never overwrite a working draft/);
    expect(s).toMatch(/cd <output directory>/);
  });

  it('the HTML template defines and uses the required classes', () => {
    const html = read(HTML);
    const css = printCss(styleOf(html));
    expect(decls(css, '.box')).toMatch(/border:\s*1px solid #000/);
    expect(decls(css, '.box.key')).toMatch(/border-left:\s*5px solid #000/);
    expect(decls(css, '.ex')).toMatch(/border:\s*1px dashed #000/);
    expect(decls(css, '.tag')).toMatch(/border:\s*1px solid #000/);
    expect(decls(css, '.tag.inv')).toMatch(/background:\s*#000/);
    for (const sel of ['.flow', 'ol.toc']) expect(decls(css, sel)).not.toBe('');
    expect(decls(css, 'section.pb')).toMatch(/break-before:\s*page/);
    expect(decls(css, 'td.num')).toMatch(/text-align:\s*right/);
    expect(decls(css, 'a')).toMatch(/(?:^|;)\s*color:\s*#000/);
    const body = html.split('</style>')[1];
    for (const cls of ['class="box key"', 'class="ex"', 'class="tag inv"', 'class="flow"', 'class="pb"', 'class="toc"']) {
      expect(body).toContain(cls);
    }
    expect(body).toMatch(/class="box"/);
    expect(body).toMatch(/class="tag"/);
  });

  it('the HTML template is print-ready for e-ink: page size, screen fallback, no break inside boxes', () => {
    const css = printCss(styleOf(read(HTML)));
    expect(css).toMatch(/@page\s*\{\s*size:\s*6\.6in 8\.8in/);
    expect(styleOf(read(HTML))).toContain('@media screen');
    for (const sel of ['.box', '.ex', '.flow', 'tr']) expect(decls(css, sel)).toMatch(/break-inside:\s*avoid/);
  });

  it('the inverted verified tag keeps its black fill in print', () => {
    const inv = decls(printCss(styleOf(read(HTML))), '.tag.inv');
    expect(inv).toMatch(/(?:^|[;\s])print-color-adjust:\s*exact/);
    expect(inv).toMatch(/-webkit-print-color-adjust:\s*exact/);
  });

  it('the HTML contents list links to every numbered section and appendix', () => {
    const body = read(HTML).split('</style>')[1];
    const toc = body.match(/<ol class="toc">([\s\S]*?)<\/ol>/)[1];
    const targets = [...toc.matchAll(/<a href="#([^"]+)">/g)].map((x) => x[1]);
    expect(targets).toEqual(['s1', 's2', 's3', 's4', 's5', 's6', 's7', 's8', 's9', 'appendix-a', 'appendix-b']);
    for (const id of targets) expect(body).toMatch(new RegExp(`<section[^>]*id="${id}"`));
  });

  it('numeric columns are right-aligned in both templates', () => {
    const html = read(HTML);
    for (const col of ['Value', 'Size']) expect(html).toContain(`<th class="num">${col}</th>`);
    for (const ph of ['VALUE', 'S1_SIZE', 'B1_SIZE']) expect(html).toContain(`<td class="num">{{${ph}}}</td>`);
    const md = read(MD);
    expect(md).toContain('| ID | What | Why | Size | Depends on | Shard | Done when |\n|---|---|---|---:|---|---|---|');
    expect(md).toContain('| Measure | Value | Label | Source |\n|---|---:|---|---|');
  });

  it('the task table carries what epic planning needs: dependencies, shard and a checkable result', () => {
    expect(read(HTML)).toContain('<th>Depends on</th><th>Shard</th><th>Done when</th>');
    const s = read(PROTOCOL);
    expect(s).toContain('**From spec to epic.**');
    expect(s).toMatch(/task IDs it depends on/);
  });

  it('the HTML template is black and white only', () => {
    const html = read(HTML);
    expect(html.match(/<style\b/g)).toHaveLength(1);
    const css = styleOf(html);
    const allowed = ['#000', '#fff', '#000000', '#ffffff'];
    const hexes = (css.match(/#[0-9a-fA-F]{3,8}\b/g) || []).map((h) => h.toLowerCase());
    for (const h of hexes) expect(allowed).toContain(h);
    expect(css).not.toMatch(/\b(rgba?|hsla?|hwb|lab|lch|oklab|oklch|color-mix|color)\(/i);
    expect(css).not.toMatch(/gradient\(/i);
    expect(css).not.toMatch(/\bgr[ae]y\b/i);
    expect(css).not.toMatch(/opacity|shadow|filter/i);
    expect(css).not.toMatch(/(?:^|[;{\s])(?:fill|stroke)\s*:/);
    const re = /(?:^|[;{\s])((?:[a-z-]*-)?color|background(?:-color|-image)?)\s*:\s*([^;}]+)/g;
    let m;
    let colours = 0;
    while ((m = re.exec(css)) !== null) {
      colours++;
      expect(m[2].trim()).toMatch(/^(#000|#fff|#000000|#ffffff|black|white|none|transparent|inherit|currentcolor)$/i);
    }
    expect(colours).toBeGreaterThan(0);
    const borders = /(?:^|[;{\s])((?:border|outline)(?!-collapse|-spacing)[a-z-]*)\s*:\s*([^;}]+)/g;
    let seen = 0;
    while ((m = borders.exec(css)) !== null) {
      seen++;
      expect(m[2].trim()).toMatch(/^(none|0|[\d.]+px (solid|dashed|dotted) (#000|black))$/i);
    }
    expect(seen).toBeGreaterThan(0);
    const body = html.split('</style>')[1];
    expect(body).not.toMatch(/\sstyle=|\sbgcolor=|\scolor=|<font\b|\sfill=|\sstroke=/i);
  });

  it('the HTML template forces page breaks only before major sections', () => {
    const body = read(HTML).split('</style>')[1];
    const breaks = [...body.matchAll(/<section class="pb" id="([^"]+)"/g)].map((x) => x[1]);
    expect(breaks).toEqual(['contents', 's1', 'appendix-a']);
  });

  it('the HTML and Markdown templates share one placeholder vocabulary', () => {
    const tokens = (rel) => new Set(read(rel).match(/\{\{[A-Z0-9_]+\}\}/g));
    const html = tokens(HTML);
    const md = tokens(MD);
    html.delete('{{PAGE}}');
    expect([...html].sort()).toEqual([...md].sort());
  });

  it('the Markdown template mirrors the structure with blockquote boxes and bold labels', () => {
    const md = read(MD);
    expect(md.startsWith('---')).toBe(false);
    expect(md).toContain('> **Key point**');
    expect(md).toContain('> **Example**');
    expect(md).toContain('**verified**');
    for (let n = 1; n <= 9; n++) expect(md).toMatch(new RegExp('^## ' + n + '\\. ', 'm'));
    expect(md).toContain('## Appendix A.');
    expect(md).toContain('## Appendix B.');
    for (const ph of md.match(/\{\{[^}]*\}\}/g) || []) expect(ph).toMatch(/^\{\{[A-Z0-9_]+\}\}$/);
  });

  it.each(['core/agents/data-scientist/phases/phase-7.md', 'core/agents/data-analyst/phases/phase-4.md', 'core/agents/ml-engineer/phases/phase-7.md'])(
    '%s self-checks the stakeholder document, since Syn reviewed only the specs',
    (rel) => {
      expect(read(rel)).toMatch(/report_style\}\}\.[\s\S]{0,300}?QA checklist/);
    },
  );

  it('Researcher write mode names the project and revision on its gates, so a second report in a session gets its own', () => {
    const t = read('core/agents/researcher/modes/write.md');
    expect(t).toContain('Pass `project: "<project_name>"` and `revision: "<project_name>"` on both gates');
  });
  it.each([['report', '<report_name>'], ['critical_review', '<report-slug>']])('Academic %s mode names a revision on both gates', (mode, rev) => {
    const t = read(`core/agents/academic/modes/${mode}.md`);
    expect(t).toContain(`Pass \`revision: "${rev}"\` on both gates`);
    expect(t.indexOf('Pass the current `revision`')).toBeGreaterThan(t.indexOf('kind=phase'));
    expect(t.indexOf('Pass the current `revision`')).toBeLessThan(t.indexOf('{{gate kind=final'));
  });
  it('a critical review is named after the folder and filename, since every research report has the same filename', () => {
    expect(read('core/agents/academic/modes/critical_review.md')).toContain('academic-critical-review-of-onboarding-study-report.md');
  });
  it.each(['core/agents/researcher/modes/write.md', 'core/agents/academic/modes/report.md'])(
    '%s always uses the shared style and template, and runs the QA checklist before delivery',
    (rel) => {
      const t = read(rel).replace(/\s+/g, ' ');
      expect(t).toMatch(/do not make up another layout/);
      expect(t).toMatch(/Run the QA checklist of the report style/);
      expect(t.indexOf('QA checklist')).toBeGreaterThan(t.indexOf('{{protocol report_style}}'));
      expect(t.indexOf('QA checklist')).toBeLessThan(t.indexOf('{{gate kind=final'));
    },
  );

  it.each(WIRED)('%s links the stakeholder style', (rel) => {
    expect(read(rel)).toContain('{{protocol report_style}}');
  });

  it('the markdown report template points at the stakeholder style', () => {
    expect(read('core/templates/report-template.md')).toContain('report_style');
  });
});
