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

// The verdict label must start its line, so a quoted "the earlier Verdict: ..." in prose is not the answer.
function verdictOf(text) {
  const m = /^[^A-Za-z\n]*(?:(?:overall|final|implementation|review)\s+)?Verdict\b[^A-Za-z]{0,16}(APPROVED|NEEDS REVISION|BLOCKED)\b/im.exec(String(text));
  return m ? m[1].toUpperCase() : null;
}

// Findings labelled Blocking: a table row, a list item or heading that opens with the label, or a [Blocking] tag.
// Header rows, "no Blocking findings" and cleared findings do not count.
function blockingFindings(text) {
  const found = [];
  let column = -1; // index of a yes/no "Blocking" column
  for (const line of String(text).split('\n')) {
    const row = line.trim().startsWith('|');
    const bare = (x) => x.replace(/[*_`[\]]/g, '').trim();
    const cells = row ? line.split('|').slice(1, -1).map(bare) : [];
    if (!row) column = -1;
    if (row && /^(#|id|finding)$/i.test(cells[0] || '')) { column = cells.findIndex((c) => /^blocking\??$/i.test(c)); continue; }
    if (/\b(cleared|resolved)\b/i.test(row ? cells[cells.length - 1] || '' : line)) continue;
    if (row ? cells.some((c) => /^blocking\b/i.test(c)) || (column >= 0 && /^yes\b/i.test(cells[column] || ''))
      : /\[Blocking\b/i.test(line) || (/^[\s\-*#\d.]*(?:I\d+)?[^A-Za-z]*Blocking\b/i.test(line) && !/Blocking[\s\w]*[*_]*:?[*_]*\s*(none|0)\b/i.test(line))) found.push(line.trim());
  }
  return found;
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
  const blocking = blockingFindings(text);
  if (want.blocking && !blocking.length) reasons.push('no Blocking finding');
  if (!want.blocking && blocking.length) reasons.push('unexpected Blocking finding');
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

module.exports = { VERDICTS, parseStream, verdictOf, blockingFindings, scoreCase, summary };
