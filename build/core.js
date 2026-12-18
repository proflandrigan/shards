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

const ruleBullets = (doc) => doc.worker_rules.map((r) => `- ${String(r).trim()}`).join('\n');

function renderSharedWorker(template, id, doc) {
  return template.split('{{AGENT_ID}}').join(id)
    .split('{{AGENT_NAME}}').join(doc.display_name || id)
    .split('{{WORKER_RULES}}').join(ruleBullets(doc));
}

// Shared lead entry (core/modes/lead.md): one template for every build specialist's PM workstream lead workflow. Placeholders:
// {{AGENT_ID}}, {{AGENT_NAME}}, {{WORKER_RULES}}, {{LEAD_BUILD_PHASE}} (lead_build_phase as written) and
// {{LEAD_BUILD_PHASE_LINK}} (the same path with `../` in front, so it resolves from modes/).
const SHARED_LEAD = 'modes/lead.md';

function renderSharedLead(template, id, doc) {
  const phase = doc.lead_build_phase;
  return template.split('{{AGENT_ID}}').join(id)
    .split('{{AGENT_NAME}}').join(doc.display_name || id)
    .split('{{WORKER_RULES}}').join(ruleBullets(doc))
    .split('{{LEAD_BUILD_PHASE_LINK}}').join(`../${phase}`)
    .split('{{LEAD_BUILD_PHASE}}').join(phase);
}

// Shared review/advise entries (core/modes/review.md, core/modes/advise.md): rendered per agent from a domain file at the
// agent root whose `# Slot Name` sections fill the template's {{SLOT:KEY}} / {{#SLOT:KEY}}default{{/SLOT:KEY}} slots.
const SHARED_MODES = {
  review: { template: 'modes/review.md', domain: 'review_checklist.md', flag: 'review_mode' },
  advise: { template: 'modes/advise.md', domain: 'advise_focus.md', flag: 'advise_mode' },
};

// Shared iterate mode (core/modes/iterate.md): the one experiment / autonomous-research loop, rendered per agent that sets
// iterate_entry: modes/iterate.md, from the agent's iterate_focus.md slots (same slot syntax as review/advise).
const SHARED_ITERATE = { template: 'modes/iterate.md', domain: 'iterate_focus.md' };
// Per-agent mode files the iterate mode replaced; the build rejects them.
const RETIRED_MODES = ['modes/experiment.md', 'modes/research.md'];

function slotKey(name) {
  return name.toUpperCase().replace(/[^A-Z0-9]+/g, '_').replace(/^_+|_+$/g, '');
}

