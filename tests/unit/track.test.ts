import { describe, expect, it } from 'vitest';
import { afterLesson, chooseReview, dueSkills, type BankItem, type TrackSkill } from '@/lib/track';

const NOW = '2026-12-01T10:00:00Z';
const sk = (skill: string, over: Partial<TrackSkill> = {}): TrackSkill => ({
  skill, source: 'pretest', state: 'active', spacing: 3, lessonsSince: 0, removedByTeacher: false, addedAt: '2026-11-01T00:00:00Z', ...over,
});
const find = (list: TrackSkill[], s: string) => list.find((x) => x.skill === s);
const right = (n: number) => Array.from({ length: n }, () => true);

describe('dueSkills', () => {
  it('active skills are always due; removed never', () => {
    expect(dueSkills([sk('4.2'), sk('5.3', { state: 'removed' })])).toEqual(['4.2']);
  });
  it('a mastered skill is due only when its spacing comes round', () => {
    expect(dueSkills([sk('3.1', { state: 'mastered', spacing: 3, lessonsSince: 1 })])).toEqual([]);
    expect(dueSkills([sk('3.1', { state: 'mastered', spacing: 3, lessonsSince: 2 })])).toEqual(['3.1']);
    expect(dueSkills([sk('3.1', { state: 'mastered', spacing: 6, lessonsSince: 4 })])).toEqual([]);
  });
});

describe('chooseReview', () => {
  const bank = new Map<string, BankItem[]>([
    ['4.2', [{ id: 'p1', lastAnswer: 'right', lastSeen: '2026-11-20' }, { id: 'p2', lastAnswer: null, lastSeen: null }, { id: 'p3', lastAnswer: 'missed', lastSeen: '2026-11-25' }]],
    ['5.3', [{ id: 'a1', lastAnswer: null, lastSeen: null }, { id: 'a2', lastAnswer: 'right', lastSeen: '2026-11-10' }]],
  ]);

  it('is the same for the same seed (a reload shows the same questions)', () => {
    expect(chooseReview(['4.2', '5.3'], bank, 'kid:lesson:0')).toEqual(chooseReview(['4.2', '5.3'], bank, 'kid:lesson:0'));
  });
  it('takes turns across skills and prefers missed, then unseen, then least recently seen', () => {
    const ids = chooseReview(['4.2', '5.3'], bank, 'seed');
    expect(ids).toHaveLength(3);
    expect(ids.filter((i) => i.startsWith('p'))).toEqual(expect.arrayContaining(['p3']));
    const firstPast = ids.find((i) => i.startsWith('p'));
    expect(firstPast).toBe('p3');
    expect(ids.filter((i) => i.startsWith('a'))[0]).toBe('a1');
  });
  it('never repeats a question and stops when the bank runs out', () => {
    const small = new Map<string, BankItem[]>([['2.2', [{ id: 'b1', lastAnswer: null, lastSeen: null }]]]);
    expect(chooseReview(['2.2'], small, 's')).toEqual(['b1']);
  });
  it('has no 21-day window in lessons: a question seen yesterday and answered right can still come back', () => {
    const seen = new Map<string, BankItem[]>([['2.2', [{ id: 'y1', lastAnswer: 'right', lastSeen: new Date(Date.now() - 86_400_000).toISOString() }]]]);
    expect(chooseReview(['2.2'], seen, 's')).toEqual(['y1']);
  });
  it('returns nothing with no due skills or an empty bank', () => {
    expect(chooseReview([], bank, 's')).toEqual([]);
    expect(chooseReview(['3.1'], bank, 's')).toEqual([]);
  });
  it('different lessons start with different skills over time', () => {
    const firsts = new Set(Array.from({ length: 12 }, (_, i) => chooseReview(['4.2', '5.3'], bank, `kid:lesson${i}:0`)[0][0]));
    expect(firsts.size).toBe(2);
  });
});

