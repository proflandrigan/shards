'use strict';
// The operator command a user runs to confirm a gate from a terminal (issue #105).
// The primary form runs runtime/gates/confirm-cli.js by absolute path: it ships inside runtime/, so it exists
// for every install and needs no npm download. The old `npx @proflandrigan/shards@next` form is no longer
// printed: that dist-tag was never published, so the command could not run. localConfirmCommand still builds
// the repo-checkout CLI form (runtime/ with a sibling cli/shards.js) for callers that want it; the printed lines
// use confirm-cli.js only. The PreToolUse hook denies an agent running either form while a gate is open.
const fs = require('fs');
const path = require('path');

function localCli(runtimeDir = path.join(__dirname, '..')) {
  const p = path.resolve(runtimeDir, '..', 'cli', 'shards.js');
  try { return fs.statSync(p).isFile() ? p : null; } catch (_) { return null; }
}

function confirmScript(runtimeDir = path.join(__dirname, '..')) {
  return path.resolve(runtimeDir, 'gates', 'confirm-cli.js');
}

const quote = (s) => (/[\s"'$`\\]/.test(s) ? JSON.stringify(s) : s);

function tail(sessionKey, changes, root) {
  return `--session ${sessionKey}${changes ? ' --changes "<note>"' : ''}${root ? ` --root ${quote(root)}` : ''}`;
}

// -> the always-available command line: node <runtime>/gates/confirm-cli.js <gate> ...
function confirmCommand(gateId, sessionKey, { changes = false, root, runtimeDir } = {}) {
  return `node ${quote(confirmScript(runtimeDir))} ${gateId} ${tail(sessionKey, changes, root)}`;
}

// -> the repo-checkout command line, or null when this runtime has no sibling cli/.
function localConfirmCommand(gateId, sessionKey, { changes = false, runtimeDir, root } = {}) {
  const cli = localCli(runtimeDir);
  return cli ? `node ${quote(cli)} gates confirm ${gateId} ${tail(sessionKey, changes, root)}` : null;
}

// -> lines (indented two spaces) listing the operator commands, confirm and request-changes.
function operatorConfirmLines(gateId, sessionKey, { runtimeDir, root } = {}) {
  return [
    `  ${confirmCommand(gateId, sessionKey, { root, runtimeDir })}`,
    `  ${confirmCommand(gateId, sessionKey, { changes: true, root, runtimeDir })}`,
    ...(root ? [] : ['  Run it from the project directory (or add --root <project>).']),
    '  It prints "gate <id> ... confirmed" on success. If the user says they ran it but gates_open still shows the',
    '  gate pending, ask them for the command\'s output; do not assume it worked.',
  ];
}

module.exports = { localCli, confirmScript, confirmCommand, localConfirmCommand, operatorConfirmLines };