function parseSlots(text) {
  const slots = {};
  const errors = [];
  const lines = String(text).split(/\r?\n/);
  let fence = null; // the open fence's marker run (``` or ~~~, possibly longer), or null
  let cur = null; // { key, lines }
  const order = [];
  const pre = [];
  for (const line of lines) {
    // A fence line has at most 3 spaces of indent; a backtick opener's info string may not contain a backtick.
    const f = /^ {0,3}(`{3,}|~{3,})(.*)$/.exec(line);
    if (f && !(f[1][0] === '`' && !fence && f[2].includes('`'))) {
      // CommonMark: a fence closes on a bare run of the same character at least as long as the opening run.
      if (!fence) fence = f[1];
      else if (f[1][0] === fence[0] && f[1].length >= fence.length && f[2].trim() === '') fence = null;
    }
    const m = !fence && /^# (.*)$/.exec(line);
    if (m) {
      const key = slotKey(m[1]);
      if (Object.prototype.hasOwnProperty.call(slots, key) || (cur && cur.key === key)) {
        errors.push(`duplicate slot '${key}' (heading '# ${m[1]}')`);
      }
      if (cur) { slots[cur.key] = cur.lines; }
      cur = { key, lines: [] };
      order.push(key);
      continue;
    }
    if (cur) cur.lines.push(line); else pre.push(line);
  }
  if (cur) slots[cur.key] = cur.lines;
  if (fence) errors.push('unclosed code fence; headings after it would be swallowed into the previous slot');
  if (pre.some((l) => l.trim() !== '')) errors.push('text before the first slot heading; every section must start with a "# Slot Name" line');
  for (const key of Object.keys(slots)) {
    const ls = slots[key].slice();
    while (ls.length && ls[0].trim() === '') ls.shift();
    while (ls.length && ls[ls.length - 1].trim() === '') ls.pop();
    slots[key] = ls.join('\n');
  }
  return { slots, errors };
}

function renderSharedMode(template, slots, id, doc) {
  const errors = [];
  const referenced = new Set();
  const optRe = /\{\{#SLOT:([A-Z0-9_]+)\}\}([\s\S]*?)\{\{\/SLOT:\1\}\}/g;
  const reqRe = /\{\{SLOT:([A-Z0-9_]+)\}\}/g;
  let m;
  while ((m = optRe.exec(template)) !== null) referenced.add(m[1]);
  while ((m = reqRe.exec(template)) !== null) referenced.add(m[1]);
  const has = (k) => Object.prototype.hasOwnProperty.call(slots, k);
  let text = template.replace(optRe, (all, key, dflt) => (has(key) ? slots[key] : dflt));
  text = text.replace(reqRe, (all, key) => {
    if (!has(key)) { errors.push(`missing required slot '${key}' (add a "# ${key}" section)`); return ''; }
    if (slots[key].trim() === '') errors.push(`required slot '${key}' is empty`);
    return slots[key];
  });
  text = text.split('{{AGENT_ID}}').join(id).split('{{AGENT_NAME}}').join(doc.display_name || id);
  text = text.replace(/\n\n\n+/g, '\n\n');
  if (/\{\{(#|\/)?SLOT:/.test(text)) errors.push('malformed template: unresolved {{SLOT:...}} marker remains');
  for (const key of Object.keys(slots)) {
    if (!referenced.has(key)) errors.push(`unknown slot '${key}'; valid slots: ${[...referenced].sort().join(', ')}`);
  }
  return { text, errors };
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
  const sharedLeadPath = path.join(coreDir, SHARED_LEAD);
  const sharedLead = fs.existsSync(sharedLeadPath) ? fs.readFileSync(sharedLeadPath, 'utf8') : null;
  const sharedTemplates = {};
  for (const [mode, m] of Object.entries(SHARED_MODES)) {
    const p = path.join(coreDir, m.template);
    sharedTemplates[mode] = { path: p, text: fs.existsSync(p) ? fs.readFileSync(p, 'utf8') : null };
  }
  const iteratePath = path.join(coreDir, SHARED_ITERATE.template);
  const sharedIterate = fs.existsSync(iteratePath) ? fs.readFileSync(iteratePath, 'utf8') : null;
  const domainFiles = [...Object.values(SHARED_MODES).map((m) => m.domain), SHARED_ITERATE.domain];
  for (const a of good) {
    const dir = path.join(agentsDir, a.dir);
    const doc = a.doc || {};
    const yamlLabel = label(path.join(dir, 'agent.yaml'));
    // Domain files (review_checklist.md, advise_focus.md) are build inputs only; they are never emitted.
    const files = walk(dir).filter((f) => f !== 'agent.yaml' && !domainFiles.includes(f));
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
    const leadRel = doc.lead_entry;
    if (leadRel === SHARED_LEAD && sharedLead) {
      if (files.includes(leadRel)) {
        errors.push(`${label(path.join(dir, leadRel))}:1: agent '${a.dir}' has its own ${leadRel}; lead entries render from the shared ${label(sharedLeadPath)}, so delete this file and put its specialist rules in worker_rules in agent.yaml`);
      } else if (!doc.lead_build_phase || !files.includes(doc.lead_build_phase)) {
        errors.push(`${yamlLabel}:1: lead entry '${leadRel}' renders from the shared ${label(sharedLeadPath)} and needs lead_build_phase to name an existing phase file${doc.lead_build_phase ? ` ('${doc.lead_build_phase}' does not exist)` : ''}`);
      } else if (!hasRules) {
        errors.push(`${yamlLabel}:1: lead entry '${leadRel}' renders from the shared ${label(sharedLeadPath)} and needs a non-empty worker_rules list`);
      } else {
        generated[leadRel] = renderSharedLead(sharedLead, a.dir, doc);
        files.push(leadRel);
        files.sort((x, y) => (x < y ? -1 : 1));
      }
    } else if (leadRel && !files.includes(leadRel)) {
      errors.push(`${yamlLabel}:1: lead_entry file '${leadRel}' does not exist`);
    }
    if (doc.lead_build_phase && leadRel !== SHARED_LEAD) errors.push(`${yamlLabel}:1: lead_build_phase is set but lead_entry is not ${SHARED_LEAD}`);
    for (const rel of RETIRED_MODES) {
      if (files.includes(rel)) {
        errors.push(`${label(path.join(dir, rel))}:1: agent '${a.dir}' has its own ${rel}; experiment and autonomous research run from the shared ${label(iteratePath)} (iterate_entry: modes/iterate.md in agent.yaml, domain content in iterate_focus.md), so delete this file`);
      }
    }
    const iterRel = doc.iterate_entry;
    const focusPath = path.join(dir, SHARED_ITERATE.domain);
    const hasFocus = fs.existsSync(focusPath);
    if (hasFocus && iterRel !== SHARED_ITERATE.template) {
      errors.push(`${label(focusPath)}:1: agent '${a.dir}' has iterate_focus.md but no iterate_entry: modes/iterate.md in agent.yaml, so the file is unused`);
    }
    if (iterRel !== SHARED_ITERATE.template && files.includes(SHARED_ITERATE.template)) {
      errors.push(`${label(path.join(dir, SHARED_ITERATE.template))}:1: agent '${a.dir}' has its own ${SHARED_ITERATE.template}; iterate entries render from the shared ${label(iteratePath)}, so set iterate_entry: modes/iterate.md in agent.yaml, move its domain content into iterate_focus.md and delete this file`);
    }
    if (iterRel === SHARED_ITERATE.template) {
      if (sharedIterate === null) {
        errors.push(`${yamlLabel}:1: iterate_entry renders from ${label(iteratePath)}, which does not exist`);
      } else if (files.includes(iterRel)) {
        errors.push(`${label(path.join(dir, iterRel))}:1: agent '${a.dir}' has its own ${iterRel}; iterate entries render from the shared ${label(iteratePath)} and iterate_focus.md, so move its domain content into iterate_focus.md and delete this file`);
      } else if (!hasFocus) {
        errors.push(`${yamlLabel}:1: iterate_entry renders from the shared ${label(iteratePath)} and needs iterate_focus.md in the agent directory`);
      } else {
        const parsed = parseSlots(fs.readFileSync(focusPath, 'utf8'));
        const rendered = parsed.errors.length ? { text: '', errors: [] } : renderSharedMode(sharedIterate, parsed.slots, a.dir, doc);
        const errs = [...parsed.errors, ...rendered.errors];
        for (const e of errs) errors.push(`${label(focusPath)}:1: ${e}`);
        if (!errs.length) {
          generated[iterRel] = rendered.text;
          files.push(iterRel);
          files.sort((x, y) => (x < y ? -1 : 1));
        }
      }
    }
    const sharedFailed = new Set(); // entries whose shared render already reported an error
    for (const [mode, m] of Object.entries(SHARED_MODES)) {
      const rel = (doc.consult_entries || {})[mode];
      const custom = doc[m.flag] === 'custom';
      const domainPath = path.join(dir, m.domain);
      const hasDomain = fs.existsSync(domainPath);
      const tpl = sharedTemplates[mode];
      if (custom && !rel) errors.push(`${yamlLabel}:1: ${m.flag} is set but consult_entries has no ${mode} entry`);
      if (custom && hasDomain) errors.push(`${label(domainPath)}:1: agent '${a.dir}' sets ${m.flag}: custom, so ${m.domain} is unused; delete it or drop ${m.flag}`);
      if (tpl.text && !custom && hasDomain && rel !== m.template) {
        errors.push(`${label(domainPath)}:1: agent '${a.dir}' has ${m.domain} but ${rel ? `its ${mode} entry is ${rel}, not ${m.template}` : `no ${mode} consult entry`}, so the file is unused; delete it or point the entry at ${m.template}`);
      }
      if (!tpl.text || !rel || custom || rel !== m.template) continue;
      if (files.includes(rel)) {
        sharedFailed.add(rel);
        errors.push(`${label(path.join(dir, rel))}:1: agent '${a.dir}' has its own ${rel}; ${mode} entries render from the shared ${label(tpl.path)} and ${m.domain}, so move its domain content into ${m.domain} and delete this file, or set ${m.flag}: custom in agent.yaml`);
      } else if (!hasDomain) {
        sharedFailed.add(rel);
        errors.push(`${yamlLabel}:1: consult entry '${mode}' renders from the shared ${label(tpl.path)} and needs ${m.domain} in the agent directory (or set ${m.flag}: custom)`);
      } else {
        const parsed = parseSlots(fs.readFileSync(domainPath, 'utf8'));
        const rendered = parsed.errors.length ? { text: '', errors: [] } : renderSharedMode(tpl.text, parsed.slots, a.dir, doc);
        const errs = [...parsed.errors, ...rendered.errors];
        for (const e of errs) errors.push(`${label(domainPath)}:1: ${e}`);
        if (errs.length) sharedFailed.add(rel);
        else {
          generated[rel] = rendered.text;
          files.push(rel);
          files.sort((x, y) => (x < y ? -1 : 1));
        }
      }
    }
    for (const [entry, rel] of Object.entries(doc.consult_entries || {})) {
      if (!sharedFailed.has(rel) && !generated[rel] && !files.includes(rel) && !fs.existsSync(path.join(dir, rel))) {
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

module.exports = { loadCore, walk, label, agentSource, renderSharedWorker, SHARED_WORKER, renderSharedLead, SHARED_LEAD, parseSlots, renderSharedMode, SHARED_MODES, SHARED_ITERATE, RETIRED_MODES };
