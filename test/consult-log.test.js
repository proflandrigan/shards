import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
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

describe('consult log in the hook handlers', () => {
  const host = require('../hooks/lib/host');
  const pre = require('../hooks/pre-tool-use');
  const stop = require('../hooks/subagent-stop');
  const enforce = require('../hooks/lib/enforce');
  const clog = require('../hooks/lib/consult-log');
  const SID = '44444444-4444-4444-8444-444444444444';
  let tmp;
  beforeEach(() => { tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'consult-log-hook-')); });
  afterEach(() => { vi.restoreAllMocks(); fs.rmSync(tmp, { recursive: true, force: true }); });

  const norm = (extra) => host.normalize({ session_id: SID, cwd: tmp, ...extra }, { SHARDS_HOST: 'claude-code' });
  const spawn = (extra = {}) => norm({ hook_event_name: 'PreToolUse', tool_use_id: 'tu1', tool_name: 'Agent', tool_input: { subagent_type: 'shards:ml-engineer-consult', prompt: 'Entry review: read x first' }, ...extra });
  const stopOf = (extra = {}) => norm({ hook_event_name: 'SubagentStop', ...extra });
  const logPath = () => path.join(tmp, '.shards', 'consult-log.jsonl');
  const lines = () => (fs.existsSync(logPath()) ? fs.readFileSync(logPath(), 'utf8').trim().split('\n').map((l) => JSON.parse(l)) : []);

  it('PreToolUse logs a consult spawn after deciding, leaves the output unchanged and never writes events.jsonl', async () => {
    expect(await pre.handler(spawn(), tmp)).toBe('');
    expect(lines()).toEqual([expect.objectContaining({ event: 'spawn', session: SID, valid: true, decision: null, tool_use_id: 'tu1', by: 'main' })]);
    expect(fs.existsSync(path.join(tmp, '.shards', 'events.jsonl'))).toBe(false);
  });
  it('a spawn the hook denies is logged with decision deny', async () => {
    vi.spyOn(enforce, 'enforce').mockResolvedValue({ deny: 'blocked for the test' });
    const out = await pre.handler(spawn(), tmp);
    expect(JSON.parse(out).hookSpecificOutput.permissionDecision).toBe('deny');
    expect(lines()[0].decision).toBe('deny');
  });
  it('non-consult tool calls write no log', async () => {
    await pre.handler(norm({ hook_event_name: 'PreToolUse', tool_name: 'Read', tool_input: { file_path: 'x' } }), tmp);
    await pre.handler(spawn({ tool_input: { subagent_type: 'shards:ml-engineer-review', prompt: 'Entry review: x' } }), tmp);
    expect(lines()).toEqual([]);
  });
  it('a logging failure is swallowed and does not change the PreToolUse decision', async () => {
    vi.spyOn(clog, 'logSpawn').mockRejectedValue(new Error('disk full'));
    expect(await pre.handler(spawn(), tmp)).toBe('');
    expect(fs.readFileSync(path.join(tmp, '.shards', 'state', 'hook-errors.log'), 'utf8')).toContain('disk full');
  });
  it('SubagentStop logs consult and verifier stops only', async () => {
    await stop.handler(stopOf({ agent_id: 'v1', agent_type: 'shards:verify' }), tmp);
    await stop.handler(stopOf({ agent_id: 'c1', agent_type: 'shards:ml-engineer-consult' }), tmp);
    await stop.handler(stopOf({ agent_id: 'l1', agent_type: 'shards:ml-engineer' }), tmp);
    await stop.handler(stopOf({ agent_type: 'shards:verify' }), tmp);
    expect(lines().map((l) => [l.event, l.subagent, l.agent_id])).toEqual([['stop', 'shards:verify', 'v1'], ['stop', 'shards:ml-engineer-consult', 'c1']]);
  });
  it('a SubagentStop logging failure is swallowed', async () => {
    vi.spyOn(clog, 'logStop').mockRejectedValue(new Error('disk full'));
    expect(await stop.handler(stopOf({ agent_id: 'v1', agent_type: 'shards:verify' }), tmp)).toBe('');
  });
});
