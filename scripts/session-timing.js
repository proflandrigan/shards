#!/usr/bin/env node
'use strict';
// Measure where a Claude Code session's time went, from transcripts on disk. Offline; prints numbers only.
// Usage: node scripts/session-timing.js <session.jsonl> [<session2.jsonl> ...] [--json]
const fs = require('fs');
const path = require('path');

const USAGE = 'Usage: node scripts/session-timing.js <session.jsonl> [<session2.jsonl> ...] [--json]';
const INTERRUPT = '[Request interrupted by user';
const NOT_HUMAN_PREFIXES = ['<task-notification', '<system-reminder', '<command-', '<local-command', '<bash-stdout', '<bash-stderr', INTERRUPT];
// Tools whose call-to-result time is the human answering, not work: questions, plan approval and the gate prompts/forms.
const WAIT_TOOLS = new Set(['AskUserQuestion', 'ExitPlanMode', 'gate_request', 'gate_advance']);

function readLines(file) {
  const out = [];
  for (const raw of fs.readFileSync(file, 'utf8').split('\n')) {
    if (!raw.trim()) continue;
    let obj;
    try { obj = JSON.parse(raw); } catch (_) { continue; }
    if (!obj || typeof obj !== 'object') continue;
    const ms = Date.parse(obj.timestamp);
    if (!obj.timestamp || Number.isNaN(ms)) continue;
    out.push({ ms, obj });
  }
  return out;
}

function listJsonl(dir) {
  const out = [];
  let entries;
  try { entries = fs.readdirSync(dir, { withFileTypes: true }); } catch (_) { return out; }
  for (const e of entries) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) out.push(...listJsonl(p));
    else if (e.isFile() && e.name.endsWith('.jsonl')) out.push(p);
  }
  return out.sort();
}

function blocks(obj) {
  const c = obj && obj.message && obj.message.content;
  return Array.isArray(c) ? c.filter((b) => b && typeof b === 'object') : [];
}

function isHumanTurn(obj) {
  if (obj.type !== 'user' || obj.isMeta || obj.isCompactSummary) return false;
  const c = obj.message && obj.message.content;
  let text = null;
  if (typeof c === 'string') text = c;
  else if (Array.isArray(c)) {
    const bs = blocks(obj);
    if (bs.some((b) => b.type === 'tool_result')) return false;
    const t = bs.find((b) => b.type === 'text');
    if (t) text = typeof t.text === 'string' ? t.text : '';
    else if (bs.some((b) => b.type === 'image' || b.type === 'document')) text = '';
  }
  if (text === null) return false;
  const lead = text.trimStart();
  return !NOT_HUMAN_PREFIXES.some((p) => lead.startsWith(p));
}

// Lines that show the main session was still at work. Notices, attachments and task notifications are written while it sits
// idle, so the wait for a reply starts at the last line that passes this test, not at the line just before the reply.
function isActivity(obj) {
  if (obj.type === 'assistant' || obj.isCompactSummary) return true;
  if (obj.type === 'system') return obj.subtype === 'turn_duration';
  if (obj.type !== 'user') return false;
  const c = obj.message && obj.message.content;
  return isHumanTurn(obj) || blocks(obj).some((b) => b.type === 'tool_result' || String(b.text || '').startsWith(INTERRUPT))
    || (typeof c === 'string' && c.startsWith(INTERRUPT));
}

function mergeIntervals(iv) {
  const s = iv.slice().sort((a, b) => a[0] - b[0]);
  const out = [];
  for (const [a, b] of s) {
    if (out.length && a <= out[out.length - 1][1]) out[out.length - 1][1] = Math.max(out[out.length - 1][1], b);
    else out.push([a, b]);
  }
  return out;
}

// [first, last] timestamp of a list of lines. A loop, not Math.min(...): spreading a long transcript overflows the stack.
function span(lines) {
  let lo = Infinity; let hi = -Infinity;
  for (const { ms } of lines) { if (ms < lo) lo = ms; if (ms > hi) hi = ms; }
  return [lo, hi];
}

