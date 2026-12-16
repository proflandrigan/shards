import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { createRequire } from 'module';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { fileURLToPath } from 'url';
const require = createRequire(import.meta.url);
const { compile } = require('../build/compile.js');

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const tmps = [];
const tmp = (name) => { const d = fs.mkdtempSync(path.join(os.tmpdir(), `shards-${name}-`)); tmps.push(d); return d; };

const readMcp = (dir) => JSON.parse(fs.readFileSync(path.join(dir, '.mcp.json'), 'utf8'));

describe('consultLayout build option', () => {
  let bogus; let merged; let mergedDir; let defDir; let def;
  beforeAll(() => {
    const prev = process.env.SHARDS_CONSULT_LAYOUT;
    delete process.env.SHARDS_CONSULT_LAYOUT;
    const coreDir = path.join(ROOT, 'core');
    bogus = compile({ target: 'claude', coreDir, outDir: tmp('bogus'), bundleDeps: false, consultLayout: 'bogus' });
    mergedDir = tmp('merged');
    merged = compile({ target: 'claude', coreDir, outDir: mergedDir, dev: true, bundleDeps: false, consultLayout: 'merged' });
    defDir = tmp('default');
    def = compile({ target: 'claude', coreDir, outDir: defDir, dev: true, bundleDeps: false });
    if (prev !== undefined) process.env.SHARDS_CONSULT_LAYOUT = prev;
  }, 120000);
  afterAll(() => { for (const d of tmps) fs.rmSync(d, { recursive: true, force: true }); });

  it('rejects an unknown layout', () => {
    expect(bogus.errors.some((e) => e.includes('unknown consult layout'))).toBe(true);
  }, 120000);

  it('merged sets SHARDS_CONSULT_LAYOUT in the dev .mcp.json env', () => {
    expect(merged.errors).toEqual([]);
    expect(readMcp(mergedDir).mcpServers.shards.env.SHARDS_CONSULT_LAYOUT).toBe('merged');
  }, 120000);

  it('default layout leaves the env unset', () => {
    expect(def.errors).toEqual([]);
    expect(readMcp(defDir).mcpServers.shards.env.SHARDS_CONSULT_LAYOUT).toBeUndefined();
  }, 120000);

  describe('merged consult layout (#119)', () => {
    const YAML = require('yaml');
    const { consultEntriesOf } = require('../build/emit.js');
    const { entrySubagent } = require('../build/render.js');
    const { consultSubagents } = require('../runtime/tools/list_agents.js');

    const loadAgents = () => fs.readdirSync(path.join(ROOT, 'core/agents'))
      .filter((id) => fs.existsSync(path.join(ROOT, 'core/agents', id, 'agent.yaml')))
      .map((id) => ({ id, doc: YAML.parse(fs.readFileSync(path.join(ROOT, 'core/agents', id, 'agent.yaml'), 'utf8')) }))
      .filter((a) => (a.doc.activation || []).includes('consult'));
    const names = (dir) => fs.readdirSync(path.join(dir, 'agents')).filter((f) => f.endsWith('.md')).map((f) => f.slice(0, -3)).sort();
    const read = (...p) => fs.readFileSync(path.join(...p), 'utf8');

    it('emits general, worker, one consult per agent and one shared verify (50 for core)', () => {
      const expected = ['verify'];
      for (const a of loadAgents()) {
        expected.push(a.id);
        if (Object.keys(a.doc.consult_entries || {}).includes('worker')) expected.push(`${a.id}-worker`);
        if (consultEntriesOf(a).length) expected.push(`${a.id}-consult`);
      }
      const got = names(mergedDir);
      expect(got).toEqual(expected.sort());
      expect(got.length).toBeLessThanOrEqual(50);
    }, 120000);

    it('each consult router lists exactly the agent\'s non-worker entries', () => {
      for (const a of loadAgents()) {
        const entries = consultEntriesOf(a);
        if (!entries.length) continue;
        const body = read(mergedDir, 'agents', `${a.id}-consult.md`);
        expect(body).toContain(`Valid entries: ${entries.join(', ')}.`);
        const headings = [...body.matchAll(/^## Entry: (\S+)/gm)].map((m) => m[1]);
        expect(headings).toEqual(entries);
      }
    }, 120000);

    it('each entry section is byte-identical to the rendered mode file the caller tells it to read', () => {
      // Mode files carry their own consult macros, which render per layout, so the reference is the merged build's
      // own rendered mode file (content/agents/<id>/<file>), not the split subagent prompt.
      for (const a of loadAgents()) {
        const entries = consultEntriesOf(a);
        if (!entries.length) continue;
        const mergedText = read(mergedDir, 'agents', `${a.id}-consult.md`);
        for (const e of entries) {
          const modeFile = read(mergedDir, 'content', 'agents', a.id, a.doc.consult_entries[e]).trim();
          const start = mergedText.indexOf(`## Entry: ${e}\n\n`);
          expect(start).toBeGreaterThanOrEqual(0);
          const rest = mergedText.slice(start + `## Entry: ${e}\n\n`.length);
          const next = rest.indexOf('\n\n---\n\n## Entry: ');
          const section = (next === -1 ? rest : rest.slice(0, next)).trim();
          expect(section, `${a.id} ${e}`).toBe(modeFile);
        }
      }
    }, 120000);

    it('split entry prompts embed the same rendered mode file (split reference unchanged)', () => {
      for (const a of loadAgents()) {
        for (const e of consultEntriesOf(a)) {
          const raw = read(defDir, 'agents', `${a.id}-${e}.md`);
          const modeFile = read(defDir, 'content', 'agents', a.id, a.doc.consult_entries[e]).trim();
          expect(raw.trimEnd().endsWith(modeFile), `${a.id} ${e}`).toBe(true);
        }
      }
    }, 120000);

    it('split layout is unchanged: one subagent per entry plus the shared verify', () => {
      const expected = ['verify'];
      for (const a of loadAgents()) {
        expected.push(a.id);
        for (const e of Object.keys(a.doc.consult_entries || {})) expected.push(`${a.id}-${e}`);
      }
      expect(names(defDir)).toEqual(expected.sort());
    }, 120000);

    it('entrySubagent and list_agents agree on names', () => {
      expect(entrySubagent('x', 'review', 'merged')).toBe('x-consult');
      expect(entrySubagent('x', 'worker', 'merged')).toBe('x-worker');
      expect(entrySubagent('x', 'review', 'split')).toBe('x-review');
      expect(consultSubagents('x', ['review', 'worker', 'advise'], 'merged')).toEqual(['x-consult', 'x-worker']);
      expect(consultSubagents('x', ['worker'], 'merged')).toEqual(['x-worker']);
      expect(consultSubagents('x', ['review'], 'split')).toEqual(['x-review']);
    }, 120000);

    it('merged consult macro names <id>-consult and asks for the Entry echo', () => {
      const m = read(mergedDir, 'content/agents/data-scientist/phases/phase-4.md');
      expect(m).toContain('run the `data-modeller-consult` subagent by name');
      expect(m).toContain('Its reply starts with "Entry: review"');
      const d = read(defDir, 'content/agents/data-scientist/phases/phase-4.md');
      expect(d).toContain('run the `data-modeller-review` subagent by name');
      expect(d).not.toContain('Its reply starts with');
    }, 120000);
  });
});

describe('consultLayout: codex, release env and env var (#119 review)', () => {
  const coreDir = path.join(ROOT, 'core');
  const withEnv = (val, fn) => {
    const prev = process.env.SHARDS_CONSULT_LAYOUT;
    if (val === undefined) delete process.env.SHARDS_CONSULT_LAYOUT; else process.env.SHARDS_CONSULT_LAYOUT = val;
    try { return fn(); } finally { if (prev === undefined) delete process.env.SHARDS_CONSULT_LAYOUT; else process.env.SHARDS_CONSULT_LAYOUT = prev; }
  };
  afterAll(() => { for (const d of tmps) fs.rmSync(d, { recursive: true, force: true }); });

  it('a merged codex build emits <id>-consult.toml and one verify.toml, no split entries', () => {
    const dir = tmp('codex-merged');
    const r = withEnv(undefined, () => compile({ target: 'codex', coreDir, outDir: dir, dev: true, bundleDeps: false, consultLayout: 'merged' }));
    expect(r.errors).toEqual([]);
    const files = fs.readdirSync(path.join(dir, '.codex/agents'));
    expect(files).toContain('verify.toml');
    expect(files).toContain('ml-engineer-consult.toml');
    expect(files).toContain('ml-engineer-worker.toml');
    expect(files.filter((f) => /-(advise|review|service|verify)\.toml$/.test(f))).toEqual([]);
  }, 120000);

  it('releaseMcp carries SHARDS_CONSULT_LAYOUT only for merged', () => {
    const { releaseMcp } = require('../build/package.js');
    expect(releaseMcp({ consultLayout: 'merged' }).mcpServers.shards.env.SHARDS_CONSULT_LAYOUT).toBe('merged');
    expect(releaseMcp({ consultLayout: 'split' }).mcpServers.shards.env.SHARDS_CONSULT_LAYOUT).toBeUndefined();
    expect(releaseMcp().mcpServers.shards.env.SHARDS_CONSULT_LAYOUT).toBeUndefined();
  });

  it('the build env var picks the layout, and an explicit option wins over it', () => {
    const envDir = tmp('env-merged');
    const r1 = withEnv('merged', () => compile({ target: 'claude', coreDir, outDir: envDir, dev: true, bundleDeps: false }));
    expect(r1.errors).toEqual([]);
    expect(fs.existsSync(path.join(envDir, 'agents/ml-engineer-consult.md'))).toBe(true);
    const optDir = tmp('env-override');
    const r2 = withEnv('merged', () => compile({ target: 'claude', coreDir, outDir: optDir, dev: true, bundleDeps: false, consultLayout: 'split' }));
    expect(r2.errors).toEqual([]);
    expect(fs.existsSync(path.join(optDir, 'agents/ml-engineer-consult.md'))).toBe(false);
    expect(fs.existsSync(path.join(optDir, 'agents/ml-engineer-review.md'))).toBe(true);
  }, 120000);
});
