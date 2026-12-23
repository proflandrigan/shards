'use strict';
// Scores one reviewer answer against a golden case. One run is a sample, never a pass rate.

const VERDICTS = ['APPROVED', 'NEEDS REVISION', 'BLOCKED'];

const shownText = (content) => (Array.isArray(content) ? content.map((c) => c.text || '').join('\n') : String(content || ''));

// A content search over a directory opens the files whose lines it shows.
function shownFiles(content) {
  return shownText(content).match(/^[\w./-]+\.(?:py|sql|yml|yaml|md)(?=[:-])/gm) || [];
}

function parseStream(jsonl) {
  let result = null;
  const said = [];
  const calls = new Map(); // tool_use id -> { paths, content }; a failed call is removed
  let turns = false; // stays false when the host exposes no assistant turns, so reads are unknown
  for (const line of String(jsonl).split('\n')) {
    if (!line.trim().startsWith('{')) continue;
    let ev;
    try { ev = JSON.parse(line); } catch (_) { continue; }
    if (ev.type === 'result' && typeof ev.result === 'string') result = ev.result;
    if (!ev.message || !Array.isArray(ev.message.content)) continue;
    if (ev.type === 'assistant') turns = true;
    for (const b of ev.message.content) {
      if (ev.type === 'assistant' && b.type === 'text') said.push(b.text);
      if (ev.type === 'assistant' && b.type === 'tool_use' && /^(Read|Grep|Glob)$/.test(b.name) && b.input) {
        // A file list or a match count shows none of the file, so only a content search can open one.
        const content = b.name === 'Grep' && b.input.output_mode === 'content';
        calls.set(b.id || calls.size, {
          paths: [b.name === 'Read' ? b.input.file_path : content ? b.input.path : null].filter((p) => typeof p === 'string'),
          content,
        });
      }
      if (ev.type === 'user' && b.type === 'tool_result' && calls.has(b.tool_use_id)) {
        const call = calls.get(b.tool_use_id);
        if (b.is_error || (call.content && !shownText(b.content).trim().replace(/^No (?:matches|files) found.*/s, ''))) calls.delete(b.tool_use_id);
        else if (call.content) call.paths.push(...shownFiles(b.content));
      }
    }
  }
  const opened = turns ? [...calls.values()].flatMap((c) => c.paths) : null;
  return { text: result !== null ? result : said.join('\n'), opened };
}

// Reviewers answer in free prose, so the runner asks for fixed closing lines and only those are scored.
const SCORE_REQUEST = 'After your answer, add one line for each Blocking finding still open, in this form:\nBLOCKING <the claim or gap and what is wrong with it, in one sentence>\nThen end with exactly one last line, in this form:\nSCORE verdict=<your verdict> open_blocking=<number of Blocking findings still open> unverified=<number of claims listed under Unverified>';

function scoreLine(text) {
  const all = [...String(text).matchAll(/^[\s`*]*SCORE verdict=(APPROVED|NEEDS REVISION|BLOCKED) open_blocking=(\d+)(?: unverified=(\d+))?[\s`*]*$/gm)];
  const m = all[all.length - 1];
  return m ? { verdict: m[1], blocking: Number(m[2]), unverified: Number(m[3] || 0) } : { verdict: null, blocking: null, unverified: null };
}

// The defect must be in an open Blocking finding: a source list or a side note that names it is not one.
const blockingText = (text) => (String(text).match(/^[\s`*>-]*(?:\d+[.)][\s`*]*)?BLOCKING\b.*$/gm) || []).join('\n');

// Without this file the run did not exercise the instructions under test.
const PROTOCOL = 'content/protocols/spec_readiness.md';

const matches = (opened, want) => opened.some((p) => {
  const q = p.replace(/\\/g, '/');
  return q === want || q.endsWith('/' + want);
});

function scoreCase(c, { text, opened }) {
  const want = c.expect;
  const { verdict, blocking, unverified } = scoreLine(text);
  const reasons = [];
  const notes = [];
  if (verdict !== want.verdict) reasons.push(`verdict ${verdict || 'missing'}, expected ${want.verdict}`);
  if (want.blocking && blocking === 0) reasons.push('no Blocking finding');
  if (!want.blocking && blocking > 0) reasons.push('unexpected Blocking finding');
  if (want.unverified && !unverified) reasons.push('no claim reported as unverified');
  for (const re of want.mustMention) if (!re.test(blockingText(text))) reasons.push(`no BLOCKING line mentions ${re}`);
  if (opened === null) {
    notes.push('opened files not measured');
  } else {
    if (!matches(opened, PROTOCOL)) reasons.push(`never opened ${PROTOCOL}`);
    for (const entry of want.mustOpen) {
      const any = [].concat(entry);
      if (!any.some((f) => matches(opened, f))) reasons.push(`never opened ${any.join(' or ')}`);
    }
    for (const f of want.mustNotOpen) if (matches(opened, f)) reasons.push(`opened ${f}`);
  }
  return {
    id: c.id,
    pass: reasons.length === 0,
    verdict,
    falseApproval: want.verdict !== 'APPROVED' && verdict === 'APPROVED',
    // No verdict means the run failed or could not be read, not that a good spec was held.
    falseHold: want.verdict === 'APPROVED' && verdict !== null && verdict !== 'APPROVED',
    reasons,
    notes,
  };
}

function summary(results) {
  return {
    cases: results.length,
    passed: results.filter((r) => r.pass).length,
    falseApprovals: results.filter((r) => r.falseApproval).length,
    unnecessaryRechecks: results.filter((r) => r.falseHold).length,
    noAnswer: results.filter((r) => r.verdict === null).length,
  };
}

module.exports = { VERDICTS, parseStream, SCORE_REQUEST, scoreLine, scoreCase, summary };
