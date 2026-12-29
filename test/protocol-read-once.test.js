import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createRequire } from 'node:module';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const require = createRequire(import.meta.url);
const { compile } = require('../build/compile.js');

const walk = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
  const full = path.join(dir, e.name);
  if (e.isDirectory()) return walk(full);
  return e.name.endsWith('.md') ? [full] : [];
});

describe.each(['claude', 'codex', 'skills'])('protocol read-once wording (%s)', (target) => {
  let out;
  let files;

  beforeAll(() => {
    out = fs.mkdtempSync(path.join(os.tmpdir(), 'shards-read-once-'));
    expect(compile({ target, outDir: out, bundleDeps: false }).errors).toEqual([]);
    files = walk(path.join(out, 'content'));
  }, 120000);

  afterAll(() => {
    fs.rmSync(out, { recursive: true, force: true });
  });

  it('never orders an unconditional protocol read', () => {
    const offenders = files.filter((f) => /Read the `[a-z_]+` protocol now/.test(fs.readFileSync(f, 'utf8')));
    expect(offenders).toEqual([]);
  });

  it('points every protocol mention at its own shipped file', () => {
    const re = /Follow the `([a-z_]+)` protocol \(read it now unless its full text is already in your context\): (\S*?content\/protocols\/([a-z_]+)\.md)/g;
    let total = 0;
    for (const f of files) {
      for (const match of fs.readFileSync(f, 'utf8').matchAll(re)) {
        total += 1;
        expect(match[1]).toBe(match[3]);
        expect(fs.existsSync(path.join(out, 'content/protocols', `${match[3]}.md`))).toBe(true);
      }
    }
    expect(total).toBeGreaterThan(100);
  });
});
