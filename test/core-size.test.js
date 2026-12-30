import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { createRequire } from 'module';
import os from 'os';
import path from 'path';
import fs from 'fs';
const require = createRequire(import.meta.url);
const { measure, compare, main } = require('../scripts/core-size.js');

describe('core size check', () => {
  let d, core, baselinePath;
  const write = (rel, text) => {
    const f = path.join(core, rel);
    fs.mkdirSync(path.dirname(f), { recursive: true });
    fs.writeFileSync(f, text);
  };
  const cli = (...extra) => main(['--core', core, '--baseline', baselinePath, ...extra]);
  const check = (base) => compare(base, measure(core));

  beforeEach(() => {
    d = fs.mkdtempSync(path.join(os.tmpdir(), 'core-size-'));
    core = path.join(d, 'core');
    baselinePath = path.join(d, 'baseline.json');
    write('agents/big.md', 'a'.repeat(20000));
    write('agents/small.md', 'b'.repeat(1000));
    write('other.md', 'c'.repeat(100000));
    vi.spyOn(console, 'log').mockImplementation(() => {});
    vi.spyOn(console, 'error').mockImplementation(() => {});
  });
  afterEach(() => {
    vi.restoreAllMocks();
    fs.rmSync(d, { recursive: true, force: true });
  });

  it('lists only large prompts, skipping INVENTORY.md and dotfiles', () => {
    write('INVENTORY.md', 'i'.repeat(20000));
    write('.DS_Store', 'junk');
    const m = measure(core);
    expect(Object.keys(m.files)).toEqual(['agents/big.md', 'other.md']);
    expect(m.total).toBe(141000);
  });
  it('passes when unchanged', () => {
    expect(check(measure(core))).toEqual({ ok: true, problems: [], shrunk: false });
  });
  it('passes growth within slack', () => {
    const base = measure(core);
    write('agents/big.md', 'a'.repeat(20300));
    expect(check(base).ok).toBe(true);
  });
  it('fails when the total grows past slack', () => {
    const base = measure(core);
    write('agents/new.md', 'n'.repeat(2000));
    expect(check(base).problems.map((p) => p.metric)).toEqual(['total']);
  });
  it('fails when a large file grows past slack', () => {
    const base = measure(core);
    write('agents/big.md', 'a'.repeat(20500));
    expect(check(base).problems.map((p) => p.metric)).toEqual(['agents/big.md']);
  });
  it('fails on a new file over the large threshold', () => {
    write('other.md', 'c'.repeat(10000000));
    const base = measure(core);
    write('agents/new.md', 'n'.repeat(16385));
    expect(check(base).problems.map((p) => p.metric)).toEqual(['agents/new.md']);
  });
  it('exits 1 when core/ grows past slack', () => {
    expect(cli('--update')).toBe(0);
    write('agents/big.md', 'a'.repeat(30000));
    expect(cli()).toBe(1);
  });
  it('passes when shrinking, including a file leaving the large list', () => {
    const base = measure(core);
    write('agents/big.md', 'a');
    expect(check(base)).toEqual({ ok: true, problems: [], shrunk: true });
  });
  it('measures CRLF and LF the same', () => {
    write('agents/small.md', 'x\ny\n');
    const lf = measure(core);
    write('agents/small.md', 'x\r\ny\r\n');
    expect(measure(core)).toEqual(lf);
  });
  it('--update refuses growth without --allow-growth, even within slack', () => {
    expect(cli('--update')).toBe(0);
    const before = fs.readFileSync(baselinePath, 'utf8');
    expect(before.endsWith('}\n')).toBe(true);
    write('agents/small.md', 'b'.repeat(1001));
    expect(cli()).toBe(0);
    expect(cli('--update')).toBe(1);
    expect(fs.readFileSync(baselinePath, 'utf8')).toBe(before);
    expect(cli('--update', '--allow-growth')).toBe(0);
    expect(JSON.parse(fs.readFileSync(baselinePath, 'utf8')).total).toBe(measure(core).total);
  });
  it('fails on an invalid baseline without overwriting it', () => {
    fs.writeFileSync(baselinePath, '{nope');
    expect(cli()).toBe(1);
    expect(cli('--update', '--allow-growth')).toBe(1);
    expect(fs.readFileSync(baselinePath, 'utf8')).toBe('{nope');
  });
  it('fails on a missing baseline without --update', () => {
    expect(cli()).toBe(1);
    expect(fs.existsSync(baselinePath)).toBe(false);
  });
  it('rejects an unknown option', () => {
    expect(cli('--bogus')).toBe(1);
  });
  it("passes on the repo's own core/ against the committed baseline", () => {
    expect(main([])).toBe(0);
  });
});
