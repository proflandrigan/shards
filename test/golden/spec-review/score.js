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

function verdictOf(text) {
  const m = /Verdict\b[*_ ]*(?::|\n)[*_\s]*(APPROVED|NEEDS REVISION|BLOCKED)\b/i.exec(String(text));
  return m ? m[1].toUpperCase() : null;
}

const matches = (opened, want) => opened.some((p) => {
  const q = p.replace(/\\/g, '/');
  return q === want || q.endsWith('/' + want);
});

function scoreCase(c, { text, opened }) {
  const want = c.expect;
  const verdict = verdictOf(text);
  const reasons = [];
  const notes = [];
  if (verdict !== want.verdict) reasons.push(`verdict ${verdict || 'missing'}, expected ${want.verdict}`);
  if (want.blocking && !/\bBlocking\b/i.test(text)) reasons.push('no Blocking finding');
  // Only a finding row or tag counts, so "no Blocking findings" in prose is not one.
  if (!want.blocking && /\[Blocking\b|\|\s*\**Blocking\b[^|\n]*\|\s*$/im.test(text)) reasons.push('unexpected Blocking finding');
  for (const re of want.mustMention) if (!re.test(text)) reasons.push(`does not mention ${re}`);
  if (opened === null) {
    if (want.mustOpen.length || want.mustNotOpen.length) notes.push('opened files not measured');
  } else {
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
    falseHold: want.verdict === 'APPROVED' && verdict !== 'APPROVED',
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
  };
}

module.exports = { VERDICTS, parseStream, verdictOf, scoreCase, summary };
