import { describe, expect, it } from 'vitest';
import { parseLadderBank, ladderBankWarnings } from '@/lib/ladderBank';
import { ladderBankToSql } from '@/lib/contentSql';

const pick = (n: number) => ({ type: 'pick_one', prompt: `Pick ${n}.`, choices: ['He went home.', 'He goed home.'], answer: 0 });
const file = () => ({ code: '3.1', questions: [pick(1), { ...pick(2), stretch: true }, pick(3)] });

describe('parseLadderBank', () => {
  it('reads a 3-question file with positions 1..3', () => {
    const b = parseLadderBank(file());
    expect(b.code).toBe('3.1');
    expect(b.questions.map((q) => q.position)).toEqual([1, 2, 3]);
    expect(b.questions.map((q) => q.stretch)).toEqual([false, true, false]);
    expect(b.questions[0].question.type).toBe('pick_one');
    expect('stretch' in b.questions[1].question).toBe(false);
  });
  it('rejects an unknown code', () => {
    expect(() => parseLadderBank({ ...file(), code: '3.0' })).toThrow(/unknown ladder code "3.0"/);
  });
  it('rejects a watch_answer, naming where', () => {
    const f = { code: '3.1', questions: [pick(1), { type: 'watch_answer', youtubeId: 'dQw4w9WgXcQ', questions: [pick(1)] }] };
    expect(() => parseLadderBank(f)).toThrow(/3\.1, question 2: .*video/);
  });
  it('rejects a schema error and a bad stretch', () => {
    expect(() => parseLadderBank({ code: '3.1', questions: [{ ...pick(1), answer: 9 }] })).toThrow(/3\.1, question 1/);
    expect(() => parseLadderBank({ code: '3.1', questions: [{ ...pick(1), stretch: 'yes' }] })).toThrow(/3\.1, question 1: .*stretch/);
  });
  it('rejects a picture with no file', () => {
    const pf = { type: 'picture_first', picture: 'not-a-picture', choices: ['a', 'b'], answer: 0 };
    expect(() => parseLadderBank({ code: '3.1', questions: [pf] })).toThrow(/3\.1, question 1: .*not-a-picture/);
  });
  it('rejects a content-rule problem', () => {
    expect(() => parseLadderBank({ code: '3.1', questions: [{ ...pick(1), prompt: 'Which is wrong?' }] })).toThrow(/3\.1, question 1: "wrong" in prompt/);
  });
});

describe('ladderBankToSql', () => {
  it('keys by (code, position) on ladder rows and writes stretch', () => {
    const text = ladderBankToSql(parseLadderBank(file()));
    expect(text).toContain("code = '3.1' and position = 2");
    expect(text).toContain('lesson_id is null and bank_grade is null');
    expect(text).toMatch(/stretch/);
    expect(text).toContain('true');
  });
  it('update mode has PART 1, STOP and a transactional PART 2 that keeps deleted rows deleted', () => {
    const b = parseLadderBank(file());
    const text = ladderBankToSql(b, { update: true, base: b });
    expect(text).toContain('PART 1: LOOK FIRST');
    expect(text).toContain('STOP.');
    expect(text).toContain('>>> PART 2 STARTS HERE <<<');
    const part2 = text.slice(text.indexOf('>>> PART 2'));
    expect(part2).toMatch(/begin;[\s\S]*commit;/);
    expect(part2).toContain('deleted_at is null');
    expect(part2).toContain('where not exists (select 1 from wp_questions where lesson_id is null and bank_grade is null and code = \'3.1\' and position = 1)');
  });
});

describe('ladderBankWarnings', () => {
  const build = (tiles: string[], distractors?: string[]) => ({ type: 'build_it', prompt: 'Build it.', tiles, ...(distractors ? { distractors } : {}) });
  const fill = (before: string, after: string) => ({ type: 'fill_blank', before, after, choices: ['ran', 'runned'], answer: 0 });
  const warn = (questions: unknown[]) => ladderBankWarnings(parseLadderBank({ code: '3.1', questions }));

  it('warns for a build_it with two different determiners that can trade places', () => {
    const w = warn([pick(1), build(['Grandpa', 'was', 'fixing', 'the', 'fence', 'when', 'a', 'goat', 'butted', 'him.'])]);
    expect(w).toHaveLength(1);
    expect(w[0]).toMatch(/3\.1, question 2: .*"the".*"a"/);
  });
  it('ignores a pair whose swap would break a/an agreement', () => {
    expect(warn([build(['Nova', 'ate', 'an', 'apple', 'and', 'the', 'pear.'])])).toEqual([]);
    expect(warn([build(['Finn', 'saw', 'a', 'cat', 'near', 'an', 'owl.'])])).toEqual([]);
    expect(warn([build(['Each', 'of', 'the', 'benches', 'has', 'a', 'cushion.'])])).toEqual([]);
  });
  it('does not warn for one determiner, a repeated determiner, or a capitalized first tile', () => {
    expect(warn([build(['Milo', 'kicked', 'the', 'ball.'])])).toEqual([]);
    expect(warn([build(['The', 'dog', 'chased', 'the', 'cat.'])])).toEqual([]);
    expect(warn([build(['Ruby', 'put', 'the', 'cup', 'on', 'the', 'shelf.'])])).toEqual([]);
  });
  it('warns for a determiner distractor that can stand in for a different determiner tile', () => {
    const w = warn([build(['My', 'cat', 'is', 'a', 'queen.'], ['my']), build(['The', 'sun', 'is', 'hot.'], ['A'])]);
    expect(w).toHaveLength(2);
    expect(w[0]).toMatch(/3\.1, question 1: .*distractor "my".*"a"/);
    expect(w[1]).toMatch(/3\.1, question 2: .*distractor "A".*"The"/);
  });
  it('ignores a determiner distractor that breaks a/an or matches the only slot', () => {
    expect(warn([build(['I', 'ate', 'an', 'apple.'], ['a']), build(['An', 'owl', 'sat', 'on', 'a', 'branch.'], ['A']), build(['My', 'kite', 'is', 'red.'], ['my']), build(['I', 'see', 'an', 'owl', 'in', 'the', 'trees.'], ['a'])])).toEqual([]);
  });
  it('warns for a fill_blank whose before ends with opening punctuation', () => {
    const w = warn([fill('Pip said, "', 'home."'), fill('Otto', 'home fast.')]);
    expect(w).toHaveLength(1);
    expect(w[0]).toMatch(/3\.1, question 1: .*before/);
  });
  it('does not warn for a fill_blank whose after starts with punctuation (FillBlank drops that space)', () => {
    expect(warn([fill('Theo', '. Then he left.'), fill('Ruby', ', and then she sang.'), fill('Finn', '?')])).toEqual([]);
  });
  it('does not warn for a fill_blank around a whole quotation', () => {
    expect(warn([fill('"I won!"', 'Zara.'), fill('Otto', '"Can I play?"')])).toEqual([]);
  });
});