describe('afterLesson', () => {
  it('adds a skill missed twice in the lesson (not once)', () => {
    const once = afterLesson([], [{ skill: '4.4', right: false }, { skill: '4.4', right: true }], new Map(), [], NOW);
    expect(find(once, '4.4')).toBeUndefined();
    const twice = afterLesson([], [{ skill: '4.4', right: false }, { skill: '4.4', right: false }], new Map(), [], NOW);
    expect(find(twice, '4.4')).toMatchObject({ source: 'auto', state: 'active' });
  });
  it('never adds back a skill Kyla removed', () => {
    const r = afterLesson([sk('2.2', { state: 'removed', removedByTeacher: true, source: 'teacher' })],
      [{ skill: '2.2', right: false }, { skill: '2.2', right: false }], new Map(), [], NOW);
    expect(find(r, '2.2')).toMatchObject({ state: 'removed' });
  });
  it('at 4 active skills, an old steady pretest skill steps aside for the new one', () => {
    const start = [sk('2.2', { addedAt: '2026-11-01' }), sk('3.4', { addedAt: '2026-11-02' }), sk('5.3', { addedAt: '2026-11-03' }), sk('3.1', { addedAt: '2026-11-04' })];
    // '2.2' has no recent miss but too few answers to be mastered on its own, so only the swap can change it
    const recent = new Map<string, boolean[]>([['2.2', right(3)], ['3.4', [false]], ['5.3', [false]], ['3.1', [false]]]);
    const r = afterLesson(start, [{ skill: '4.4', right: false }, { skill: '4.4', right: false }], recent, [], NOW);
    expect(find(r, '4.4')).toMatchObject({ state: 'active' });
    expect(find(r, '2.2')).toMatchObject({ state: 'mastered', spacing: 3 });
    expect(find(r, '3.4')).toMatchObject({ state: 'active' });
  });
  it('at 4 active skills with no steady one, skips the add', () => {
    const start = [sk('2.2'), sk('3.4'), sk('5.3'), sk('3.1')];
    const recent = new Map<string, boolean[]>(['2.2', '3.4', '5.3', '3.1'].map((s) => [s, [false]]));
    const r = afterLesson(start, [{ skill: '4.4', right: false }, { skill: '4.4', right: false }], recent, [], NOW);
    expect(find(r, '4.4')).toBeUndefined();
  });
  it('teacher-added skills do not count toward the limit of 4', () => {
    const start = [sk('2.2'), sk('3.4'), sk('5.3'), sk('3.1', { source: 'teacher' })];
    const recent = new Map<string, boolean[]>(['2.2', '3.4', '5.3'].map((s) => [s, [false]]));
    const r = afterLesson(start, [{ skill: '4.4', right: false }, { skill: '4.4', right: false }], recent, [], NOW);
    expect(find(r, '4.4')).toMatchObject({ state: 'active' });
  });
  it('masters a skill after its last 6 answers are right, but never one Kyla added', () => {
    const r = afterLesson([sk('4.2'), sk('2.2', { source: 'teacher' })], [{ skill: '4.2', right: true }],
      new Map([['4.2', right(6)], ['2.2', right(6)]]), ['4.2'], NOW);
    expect(find(r, '4.2')).toMatchObject({ state: 'mastered', spacing: 3, lessonsSince: 0 });
    expect(find(r, '2.2')).toMatchObject({ state: 'active' });
  });
  it('5 right is not enough', () => {
    const r = afterLesson([sk('4.2')], [], new Map([['4.2', right(5)]]), [], NOW);
    expect(find(r, '4.2')).toMatchObject({ state: 'active' });
  });
  it('a mastered skill shown and answered right comes back less often: 3 → 6 → 12, no further', () => {
    let list = [sk('3.1', { state: 'mastered', spacing: 3, lessonsSince: 2 })];
    for (const want of [6, 12, 12]) {
      list = afterLesson(list, [{ skill: '3.1', right: true }], new Map([['3.1', right(6)]]), ['3.1'], NOW);
      expect(find(list, '3.1')).toMatchObject({ state: 'mastered', spacing: want, lessonsSince: 0 });
    }
  });
  it('a mastered skill not shown counts one more lesson', () => {
    const r = afterLesson([sk('3.1', { state: 'mastered', spacing: 6, lessonsSince: 2 })], [], new Map(), [], NOW);
    expect(find(r, '3.1')).toMatchObject({ lessonsSince: 3, spacing: 6 });
  });
  it('one miss on a mastered skill makes it a working skill again', () => {
    const r = afterLesson([sk('3.1', { state: 'mastered', spacing: 12, lessonsSince: 0 })], [{ skill: '3.1', right: false }],
      new Map([['3.1', [...right(5), false]]]), ['3.1'], NOW);
    expect(find(r, '3.1')).toMatchObject({ state: 'active', spacing: 3 });
  });
  it('a recent miss anywhere (practice too) makes a mastered skill a working skill again', () => {
    const r = afterLesson([sk('3.1', { state: 'mastered', spacing: 6, lessonsSince: 1 })], [],
      new Map([['3.1', [true, true, false]]]), [], NOW);
    expect(find(r, '3.1')).toMatchObject({ state: 'active', spacing: 3 });
  });
  it('a skill the kid has barely answered never steps aside for a new one', () => {
    const start = [sk('2.2'), sk('3.4'), sk('5.3'), sk('3.1')];
    const recent = new Map<string, boolean[]>([['2.2', []], ['3.4', [true, true]], ['5.3', [false]], ['3.1', [false]]]);
    const r = afterLesson(start, [{ skill: '4.4', right: false }, { skill: '4.4', right: false }], recent, [], NOW);
    expect(find(r, '4.4')).toBeUndefined();
    expect(r.every((s) => s.state === 'active')).toBe(true);
  });
  it('when two skills could step aside, the choice does not depend on row order', () => {
    const start = [sk('3.4'), sk('2.2'), sk('5.3'), sk('3.1')];
    const recent = new Map<string, boolean[]>([['2.2', [true, true, true]], ['3.4', [true, true, true]], ['5.3', [false]], ['3.1', [false]]]);
    const run = [{ skill: '4.4' as string, right: false }, { skill: '4.4' as string, right: false }];
    const a = afterLesson(start, run, recent, [], NOW);
    const b = afterLesson([...start].reverse(), run, recent, [], NOW);
    expect(find(a, '2.2')!.state).toBe(find(b, '2.2')!.state);
    expect(find(a, '2.2')).toMatchObject({ state: 'mastered' });
  });
  it('a writing skill (from Friday Write) masters after 6 right, like an auto one', () => {
    const r = afterLesson([sk('5.2', { source: 'writing' })], [{ skill: '5.2', right: true }], new Map([['5.2', right(6)]]), ['5.2'], NOW);
    expect(find(r, '5.2')).toMatchObject({ state: 'mastered', spacing: 3, source: 'writing' });
  });
  it('a writing skill does not count toward the limit of 4 and never gives way', () => {
    // four auto skills, all steady enough, plus a writing skill that is the oldest and steadiest
    const start = [
      sk('1.8', { source: 'writing', addedAt: '2026-10-01' }),
      sk('2.2', { source: 'auto', addedAt: '2026-11-01' }), sk('3.4', { source: 'auto', addedAt: '2026-11-02' }),
      sk('5.3', { source: 'auto', addedAt: '2026-11-03' }), sk('3.1', { source: 'auto', addedAt: '2026-11-04' }),
    ];
    const recent = new Map<string, boolean[]>([['1.8', right(3)], ['2.2', right(3)], ['3.4', [false]], ['5.3', [false]], ['3.1', [false]]]);
    const r = afterLesson(start, [{ skill: '4.4', right: false }, { skill: '4.4', right: false }], recent, [], NOW);
    expect(find(r, '4.4')).toMatchObject({ state: 'active', source: 'auto' });
    expect(find(r, '2.2')).toMatchObject({ state: 'mastered' });
    expect(find(r, '1.8')).toMatchObject({ state: 'active', source: 'writing' });
  });
  it('with 4 auto skills and a writing skill, the writing one is not the reason an add is skipped', () => {
    const start = [sk('1.8', { source: 'writing' }), sk('2.2', { source: 'auto' }), sk('3.4', { source: 'auto' }), sk('5.3', { source: 'auto' })];
    const recent = new Map<string, boolean[]>(['1.8', '2.2', '3.4', '5.3'].map((s) => [s, [false]]));
    const r = afterLesson(start, [{ skill: '4.4', right: false }, { skill: '4.4', right: false }], recent, [], NOW);
    expect(find(r, '4.4')).toMatchObject({ state: 'active' });
  });
  it('leaves everything alone after a lesson with nothing to change', () => {
    const start = [sk('4.2')];
    expect(afterLesson(start, [], new Map(), [], NOW)).toEqual(start);
  });
});
