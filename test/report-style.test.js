import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(__dirname, '..');
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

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
    for (const label of ['**verified**', '**estimate**', '**illustrative**']) expect(s).toContain(label);
    expect(s).toMatch(/Every number/);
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

  it('the HTML template defines and uses the required classes', () => {
    const html = read(HTML);
    const css = html.match(/<style>([\s\S]*?)<\/style>/)[1];
    for (const sel of ['.box', '.box.key', '.ex', '.tag', '.tag.inv', '.flow', 'section.pb', '.toc']) {
      expect(css).toContain(sel);
    }
    const body = html.split('</style>')[1];
    for (const cls of ['class="box key"', 'class="ex"', 'class="tag inv"', 'class="flow"', 'class="pb"', 'class="toc"']) {
      expect(body).toContain(cls);
    }
    expect(body).toMatch(/class="box[ "]/);
  });

  it('the HTML template is print-ready for e-ink: page size, screen fallback, no break inside boxes', () => {
    const css = read(HTML).match(/<style>([\s\S]*?)<\/style>/)[1];
    expect(css).toContain('6.6in 8.8in');
    expect(css).toContain('@media screen');
    expect(css).toContain('break-inside: avoid');
  });

  it('the HTML template is black and white only', () => {
    const css = read(HTML)
      .match(/<style>([\s\S]*?)<\/style>/)[1]
      .replace(/\/\*[\s\S]*?\*\//g, '');
    const allowed = ['#000', '#fff', '#000000', '#ffffff'];
    const hexes = (css.match(/#[0-9a-fA-F]{3,8}\b/g) || []).map((h) => h.toLowerCase());
    for (const h of hexes) expect(allowed).toContain(h);
    expect(css).not.toMatch(/\b(rgba?|hsla?)\(/i);
    expect(css).not.toMatch(/\bgr[ae]y\b/i);
    expect(css).not.toMatch(/opacity/i);
    expect(css).not.toMatch(/shadow/i);
    const re = /(?:^|[;{\s])(?:color|background(?:-color)?)\s*:\s*([^;}]+)/g;
    let m;
    while ((m = re.exec(css)) !== null) {
      expect(m[1].trim()).toMatch(/^(#000|#fff|#000000|#ffffff|black|white)$/i);
    }
    const borders = /(?:^|[;{\s])((?:border|outline)(?!-collapse|-spacing)[a-z-]*)\s*:\s*([^;}]+)/g;
    let seen = 0;
    while ((m = borders.exec(css)) !== null) {
      seen++;
      expect(m[2].trim()).toMatch(/^(none|0|[\d.]+px (solid|dashed|dotted) (#000|black))$/i);
    }
    expect(seen).toBeGreaterThan(0);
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

  it.each(['core/agents/data-scientist/phases/phase-7.md', 'core/agents/data-analyst/phases/phase-4.md'])(
    '%s self-checks the stakeholder document, since Syn reviewed only the specs',
    (rel) => {
      expect(read(rel)).toMatch(/report_style\}\}\.[^\n]*\n?[^\n]*QA checklist/);
    },
  );

  it.each(WIRED)('%s links the stakeholder style', (rel) => {
    expect(read(rel)).toContain('{{protocol report_style}}');
  });

  it('the markdown report template points at the stakeholder style', () => {
    expect(read('core/templates/report-template.md')).toContain('report_style');
  });

  it('communication rules stay concise', () => {
    expect(read('core/protocols/communication.md').split('\n').length).toBeLessThan(40);
  });
});
