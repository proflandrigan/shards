import { describe, it, expect } from 'vitest';
import fs from 'fs';
import path from 'path';
import { modeText } from './syn-mode-files.js';

const root = path.resolve(__dirname, '..');
const read = (rel) => fs.readFileSync(path.join(root, rel), 'utf8');

describe('PM mode launches workstream leads (issue 89)', () => {
  const file = (name) => read(`core/agents/syn/modes/pm/${name}.md`);
  const pm = modeText(path.join(root, 'core/agents/syn'), 'pm');
  const phase3 = file('phase-4');
  const p5 = file('phase-5');

  it('Phase 4 (Execution) uses {{lead and no {{fanout', () => {
    expect(phase3).toContain('{{lead ');
    expect(phase3).not.toContain('{{fanout');
    expect(phase3).toContain('WORKSTREAM LEAD');
    expect(phase3).toContain('**Delegation**');
  });

  it('Phase 4 runs small workstreams without a lead, once-only contract checks', () => {
    expect(phase3).toContain('no lead');
    expect(phase3).not.toContain('Execute all phases');
    expect(phase3).toContain('scope=<workstream dir>');
    expect(phase3).toContain('nobody runs it again');
    expect(p5).toContain('Do not re-run contract checks that passed at handoff');
    expect(p5).not.toContain('Does every contract in');
  });

  it('Phase 4 runs an [AR] workstream alone, as the one scheduling exception (its lease scopes every writer)', () => {
    expect(phase3).toContain('The one exception is an iterate-loop (`[AR]`) workstream, which runs alone (item 4)');
    expect(phase3).toContain('start nothing else until it has ended');
  });

  it('a contract change reaches the copies in project-specs.md, and a small revision goes through tasks_set', () => {
    expect(read('core/protocols/plan_drift.md')).toContain('updates the copied `### Design` and `### Contracts` rows');
    expect(phase3).not.toContain('re-dispatch the failed card');
  });

  it('a lead taking over a small workstream keeps its cards, and externally blocked work does not stop the review', () => {
    expect(phase3).toContain('`tasks_set` drops any card the new manifest leaves out');
    expect(p5).toContain('If the only workstreams left are blocked on something outside this session');
  });

  it('a lead executes what was written, gives workers the component specs and records checks it could not run', () => {
    const lead = read('core/modes/lead.md');
    expect(lead).toContain('Deliver results, not only files.');
    expect(lead).toContain('each notebook top to bottom in a fresh kernel');
    expect(lead).toContain('holding the Component specifications rules that apply to your cards');
    expect(lead).toContain('[`validation_checklist.md`](validation_checklist.md)');
    expect(lead).toContain('gets an `n/a` row with the reason');
    expect(lead).toContain('first run each with a row limit');
    expect(phase3).toContain('you still run what was built and write its answer or findings file');
    expect(p5).toContain('**Analytics Engineer** for SQL queries');
  });

  it('a resumed lead keeps verified cards, and Analytics Engineer SQL still gets an independent review', () => {
    expect(read('core/protocols/lead_contract.md')).toContain('register only the cards that remain');
    expect(file('resume')).toContain('say in its brief that it is resuming');
    expect(read('core/agents/syn/modes/pm.md')).toContain('**An existing PM project of any kind:** read [pm/resume.md](pm/resume.md) first');
    expect(p5).toContain('for joins and grain in the SQL an Analytics Engineer workstream built');
  });

  it('pm.md no longer fans out specialist copies', () => {
    expect(pm).not.toContain('{{fanout');
    expect(pm).not.toContain('{{protocol swarm}}');
  });

  it('lead_contract.md covers scope, verification and fallback', () => {
    const t = read('core/protocols/lead_contract.md');
    expect(t).toContain('name: lead-contract');
    expect(t).toContain('scope');
    expect(t).toContain('task_verify');
    expect(t).toContain('delegated_build');
    expect(t).toContain('Fallback:');
    expect(t).toContain('gate_request');
  });

  it('worker_contract.md keeps No delegation and names the lead contract', () => {
    const t = read('core/protocols/worker_contract.md');
    expect(t).toContain('No delegation');
    expect(t).toContain('lead_contract');
  });

  it('delegated_build.md has the strict fallback section and the PM section', () => {
    const t = read('core/protocols/delegated_build.md');
    const fb = t.slice(t.indexOf('## Sequential or inline fallback'));
    expect(fb).toContain('Fallback:');
    expect(fb).toContain('genuinely cannot be spawned');
    expect(t).toContain('## Leads under PM mode');
    expect(t).toContain('lead_contract');
  });
});
