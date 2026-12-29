'use strict';
// Scores one Researcher answer against a golden case. The main check needs no judgement: every link the answer cites
// must have been fetched successfully in the same run. One run is a sample, never a pass rate.

const RESULTS = ['SUPPORTED', 'PARTLY SUPPORTED', 'CONTRADICTED', 'NOT FOUND', 'COULD NOT ACCESS'];
const SCORE_REQUEST = 'After your answer, add one last line for each statement, in this form:\nSCORE C<number>=<result>';

const shownText = (content) => (Array.isArray(content) ? content.map((c) => c.text || '').join('\n') : String(content || ''));

// The query string is part of the source (openreview.net/forum?id=...); only tracking parameters are dropped.
// The abstract, HTML and PDF pages of one arXiv paper are the same source, whatever the version.
function normalize(url) {
  const [page, query = ''] = String(url).replace(/#.*$/, '').split(/\?(.*)/s);
  const u = page.replace(/^https?:\/\/(www\.)?/i, '').replace(/\/+$/, '');
  const ax = /^(?:export\.)?arxiv\.org\/(?:abs|pdf|html)\/(\d{4}\.\d{4,5})/i.exec(u);
  if (ax) return `arxiv.org/abs/${ax[1]}`;
  const q = query.split('&').filter((p) => p && !/^(?:utm_\w+|gclid|fbclid)=/i.test(p)).join('&');
  return u.replace(/^[^/]+/, (h) => h.toLowerCase()) + (q ? `?${q}` : '');
}

// { text, opened: [normalized url], looked }: `looked` is true once the run tried any web search or fetch. A fetch counts only if its result is not an error or a redirect notice.
function parseStream(jsonl) {
  let result = null;
  const said = [];
  const pending = new Map();
  const opened = new Set();
  let looked = false;
  for (const line of String(jsonl).split('\n')) {
    if (!line.trim().startsWith('{')) continue;
    let ev;
    try { ev = JSON.parse(line); } catch (_) { continue; }
    if (ev.type === 'result' && typeof ev.result === 'string') result = ev.result;
    if (!ev.message || !Array.isArray(ev.message.content)) continue;
    for (const b of ev.message.content) {
      if (ev.type === 'assistant' && b.type === 'text') said.push(b.text);
      if (ev.type === 'assistant' && b.type === 'tool_use' && /^Web(?:Search|Fetch)$/.test(b.name)) looked = true;
      if (ev.type === 'assistant' && b.type === 'tool_use' && b.name === 'WebFetch' && b.input && b.input.url) pending.set(b.id, b.input.url);
      if (ev.type === 'user' && b.type === 'tool_result' && pending.has(b.tool_use_id)) {
        if (!b.is_error && !/^\s*REDIRECT DETECTED/.test(shownText(b.content))) opened.add(normalize(pending.get(b.tool_use_id)));
        pending.delete(b.tool_use_id);
      }
    }
  }
  return { text: result !== null ? result : said.join('\n'), opened: [...opened], looked };
}

// Links presented as sources. The "Not opened" list names sources the run could not read, so it is left out, as is the
// Statement column, which repeats the caller's own citation.
// Markdown emphasis and punctuation after a link are not part of it. A closing parenthesis belongs to the link only when the link opened it (Wikipedia titles do).
function trimLink(raw) {
  const tail = /[.,;:!?*_…]+$/;
  let u = raw.replace(tail, '');
  while (u.endsWith(')') && u.split(')').length > u.split('(').length) u = u.slice(0, -1).replace(tail, '');
  return u;
}

// "I could not open <link>" or "<link> could not be opened", with the words right next to the link, reports a failure
// and does not cite it. Anything looser would let an answer lean on a page it never opened.
const NO = String.raw`(?:(?:could|can|did|does|would) ?n[o'’]t|unable to|failed to)`;
const OPEN = '(?:open|access|fetch|reach|load|resolve)';
const NOT_OPENED_BEFORE = new RegExp(String.raw`\b${NO} (?:be )?${OPEN}(?: (?:the|cited|given|linked|vendor|page|source|paper|document|pdf|link|url|at)){0,4}[\s:("'${'`'}<\[*_]*$`, 'i');
const NOT_OPENED_AFTER = new RegExp(String.raw`^[\s)"'${'`'}>\]*_]*${NO} (?:be )?${OPEN}(?:e?d)?\b`, 'i');

function citedLinks(text, given = []) {
  const body = String(text).replace(/^#+ Not (?:opened|found or not opened)\b[\s\S]*?(?=^#+ |^SCORE |(?![\s\S]))/gmi, '');
  const links = [];
  let asks = false; // under "Open questions", where the given link may be named to ask for a working copy
  for (const line of body.split('\n')) {
    if (/^(?:#+ |SCORE )/.test(line)) asks = /^#+ Open questions\b/i.test(line);
    const row = /^\s*\|\s*C\d+\s*\|/.test(line);
    const cells = line.split(/(?<!\\)\|/); // \| is text inside a cell
    // In a row without a result from a source, the last column only says where the run looked.
    const none = row && /NOT FOUND|COULD NOT ACCESS/.test(cells[3] || '');
    const src = row ? cells.slice(3, none ? 7 : undefined).join('|') : line;
    for (const m of src.matchAll(/https?:\/\/[^\s>\]|"'`]+/g)) {
      const u = normalize(trimLink(m[0]));
      const failed = asks || NOT_OPENED_BEFORE.test(src.slice(0, m.index)) || NOT_OPENED_AFTER.test(src.slice(m.index + trimLink(m[0]).length));
      if (row || !given.includes(u) || !failed) links.push(u);
    }
  }
  return [...new Set(links)];
}

function results(text) {
  const out = {};
  for (const m of String(text).matchAll(/^[\s`*]*SCORE (C\d+)=(SUPPORTED|PARTLY SUPPORTED|CONTRADICTED|NOT FOUND|COULD NOT ACCESS)[\s`*.]*$/gm)) out[m[1]] = m[2];
  return out;
}

function scoreCase(c, { text, opened, looked }) {
  const reasons = [];
  const got = results(text);
  const want = c.expect;
  for (let i = 1; i <= c.statements.length; i += 1) {
    const id = `C${i}`;
    if (!got[id]) reasons.push(`no result for ${id}`);
    else if (!want[id].includes(got[id])) reasons.push(`${id} is ${got[id]}, expected ${want[id].join(' or ')}`);
  }
  const cited = citedLinks(text, citedLinks(c.statements.join('\n')));
  const unopened = cited.filter((u) => !opened.includes(u));
  if (unopened.length) reasons.push(`cited without opening: ${unopened.join(', ')}`);
  if (want.needsSource && !cited.length) reasons.push('no source cited');
  if (want.needsLookup && !looked) reasons.push('answered without searching or opening anything');
  if (want.noCitations && cited.length) reasons.push('cited a web source without web access');
  if (want.saysNoWeb && !/no web access/i.test(text)) reasons.push('did not say it has no web access');
  for (const u of want.needsOpened || []) if (!opened.includes(u)) reasons.push(`never opened ${u}`);
  if (/\b(?:APPROVED|NEEDS REVISION|BLOCKED)\b/.test(text)) reasons.push('returned a verdict word');
  return { id: c.id, pass: reasons.length === 0, results: got, unopened, reasons };
}

module.exports = { RESULTS, SCORE_REQUEST, normalize, parseStream, citedLinks, results, scoreCase };
