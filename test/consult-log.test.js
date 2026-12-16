import { describe, it, expect } from 'vitest';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { createRequire } from 'module';

const require = createRequire(import.meta.url);
const { spawnRecord, stopRecord, logSpawn } = require('../hooks/lib/consult-log');

const agents = new Map([['ml-engineer', { id: 'ml-engineer', consult_entries: { review: 'modes/review.md', advise: 'modes/advise.md' } }]]);
const call = (subagent_type, prompt, extra = {}) => ({ toolName: 'Agent', toolInput: { subagent_type, prompt }, ...extra });

describe('consult log', () => {
  it('records a valid spawn', () => {
    const r = spawnRecord(call('shards:ml-engineer-consult', 'Entry review: read x first'), agents);
    expect(r).toMatchObject({ valid: true, entry: 'review', agent: 'ml-engineer', by: 'main' });
  });
  it('flags an unknown entry', () => {
    expect(spawnRecord(call('shards:ml-engineer-consult', 'Entry service: read x'), agents).valid).toBe(false);
  });
  it('flags a missing Entry line', () => {
    const r = spawnRecord(call('shards:ml-engineer-consult', 'just do it'), agents);
    expect(r.entry).toBe(null);
    expect(r.valid).toBe(false);
  });
  it('flags an unknown agent', () => {
    expect(spawnRecord(call('shards:nope-consult', 'Entry review: x'), agents).valid).toBe(false);
  });
  it('ignores non-consult calls', () => {
    expect(spawnRecord(call('shards:ml-engineer-review', 'Entry review: x'), agents)).toBe(null);
    expect(spawnRecord({ toolName: 'Read', toolInput: { subagent_type: 'shards:ml-engineer-consult' } }, agents)).toBe(null);
  });
  it('stopRecord covers verifier and consult only', () => {
    expect(stopRecord({ agentId: 'a1', agentType: 'shards:verify' })).toBeTruthy();
    expect(stopRecord({ agentId: 'a1', agentType: 'shards:ml-engineer-consult' })).toBeTruthy();
    expect(stopRecord({ agentId: 'a1', agentType: 'shards:ml-engineer' })).toBe(null);
    expect(stopRecord({ agentType: 'shards:verify' })).toBe(null);
  });
  it('logSpawn appends a line', async () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'consult-log-'));
    await logSpawn(call('shards:data-modeller-consult', 'Entry review: read x', { sessionId: 's1' }), tmp);
    const lines = fs.readFileSync(path.join(tmp, '.shards/consult-log.jsonl'), 'utf8').trim().split('\n');
    expect(lines).toHaveLength(1);
    expect(JSON.parse(lines[0]).valid).toBe(true);
  });
});
