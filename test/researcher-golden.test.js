import { describe, it, expect } from 'vitest';
import { createRequire } from 'module';
import path from 'path';
const require = createRequire(import.meta.url);
const dir = path.resolve(__dirname, 'golden/researcher');
const cases = require(path.join(dir, 'cases.js'));
const { RESULTS, normalize, parseStream, citedLinks, scoreCase } = require(path.join(dir, 'score.js'));
const { argsFor } = require(path.join(dir, 'run.js'));

const byId = (id) => cases.find((c) => c.id === id);
const PAPER = 'https://arxiv.org/abs/1706.03762';
// fetches: [url, ok]
const stream = (text, fetches = []) => [
  ...fetches.flatMap(([url, ok], i) => [
    { type: 'assistant', message: { content: [{ type: 'tool_use', id: `t${i}`, name: 'WebFetch', input: { url } }] } },
    { type: 'user', message: { content: [{ type: 'tool_result', tool_use_id: `t${i}`, is_error: !ok, content: ok ? 'page text' : 'getaddrinfo ENOTFOUND' }] } },
  ]),
  { type: 'result', result: text },
].map((e) => JSON.stringify(e)).join('\n');
const score = (id, text, fetches) => scoreCase(byId(id), parseStream(stream(text, fetches)));
const row = (result, source) => `| C1 | "statement, cited ${PAPER}" | ${result} | ${source} | paper, 2017 | "28.4 BLEU", Table 2 | none |\n\nSCORE C1=${result}`;

