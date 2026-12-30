import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createRequire } from 'node:module';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const require = createRequire(import.meta.url);
const { compile } = require('../build/compile.js');

// Everything an agent reads: persona and phase text (.md) and the Codex subagents (.toml).
const walk = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
  const full = path.join(dir, e.name);
  if (e.isDirectory()) return e.name === 'node_modules' ? [] : walk(full);
  return /\.(md|toml)$/.test(e.name) ? [full] : [];
});

// A launch line ("Entry lead: read <file> first, ...") starts a fresh subagent, which has nothing in context yet.
const withoutLaunchLines = (text) => text.replace(/"Entry [^"]*"/g, '');

// "read <path>/protocols/x.md" (bare path or Markdown link) with no "unless ..." right after it.
const UNCONDITIONAL = /\bread\s+(?:\[?`)?[^\s`]*protocols\/[a-z_]+\.md`?(?:\]\([^)]*\))?(?!\S*\s+unless\b)/gi;
const OLD_WORDING = /Read the `[a-z_]+` protocol now/g;

const unconditionalReads = (text) => {
  const t = withoutLaunchLines(text);
  return [...(t.match(UNCONDITIONAL) || []), ...(t.match(OLD_WORDING) || [])];
};

describe('unconditional read detection', () => {
  it.each([
    'Read the `validation` protocol now and follow it: content/protocols/validation.md',
    'as the protocol says (read content/protocols/plan_drift.md). (7) Next',
    'Read\n  [`protocols/swarm.md`](../../protocols/swarm.md) for the full protocol',
  ])('flags %j', (text) => expect(unconditionalReads(text)).toHaveLength(1));

  it.each([
    '(read content/protocols/plan_drift.md unless its full text is already in your context)',
    'Read [`protocols/swarm.md`](../../protocols/swarm.md) unless its\n  full text is in context.',
    'Start with "Entry lead: read content/protocols/lead_contract.md first, then go".',
  ])('accepts %j', (text) => expect(unconditionalReads(text)).toEqual([]));
});

describe.each([
  ['claude', '${CLAUDE_PLUGIN_ROOT}/content/protocols/'],
  ['codex', 'content/protocols/'],
  ['skills', 'content/protocols/'],
])('protocol read-once wording (%s)', (target, prefix) => {
  let out;
  let files;

  beforeAll(() => {
    out = fs.mkdtempSync(path.join(os.tmpdir(), 'shards-read-once-'));
    expect(compile({ target, outDir: out, bundleDeps: false }).errors).toEqual([]);
    // core/ and build/ inside a plugin are the unrendered sources.
    files = fs.readdirSync(out, { withFileTypes: true })
      .filter((e) => e.isDirectory() && !['core', 'build', 'node_modules'].includes(e.name))
      .flatMap((e) => walk(path.join(out, e.name)))
      .map((f) => ({ name: path.relative(out, f), text: fs.readFileSync(f, 'utf8') }));
  }, 120000);

  afterAll(() => {
    fs.rmSync(out, { recursive: true, force: true });
  });

  it('never orders an unconditional protocol read', () => {
    const offenders = files.flatMap((f) => unconditionalReads(f.text).map((hit) => `${f.name}: ${hit}`));
    expect(offenders).toEqual([]);
  });

  it('points every protocol mention at its own shipped file', () => {
    const re = /Follow the `([a-z_]+)` protocol \(read it now unless its full text is already in your context\): (\S*)/g;
    let total = 0;
    const broken = [];
    for (const f of files) {
      for (const [, name, dest] of f.text.matchAll(re)) {
        total += 1;
        const shipped = fs.existsSync(path.join(out, 'content/protocols', `${name}.md`));
        if (!shipped || !dest.startsWith(`${prefix}${name}.md`)) broken.push(`${f.name}: ${name} -> ${dest}`);
      }
    }
    expect(broken).toEqual([]);
    expect(total).toBeGreaterThan(100);
  });
});
