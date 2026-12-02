#!/usr/bin/env node
'use strict';
// Standalone operator confirm (issue #105). Ships inside runtime/, so every install (Claude plugin, Codex
// plugin, skills package, staged shards-mcp) has it next to the MCP server: the command gate_request prints
// always resolves, with no npm download and no dependence on a published dist-tag.
//
//   node <runtime>/gates/confirm-cli.js <gate-id> [--session <key>] [--changes "<note>"] [--root <dir>]
//
// Same behaviour and proof tier (operator-cli) as `shards gates confirm`.
const path = require('path');

function parse(argv) {
  const o = { _: [] };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    const val = () => { if (i + 1 >= argv.length) throw new Error(`${a} requires a value`); return argv[++i]; };
    if (a === '--session') o.session = val();
    else if (a === '--root') o.root = val();
    else if (a === '--changes') o.changes = val();
    else if (a === '-h' || a === '--help') o.help = true;
    else if (a.startsWith('--')) throw new Error(`unknown option '${a}'`);
    else o._.push(a);
  }
  return o;
}

const USAGE = 'Usage: node confirm-cli.js <gate-id> [--session <key>] [--changes "<note>"] [--root <dir>]';

async function main(argv = process.argv.slice(2)) {
  let o;
  try { o = parse(argv); } catch (e) { console.error(`shards gates confirm: ${e.message}\n${USAGE}`); return 2; }
  if (o.help) { console.log(USAGE); return 0; }
  if (o._.length !== 1) { console.error(USAGE); return 2; }
  if (o.session) {
    try { require('../state/store').sanitizeSessionKey(o.session); } catch (e) { console.error(`shards gates confirm: ${e.message}`); return 2; }
  }
  const root = path.resolve(o.root || process.env.SHARDS_PROJECT_ROOT || process.cwd());
  const r = await require('./operator').operatorConfirm(root, o._[0], { sessionKey: o.session, changes: o.changes });
  (r.code === 0 ? console.log : console.error)(r.message);
  return r.code;
}

if (require.main === module) main().then((c) => { process.exitCode = c; }, (e) => { console.error(`shards gates confirm: ${e && e.message}`); process.exitCode = 1; });
module.exports = { main, parse };
