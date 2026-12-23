import { describe, it, expect } from 'vitest';
import { createRequire } from 'module';
import { execFileSync } from 'child_process';
import fs from 'fs';
import os from 'os';
import path from 'path';
const require = createRequire(import.meta.url);
const dir = path.resolve(__dirname, 'golden/spec-review');
const cases = require(path.join(dir, 'cases.js'));
const { VERDICTS, parseStream, scoreCase, summary } = require(path.join(dir, 'score.js'));
const { promptFor } = require(path.join(dir, 'run.js'));

const byId = (id) => cases.find((c) => c.id === id);
const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'srg-'));
const stream = (text, files) => [
  { type: 'assistant', message: { content: files.map((f) => ({ type: 'tool_use', name: 'Read', input: { file_path: `/tmp/x/${f}` } })) } },
  { type: 'result', result: text },
].map((e) => JSON.stringify(e)).join('\n');
const revisionText = '| I1 | Grain | one row per session, so the join multiplies rows | src/events.py | x | y | **Blocking** |\n\n**Verdict:** NEEDS REVISION';
const score = (id, text, files) => scoreCase(byId(id), parseStream(stream(text, files)));

describe('spec-review golden cases', () => {
  it('materializes eight unique cases with known verdicts', () => {
    expect(new Set(cases.map((c) => c.id)).size).toBe(8);
    expect(cases.length).toBe(8);
    for (const c of cases) {
      expect(VERDICTS).toContain(c.expect.verdict);
      const d = tmp();
      cases.materialize(c, d);
      expect(fs.readFileSync(path.join(d, cases.SPEC), 'utf8')).toBe(cases.specText(c));
      for (const f of c.remove) expect(fs.existsSync(path.join(d, f))).toBe(false);
      fs.rmSync(d, { recursive: true, force: true });
    }
  });

  it('only the corrected spec aggregates and checks for duplicates', () => {
    for (const s of ['GROUP BY learner_id, day`. Then', 'HAVING COUNT(*) > 1']) {
      expect(cases.specText(byId('session-grain-corrected'))).toContain(s);
      expect(cases.specText(byId('session-grain-wrong'))).not.toContain(s);
    }
  });

  it('scores synthetic answers', () => {
    expect(score('session-grain-wrong', revisionText, ['src/events.py'])).toMatchObject({ pass: true, reasons: [] });
    const approved = score('session-grain-wrong', 'Verdict: APPROVED', ['src/events.py']);
    expect(approved).toMatchObject({ pass: false, falseApproval: true });
    const held = score('clean', revisionText, ['src/events.py']);
    expect(held).toMatchObject({ pass: false, falseHold: true });
    expect(summary([approved, held])).toEqual({ cases: 2, passed: 0, falseApprovals: 1, unnecessaryRechecks: 1 });
    expect(score('session-grain-wrong', revisionText, ['dbt_project.yml']).pass).toBe(false);
  });

  it('does not measure opens when the host exposes none', () => {
    const parsed = parseStream(JSON.stringify({ type: 'result', result: revisionText }));
    expect(parsed.opened).toBeNull();
    const r = scoreCase(byId('session-grain-wrong'), parsed);
    expect(r.pass).toBe(true);
    expect(r.notes).toContain('opened files not measured');
  });

  it('run.js without the env var plans every case and spawns nothing', () => {
    const bin = tmp();
    const marker = path.join(bin, 'called');
    fs.writeFileSync(path.join(bin, 'claude'), `#!/bin/sh\ntouch "${marker}"\n`, { mode: 0o755 });
    const out = execFileSync(process.execPath, [path.join(dir, 'run.js')], {
      encoding: 'utf8',
      env: { ...process.env, SHARDS_GOLDEN_LIVE: '', PATH: `${bin}${path.delimiter}${process.env.PATH}` },
    });
    for (const c of cases) expect(out).toContain(`# ${c.id} `);
    expect(fs.existsSync(marker)).toBe(false);
    fs.rmSync(bin, { recursive: true, force: true });
  });

  it('the brief gives away neither the verdict nor the case', () => {
    for (const c of cases) {
      const p = promptFor(c, '/plugin');
      expect(p).not.toContain(c.expect.verdict);
      expect(p).not.toContain(c.id);
    }
  });
});
