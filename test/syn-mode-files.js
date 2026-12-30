// PM and Panel Review modes are split over a core file and one file per phase.
import fs from 'node:fs';
import path from 'node:path';

const phases = (dir, count) => Array.from({ length: count }, (_, n) => `modes/${dir}/phase-${n}.md`);

export const MODE_FILES = {
  pm: ['modes/pm/jira.md', 'modes/pm/resume.md', ...phases('pm', 7), 'modes/pm/workstreams_json.md', 'modes/pm.md'],
  panel_review: ['modes/panel_review.md', ...phases('panel_review', 7)],
};

// All files of a mode, in reading order. Throws (ENOENT) if one is missing.
export const modeText = (synDir, mode) => MODE_FILES[mode].map((rel) => fs.readFileSync(path.join(synDir, rel), 'utf8')).join('\n');
