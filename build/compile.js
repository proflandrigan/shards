'use strict';
// Compiler entry: compile({ target, coreDir, outDir, dev, strict }) -> { errors, files, report }.
// Pipeline: load core -> validate -> render every .md through the macro pass -> emit target layout.
const fs = require('fs');
const path = require('path');
const YAML = require('yaml');
const { loadCore, label, agentSource } = require('./core');
const { expandText } = require('./macros');
const { resolveMacro, fileContext } = require('./resolve');
const { render, TARGETS } = require('./render');
const { buildReport, formatTable } = require('./size');
const { emitTarget } = require('./emit');
const { checkActivation, checkEmitted, checkSkillRefs } = require('./activation-check');
const { lintNesting } = require('./lint-nesting');

const ROOT = path.resolve(__dirname, '..');
const CONSULT_LAYOUTS = ['split', 'merged'];
const STRICT_PATTERNS = [
  [/subagent_type/, 'subagent_type'], [/\.claude\//, '.claude/ path'], [/\/compact\b/, '/compact'],
  [/::ENDGATE::/, '::ENDGATE:: fence'], [/::GATE::/, '::GATE:: fence'],
  [/::AUTO-VERIFY::/, '::AUTO-VERIFY:: fence'], [/::ENDAUTO::/, '::ENDAUTO:: fence'],
];

function splitFrontmatter(text) {
  const m = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?/.exec(text);
  if (!m) return { meta: null, body: text, fmLines: 0 };
  let meta = null;
  try { meta = YAML.parse(m[1]); } catch (e) { meta = null; }
  return { meta, body: text.slice(m[0].length), fmLines: m[0].split('\n').length - 1, raw: m[1] };
}

// True when abs is an agent file generated at build time (the shared worker entry): it has no copy on disk,
// but the rendered output holds it at the same path, so links to it are valid.
function isGenerated(core, abs) {
  for (const a of core.agents.values()) {
    for (const rel of Object.keys(a.generated || {})) if (path.join(a.dir, rel) === abs) return true;
  }
  return false;
}

// Renders one source file. rel is posix path relative to coreDir.
const GATE_ID_RE = /^[a-z0-9]+(-[a-z0-9]+)*-phase-\d+(-\d+)?(\.[a-z0-9]+(-[a-z0-9]+)*)?$/;

function processFile(core, rel, text, { target, strict, consultLayout = 'split' }) {
  const errors = [];
  const file = label(path.join(core.coreDir, rel));
  const ctx = fileContext(rel);
  const add = (line, msg) => errors.push(`${file}:${line}: ${msg}`);
  const lines = text.split('\n');

  // links + strict checks on source lines
  let inFence = false;
  lines.forEach((ln, i) => {
    if (/^\s*(```|~~~)/.test(ln)) { inFence = !inFence; }
    if (!inFence && !/^\s*(```|~~~)/.test(ln)) {
      const re = /\[[^\]]*\]\(([^)\s]+)\)/g;
      let m;
      while ((m = re.exec(ln))) {
        const t = m[1];
        if (/^(https?:|mailto:|#|\/)/.test(t) || t.includes('{{')) continue;
        const p = t.split('#')[0];
        const abs = path.join(core.coreDir, path.dirname(rel), p);
        if (p && !fs.existsSync(abs) && !isGenerated(core, abs)) add(i + 1, `broken link '${t}'`);
      }
    }
    if (strict) for (const [re, what] of STRICT_PATTERNS) if (re.test(ln)) add(i + 1, `--strict: legacy ${what}`);
  });
  if (strict && /(^|\/)AGENT\.md$/.test(rel)) {
    const fm = splitFrontmatter(text);
    if (fm.raw) fm.raw.split('\n').forEach((ln, i) => { { if (/^model\s*:/.test(ln)) add(i + 2, '--strict: model pin in frontmatter (D7)'); if (/^tools\s*:/.test(ln)) add(i + 2, '--strict: host tool list in frontmatter (use capabilities in agent.yaml)'); } });
  }

  const seenGates = new Set();
  const out = expandText(text, (macro) => {
    const r = resolveMacro(macro, core, ctx);
    if (r.errors) { for (const e of r.errors) add(macro.line, e); return macro.raw; }
    if (r.model.macro === 'gate') {
      if (seenGates.has(r.model.id)) { add(macro.line, `duplicate gate id '${r.model.id}'`); return macro.raw; }
      seenGates.add(r.model.id);
      if (!GATE_ID_RE.test(r.model.id)) add(macro.line, `gate id '${r.model.id}' does not follow <agent>[-<mode>]-phase-<N>[.<name>]`);
    }
    return render(r.model, target, { consultLayout });
  });
  return { text: out, errors };
}

function compile({ target, coreDir = path.join(ROOT, 'core'), outDir, dev = false, strict = false, defaultAgent, bundleDeps = true, consultLayout }) {
  if (!TARGETS.includes(target)) return { errors: [`unknown target '${target}'; expected ${TARGETS.join('|')}`] };
  consultLayout = consultLayout || process.env.SHARDS_CONSULT_LAYOUT || 'split';
  if (!CONSULT_LAYOUTS.includes(consultLayout)) return { errors: [`unknown consult layout '${consultLayout}'; expected ${CONSULT_LAYOUTS.join('|')}`] };
  coreDir = path.resolve(coreDir);
  const core = loadCore(coreDir);
  const errors = [...core.errors];
  const rendered = new Map(); // out-relative path -> content
  const personas = new Map();
  const agentBodies = new Map();

  const handle = (rel, outRel, source) => {
    const full = path.join(coreDir, rel);
    if (!rel.endsWith('.md')) { rendered.set(outRel, fs.readFileSync(full)); return null; }
    const src = source !== undefined ? source : fs.readFileSync(full, 'utf8');
    const r = processFile(core, rel, src, { target, strict, consultLayout });
    errors.push(...r.errors);
    const sp = splitFrontmatter(r.text);
    const meta = sp.meta;
    const body = sp.body.replace(/^\n+/, '');
    rendered.set(outRel, body);
    return { meta, body };
  };

  for (const [id, a] of core.agents) {
    for (const f of a.files) {
      const res = handle(`agents/${id}/${f}`, `content/agents/${id}/${f}`, f.endsWith('.md') ? agentSource(a, f) : undefined);
      if (f === 'AGENT.md' && res) { agentBodies.set(id, res); personas.set(id, res.body); }
    }
  }
  for (const f of core.protocols) handle(`protocols/${f}`, `content/protocols/${f}`);
  for (const f of core.templates) handle(`templates/${f}`, `content/templates/${f}`);

  if (strict) {
    for (const [id, a] of core.agents) if (a.doc && 'model' in a.doc) errors.push(`${label(path.join(a.dir, 'agent.yaml'))}:1: --strict: model key in agent.yaml (D7)`);
  }
  if (!errors.length) {
    errors.push(...checkActivation(core));
    errors.push(...lintNesting(core, { target }));
  }
  if (errors.length) return { errors: [...new Set(errors)] };

  const report = buildReport(target, rendered, personas);
  const files = emitTarget({ target, core, rendered, agentBodies, report, dev, outDir: path.resolve(outDir), defaultAgent, bundleDeps, consultLayout });
  if (target === 'claude' || target === 'codex') {
    const emitErrs = [...checkEmitted(core, files, target, { consultLayout }), ...checkSkillRefs(core, files, target)];
    if (emitErrs.length) return { errors: emitErrs };
  }
  return { errors: [], files, report, table: formatTable(report) };
}

module.exports = { CONSULT_LAYOUTS, compile, processFile, splitFrontmatter };
