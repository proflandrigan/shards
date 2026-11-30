import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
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
const tier3 = require('../runtime/gates/tier3');

let root; let srv; const clients = [];
const session = () => ({ root, sessionKey: 's1', state: srv.state });
const A = { id: 'rev-1', kind: 'confirm', phase: 1, summary: 'thread one', record_ref: 'r.md', series: 'pr-9', requires_human: true };
const B = { ...A, id: 'rev-2', summary: 'thread two' };

beforeEach(async () => {
  root = fs.mkdtempSync(path.join(os.tmpdir(), 'gsr-'));
  srv = createServer({ root, sessionKey: 's1' });
  await pushFrame(srv.state, { agent: 'data-analyst', project: 'p' });
});
afterEach(async () => { vi.restoreAllMocks(); for (const c of clients.splice(0)) await c.close(); fs.rmSync(root, { recursive: true, force: true }); });

async function connect(handler) {
  const [a, b] = InMemoryTransport.createLinkedPair();
  const client = new Client({ name: 't', version: '0' }, { capabilities: { elicitation: {} } });
  client.setRequestHandler(ElicitRequestSchema, handler);
  await srv.server.connect(b);
  await client.connect(a);
  clients.push(client);
  return client;
}
const body = (r) => r.content[1].text;
const data = (r) => JSON.parse(body(r).slice(body(r).indexOf('\n\n{') + 2));
const req = (c, args) => c.callTool({ name: 'gate_request', arguments: args });
const answer = (decision) => ({ action: 'accept', content: { decision } });

describe('series form options', () => {
  it('offers approve_series only for confirm gates with a series', async () => {
    const seen = [];
    const c = await connect(async (r) => { seen.push(r.params.requestedSchema.properties.decision.enum); return answer('approve'); });
    await req(c, A);
    await req(c, { id: 'plain', kind: 'confirm', phase: 1, summary: 's', record_ref: 'r.md' });
    await req(c, { id: 'ph', kind: 'phase', phase: 1, summary: 's', record_ref: 'r.md' });
    expect(seen[0]).toEqual(['approve', 'approve_series', 'request_changes']);
    expect(seen[1]).toEqual(['approve', 'request_changes']);
    expect(seen[2]).toEqual(['approve', 'request_changes']);
  });
  it('series on a phase gate is a tool error', async () => {
    const c = await connect(async () => answer('approve'));
    const r = await req(c, { id: 'ph', kind: 'phase', phase: 1, summary: 's', record_ref: 'r.md', series: 'x' });
    expect(r.isError).toBe(true);
    expect(r.content.map((x) => x.text).join('\n')).toContain('series is only allowed on kind=confirm gates');
    expect(gates.getGate(session(), 'ph')).toBeNull();
  });
  it('machine.requestGate persists series', async () => {
    const c = await connect(async () => ({ action: 'decline' }));
    await req(c, A);
    expect(gates.getGate(session(), A.id).series).toBe('pr-9');
  });
});

describe('series grant and consume', () => {
  it('approve_series confirms A and later gates in the series skip the form', async () => {
    let calls = 0;
    const c = await connect(async () => { calls += 1; return answer('approve_series'); });
    const ra = await req(c, A);
    expect(data(ra)).toMatchObject({ result: 'confirmed', tier: 'elicitation', series_granted: 'pr-9' });
    expect(body(ra)).toContain('Series pr-9 approved');
    expect(series.get(session(), 'pr-9')).toMatchObject({ gate_id: 'rev-1', used: 0, max: 50 });
    const rb = await req(c, B);
    expect(calls).toBe(1);
    expect(data(rb)).toMatchObject({ result: 'confirmed', tier: 'series', series: 'pr-9', approved_by: 'rev-1' });
    expect(body(rb)).toContain('confirmed under series pr-9 (approved at rev-1; 1/50 used)');
    expect(gates.getGate(session(), B.id).proof).toMatchObject({ tier: 'series', approved_by: 'rev-1' });
  });
  it('plain approve does not grant', async () => {
    let calls = 0;
    const c = await connect(async () => { calls += 1; return answer('approve'); });
    await req(c, A); await req(c, B);
    expect(calls).toBe(2);
    expect(series.get(session(), 'pr-9')).toBeNull();
  });
  it('a different series name prompts again', async () => {
    let calls = 0;
    const c = await connect(async () => { calls += 1; return answer('approve_series'); });
    await req(c, A);
    await req(c, { ...B, series: 'pr-10' });
    expect(calls).toBe(2);
  });
  it('a different frame scope prompts again', async () => {
    let calls = 0;
    const c = await connect(async () => { calls += 1; return { action: 'decline' }; });
    await series.grant(session(), 'pr-9', { gateId: 'rev-1', frame: { agent: 'data-analyst', project: 'p' } });
    await pushFrame(srv.state, { agent: 'ml-engineer', project: 'p' });
    const r = await req(c, B);
    expect(calls).toBe(1);
    expect(data(r).status).toBe('pending');
  });
  it('max is enforced', async () => {
    const f = { agent: 'data-analyst', project: 'p' };
    await series.grant(session(), 's', { gateId: 'g', frame: f, max: 2, ttlMs: 60000 });
    expect(await series.consume(session(), 's', f)).toMatchObject({ used: 1 });
    expect(await series.consume(session(), 's', f)).toMatchObject({ used: 2 });
    expect(await series.consume(session(), 's', f)).toBeNull();
  });
  it('expiry is enforced and expired grants are deleted', async () => {
    const f = { agent: 'data-analyst', project: 'p' };
    await series.grant(session(), 's', { gateId: 'g', frame: f, max: 5, ttlMs: -1000 });
    expect(await series.consume(session(), 's', f)).toBeNull();
    expect(series.get(session(), 's')).toBeNull();
  });
  it('revoke reports whether a grant existed', async () => {
    const f = { agent: 'data-analyst', project: 'p' };
    await series.grant(session(), 's', { gateId: 'g', frame: f });
    expect(await series.revoke(session(), 's')).toBe(true);
    expect(await series.revoke(session(), 's')).toBe(false);
  });
});

describe('revocation', () => {
  it('request_changes on a series gate revokes the grant', async () => {
    const answers = ['approve_series', 'request_changes'];
    const c = await connect(async () => answer(answers.shift()));
    await req(c, A);
    expect(series.get(session(), 'pr-9')).not.toBeNull();
    // The grant still lets B through, so use a fresh scope of the same series via a direct request_changes on a new gate.
    await series.revoke(session(), 'pr-9');
    await series.grant(session(), 'pr-9', { gateId: 'rev-1', frame: { agent: 'data-analyst', project: 'p' }, max: 0 });
    const r = await req(c, B);
    expect(data(r).result).toBe('changes_requested');
    expect(series.get(session(), 'pr-9')).toBeNull();
  });
  it('gate_confirm changes_requested revokes the grant', async () => {
    const c = await connect(async () => ({ action: 'decline' }));
    await req(c, A);
    await series.grant(session(), 'pr-9', { gateId: 'x', frame: { agent: 'data-analyst', project: 'p' } });
    vi.spyOn(tier3, 'confirmByReply').mockResolvedValue({ ok: true, result: 'changes_requested', entry: { id: 'rev-1', status: 'changes_requested', note: 'n', series: 'pr-9' } });
    const r = await c.callTool({ name: 'gate_confirm', arguments: { id: 'rev-1', decision: 'changes_requested', user_reply: 'no' } });
    expect(r.isError).toBeFalsy();
    expect(series.get(session(), 'pr-9')).toBeNull();
  });
});
