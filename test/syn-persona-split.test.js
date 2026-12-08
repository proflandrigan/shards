import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createRequire } from 'node:module';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const require = createRequire(import.meta.url);
const { compile } = require('../build/compile.js');

describe('Syn persona split', () => {
  let out;
  const read = (rel) => fs.readFileSync(path.join(out, 'content/agents/syn', rel), 'utf8');

  beforeAll(() => {
    out = fs.mkdtempSync(path.join(os.tmpdir(), 'shards-syn-split-'));
    expect(compile({ target: 'claude', outDir: out, bundleDeps: false }).errors).toEqual([]);
  });

  afterAll(() => {
    fs.rmSync(out, { recursive: true, force: true });
  });

  it('keeps the built AGENT.md at or under 12 KB', () => {
    expect(Buffer.byteLength(read('AGENT.md'))).toBeLessThanOrEqual(12 * 1024);
  });

  it('ships routing.md, delegation.md and modes/status.md', () => {
    for (const rel of ['routing.md', 'delegation.md', 'modes/status.md']) {
      expect(fs.existsSync(path.join(out, 'content/agents/syn', rel))).toBe(true);
    }
  });

  it('points AGENT.md at routing.md and delegation.md', () => {
    const agent = read('AGENT.md');
    expect(agent).toContain('routing.md');
    expect(agent).toContain('delegation.md');
    expect(agent).not.toContain('### Routing Reference');
    expect(agent).not.toContain('# Routing plain-language requests');
    expect(agent).not.toContain('# Status Check Mode');
  });

  it('routing.md holds Phase 0 and the syn-phase-0 gate, then points to delegation.md', () => {
    const routing = read('routing.md');
    expect(routing).toContain('# Phase 0 — Intent Discovery');
    expect(routing).toContain('### Routing Reference');
    expect(routing).toContain('# Project Initialization');
    expect(routing).toContain('syn-phase-0');
    expect(routing).toContain('delegation.md');
  });

  it('delegation.md holds the handoff and plain-language routing', () => {
    const delegation = read('delegation.md');
    expect(delegation).toContain('# Delegation — Switch to the Specialist');
    expect(delegation).toContain('# Routing plain-language requests');
  });

  it('the modes table links every Syn mode file', () => {
    const modesDir = path.join(process.cwd(), 'core/agents/syn/modes');
    const agent = fs.readFileSync(path.join(process.cwd(), 'core/agents/syn/AGENT.md'), 'utf8');
    const files = fs.readdirSync(modesDir).filter((f) => f.endsWith('.md') && f !== 'design_review.md');
    for (const file of files) {
      expect(agent).toContain(`modes/${file}`);
    }
  });
});
