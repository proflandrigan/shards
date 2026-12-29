import { describe, it, expect } from 'vitest';
import { createRequire } from 'module';
import fs from 'fs';
import path from 'path';
const require = createRequire(import.meta.url);
const { loadCore } = require('../build/core.js');

// #120: review.md and advise.md moved from per-agent copies to shared templates (core/modes/) plus per-agent domain
// files. The fixture holds every bullet, numbered item, ### heading and table row of the per-agent copies as they
// were before the move; each must still appear in the rendered entry, so no domain check was lost. The "Researcher
// consultation is mandatory" lines name the Statistician since statistical review moved there.
const FIXTURE = JSON.parse(fs.readFileSync(path.resolve('test/fixtures/mode-domain-lines.json'), 'utf8'));

// Skeleton lines deliberately reworded or dropped when the copies were templated (agent/mode -> lines): the
// review-file "not reviewed" header line is now the template's `- **Files not reviewed:**`, and two advise files had
// their own wording of the template-supplied "Conversational first" rule.
const IN_SCOPE = '- **Files in scope not reviewed:** {{FILES_NOT_REVIEWED — or "None"}}';
const WITH_REASON = '- **Not reviewed:** {{FILES_NOT_REVIEWED_WITH_REASON — or "None"}}';
const SKELETON_CHANGES = {
  'analytics-engineer/review': [IN_SCOPE],
  'bi-engineer/review': [IN_SCOPE],
  'data-analyst/review': [IN_SCOPE],
  'data-scientist/review': [IN_SCOPE],
  'ai-engineer/review': [WITH_REASON],
  'applied-ml-scientist/review': [WITH_REASON],
  'deep-learning-engineer/review': [WITH_REASON],
  'applied-ml-scientist/advise': ['- **Conversational first.** This is a discussion, not a report. Help the user think'],
  'deep-learning-engineer/advise': ['- **Conversational first.** This is a discussion, not a report. Engage precisely with the'],
};

describe('shared review/advise templates keep every domain line', () => {
  const core = loadCore(path.resolve('core'));

  it('real core loads without errors', () => {
    expect(core.errors).toEqual([]);
  });

  for (const [key, lines] of Object.entries(FIXTURE)) {
    it(`${key}: every captured line is still rendered`, () => {
      const [id, mode] = key.split('/');
      const agent = core.agents.get(id);
      expect(agent, `agent ${id}`).toBeTruthy();
      const text = agent.generated[`modes/${mode}.md`];
      expect(text, `${id} ${mode} entry is rendered from the shared template`).toBeTypeOf('string');
      const rendered = new Set(text.split('\n').map((l) => l.trim()));
      const allowed = new Set(SKELETON_CHANGES[key] || []);
      const missing = lines.filter((l) => !rendered.has(l) && !allowed.has(l));
      expect(missing).toEqual([]);
    });
  }
});
