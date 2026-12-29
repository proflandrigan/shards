#!/usr/bin/env node
'use strict';
// Opt-in live runner for the Researcher golden cases. Without SHARDS_GOLDEN_LIVE=1 it only prints the plan.
// usage: node run.js [--case id]... [--plugin-dir DIR] [--timeout-ms N]
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawn } = require('child_process');
const cases = require('./cases.js');
const { SCORE_REQUEST, parseStream, scoreCase } = require('./score.js');

const REPO = path.resolve(__dirname, '../../..');
const ENTRY = 'content/agents/researcher/modes/check.md';

function promptFor(c, pluginDir) {
  return [`Entry check: read ${pluginDir}/${ENTRY} first.`, '', 'Check these statements against their sources.',
    ...c.statements.map((s, i) => `C${i + 1}. ${s}`), '', SCORE_REQUEST].join('\n');
}

function argsFor(c, pluginDir) {
  const tools = c.web ? 'Read,Grep,Glob,WebSearch,WebFetch' : 'Read,Grep,Glob';
  return ['-p', promptFor(c, pluginDir), '--add-dir', pluginDir, '--output-format', 'stream-json', '--verbose',
    '--strict-mcp-config', '--tools', tools, '--allowedTools', tools];
}

function parseArgs(argv) {
  const o = { ids: [], pluginDir: path.join(REPO, 'adapters/claude-code'), timeoutMs: 300000 };
  for (let i = 0; i < argv.length; i += 2) {
    const [flag, v] = [argv[i], argv[i + 1]];
    if (flag === '--case' && cases.some((c) => c.id === v)) o.ids.push(v);
    else if (flag === '--plugin-dir' && v) o.pluginDir = path.resolve(v);
    else if (flag === '--timeout-ms' && Number(v) > 0) o.timeoutMs = Number(v);
    else throw new Error(`bad argument: ${flag} ${v === undefined ? '' : v}`);
  }
  return o;
}

function runCase(c, o) {
  // The directory name is visible to the model, so it must not name the case.
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'source-check-'));
  return new Promise((resolve) => {
    let out = '';
    let failure = null;
    const child = spawn('claude', argsFor(c, o.pluginDir), { cwd: dir, stdio: ['ignore', 'pipe', 'ignore'] });
    const timer = setTimeout(() => { failure = `timed out after ${o.timeoutMs} ms`; child.kill('SIGKILL'); child.stdout.destroy(); }, o.timeoutMs);
    child.stdout.setEncoding('utf8').on('data', (d) => { out += d; });
    child.on('error', (e) => { failure = e.message; });
    child.on('close', (code) => {
      clearTimeout(timer);
      if (!failure && code !== 0) failure = `claude exit ${code}`;
      const r = scoreCase(c, parseStream(out));
      if (failure) { r.pass = false; r.reasons.unshift(failure); }
      if (r.pass) fs.rmSync(dir, { recursive: true, force: true });
      else { fs.writeFileSync(path.join(dir, 'stream.jsonl'), out); r.dir = dir; }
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
    for (const c of picked) console.log(`# ${c.id}\nclaude ${argsFor(c, o.pluginDir).map((a) => JSON.stringify(a)).join(' ')}`);
    console.log('SHARDS_GOLDEN_LIVE is not 1: plan printed, nothing run (a live run spends model quota).');
    return 0;
  }
  if (!fs.existsSync(path.join(o.pluginDir, ENTRY))) {
    console.error(`missing ${path.join(o.pluginDir, ENTRY)}: run npm run build:all or pass --plugin-dir`);
    return 2;
  }
  const done = await Promise.all(picked.map(async (c) => {
    const r = await runCase(c, o);
    console.log(`${r.pass ? 'PASS' : 'FAIL'}  ${r.id}: ${Object.values(r.results).join(', ') || 'no result'}${r.reasons.length ? ' -- ' + r.reasons.join('; ') : ''}${r.dir ? ' (kept: ' + r.dir + ')' : ''}`);
    return r;
  }));
  console.log(`\n${done.filter((r) => r.pass).length}/${done.length} passed (one sample, not a pass rate)`);
  return done.every((r) => r.pass) ? 0 : 1;
}

module.exports = { promptFor, argsFor };
if (require.main === module) main(process.argv.slice(2)).then((code) => { process.exitCode = code; });
