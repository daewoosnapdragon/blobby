import { describe, expect, it } from 'vitest';
import { parseLadderBank } from '@/lib/ladderBank';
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
