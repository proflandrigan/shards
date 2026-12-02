import { describe, it, expect } from 'vitest';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { execFileSync, spawnSync } from 'child_process';
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const cc = require('../runtime/gates/confirm-command.js');
const G = require('../runtime/gates');
const { StateStore } = require('../runtime/state/store');
// Same quoting rule as runtime/gates/confirm-command.js (Windows paths contain backslashes).
const q = (s) => (/[\s"'$`\\]/.test(s) ? JSON.stringify(s) : s);
const SCRIPT = path.join(__dirname, '..', 'runtime', 'gates', 'confirm-cli.js');

describe('operator confirm command (issue #105)', () => {
  it('prints the runtime confirm-cli.js by absolute path, never an npx dist-tag', () => {
    expect(cc.confirmCommand('g1', 'k')).toBe(`node ${q(SCRIPT)} g1 --session k`);
    expect(cc.confirmCommand('g1', 'k', { changes: true, root: '/p x' })).toBe(`node ${q(SCRIPT)} g1 --session k --changes "<note>" --root "/p x"`);
    const lines = cc.operatorConfirmLines('g', 'k').join('\n');
    expect(lines).not.toContain('npx');
    expect(lines).not.toContain('@next');
    expect(lines).toContain('add --root <project>');
    expect(lines).toMatch(/ask them for the command's output/);
    expect(cc.operatorConfirmLines('g', 'k', { root: '/r' }).join('\n')).not.toContain('add --root');
  });

  it('the script it names exists in runtime/ (so it ships with every install)', () => {
    expect(fs.existsSync(cc.confirmScript())).toBe(true);
    expect(cc.confirmScript()).toBe(SCRIPT);
  });

  it('repo checkout still has the full CLI form available', () => {
    const d = fs.mkdtempSync(path.join(os.tmpdir(), 'cc-'));
    fs.mkdirSync(path.join(d, 'runtime'));
    expect(cc.localConfirmCommand('g', 'k', { runtimeDir: path.join(d, 'runtime') })).toBeNull();
    fs.mkdirSync(path.join(d, 'cli'));
    fs.writeFileSync(path.join(d, 'cli', 'shards.js'), '');
    expect(cc.localConfirmCommand('g', 'k', { runtimeDir: path.join(d, 'runtime') })).toBe(`node ${q(path.join(d, 'cli', 'shards.js'))} gates confirm g --session k`);
  });

  it('confirm-cli.js confirms a pending gate and logs it (operator-cli tier)', async () => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'cc-run-'));
    const state = new StateStore(root, 'k1');
    const frame = { id: 'f1', agent: 'syn', phase: 1, project: 'p' };
    await G.requestGate({ root, sessionKey: 'k1', state }, { frame, id: 'syn-amend-1', kind: 'checkpoint', phase: 1, summary: 's', record_ref: 'r' });
    const cwd = os.tmpdir();
    const bad = spawnSync(process.execPath, [SCRIPT, 'nope', '--root', root], { cwd, encoding: 'utf8' });
    expect(bad.status).toBe(1);
    expect(bad.stderr).toContain("no session has a pending gate 'nope'");
    const out = execFileSync(process.execPath, [SCRIPT, 'syn-amend-1', '--session', 'k1', '--root', root], { cwd, encoding: 'utf8' });
    expect(out).toContain('gate syn-amend-1 (session k1): confirmed');
    const g = G.getGate({ root, sessionKey: 'k1' }, 'syn-amend-1');
    expect(g.status).toBe('confirmed');
    expect(g.proof.tier).toBe('operator-cli');
    expect(fs.readFileSync(path.join(root, '.shards', 'state', 'gate-operator.log.jsonl'), 'utf8')).toContain('"gate":"syn-amend-1"');
  });

  it('no runtime message still prints node cli/shards.js or npx @next', () => {
    const files = ['gates/tier1.js', 'gates/machine.js', 'gates/confirm-command.js', 'tools/load_phase.js'].map((f) => path.join(__dirname, '..', 'runtime', f));
    for (const f of files) {
      const s = fs.readFileSync(f, 'utf8');
      expect(s).not.toContain('node cli/shards.js gates confirm');
      expect(s).not.toContain("'@proflandrigan/shards@next'");
    }
  });
});
