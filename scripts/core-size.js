#!/usr/bin/env node
'use strict';
/*
 * core-size: growth in core/ must be a deliberate choice. Compares the byte size of core/ (and of each
 * large prompt) against scripts/core-size-baseline.json; exits 1 if either grew past the slack. The baseline
 * does not move by itself, so a typo fix passes but repeated growth does not.
 * `--update` rewrites the baseline only if nothing grew; `--allow-growth` lets it record growth.
 * Options: --core dir  --baseline file
 */
const fs = require('fs');
const path = require('path');

const DEFAULT_CORE = path.join(__dirname, '..', 'core');
const DEFAULT_BASELINE = path.join(__dirname, 'core-size-baseline.json');
const LARGE = 16384;
const TOTAL_SLACK = 0.005;
const FILE_SLACK = 0.02;
const USAGE = 'Usage: node scripts/core-size.js [--core dir] [--baseline file] [--update] [--allow-growth]';

// CRLF is normalized so Windows checkouts measure the same as LF ones.
function measure(coreDir) {
  const paths = [];
  const walk = (rel) => {
    for (const e of fs.readdirSync(path.join(coreDir, rel), { withFileTypes: true })) {
      if (e.name.startsWith('.')) continue;
      const r = rel ? `${rel}/${e.name}` : e.name;
      if (e.isDirectory()) walk(r);
      else paths.push(r);
    }
  };
  walk('');
  let total = 0;
  const files = {};
  for (const p of paths.sort()) {
    const bytes = Buffer.byteLength(fs.readFileSync(path.join(coreDir, p), 'utf8').replace(/\r\n/g, '\n'), 'utf8');
    total += bytes;
    // INVENTORY.md is not a prompt: it counts in the total only.
    if (p.endsWith('.md') && bytes > LARGE && path.posix.basename(p) !== 'INVENTORY.md') files[p] = bytes;
  }
  return { total, files };
}

function compare(baseline, current) {
  const problems = [];
  if (current.total > baseline.total * (1 + TOTAL_SLACK)) {
    problems.push({ metric: 'total', from: baseline.total, to: current.total, reason: 'core/ grew' });
  }
  for (const [p, to] of Object.entries(current.files)) {
    const from = baseline.files[p];
    if (from === undefined) problems.push({ metric: p, from: 0, to, reason: 'new large prompt: split it or accept it' });
    else if (to > from * (1 + FILE_SLACK)) problems.push({ metric: p, from, to, reason: 'large prompt grew' });
  }
  return { ok: problems.length === 0, problems, shrunk: current.total < baseline.total };
}

// Strict (no slack) so that --update cannot bank slack. Returns what grew.
function grown(baseline, current) {
  const out = current.total > baseline.total ? [['total', baseline.total, current.total]] : [];
  for (const [p, n] of Object.entries(current.files)) if (n > (baseline.files[p] || 0)) out.push([p, baseline.files[p] || 0, n]);
  return out;
}

const serialize = ({ total, files }) => `${JSON.stringify({
  files: Object.fromEntries(Object.keys(files).sort().map((k) => [k, files[k]])),
  total,
}, null, 2)}\n`;

function main(argv) {
  let coreDir = DEFAULT_CORE, baselinePath = DEFAULT_BASELINE, update = false, allowGrowth = false;
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--core' && argv[i + 1]) coreDir = argv[++i];
    else if (argv[i] === '--baseline' && argv[i + 1]) baselinePath = argv[++i];
    else if (argv[i] === '--update') update = true;
    else if (argv[i] === '--allow-growth') allowGrowth = true;
    else { console.error(USAGE); return 1; }
  }
  const current = measure(coreDir);
  let baseline = null;
  if (fs.existsSync(baselinePath)) {
    try {
      baseline = JSON.parse(fs.readFileSync(baselinePath, 'utf8'));
      if (typeof baseline.total !== 'number' || !baseline.files) throw new Error('missing total or files');
    } catch (e) {
      console.error(`Invalid baseline at ${baselinePath}: ${e.message}`);
      return 1;
    }
  }
  if (!baseline) {
    if (!update) { console.error(`No baseline at ${baselinePath}; run with --update`); return 1; }
    fs.writeFileSync(baselinePath, serialize(current));
    console.log(`Baseline created (core/ total ${current.total} bytes).`);
    return 0;
  }
  if (update) {
    const g = grown(baseline, current);
    if (!allowGrowth && g.length) {
      console.error('Baseline not updated: these grew. Add --allow-growth to accept it.');
      for (const [m, from, to] of g) console.error(`  ${m}: ${from} -> ${to} bytes`);
      return 1;
    }
    fs.writeFileSync(baselinePath, serialize(current));
    console.log(`Baseline updated (core/ total ${current.total} bytes).`);
    return 0;
  }
  const r = compare(baseline, current);
  if (!r.ok) {
    console.error('core/ size check failed:');
    for (const x of r.problems) console.error(`  ${x.metric}: ${x.from} -> ${x.to} bytes (${x.reason})`);
    console.error('Fix: trim it, or run `node scripts/core-size.js --update --allow-growth` and say why in the PR.');
    return 1;
  }
  console.log(`core/ total ${current.total} bytes (baseline ${baseline.total}).`);
  if (r.shrunk) console.log('core/ shrank (nice): run with --update to lower the baseline.');
  return 0;
}

module.exports = { measure, compare, main };
if (require.main === module) process.exit(main(process.argv.slice(2)));
