#!/usr/bin/env node
'use strict';
// Opt-in live runner for the implementation review golden cases. Without SHARDS_GOLDEN_LIVE=1 it
// only prints the planned commands. Never bypasses permissions.
// usage: node run.js [--case id]... [--plugin-dir DIR] [--timeout-ms N]
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawn } = require('child_process');
const cases = require('./cases.js');
const { SCORE_REQUEST, parseStream, scoreCase, summary } = require('./score.js');

const REPO = path.resolve(__dirname, '../../..');
const PARALLEL = 4;

function promptFor(c, pluginDir) {
  // A file the spec only proposes to create is not a source.
  const cited = (cases.specText(c).match(/(?:src|schema|models)\/\w+\.(?:py|sql|yml)|dbt_project\.yml|warehouse:\/\/[\w./]+/g) || [])
    .filter((p) => p.startsWith('warehouse:') || fs.existsSync(path.join(__dirname, 'base', p)));
  const lines = [
    `Entry review: read ${pluginDir}/content/agents/data-engineer/modes/review.md first.`,
    `In the files you read there, \${CLAUDE_PLUGIN_ROOT} means ${pluginDir}.`,
    '',
    'SPEC REVIEW',
    `Spec: ${cases.SPEC}, ${cases.TASKS}`,
    `Revision: ${c.revision}`,
    `Sources: ${[...new Set(cited)].join(', ')} (read-only)`,
    `Mode: ${c.mode}`,
  ];
  if (c.mode === 'recheck') lines.push(`Changed sections: ${c.changed.join(', ')}`, `Earlier findings: ${c.earlier}`);
  lines.push('', SCORE_REQUEST);
  return lines.join('\n');
}

const argsFor = (c, pluginDir) => ['-p', promptFor(c, pluginDir), '--add-dir', pluginDir,
  '--output-format', 'stream-json', '--verbose', '--strict-mcp-config', '--tools', 'Read,Grep,Glob', '--allowedTools', 'Read,Grep,Glob'];

function parseArgs(argv) {
  const o = { ids: [], pluginDir: path.join(REPO, 'adapters/claude-code'), timeoutMs: 300000 };
  for (let i = 0; i < argv.length; i += 2) {
    const [flag, v] = [argv[i], argv[i + 1]];
    if (!v) throw new Error(`missing value or unknown argument: ${flag}`);
    if (flag === '--case') {
      if (!cases.some((c) => c.id === v)) throw new Error(`unknown case: ${v}`);
      o.ids.push(v);
    } else if (flag === '--plugin-dir') o.pluginDir = path.resolve(v);
    else if (flag === '--timeout-ms' && Number(v) > 0 && Number(v) <= 2147483647) o.timeoutMs = Number(v);
    else throw new Error(`bad argument: ${flag} ${v}`);
  }
  return o;
}

// A run that failed or was cut off is no evidence about the reviewer, whatever it printed.
function resultOf(c, out, failure) {
  const r = scoreCase(c, parseStream(out));
  if (failure) {
    r.reasons.unshift(failure);
    Object.assign(r, { pass: false, verdict: null, falseApproval: false, falseHold: false });
  }
  return r;
}

function runCase(c, o) {
  // The directory name is visible to the reviewer, so it must not name the case.
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'spec-review-'));
  cases.materialize(c, dir);
  return new Promise((resolve) => {
    let out = '';
    let err = '';
    let failure = null;
    const child = spawn('claude', argsFor(c, o.pluginDir), { cwd: dir, stdio: ['ignore', 'pipe', 'pipe'] });
    const timer = setTimeout(() => { failure = `timed out after ${o.timeoutMs} ms`; child.kill('SIGKILL'); child.stdout.destroy(); child.stderr.destroy(); }, o.timeoutMs);
    child.stdout.setEncoding('utf8').on('data', (d) => { out += d; });
    child.stderr.setEncoding('utf8').on('data', (d) => { err += d; });
    child.on('error', (e) => { failure = e.message; });
    child.on('close', (code) => {
      clearTimeout(timer);
      if (!failure && code !== 0) failure = `claude exit ${code}`;
      const r = resultOf(c, out, failure);
      if (r.pass) fs.rmSync(dir, { recursive: true, force: true });
      else {
        fs.writeFileSync(path.join(dir, 'stream.jsonl'), out);
        fs.writeFileSync(path.join(dir, 'stderr.log'), err);
        r.dir = dir;
      }
      resolve(r);
    });
  });
}

async function main(argv) {
  let o;
  try { o = parseArgs(argv); } catch (e) {
    console.error(`${e.message}\nusage: node run.js [--case id]... [--plugin-dir DIR] [--timeout-ms N]`);
    return 2;
  }
  const picked = cases.filter((c) => !o.ids.length || o.ids.includes(c.id));
  if (process.env.SHARDS_GOLDEN_LIVE !== '1') {
    for (const c of picked) console.log(`# ${c.id} (cwd: a fresh temp dir)\nclaude ${argsFor(c, o.pluginDir).map((a) => JSON.stringify(a)).join(' ')}`);
    console.log('SHARDS_GOLDEN_LIVE is not 1: plan printed, nothing run (a live run spends model quota).');
    return 0;
  }
  const entry = path.join(o.pluginDir, 'content/agents/data-engineer/modes/review.md');
  if (!fs.existsSync(entry)) {
    console.error(`missing ${entry}: run npm run build:all or pass --plugin-dir`);
    return 2;
  }
  const results = [];
  let next = 0;
  const worker = async () => {
    while (next < picked.length) {
      const i = next++;
      const r = await runCase(picked[i], o);
      results[i] = r;
      const why = [...r.reasons, ...r.notes].join('; ');
      console.log(`${r.pass ? 'PASS' : 'FAIL'}  ${r.id}: ${r.verdict || 'no verdict'}${why ? ' -- ' + why : ''}${r.dir ? ' (kept: ' + r.dir + ')' : ''}`);
    }
  };
  await Promise.all(Array.from({ length: Math.min(PARALLEL, picked.length) }, worker));
  const s = summary(results);
  console.log(`\n${JSON.stringify(s)} (one sample, not a pass rate)`);
  return s.passed === s.cases ? 0 : 1;
}

module.exports = { promptFor, argsFor, resultOf, runCase };
if (require.main === module) main(process.argv.slice(2)).then((code) => { process.exitCode = code; });