// The stretches a subagent was running. A finished subagent can be resumed much later by a new message, so a gap that ends in
// one is idle time, unless a tool call was still open. Attachments are skipped: the host writes them while resuming.
function activeIntervals(lines) {
  const turns = lines.filter(({ obj }) => obj.type === 'user' || obj.type === 'assistant').sort((a, b) => a.ms - b.ms);
  if (!turns.length) return [span(lines)];
  const out = []; const open = new Set();
  for (const { ms, obj } of turns) {
    const bs = blocks(obj);
    const newMessage = obj.type === 'user' && !bs.some((b) => b.type === 'tool_result');
    if (!out.length || (newMessage && !open.size)) out.push([ms, ms]);
    else out[out.length - 1][1] = ms;
    for (const b of bs) { if (b.type === 'tool_use' && b.id) open.add(b.id); else if (b.type === 'tool_result') open.delete(b.tool_use_id); }
  }
  const busy = out.filter(([a, b]) => b > a);
  return busy.length ? busy : [out[0]];
}

// Time between a WAIT_TOOLS call in the main transcript and its result.
function promptWaits(lines) {
  const open = new Map(); const out = [];
  for (const { ms, obj } of lines) {
    for (const b of blocks(obj)) {
      if (b.type === 'tool_use' && b.id && WAIT_TOOLS.has(lastSeg(b.name))) open.set(b.id, ms);
      else if (b.type === 'tool_result' && open.has(b.tool_use_id)) { out.push([open.get(b.tool_use_id), ms]); open.delete(b.tool_use_id); }
    }
  }
  return out;
}

function overlap(a, b, merged) {
  let t = 0;
  for (const [x, y] of merged) t += Math.max(0, Math.min(b, y) - Math.max(a, x));
  return t;
}

function maxParallel(iv) {
  const ev = [];
  for (const [a, b] of iv) { ev.push([a, 1]); ev.push([b, -1]); }
  ev.sort((p, q) => p[0] - q[0] || p[1] - q[1]); // ends before starts at the same instant
  let cur = 0; let max = 0;
  for (const [, d] of ev) { cur += d; if (cur > max) max = cur; }
  return max;
}

function firstModel(lines) {
  for (const { obj } of lines) {
    if (obj.type !== 'assistant') continue;
    const m = obj.message && obj.message.model;
    if (m && m !== '<synthetic>') return m;
  }
  return 'unknown';
}

const lastSeg = (n) => String(n || '').split('__').pop();
const min1 = (ms) => Math.round((ms / 60000) * 10) / 10;

