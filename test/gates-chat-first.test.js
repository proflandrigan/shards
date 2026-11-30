import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { createRequire } from 'module';
import fs from 'fs';
import os from 'os';
import path from 'path';
const require = createRequire(import.meta.url);
const { Client } = require('@modelcontextprotocol/sdk/client/index.js');
const { InMemoryTransport } = require('@modelcontextprotocol/sdk/inMemory.js');
const { ElicitRequestSchema } = require('@modelcontextprotocol/sdk/types.js');
const { createServer } = require('../runtime/server');
const { pushFrame } = require('../runtime/stack');
const gates = require('../runtime/gates');
const series = require('../runtime/gates/series');
const { handler: promptHook } = require('../hooks/user-prompt-submit');

let root; let srv; let calls; const clients = [];
const session = () => ({ root, sessionKey: 's1', state: srv.state });
const A = { id: 'rev-1', kind: 'confirm', phase: 1, summary: 'one', record_ref: 'r.md', series: 'pr-9', confirm_via: 'chat' };
const B = { ...A, id: 'rev-2', summary: 'two' };
const say = (text) => promptHook({ sessionId: 's1', prompt: text, host: 'claude' }, root);

beforeEach(async () => {
  calls = 0;
  root = fs.mkdtempSync(path.join(os.tmpdir(), 'gcf-'));
  srv = createServer({ root, sessionKey: 's1' });
  await pushFrame(srv.state, { agent: 'data-analyst', project: 'p' });
});
afterEach(async () => { for (const c of clients.splice(0)) await c.close(); fs.rmSync(root, { recursive: true, force: true }); });

async function connect() {
  const [a, b] = InMemoryTransport.createLinkedPair();
  const client = new Client({ name: 't', version: '0' }, { capabilities: { elicitation: {} } });
  client.setRequestHandler(ElicitRequestSchema, async () => { calls += 1; return { action: 'decline' }; });
  await srv.server.connect(b);
  await client.connect(a);
  clients.push(client);
  return client;
}
const body = (r) => r.content[1].text;
const data = (r) => JSON.parse(body(r).slice(body(r).indexOf('\n\n{') + 2));
const req = (c, args) => c.callTool({ name: 'gate_request', arguments: args });
const conf = (c, id, user_reply, decision = 'confirmed') => c.callTool({ name: 'gate_confirm', arguments: { id, decision, user_reply } });

describe('chat-first confirmation', () => {
  it('skips the form when prompts are recorded', async () => {
    await say('start');
    const c = await connect();
    const r = await req(c, A);
    expect(calls).toBe(0);
    expect(data(r)).toMatchObject({ status: 'pending', confirm_via: 'chat' });
    expect(body(r)).toContain('FINAL chat message');
  });
  it('falls back to the form without a prompt record', async () => {
    const c = await connect();
    const r = await req(c, A);
    expect(calls).toBe(1);
    expect(data(r).chat_fallback).toContain('no UserPromptSubmit record');
    expect(data(r).status).toBe('pending');
  });
  it('a recorded reply confirms with tier chat-reply and does not grant on plain y', async () => {
    await say('start');
    const c = await connect();
    await req(c, A);
    await say('y');
    const r = await conf(c, 'rev-1', 'y');
    expect(r.isError).toBeFalsy();
    expect(gates.getGate(session(), 'rev-1').proof.tier).toBe('chat-reply');
    expect(series.get(session(), 'pr-9')).toBeNull();
    expect(data(r).series_granted).toBeUndefined();
  });
  it('"y all" grants the series and the next gate auto-confirms', async () => {
    await say('start');
    const c = await connect();
    await req(c, A);
    await say('y all');
    const r = await conf(c, 'rev-1', 'y all');
    expect(data(r).series_granted).toBe('pr-9');
    expect(body(r)).toContain('Series pr-9 approved');
    const rb = await req(c, B);
    expect(data(rb)).toMatchObject({ result: 'confirmed', tier: 'series', approved_by: 'rev-1' });
    expect(calls).toBe(0);
  });
  it('refuses a reply that does not match the recorded prompt', async () => {
    await say('start');
    const c = await connect();
    await req(c, A);
    await say('hmm');
    const r = await conf(c, 'rev-1', 'y all');
    expect(r.isError).toBe(true);
    expect(gates.getGate(session(), 'rev-1').status).toBe('pending');
    expect(series.get(session(), 'pr-9')).toBeNull();
  });
});
