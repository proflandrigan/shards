'use strict';
// Consult evidence log (#119): one JSON line per consult spawn and per consult/verifier stop, at
// <root>/.shards/consult-log.jsonl. Passive: never changes a hook decision; errors are the caller's to swallow.
const path = require('path');
const SUBAGENT_TOOLS = new Set(['Agent', 'Task']);
const CONSULT_RE = /^shards:(.+)-consult$/i;
const ENTRY_RE = /^\s*Entry\s+([A-Za-z0-9_]+)\b/;
const logFile = (root) => path.join(root, '.shards', 'consult-log.jsonl');

function spawnType(n) {
  if (!SUBAGENT_TOOLS.has(n.toolName)) return null;
  const type = String((n.toolInput && n.toolInput.subagent_type) || '');
  return CONSULT_RE.test(type) ? type : null;
}

// decision: the PreToolUse hook's own answer for this call ('deny' | 'ask' | 'allow'), or null when it left it to the host.
function spawnRecord(n, agents, decision = null) {
  const subagent = spawnType(n);
  if (!subagent) return null;
  const agent = subagent.match(CONSULT_RE)[1];
  const m = ENTRY_RE.exec(String(n.toolInput.prompt || ''));
  const entry = m ? m[1] : null;
  const a = agents && typeof agents.get === 'function' ? agents.get(agent) : null;
  const valid = !!(a && !a.error && entry && a.consult_entries
    && Object.prototype.hasOwnProperty.call(a.consult_entries, entry));
  return { event: 'spawn', subagent, agent, entry, valid, decision, by: n.agentId || 'main', tool_use_id: n.toolUseId || null };
}

function stopRecord(n) {
  if (!n.agentId) return null;
  const t = String(n.agentType || '');
  if (!CONSULT_RE.test(t) && t.toLowerCase() !== 'shards:verify') return null;
  return { event: 'stop', subagent: n.agentType, agent_id: n.agentId };
}

async function append(n, root, rec) {
  const { lockedAppend } = require('../../runtime/state/append');
  await lockedAppend(logFile(root), JSON.stringify({ ts: new Date().toISOString(), session: n.sessionId || null, ...rec }));
}

async function logSpawn(n, root, decision = null) {
  if (!spawnType(n)) return;
  const { coreDir, loadAgents } = require('../../runtime/agents');
  const rec = spawnRecord(n, loadAgents(coreDir()), decision);
  if (rec) await append(n, root, rec);
}

async function logStop(n, root) {
  const rec = stopRecord(n);
  if (rec) await append(n, root, rec);
}

module.exports = { spawnRecord, stopRecord, logSpawn, logStop, logFile };
