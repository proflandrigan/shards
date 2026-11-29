import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(__dirname, '..');
const AGENTS = path.join(ROOT, 'core', 'agents');
const agents = fs.readdirSync(AGENTS).filter((d) => fs.existsSync(path.join(AGENTS, d, 'AGENT.md')));

describe('shared communication rules', () => {
  it('the protocol exists and stays concise', () => {
    const s = fs.readFileSync(path.join(ROOT, 'core', 'protocols', 'communication.md'), 'utf8');
    expect(s).toMatch(/^name: shared-communication-rules$/m);
    expect(s.split('\n').length).toBeLessThan(40);
  });

  it.each(agents)('%s: pulls in the communication rules', (agent) => {
    expect(fs.readFileSync(path.join(AGENTS, agent, 'AGENT.md'), 'utf8')).toContain('{{protocol communication}}');
  });
});
