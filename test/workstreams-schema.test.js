import { describe, it, expect } from 'vitest';
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const Ajv = require('ajv');
const schema = require('../core/schema/workstreams.schema.json');
const v = new Ajv({ allErrors: true, strict: false }).compile(schema);

const base = { project: 'p', type: 'pm', status: 'planning', workstreams: [{ name: 'a', specialist: 'data-engineer' }] };
const pr = (id, base_, o = {}) => ({ id, base: base_, workstreams: ['a'], acceptance: 'pytest -q', ...o });
const withDelivery = (delivery) => ({ ...base, delivery });

describe('workstreams.schema.json delivery block', () => {
  it('accepts a file without delivery (backward compatible)', () => {
    expect(v(base)).toBe(true);
  });

  it('accepts extra existing workstream fields', () => {
    expect(
      v({ ...base, workstreams: [{ name: 'a', specialist: 'x', size: 'small', depends_on: [], review_status: 'pending' }] }),
    ).toBe(true);
  });

  it('accepts single strategy', () => {
    expect(v(withDelivery({ strategy: 'single' }))).toBe(true);
  });

  it('accepts stacked with two PRs and depends_on', () => {
    expect(
      v(withDelivery({ strategy: 'stacked', prs: [pr('pr1', 'main'), pr('pr2', 'pr1', { depends_on: ['pr1'] })] })),
    ).toBe(true);
  });

  it('rejects stacked without prs', () => {
    expect(v(withDelivery({ strategy: 'stacked' }))).toBe(false);
  });

  it('rejects stacked with one PR', () => {
    expect(v(withDelivery({ strategy: 'stacked', prs: [pr('pr1', 'main')] }))).toBe(false);
  });

  it('rejects an unknown strategy', () => {
    expect(v(withDelivery({ strategy: 'big' }))).toBe(false);
  });

  it('rejects an unknown key in delivery', () => {
    expect(v(withDelivery({ strategy: 'single', x: 1 }))).toBe(false);
  });

  it('rejects an unknown key in a PR', () => {
    expect(
      v(withDelivery({ strategy: 'stacked', prs: [pr('pr1', 'main', { x: 1 }), pr('pr2', 'pr1')] })),
    ).toBe(false);
  });

  it('rejects a PR with empty workstreams', () => {
    expect(
      v(withDelivery({ strategy: 'stacked', prs: [pr('pr1', 'main', { workstreams: [] }), pr('pr2', 'pr1')] })),
    ).toBe(false);
  });

  it('rejects a PR missing acceptance', () => {
    const bad = pr('pr1', 'main');
    delete bad.acceptance;
    expect(v(withDelivery({ strategy: 'stacked', prs: [bad, pr('pr2', 'pr1')] }))).toBe(false);
  });

  it('rejects a PR id with a space', () => {
    expect(
      v(withDelivery({ strategy: 'stacked', prs: [pr('PR 1', 'main'), pr('pr2', 'pr1')] })),
    ).toBe(false);
  });
});
