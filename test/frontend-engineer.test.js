import { describe, it, expect } from 'vitest';
import { createRequire } from 'module';
import fs from 'fs';
import path from 'path';

const require = createRequire(import.meta.url);
const { compile } = require('../build/compile.js');
const { tmpDir } = require('./build-fixture.js');

const read = (...p) => fs.readFileSync(path.join(...p), 'utf8');

function build(target) {
  const out = tmpDir();
  const r = compile({ bundleDeps: false, target, outDir: out });
  expect(r.errors).toEqual([]);
  return out;
}

function expectSubagentRules(text) {
  expect(text).toMatch(/cruft/i);
  expect(text).toMatch(/duplication/i);
  expect(text).toMatch(/overly complex code/i);
  expect(text).toMatch(/unnecessary wrappers/i);
  expect(text).toMatch(/subagent spawned to review code[\s\S]*apply\s+`?modes\/review_checklist\.md`?\s+in full/i);
}

describe('frontend-engineer cleanliness and checklist propagation', () => {
  const claudeOut = build('claude');
  const codexOut = build('codex');

  it('compiles claude and codex targets cleanly', () => {
    expect(fs.existsSync(path.join(claudeOut, 'content/agents/frontend-engineer/AGENT.md'))).toBe(true);
    expect(fs.existsSync(path.join(codexOut, 'content/agents/frontend-engineer/AGENT.md'))).toBe(true);
  });

  it('covers simplicity, duplication, and cruft in modes/review_checklist.md', () => {
    for (const out of [claudeOut, codexOut]) {
      const checklist = read(out, 'content/agents/frontend-engineer/modes/review_checklist.md');
      expect(checklist).toContain('## Simplicity, Duplication and Cruft');
      expect(checklist).toMatch(/cruft/i);
      expect(checklist).toMatch(/duplication/i);
      expect(checklist).toMatch(/overly complex code/i);
      expect(checklist).toMatch(/unnecessary wrappers/i);
      expect(checklist).toContain('## Accessibility');
      expect(checklist).toContain('## UX Workflow');
      expect(checklist).toContain('## Styling and Design System');
    }
  });

  it('propagates cleanliness and checklist rules to all emitted subagent prompts', () => {
    const claudeFiles = [
      'agents/frontend-engineer.md',
      'agents/frontend-engineer-review.md',
      'agents/frontend-engineer-service.md',
      'agents/frontend-engineer-worker.md',
    ];
    for (const rel of claudeFiles) {
      expectSubagentRules(read(claudeOut, rel));
    }
    // The verifier carries the verifier contract, not the code-review rules.
    expect(read(claudeOut, 'agents/frontend-engineer-verify.md')).toContain('# Verifier Contract');

    const codexFiles = fs
      .readdirSync(path.join(codexOut, '.codex/agents'))
      .filter((f) => f.startsWith('frontend-engineer') && f.endsWith('.toml') && f !== 'frontend-engineer-verify.toml')
      .sort();
    expect(codexFiles).toEqual([
      'frontend-engineer-review.toml',
      'frontend-engineer-service.toml',
      'frontend-engineer-worker.toml',
      'frontend-engineer.toml',
    ]);
    for (const file of codexFiles) {
      expectSubagentRules(read(codexOut, '.codex/agents', file));
    }
  });

  it('includes the review format and checklist propagation in AGENT.md', () => {
    for (const out of [claudeOut, codexOut]) {
      const agent = read(out, 'content/agents/frontend-engineer/AGENT.md');
      expect(agent).toContain('#### Simplicity, Duplication & Cruft');
      expect(agent).toContain('#### Accessibility');
      expect(agent).toContain('#### UX Workflow');
      expect(agent).toContain('Propagate the full checklist to spawned review subagents');
      expect(agent).toMatch(/spawn review subagents[\s\S]*modes\/review_checklist\.md[\s\S]*in full/i);
    }
  });

  it('ships Clean and Polish modes with their gates', () => {
    const clean = read(claudeOut, 'content/agents/frontend-engineer/modes/clean.md');
    const polish = read(claudeOut, 'content/agents/frontend-engineer/modes/polish.md');
    expect(clean).toMatch(/no behaviour or visual change/i);
    expect(polish).toMatch(/Only approved proposals are applied/);
    expect(polish).toMatch(/DEVIATION/);
  });

  it('keeps the Python, notebook and dashboard hand-offs', () => {
    const agent = read(claudeOut, 'content/agents/frontend-engineer/AGENT.md');
    expect(agent).toMatch(/Backend Engineer/);
    expect(agent).toMatch(/BI Engineer/);
    expect(agent).toMatch(/Streamlit/);
    expect(agent).toMatch(/notebook/i);
  });

  it('owns JavaScript and TypeScript server code instead of sending it to the Python-only Backend Engineer', () => {
    const agent = read(claudeOut, 'content/agents/frontend-engineer/AGENT.md');
    expect(agent).toMatch(/Python API servers go to the Backend/);
    expect(agent).toMatch(/Next\.js API routes/);
    expect(agent).toMatch(/were not reviewed/);
    const checklist = read(claudeOut, 'content/agents/frontend-engineer/modes/review_checklist.md');
    expect(checklist).toMatch(/Python server code goes to the Backend Engineer/);
    expect(checklist).not.toMatch(/^- Server code goes to the Backend Engineer/m);
  });
});
