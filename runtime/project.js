'use strict';
// Which project a switch frame works on. Syn passes it to `activate`; an agent started directly has none until
// its first gate, where it comes from the `project` argument or from the record's path (issue #74).
const path = require('path');
const { loadAgents } = require('./agents');

const PROJECT_RE = /^[A-Za-z0-9][A-Za-z0-9._-]*$/;
// Shared folders under shards/ that are never a project (core/protocols/placement.md).
const SHARED = ['brainstorm', 'fixes', 'panels', 'academic_reports'];

// True when the agent's output_dir depends on the project, so its gates cannot commit without one.
function needsProject(agentId) {
  const a = loadAgents().get(agentId);
  return !!(a && !a.error && a.output_dir && String(a.output_dir).includes('{project}'));
}

// The project folder a record sits in, per the agent's output_dir template (shards/{project}/...), or null.
function projectFromRecord(agentId, recordRef, root) {
  if (!needsProject(agentId)) return null;
  const prefix = String(loadAgents().get(agentId).output_dir).split('{project}')[0];
  let ref = String(recordRef || '').split('#')[0];
  if (root && path.isAbsolute(ref)) ref = path.relative(path.resolve(root), ref);
  const rel = path.posix.normalize(ref.replace(/\\/g, '/'));
  if (!rel.startsWith(prefix)) return null;
  const parts = rel.slice(prefix.length).split('/');
  if (parts.length < 2 || !parts[1]) return null; // a file directly under shards/ names no project
  return PROJECT_RE.test(parts[0]) && !SHARED.includes(parts[0].toLowerCase()) ? parts[0] : null;
}

// Frame ids can repeat after a pop: only gates requested, or moved to this frame (homed_at), since it opened are its own.
function ownsGate(frame, g) {
  return !!g && g.frame === frame.id && (!frame.opened_at || String(g.homed_at || g.requested_at || '') >= frame.opened_at);
}

// Gate half of a project change, run inside a `gates` update so a throw changes nothing. A frame that had no
// project hands its earlier gates over, so phases confirmed before the project was known still count. Changing a
// known project is refused while the frame has an open gate.
function moveGates(gatesObj, frame, project) {
  const from = frame.project || null;
  const own = Object.values(gatesObj || {}).filter((g) => ownsGate(frame, g));
  if (from) {
    const open = own.find((g) => g.status === 'pending' || g.status === 'suspended');
    if (open) throw new Error(`Cannot change the project from ${from} to ${project}: gate ${open.id} is ${open.status}. Resolve it first.`);
  } else {
    // project_adopted lets a commit still queued under "no project" find its gate (runtime/git entryMatches).
    for (const g of own) if (!g.project) { g.project = project; g.project_adopted = true; }
  }
}

// Frame half of a project change.
async function saveFrameProject(state, frame, project) {
  let out = null;
  await state.update('frames', (cur) => ({
    ...cur,
    frames: (cur.frames || []).map((f) => (f.id === frame.id ? (out = { ...f, project }) : f)),
  }));
  if (!out) throw new Error(`Frame ${frame.id} is no longer on the stack`);
  return out;
}

module.exports = { PROJECT_RE, needsProject, projectFromRecord, ownsGate, moveGates, saveFrameProject };