function analyze(file) {
  const main = readLines(file).sort((a, b) => a.ms - b.ms);
  const subDir = file.replace(/\.jsonl$/, '') + path.sep + 'subagents';
  const subs = listJsonl(subDir).map(readLines).filter((l) => l.length);

  const all = main.concat(...subs);
  const [first, last] = span(all);
  const wall = all.length ? last - first : 0;

  const intervals = subs.flatMap(activeIntervals);
  const merged = mergeIntervals(intervals);

  const waits = promptWaits(main); let humanTurns = 0; let prev = null;
  for (const { ms, obj } of main) {
    if (isHumanTurn(obj)) {
      humanTurns += 1;
      if (humanTurns > 1 && prev !== null && ms > prev) waits.push([prev, ms]);
    }
    if (isActivity(obj)) prev = ms;
  }
  let waiting = 0;
  for (const [a, b] of mergeIntervals(waits)) waiting += (b - a) - overlap(a, b, merged);

  const byModel = {};
  for (const l of subs) { const m = firstModel(l); byModel[m] = (byModel[m] || 0) + 1; }

  const errored = new Set();
  for (const { obj } of all) for (const b of blocks(obj)) if (b.type === 'tool_result' && b.is_error === true && b.tool_use_id) errored.add(b.tool_use_id);

  const tasks = { dispatched: 0, redispatched: 0, verified: 0, manifests: 0, gates: 0, amendment_gates: 0 };
  const seen = new Map();
  for (const { obj } of all) {
    for (const b of blocks(obj)) {
      if (b.type !== 'tool_use' || (b.id && errored.has(b.id))) continue;
      const name = lastSeg(b.name);
      const input = b.input || {};
      if (name === 'task_dispatch') {
        const scope = JSON.stringify(input.scope || '');
        for (const id of Array.isArray(input.ids) ? input.ids : []) {
          tasks.dispatched += 1;
          const k = scope + '\u0000' + id;
          if (seen.has(k)) tasks.redispatched += 1;
          seen.set(k, true);
        }
      } else if (name === 'task_verify') { if (input.pass === true) tasks.verified += 1; }
      else if (name === 'tasks_set') tasks.manifests += 1;
      else if (name === 'gate_request') {
        tasks.gates += 1;
        if (/-amend-\d+$/.test(String(input.id || input.gate_id || ''))) tasks.amendment_gates += 1;
      }
    }
  }

  return {
    session: path.basename(file),
    wall_minutes: min1(wall),
    waiting_on_user_minutes: min1(waiting),
    working_minutes: min1(wall - waiting),
    human_turns: humanTurns,
    subagents: {
      count: subs.length,
      total_minutes: min1(intervals.reduce((s, [a, b]) => s + (b - a), 0)),
      max_parallel: maxParallel(intervals),
      by_model: byModel,
    },
    tasks,
  };
}

function formatTable(results) {
  const rows = [['session', (r) => r.session],
    ['wall_minutes', (r) => r.wall_minutes.toFixed(1)],
    ['waiting_on_user_minutes', (r) => r.waiting_on_user_minutes.toFixed(1)],
    ['working_minutes', (r) => r.working_minutes.toFixed(1)],
    ['human_turns', (r) => String(r.human_turns)],
    ['subagents.count', (r) => String(r.subagents.count)],
    ['subagents.total_minutes', (r) => r.subagents.total_minutes.toFixed(1)],
    ['subagents.max_parallel', (r) => String(r.subagents.max_parallel)],
    ['subagents.by_model', (r) => Object.entries(r.subagents.by_model).map(([m, n]) => `${m}:${n}`).join(' ') || '-'],
    ['tasks.dispatched', (r) => String(r.tasks.dispatched)],
    ['tasks.redispatched', (r) => String(r.tasks.redispatched)],
    ['tasks.verified', (r) => String(r.tasks.verified)],
    ['tasks.manifests', (r) => String(r.tasks.manifests)],
    ['tasks.gates', (r) => String(r.tasks.gates)],
    ['tasks.amendment_gates', (r) => String(r.tasks.amendment_gates)]];
  const cells = rows.map(([label, f]) => [label, ...results.map(f)]);
  const widths = cells[0].map((_, c) => Math.max(...cells.map((r) => r[c].length)));
  return cells.map((r) => r.map((v, c) => (c === 0 ? v.padEnd(widths[c]) : v.padStart(widths[c]))).join('  ')).join('\n');
}

function main(argv) {
  const json = argv.includes('--json');
  const files = argv.filter((a) => a !== '--json');
  if (!files.length) { process.stderr.write(USAGE + '\n'); return 2; }
  for (const f of files) {
    if (!fs.existsSync(f) || !fs.statSync(f).isFile()) { process.stderr.write(`session-timing: no such file: ${f}\n${USAGE}\n`); return 2; }
  }
  const results = files.map(analyze);
  process.stdout.write((json ? JSON.stringify(results, null, 2) : formatTable(results)) + '\n');
  return 0;
}

module.exports = { analyze };

if (require.main === module) process.exit(main(process.argv.slice(2)));
