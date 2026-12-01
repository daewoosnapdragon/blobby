import { describe, expect, it } from 'vitest';
import { LADDER, atOrBelow, isCode, kidLabel, nextCode, spiralBackIn, stageInfo } from '@/lib/ladder';

describe('ladder', () => {
  it('has 89 targets and no .0 codes', () => {
    expect(LADDER).toHaveLength(89);
    expect(LADDER.some((t) => t.code.endsWith('.0'))).toBe(false);
  });
  it('nextCode walks the ladder order', () => {
    expect(nextCode('3.1')).toBe('3.2');
    expect(nextCode('3.9')).toBe('4.1');
    expect(nextCode(LADDER[LADDER.length - 1].code)).toBeNull();
  });
  it('atOrBelow compares by order', () => {
    expect(atOrBelow('2.6', '3.1')).toBe(true);
    expect(atOrBelow('4.2', '3.1')).toBe(false);
    expect(atOrBelow('3.1', '3.1')).toBe(true);
  });
  it('stageInfo lists expected and recycled codes', () => {
    expect(stageInfo(3).nowExpected).toEqual(['2.1', '2.2', '2.3', '2.6', '2.8']);
    expect(stageInfo(3).keepRecycling).toEqual(['1.8', '2.1', '2.2', '2.3', '2.6', '1.2', '1.3']);
    expect(stageInfo(4).keepRecycling).toEqual(['3.1', '3.2', '3.4', '3.8', '3.3', '2.6']);
  });
  it('spiralBackIn reads the target rows', () => {
    expect(spiralBackIn('3.1', 1)).toBe('1.8');
    expect(spiralBackIn('4.1', 1)).toBe('2.6');
    expect(spiralBackIn('6.1', 1)).toBe('4.4');
    expect(spiralBackIn('7.1', 4)).toBe('6.3');
  });
  it('kidLabel joins code and I can', () => {
    expect(kidLabel('7.1')).toBe('7.1 · I can use the past progressive (was / were + -ing).');
    expect(kidLabel('3.1')).toBe('3.1 · I can tell one from more than one (singular / plural).');
  });
  it('isCode only accepts ladder codes', () => {
    expect(isCode('3.1')).toBe(true);
    expect(isCode('3.0')).toBe(false);
    expect(isCode('past-tense')).toBe(false);
  });
});
