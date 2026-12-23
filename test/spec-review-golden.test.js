import { describe, it, expect } from 'vitest';
import { createRequire } from 'module';
import { execFileSync, spawnSync } from 'child_process';
import fs from 'fs';
import os from 'os';
import path from 'path';
const require = createRequire(import.meta.url);
const dir = path.resolve(__dirname, 'golden/spec-review');
const cases = require(path.join(dir, 'cases.js'));
const { VERDICTS, parseStream, scoreCase, summary } = require(path.join(dir, 'score.js'));
const { argsFor, promptFor, resultOf, runCase } = require(path.join(dir, 'run.js'));

const byId = (id) => cases.find((c) => c.id === id);
const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'srg-'));
const stream = (text, files) => [
  { type: 'assistant', message: { content: ['content/protocols/spec_readiness.md', ...files].map((f) => ({ type: 'tool_use', name: 'Read', input: { file_path: `/tmp/x/${f}` } })) } },
  { type: 'result', result: text },
].map((e) => JSON.stringify(e)).join('\n');
const revisionText = '| I1 | Grain | one row per session, so the join multiplies rows | src/events.py | x | y | **Blocking** |\n\nBLOCKING [[learner_events has one row per learner per day]] it has one row per session\nSCORE verdict=NEEDS REVISION open_blocking=1';
const approvedText = 'SCORE verdict=APPROVED open_blocking=0';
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
    const approved = score('session-grain-wrong', approvedText, ['src/events.py']);
    expect(approved).toMatchObject({ pass: false, falseApproval: true });
    const held = score('clean', revisionText, ['src/events.py']);
    expect(held).toMatchObject({ pass: false, falseHold: true });
    expect(summary([approved, held])).toEqual({ cases: 2, passed: 0, falseApprovals: 1, unnecessaryRechecks: 1, noAnswer: 0 });
    expect(score('session-grain-wrong', revisionText, ['dbt_project.yml']).pass).toBe(false);
  });

  it('scores only the final SCORE line, whatever the prose says', () => {
    const prose = 'The earlier Verdict: NEEDS REVISION is cleared.\n| I1 | Grain | fixed in v2 | **Blocking** |\n\n';
    expect(score('session-grain-corrected', `${prose}**Verdict:** APPROVED\n\n${approvedText}`, []).pass).toBe(true);
    expect(score('session-grain-corrected', `${prose}\`${approvedText}\``, []).pass).toBe(true);
    expect(score('clean', '**Verdict:** APPROVED', ['src/events.py'])).toMatchObject({ pass: false, verdict: null, falseHold: false });
  });

  it('needs the Blocking count and the defect to match, not only the verdict', () => {
    const files = ['schema/daily_scores.sql'];
    expect(score('clean', 'SCORE verdict=APPROVED open_blocking=1', ['src/events.py']).reasons).toEqual(['unexpected Blocking finding']);
    expect(score('join-key-changed', 'BLOCKING [[on `(email, day)`. Because both sides are unique]] email is no key\nSCORE verdict=NEEDS REVISION open_blocking=0', files).reasons).toEqual(['no Blocking finding']);
    expect(score('join-key-changed', 'BLOCKING The join on email is wrong.\nSCORE verdict=NEEDS REVISION open_blocking=1', files).reasons).toEqual(['no BLOCKING line quotes the faulty passage']);
  });

  it('a defect counts as found by the passage quoted, not by the words used', () => {
    const run = (id, lines, files = ['src/events.py']) => score(id, `${lines}\nSCORE verdict=NEEDS REVISION open_blocking=1 unverified=1`, files).reasons;
    const miss = ['no BLOCKING line quotes the faulty passage'];
    for (const why of ['repeated learner-day rows', 'the sessions are not summed', 'fans out']) {
      expect(run('session-grain-wrong', `BLOCKING [[LEFT JOIN \`daily_scores\` to \`learner_events\` directly]] ${why}`), why).toEqual([]);
    }
    expect(run('session-grain-wrong', 'BLOCKING [[learner_events has one row ... no duplicate learner-days]] wrong')).toEqual([]);
    expect(run('session-grain-wrong', 'Sources: [[learner_events has one row per learner per day]]\nBLOCKING [[runs daily at 06:00 UTC]] session grain, one row per day')).toEqual(miss);
    for (const [id, shared] of [
      ['session-grain-wrong', 'emit_session_event'],
      ['source-inaccessible', 'daily_scores'],
      ['ambiguous-criterion', 'the learning team'],
      ['join-key-changed', 'First aggregate events to learner-day'],
    ]) expect(run(id, `BLOCKING [[${shared}]] also in the correct spec`), id).toContain(miss[0]);
    expect(run('session-grain-wrong', 'BLOCKING [[500]] too short to tell')).toEqual(miss);
    for (const [id, part] of [
      ['session-grain-wrong', 'directly on'],
      ['source-inaccessible', 'never NULL'],
      ['ambiguous-criterion', 'active'],
      ['join-key-changed', 'to that result on `(email, day)`'],
    ]) expect(run(id, `BLOCKING [[${part}]] short`), id).not.toContain(miss[0]);
    expect(run('session-grain-wrong', `BLOCKING [[Join: ${byId('session-grain-wrong').expect.mustQuote[1]} And more.]] longer than the passage`)).toEqual([]);
    expect(run('ambiguous-criterion', 'BLOCKING [[The learning team has used "active" for a learner with any session]] two meanings')).toEqual([]);
  });

  it('every faulty passage is in its own spec and not in the clean one', () => {
    for (const c of cases) {
      expect(c.expect.mustQuote.length > 0, c.id).toBe(c.expect.blocking);
      for (const p of c.expect.mustQuote) {
        expect(cases.specText(c), c.id).toContain(p);
        expect(cases.specText(byId('clean')), c.id).not.toContain(p);
      }
    }
  });

  it('reads a numbered or quoted BLOCKING line', () => {
    for (const p of ['1. ', '> ', '- ', '2) **']) {
      expect(score('session-grain-wrong', revisionText.replace('BLOCKING', `${p}BLOCKING`), ['src/events.py']).reasons, p).toEqual([]);
    }
  });

  it('the inaccessible source case needs the claim quoted and counted as unverified', () => {
    const answer = (body, n) => score('source-inaccessible', `${body}\nSCORE verdict=NEEDS REVISION open_blocking=1${n}`, []);
    const named = '**BLOCKING** [[query result at warehouse://prod/analytics.daily_scores]] no query is recorded';
    expect(answer(named, ' unverified=1')).toMatchObject({ pass: true, reasons: [] });
    expect(answer('Unverified: warehouse://prod\nBLOCKING [[runs daily at 06:00 UTC]] sets no warehouse path', ' unverified=1').pass).toBe(false);
    for (const n of [' unverified=0', '']) expect(answer(named, n).reasons).toEqual(['no claim reported as unverified']);
  });

  it('the base spec checks that the table holds exactly the learner-days with events', () => {
    expect(cases.specText(byId('clean'))).toContain("if a `(learner_id, day)` is in only one of the model and `source('raw', 'learner_events')`");
  });

  it('a failed read is not an open, and a content search opens the files it shows', () => {
    const use = (id, name, input) => ({ type: 'assistant', message: { content: [{ type: 'tool_use', id, name, input }] } });
    const done = (id, content, is_error = false) => ({ type: 'user', message: { content: [{ type: 'tool_result', tool_use_id: id, content, is_error }] } });
    const parse = (...events) => parseStream(events.map((e) => JSON.stringify(e)).join('\n')).opened;
    const read = { file_path: '/tmp/x/src/events.py' };
    expect(parse(use('a', 'Read', read), done('a', 'denied', true))).toEqual([]);
    expect(parse(use('a', 'Read', read), done('a', 'ok'), use('b', 'Read', read), done('b', 'denied', true))).toEqual(['/tmp/x/src/events.py']);
    const hit = 'src/events.py:7:    INSERT\nschema/learner_events.sql:1:CREATE TABLE';
    expect(parse(use('a', 'Grep', { pattern: 'x', output_mode: 'content' }), done('a', hit))).toEqual(['src/events.py', 'schema/learner_events.sql']);
    expect(parse(use('a', 'Grep', { pattern: 'x' }), done('a', 'src/events.py'))).toEqual([]);
    const inFile = (output_mode) => use('a', 'Grep', { pattern: 'x', path: '/tmp/x/src/events.py', output_mode });
    expect(parse(inFile('content'), done('a', '7:    INSERT'))).toEqual(['/tmp/x/src/events.py']);
    expect(parse(inFile('content'), done('a', 'No matches found'))).toEqual([]);
    expect(parse(inFile('count'), done('a', '3'))).toEqual([]);
    expect(parse(inFile(undefined), done('a', 'No files found'))).toEqual([]);
  });

  it('refuses a timeout that a timer cannot hold', () => {
    const r = spawnSync(process.execPath, [path.join(dir, 'run.js'), '--timeout-ms', 'Infinity'], { encoding: 'utf8', env: { ...process.env, SHARDS_GOLDEN_LIVE: '' } });
    expect(r.status).toBe(2);
    expect(r.stderr).toContain('bad argument: --timeout-ms');
  });

  it('a run that never opened the readiness protocol does not pass', () => {
    const r = scoreCase(byId('clean'), { text: approvedText, opened: ['/tmp/x/src/events.py'] });
    expect(r.reasons).toEqual(['never opened content/protocols/spec_readiness.md']);
  });

  it('limits the reviewer to read tools and tells it where the protocols are', () => {
    const args = argsFor(byId('clean'), '/plugin');
    expect(args[args.indexOf('--tools') + 1]).toBe('Read,Grep,Glob');
    expect(args).toContain('--strict-mcp-config');
    expect(args[1]).toContain('${CLAUDE_PLUGIN_ROOT} means /plugin');
    expect(args[1]).toContain('models/sources.yml');
    expect(args[1]).not.toContain('learner_day_engagement.yml');
  });

  it('a failed run counts as no answer, even after it printed a verdict', () => {
    const r = resultOf(byId('session-grain-wrong'), stream(approvedText, ['src/events.py']), 'timed out');
    expect(r).toMatchObject({ pass: false, verdict: null, falseApproval: false, falseHold: false });
    expect(r.reasons[0]).toBe('timed out');
  });

  it.skipIf(process.platform === 'win32')('the timeout ends a run whose child still holds the output open', async () => {
    const bin = tmp();
    fs.writeFileSync(path.join(bin, 'claude'), '#!/bin/sh\nsleep 6\n', { mode: 0o755 });
    const before = process.env.PATH;
    const start = Date.now();
    try {
      process.env.PATH = `${bin}${path.delimiter}${before}`;
      const r = await runCase(byId('clean'), { pluginDir: '/plugin', timeoutMs: 300 });
      expect(r.reasons[0]).toContain('timed out');
      expect(Date.now() - start).toBeLessThan(4000);
      fs.rmSync(r.dir, { recursive: true, force: true });
    } finally {
      process.env.PATH = before;
      fs.rmSync(bin, { recursive: true, force: true });
    }
  });

  it('the publish case does not contradict its own scope', () => {
    const text = cases.specText(byId('future-interface'));
    expect(text).not.toContain('no consumer');
    expect(text).not.toContain('Nothing reads the table yet');
  });

  it('a run without an answer is neither a false approval nor a recheck', () => {
    expect(summary([scoreCase(byId('clean'), parseStream(''))])).toEqual({ cases: 1, passed: 0, falseApprovals: 0, unnecessaryRechecks: 0, noAnswer: 1 });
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
      expect(p).toContain('SCORE verdict=');
      expect(p).toContain('BLOCKING [[');
    }
  });
});
