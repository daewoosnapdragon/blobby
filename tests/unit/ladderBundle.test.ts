import { describe, expect, it } from 'vitest';
import { parseLadderBank, type LadderBankFile } from '@/lib/ladderBank';
import { ladderBankToSql } from '@/lib/contentSql';
import { LADDER_BUNDLE_BANDS, ladderBundles } from '@/lib/ladderBundle';

const pick = (n: number, stretch = false) => ({ type: 'pick_one', stretch, prompt: `Pick ${n}.`, choices: ['He went home.', 'He goed home.'], answer: 0 });
const bank = (code: string, n: number, stretches = 0): LadderBankFile =>
  parseLadderBank({ code, questions: Array.from({ length: n }, (_, i) => pick(i + 1, i < stretches)) });

// Out of order on purpose: bundles list codes in ladder order whatever order the banks come in.
const fixture = () => [bank('3.2', 4, 1), bank('1.3', 2), bank('2.1', 3, 2), bank('3.1', 5), bank('7.2', 2), bank('8.4', 1)];

describe('ladderBundles', () => {
  it('has six bands covering stages 1 to 8 once each', () => {
    expect(LADDER_BUNDLE_BANDS.map((b) => b.n)).toEqual([1, 2, 3, 4, 5, 6]);
    expect(LADDER_BUNDLE_BANDS.flatMap((b) => b.stages)).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
  });

  it('groups banks by stage band, skips empty bands, and lists codes in ladder order', () => {
    const out = ladderBundles(fixture());
    expect(out.map((b) => b.file)).toEqual([
      'ladder-bundle-1-stages-1-2.sql',
      'ladder-bundle-2-stage-3.sql',
      'ladder-bundle-6-stages-7-8.sql',
    ]);
    expect(out.map((b) => b.codes.map((c) => c.code))).toEqual([['1.3', '2.1'], ['3.1', '3.2'], ['7.2', '8.4']]);
    expect(out[0].codes).toEqual([{ code: '1.3', questions: 2, stretch: 0 }, { code: '2.1', questions: 3, stretch: 2 }]);
    expect(out.map((b) => b.questions)).toEqual([5, 9, 3]);
  });

  it('wraps each bundle in one transaction with a header listing its codes and counts', () => {
    const [b] = ladderBundles(fixture());
    const lines = b.sql.split('\n');
    const begin = lines.indexOf('begin;');
    expect(begin).toBeGreaterThan(0);
    expect(lines.slice(0, begin).every((l) => l === '' || l.startsWith('--'))).toBe(true);
    const header = lines.slice(0, begin).join('\n');
    expect(header).toMatch(/safe to run more than once/i);
    expect(header).toMatch(/1\.3\s+2\s+0/);
    expect(header).toMatch(/2\.1\s+3\s+2/);
    expect(header).toMatch(/5 questions/);
    expect(b.sql.match(/^begin;$/gm)).toHaveLength(1);
    expect(b.sql.match(/^commit;$/gm)).toHaveLength(1);
    expect(b.sql.trimEnd().endsWith('commit;')).toBe(true);
  });

  it('carries each bank exactly as ladderBankToSql writes it', () => {
    const banks = fixture();
    const [b] = ladderBundles(banks);
    expect(b.sql).toContain(ladderBankToSql(banks[1]));
    expect(b.sql).toContain(ladderBankToSql(banks[2]));
    expect(b.sql).not.toContain(ladderBankToSql(banks[0]));
  });

  it('splits a band that is too big into parts, keeping each code whole and each part under the limit', () => {
    const banks = [bank('3.1', 30), bank('3.2', 30), bank('3.3', 30), bank('1.3', 2)];
    const one = ladderBundles(banks).find((b) => b.file.includes('stage-3'))!;
    const max = Math.ceil(Buffer.byteLength(one.sql) * 0.7);
    const out = ladderBundles(banks, { maxBytes: max });
    expect(out.map((b) => b.file)).toEqual([
      'ladder-bundle-1-stages-1-2.sql',
      'ladder-bundle-2-stage-3-part-1.sql',
      'ladder-bundle-2-stage-3-part-2.sql',
    ]);
    expect(out.slice(1).flatMap((b) => b.codes.map((c) => c.code))).toEqual(['3.1', '3.2', '3.3']);
    for (const b of out) expect(Buffer.byteLength(b.sql)).toBeLessThanOrEqual(max);
    expect(out[1].sql).toMatch(/part 1 of 2/);
    expect(out[2].sql).toMatch(/part 2 of 2/);
  });

  it('refuses a single bank too big for one file, and a code given twice', () => {
    expect(() => ladderBundles([bank('3.1', 30)], { maxBytes: 2000 })).toThrow(/3\.1.*too big/);
    expect(() => ladderBundles([bank('3.1', 2), bank('3.1', 3)])).toThrow(/3\.1.*more than once/);
  });
});
