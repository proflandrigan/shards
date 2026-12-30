import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { createRequire } from 'module';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { fileURLToPath } from 'url';
const require = createRequire(import.meta.url);
const { compile } = require('../build/compile.js');
const { loadCore } = require('../build/core.js');
const { consultEntriesOf } = require('../build/emit.js');

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CORE = path.join(ROOT, 'core');
const tmps = [];
const tmp = (name) => { const d = fs.mkdtempSync(path.join(os.tmpdir(), `shards-${name}-`)); tmps.push(d); return d; };

const read = (...p) => fs.readFileSync(path.join(...p), 'utf8');
const mdUnder = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
  const p = path.join(dir, e.name);
  if (e.isDirectory()) return mdUnder(p);
  return e.name.endsWith('.md') ? [p] : [];
});
const contentFiles = (out) => mdUnder(path.join(out, 'content'));

describe('subagents are not told to read text already in their prompt (#143)', () => {
  const dirs = {};
  const results = {};
  let agents;
  beforeAll(() => {
    const prev = process.env.SHARDS_CONSULT_LAYOUT;
    delete process.env.SHARDS_CONSULT_LAYOUT;
    const builds = { split: ['claude', 'split'], merged: ['claude', 'merged'], codex: ['codex', 'split'], skills: ['skills', 'split'] };
    for (const [name, [target, consultLayout]] of Object.entries(builds)) {
      dirs[name] = tmp(`single-load-${name}`);
      results[name] = compile({ target, coreDir: CORE, outDir: dirs[name], bundleDeps: false, consultLayout });
    }
    if (prev !== undefined) process.env.SHARDS_CONSULT_LAYOUT = prev;
    agents = [...loadCore(CORE).agents.values()].filter((a) => (a.doc.activation || []).includes('consult'));
  }, 120000);
  afterAll(() => { for (const d of tmps) fs.rmSync(d, { recursive: true, force: true }); });

  const EMBEDDING = ['split', 'merged', 'codex'];

  it('builds cleanly', () => {
    for (const r of Object.values(results)) expect(r.errors).toEqual([]);
  });

  it('claude and codex launch lines do not tell an entry subagent to read its own file', () => {
    for (const name of EMBEDDING) {
      const offenders = contentFiles(dirs[name]).filter((f) => /Entry (?!lead\b|review_lead\b)[a-z_]+: read /.test(read(f)));
      expect(offenders, name).toEqual([]);
    }
  });

  it('delegate text points workers at their built-in instructions', () => {
    for (const name of EMBEDDING) {
      // "followed by the card JSON" is delegate-only text; fanout launch lines say "plus its card".
      const texts = contentFiles(dirs[name]).map((f) => read(f)).filter((t) => t.includes('followed by the card JSON'));
      expect(texts.length, name).toBeGreaterThan(0);
      for (const t of texts) {
        const total = t.split('followed by the card JSON').length - 1;
        const builtIn = t.match(/"Entry worker: follow your built-in worker instructions \(only if you have none, read [^"]+\)" followed by the card JSON/g) || [];
        expect(builtIn.length, name).toBe(total);
      }
    }
  });

  it('skills, which embeds nothing, never refers to built-in instructions', () => {
    expect(contentFiles(dirs.skills).filter((f) => read(f).includes('follow your built-in'))).toEqual([]);
  });

  it('split entry prompts say their instructions are already loaded and name the source', () => {
    const layouts = [
      ['claude', (n) => read(dirs.split, 'agents', `${n}.md`), '${CLAUDE_PLUGIN_ROOT}/content'],
      ['codex', (n) => read(dirs.codex, '.codex', 'agents', `${n}.toml`), 'content'],
    ];
    for (const [target, prompt, root] of layouts) {
      for (const a of agents) {
        for (const [entry, file] of Object.entries(a.doc.consult_entries || {})) {
          const body = prompt(`${a.id}-${entry}`);
          const label = `${target} ${a.id} ${entry}`;
          expect(body, label).toContain('instructions are complete below; do not read them again');
          expect(body, label).toContain(`Source, for resolving relative paths only: ${root}/agents/${a.id}/${file}`);
          if (entry === 'worker') expect(body, label).toContain('where they say to read the `worker_contract` protocol, use that copy and do not open the file');
        }
      }
    }
  });

  it('merged consult prompts list the source of every entry', () => {
    for (const a of agents) {
      const entries = consultEntriesOf(a);
      if (!entries.length) continue;
      const body = read(dirs.merged, 'agents', `${a.id}-consult.md`);
      expect(body, a.id).toContain("Each section below is that entry's complete instructions; do not read them again.");
      for (const e of entries) {
        expect(body).toContain(`- ${e}: \${CLAUDE_PLUGIN_ROOT}/content/agents/${a.id}/${a.doc.consult_entries[e]}`);
      }
    }
  });

  it('the shared verifier says both of its documents are included', () => {
    for (const body of [read(dirs.split, 'agents', 'verify.md'), read(dirs.codex, '.codex', 'agents', 'verify.toml')]) {
      expect(body).toContain('both included in full below; do not read them again');
      expect(body).toContain('Where the contract says to read the `review_execution` protocol, use the copy below');
    }
  });

  it('lead launch lines still name their files', () => {
    const texts = contentFiles(dirs.split).map((f) => read(f));
    expect(texts.some((t) => /Entry lead: read \S+lead_contract\.md first/.test(t))).toBe(true);
    expect(texts.some((t) => /Entry review_lead: read \S+review_lead_contract\.md first/.test(t))).toBe(true);
  });
});