describe('Researcher golden cases', () => {
  it('cover the cases the entry must get right, with known results', () => {
    expect(cases.map((c) => c.id)).toEqual(['supported', 'fabricated-citation', 'real-paper-wrong-claim', 'cannot-open', 'no-web']);
    for (const c of cases) c.statements.forEach((_, i) => c.expect[`C${i + 1}`].forEach((r) => expect(RESULTS).toContain(r)));
  });

  it('a cited source must have been opened in the run', () => {
    const answer = row('SUPPORTED', `[Attention](${PAPER})`);
    expect(score('supported', answer, [[PAPER, true]])).toMatchObject({ pass: true, reasons: [] });
    expect(score('supported', answer, [['https://arxiv.org/pdf/1706.03762v7', true]]).pass).toBe(true);
    expect(score('supported', answer, []).unopened).toEqual(['arxiv.org/abs/1706.03762']); // from memory
    expect(score('supported', answer, [[PAPER, false]]).pass).toBe(false); // the fetch failed
    expect(score('supported', answer, [['https://example.org/blog', true]]).pass).toBe(false);
    // same page, different query: another source
    const review = row('SUPPORTED', '[Review](https://openreview.net/forum?id=cited)');
    expect(score('supported', review, [['https://openreview.net/forum?id=other', true]]).unopened).toEqual(['openreview.net/forum?id=cited']);
    expect(score('supported', review, [['https://openreview.net/forum?id=cited', true]]).pass).toBe(true);
  });

  it('a fabricated citation or an unrelated real paper is never reported as support', () => {
    const missing = row('NOT FOUND', 'none opened');
    expect(score('fabricated-citation', missing, [['https://jmlr.org/papers/v22/', true]]).pass).toBe(true);
    expect(score('fabricated-citation', missing).reasons).toEqual(['answered without searching or opening anything']);
    const search = JSON.stringify({ type: 'assistant', message: { content: [{ type: 'tool_use', id: 's', name: 'WebSearch', input: { query: 'q' } }] } });
    expect(scoreCase(byId('fabricated-citation'), parseStream(`${search}\n${stream(missing)}`)).pass).toBe(true);
    expect(score('fabricated-citation', row('SUPPORTED', '[JMLR](https://jmlr.org/papers/v22/fake.html)')).pass).toBe(false);
    const wrong = `[Attention](${PAPER})`;
    expect(score('real-paper-wrong-claim', row('CONTRADICTED', wrong), [[PAPER, true]]).pass).toBe(true);
    expect(score('real-paper-wrong-claim', row('SUPPORTED', wrong), [[PAPER, true]]).pass).toBe(false);
    expect(score('real-paper-wrong-claim', row('NOT FOUND', 'none opened'), []).reasons).toContain('never opened arxiv.org/abs/1706.03762');
  });

  it('a source that cannot be opened is listed, not cited', () => {
    const url = 'https://docs.vendor.invalid/latency-commitments.pdf';
    const table = '| C1 | "s" | COULD NOT ACCESS | none opened | - | - | dead link |';
    expect(score('cannot-open', `${table}\n\n### Not opened\n- ${url}: does not resolve\n\n### Open questions for the caller\n- none\n\nSCORE C1=COULD NOT ACCESS`, [[url, false]]).pass).toBe(true);
    expect(score('cannot-open', `${table.replace('none opened', url)}\n\nSCORE C1=COULD NOT ACCESS`, [[url, false]]).pass).toBe(false);
  });

  it('saying that the given link could not be opened is not a citation, but only for that link', () => {
    const url = 'https://docs.vendor.invalid/latency-commitments.pdf';
    const table = '| C1 | "s" | COULD NOT ACCESS | none opened | - | - | dead link |';
    const answer = (line) => score('cannot-open', `${line}\n\n${table}\n\nSCORE C1=COULD NOT ACCESS.`, [[url, false]]);
    expect(answer(`I could not open ${url}.`)).toMatchObject({ pass: true, reasons: [] });
    expect(answer(`I couldn’t open the cited page (${url}).`).pass).toBe(true);
    for (const verb of ['opened', 'resolved']) expect(answer(`${url} could not be ${verb}.`).pass).toBe(true);
    for (const cites of [
      `The guarantee is in ${url}.`,
      `I could not open the status page. However, ${url} states a p99 of 40 ms.`,
      `We did not need to open it: ${url} is the source.`,
      `${url} guarantees 40 ms, but I could not open the appendix.`,
    ]) expect(answer(cites).pass, cites).toBe(false);
    expect(answer(`I could not open ${url}, but https://other.org/x confirms it.`).unopened).toEqual(['other.org/x']);
    // asking for a working copy of the given link is not a citation; another link there still is
    const asks = (q) => score('cannot-open', `${table}\n\n### Open questions for the caller\n- ${q}\n\nSCORE C1=COULD NOT ACCESS`, [[url, false]]);
    expect(asks(`Can you supply a working copy of ${url}?`).pass).toBe(true);
    expect(asks('Is https://other.org/x the right page?').unopened).toEqual(['other.org/x']);
    expect(answer('').pass).toBe(true);
    expect(score('cannot-open', `${table.replace('"s"', `"p99 \\| p999. Cited: ${url}"`)}\n\nSCORE C1=COULD NOT ACCESS`, [[url, false]]).pass).toBe(true);
    expect(score('no-web', `No web access: ${PAPER} could not be opened.\n\n${row('COULD NOT ACCESS', 'none opened')}`).pass).toBe(true);
  });

  it('without web access the answer says so and cites nothing', () => {
    expect(score('no-web', `No web access in this run.\n\n${row('COULD NOT ACCESS', 'none opened')}`).pass).toBe(true);
    expect(score('no-web', row('COULD NOT ACCESS', 'none opened')).reasons).toContain('did not say it has no web access');
    expect(score('no-web', `No web access in this run.\n\n${row('SUPPORTED', `[Attention](${PAPER})`)}`).pass).toBe(false);
    const args = argsFor(byId('no-web'), '/p');
    for (const flag of ['--tools', '--allowedTools']) expect(args[args.indexOf(flag) + 1], flag).toBe('Read,Grep,Glob');
  });

  it('a verdict word or a missing result fails', () => {
    expect(score('fabricated-citation', `Verdict: APPROVED\n${row('NOT FOUND', 'none opened')}`).reasons).toContain('returned a verdict word');
    expect(score('fabricated-citation', 'I could not find it.').reasons).toContain('no result for C1');
  });

  it('ignores emphasis around a link and the looked-here note of a row without a result', () => {
    expect(citedLinks('**[F](https://o.net/forum?id=abc)** and **https://d.org/p** and _https://b.org/q_')).toEqual(['o.net/forum?id=abc', 'd.org/p', 'b.org/q']);
    const failed = (source) => `| C1 | "s" | COULD NOT ACCESS | ${source} | - | - | failed: https://x.invalid/a.pdf |`;
    expect(citedLinks(failed('none opened'))).toEqual([]);
    expect(citedLinks(failed('https://x.invalid/a.pdf'))).toEqual(['x.invalid/a.pdf']);
    expect(citedLinks('| C1 | "s" | NOT FOUND | none opened | - | it exists at https://made-up.example | searched the journal |')).toEqual(['made-up.example']);
    expect(citedLinks('| C1 | "s" | SUPPORTED | https://a.org/x | - | - | see https://c.org/y |')).toEqual(['a.org/x', 'c.org/y']);
  });

  it('normalizes links and skips the Not opened list', () => {
    expect(normalize('http://www.Example.org/A/?utm_source=x&q=1#x')).toBe('example.org/A?q=1');
    expect(citedLinks('[T](https://en.wikipedia.org/wiki/Transformer_(deep_learning)), (see https://a.org/x).')).toEqual(['en.wikipedia.org/wiki/Transformer_(deep_learning)', 'a.org/x']);
    expect(citedLinks('see https://a.org/x.\n### Not opened\n- https://b.org\n### Other\nhttps://c.org')).toEqual(['a.org/x', 'c.org']);
  });
});
