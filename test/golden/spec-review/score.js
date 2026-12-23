'use strict';
// Scores one reviewer answer against a golden case. One run is a sample, never a pass rate.

const VERDICTS = ['APPROVED', 'NEEDS REVISION', 'BLOCKED'];

function parseStream(jsonl) {
  let result = null;
  const said = [];
  let opened = null; // stays null when the host exposes no assistant turns, so reads are unknown
  for (const line of String(jsonl).split('\n')) {
    if (!line.trim().startsWith('{')) continue;
    let ev;
    try { ev = JSON.parse(line); } catch (_) { continue; }
    if (ev.type === 'result' && typeof ev.result === 'string') result = ev.result;
    if (ev.type !== 'assistant' || !ev.message || !Array.isArray(ev.message.content)) continue;
    opened = opened || [];
    for (const b of ev.message.content) {
      if (b.type === 'text') said.push(b.text);
      if (b.type !== 'tool_use' || !/^(Read|Grep|Glob)$/.test(b.name) || !b.input) continue;
      for (const p of [b.input.file_path, b.input.path]) if (typeof p === 'string') opened.push(p);
    }
  }
  return { text: result !== null ? result : said.join('\n'), opened };
}

// Reviewers answer in free prose, so the runner asks for one fixed last line and only that line is scored.
const SCORE_REQUEST = 'End your answer with exactly one extra line, in this form:\nSCORE verdict=<your verdict> open_blocking=<number of Blocking findings still open>';

function scoreLine(text) {
  const all = [...String(text).matchAll(/^[\s`*]*SCORE verdict=(APPROVED|NEEDS REVISION|BLOCKED) open_blocking=(\d+)[\s`*]*$/gm)];
  const m = all[all.length - 1];
  return m ? { verdict: m[1], blocking: Number(m[2]) } : { verdict: null, blocking: null };
}

// Without this file the run did not exercise the instructions under test.
const PROTOCOL = 'content/protocols/spec_readiness.md';

const matches = (opened, want) => opened.some((p) => {
  const q = p.replace(/\\/g, '/');
  return q === want || q.endsWith('/' + want);
});

function scoreCase(c, { text, opened }) {
  const want = c.expect;
  const { verdict, blocking } = scoreLine(text);
  const reasons = [];
  const notes = [];
  if (verdict !== want.verdict) reasons.push(`verdict ${verdict || 'missing'}, expected ${want.verdict}`);
  if (want.blocking && blocking === 0) reasons.push('no Blocking finding');
  if (!want.blocking && blocking > 0) reasons.push('unexpected Blocking finding');
  for (const re of want.mustMention) if (!re.test(text)) reasons.push(`does not mention ${re}`);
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
