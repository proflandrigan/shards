import { describe, expect, it } from 'vitest';
import { createRequire } from 'node:module';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const require = createRequire(import.meta.url);
const { compile } = require('../build/compile.js');

describe.each(['claude', 'codex', 'skills'])('Jira work in PM mode on %s', (target) => {
  it('routes issues and epics to PM mode, which holds the whole Jira workflow', () => {
    const out = fs.mkdtempSync(path.join(os.tmpdir(), 'shards-pm-jira-'));
    try {
      expect(compile({ target, outDir: out, bundleDeps: false }).errors).toEqual([]);
      const syn = path.join(out, 'content/agents/syn');
      const flat = (rel) => fs.readFileSync(path.join(syn, rel), 'utf8').replace(/\s+/g, ' ');
      const agent = flat('AGENT.md');
      const resume = flat('modes/pm/resume.md');

      // Epic Captain is gone: one route, for issues and epics alike.
      expect(fs.existsSync(path.join(syn, 'modes/epic_captain.md'))).toBe(false);
      expect(agent).not.toMatch(/Epic Captain|\[E\]/);
      expect(agent).toContain('whether it is a single issue or an epic');
      expect(agent).toContain('the user names a shard (hand the issue to it)');

      const jira = flat('modes/pm/jira.md');
      expect(jira.startsWith('# Starting from a Jira issue or epic')).toBe(true);
      expect(jira).toContain('protocols/jira_issue.md');
      expect(jira).toContain('**Short path**');
      expect(jira).toContain('Present the plan at the Phase 2 gate');
      // The short path skips Phase 0 Step 4's gate, not its files: without them there is no PM project to resume.
      expect(jira).toContain('three files as Phase 0 Step 4 describes');
      expect(jira).toContain('fill `{{DESIGN_APPROVED_DATE}}`');
      expect(jira).toContain('the blocked or unresolved issues');
      expect(jira).toContain('**Full path**');
      expect(jira).toContain('follow pagination until exhausted');
      expect(jira).toContain('hold the entire workstream');
      expect(jira).toContain('A verified handoff can satisfy a local dependency');
      expect(jira).toContain('wait for that observed event');
      expect(resume).toContain('Rejoin a live lead');
      expect(resume).toContain('without calling `tasks_set` again');
      expect(jira).toContain('Syn asks in chat');
      expect(jira).toContain('protocols/external_writes.md');
      expect(jira).not.toContain('gate_request('); // it reuses the phase gates, it adds none
      expect(resume).not.toContain('gate_request(');
      // A workstream without a lead still gets the specialist's lead workflow.
      expect(flat('modes/pm/phase-4.md')).toContain('`agents/<specialist>/modes/lead.md`');
    } finally {
      fs.rmSync(out, { recursive: true, force: true });
    }
  });
});
