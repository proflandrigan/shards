'use strict';
// Loads core/ (agents, protocols, templates) and validates agent.yaml files.
const fs = require('fs');
const path = require('path');
const { loadAgents, validateAgents, makeValidator } = require('../scripts/validate-agents.js');


function walk(dir, base = dir) {
  const out = [];
  if (!fs.existsSync(dir)) return out;
  for (const e of fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => (a.name < b.name ? -1 : 1))) {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) out.push(...walk(full, base));
    else out.push(path.relative(base, full).split(path.sep).join('/'));
  }
  return out;
}

// Label used in error messages: relative to cwd, or absolute when outside it.
function label(file) {
  const rel = path.relative(process.cwd(), file);
  // Diagnostics always use forward slashes so output (and tests) are identical on Windows.
  return rel.startsWith('..') || path.isAbsolute(rel) ? file : rel.split(path.sep).join('/');
}

// Shared worker entry (core/modes/worker.md): one template for every specialist's worker entry. Placeholders:
// {{AGENT_ID}}, {{AGENT_NAME}} (display_name) and {{WORKER_RULES}} (agent.yaml worker_rules, one bullet each).
const SHARED_WORKER = 'modes/worker.md';

function renderSharedWorker(template, id, doc) {
  const rules = doc.worker_rules.map((r) => `- ${String(r).trim()}`).join('\n');
  return template.split('{{AGENT_ID}}').join(id)
    .split('{{AGENT_NAME}}').join(doc.display_name || id)
    .split('{{WORKER_RULES}}').join(rules);
}

// Source text of an agent file: the generated text when it has one, else the file on disk.
function agentSource(agent, rel) {
  if (agent.generated && Object.prototype.hasOwnProperty.call(agent.generated, rel)) return agent.generated[rel];
  return fs.readFileSync(path.join(agent.dir, rel), 'utf8');
}

function loadCore(coreDir) {
  const errors = [];
  const agentsDir = path.join(coreDir, 'agents');
  const agents = new Map();
  if (!fs.existsSync(agentsDir)) {
    errors.push(`${label(agentsDir)}:1: core agents directory not found`);
    return { coreDir, agents, protocols: new Set(), templates: new Set(), errors };
  }
  const loaded = loadAgents(agentsDir);
  const good = [];
  for (const a of loaded) {
    const yamlPath = label(path.join(agentsDir, a.dir, 'agent.yaml'));
    if (a.missing) { errors.push(`${yamlPath}:1: agent.yaml missing`); continue; }
    good.push(a);
  }
  for (const msg of validateAgents(good, makeValidator())) {
    const id = msg.split(':')[0];
    errors.push(`${label(path.join(agentsDir, id, 'agent.yaml'))}:1: ${msg.slice(id.length + 1).trim()}`);
  }
  const sharedWorkerPath = path.join(coreDir, SHARED_WORKER);
  const sharedWorker = fs.existsSync(sharedWorkerPath) ? fs.readFileSync(sharedWorkerPath, 'utf8') : null;
  for (const a of good) {
    const dir = path.join(agentsDir, a.dir);
    const doc = a.doc || {};
    const yamlLabel = label(path.join(dir, 'agent.yaml'));
    const files = walk(dir).filter((f) => f !== 'agent.yaml');
    // Source text for files that have no copy on disk: the worker entry renders from the shared template.
    const generated = {};
    const workerRel = (doc.consult_entries || {}).worker;
    const hasRules = Array.isArray(doc.worker_rules) && doc.worker_rules.length > 0;
    if (sharedWorker && workerRel) {
      if (files.includes(workerRel)) {
        errors.push(`${label(path.join(dir, workerRel))}:1: agent '${a.dir}' has its own ${workerRel}; worker entries render from the shared ${label(sharedWorkerPath)}, so delete this file and put its specialist rules in worker_rules in agent.yaml`);
      } else if (!hasRules) {
        errors.push(`${yamlLabel}:1: consult entry 'worker' renders from the shared ${label(sharedWorkerPath)} and needs a non-empty worker_rules list`);
      } else {
        generated[workerRel] = renderSharedWorker(sharedWorker, a.dir, doc);
        files.push(workerRel);
        files.sort((x, y) => (x < y ? -1 : 1));
      }
    }
    if (hasRules && !workerRel) errors.push(`${yamlLabel}:1: worker_rules is set but consult_entries has no worker entry`);
    for (const [entry, rel] of Object.entries(doc.consult_entries || {})) {
      if (!generated[rel] && !files.includes(rel) && !fs.existsSync(path.join(dir, rel))) {
        errors.push(`${yamlLabel}:1: consult entry '${entry}' file '${rel}' does not exist`);
      }
    }
    for (const entry of Object.keys(doc.entry_descriptions || {})) {
      if (!Object.prototype.hasOwnProperty.call(doc.consult_entries || {}, entry)) {
        errors.push(`${yamlLabel}:1: entry_descriptions has '${entry}' but consult_entries has no '${entry}' entry`);
      }
    }
    agents.set(a.dir, { id: a.dir, doc, dir, files, generated });
  }
  const protocols = new Set(walk(path.join(coreDir, 'protocols')));
  const templates = new Set(walk(path.join(coreDir, 'templates')));
  return { coreDir, agents, protocols, templates, errors };
}

module.exports = { loadCore, walk, label, agentSource, renderSharedWorker, SHARED_WORKER };
