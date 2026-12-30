import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { modeText } from './syn-mode-files.js';

const core = path.resolve(__dirname, '..', 'core');
const read = (rel) => fs.readFileSync(path.join(core, rel), 'utf8');

describe('PM mode can task the backend and front-end engineers as workstream leads', () => {
  it('PM mode gives both a workstream directory, not "review only"', () => {
    const pm = read('agents/syn/modes/pm/phase-3.md');
    expect(modeText(path.join(core, 'agents/syn'), 'pm')).not.toMatch(/(Backend|Front-end) Engineer: no directory/);
    expect(pm).toMatch(/Backend Engineer: `shards\/<workstream_name>\/`/);
    expect(pm).toMatch(/Front-end Engineer: `shards\/<workstream_name>\/`/);
  });

  for (const id of ['backend-engineer', 'frontend-engineer']) {
    it(`${id} has a lead build workflow wired into AGENT.md`, () => {
      const build = read(`agents/${id}/modes/build.md`);
      expect(build).toContain('{{protocol lead_contract}}');
      expect(build).toContain('{{protocol delegated_build}}');
      expect(build).toContain(`worker: ${id}`);
      expect(read(`agents/${id}/AGENT.md`)).toContain('# How Workstream Lead Mode Works');
      // The built lead subagent's prompt is the persona summary: it must point the lead at build.md.
      expect(read(`agents/${id}/persona-summary.md`)).toMatch(/Entry lead[\s\S]*`build\.md`/);
      // PM planning consults these engineers through `service` (no advise entry); it must handle the pre-check brief.
      expect(read(`agents/${id}/modes/service.md`)).toContain('You are in\nADVISORY MODE');
    });
  }
});
