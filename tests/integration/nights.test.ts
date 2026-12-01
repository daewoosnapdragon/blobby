import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { randomUUID } from 'node:crypto';
import { resetTestDb, TEST_DATABASE_URL } from './helpers/db';
import { seed, CLASS, STUDENTS } from '../e2e/fixtures/seed';
import { seoulDate, weekStartOf } from '@/lib/dates';
import { kidLabel } from '@/lib/ladder';

process.env.DATABASE_URL = TEST_DATABASE_URL;
process.env.SESSION_SECRET = 'int-secret';

// Real time: attempts and star events are stamped by the database clock, and the 21-day window reads them.
const NOW = new Date();
const WEEK = weekStartOf(NOW);
const MINA = STUDENTS.mina.id;
const LEO = STUDENTS.leo.id;
const JUN = STUDENTS.jun.id;
const kidId = (n: number) => `00000000-0000-4000-8000-0000000007${String(n).padStart(2, '0')}`;
const EMPTY_KID = kidId(1);
const BREAK_KID = kidId(2);
const TRACK_KID = kidId(3);
const NO_TARGET_CLASS = '00000000-0000-4000-8000-0000000000c8';
const NO_TARGET_KID = kidId(4);
const pick = (prompt: string) => ({ prompt, choices: ['went', 'goed'], answer: 0 });

// Small ladder banks: the 3.1 class's current code, a recent code (2.2), a spiral code (1.8), a code only a
// track can reach (2.4), and a code above the target (4.2).
const BANKS = { '3.1': 12, '2.2': 8, '1.8': 6, '2.4': 4, '4.2': 4 } as const;
const bankIds: Record<string, string[]> = {};
const codeOf = new Map<string, string>();

let sql: Awaited<ReturnType<typeof resetTestDb>>;
const db = async () => ({ kid: await import('@/lib/db/kid'), nights: await import('@/lib/db/nights'), teacher: await import('@/lib/db/teacher') });

beforeAll(async () => {
  sql = await resetTestDb();
  await seed(sql);
  await sql`insert into wp_class_targets (class_id, code, set_on) values (${CLASS.id}, '3.1', ${seoulDate(NOW)})`;
  for (const [id, name] of [[EMPTY_KID, 'Empty'], [BREAK_KID, 'Break'], [TRACK_KID, 'Track']]) {
    await sql`insert into wp_students (id, class_id, display_name, link_secret) values (${id}, ${CLASS.id}, ${name}, ${'secret-' + id})`;
  }
  await sql`insert into wp_classes (id, grade, name, class_code) values (${NO_TARGET_CLASS}, 5, 'No target', 'NOTGT5')`;
  await sql`insert into wp_students (id, class_id, display_name, link_secret) values (${NO_TARGET_KID}, ${NO_TARGET_CLASS}, 'Nobody', 'secret-no-target')`;
  for (const [code, n] of Object.entries(BANKS)) {
    bankIds[code] = [];
    for (let i = 1; i <= n; i++) {
      const [r] = await sql`insert into wp_questions (code, position, type, payload) values (${code}, ${i}, 'pick_one', ${sql.json(pick(`${code} ${i}`) as never)}) returning id`;
      bankIds[code].push(r.id);
      codeOf.set(r.id, code);
    }
  }
});
afterAll(async () => { await sql.end(); });

const countBy = (ids: string[]) => ids.reduce<Record<string, number>>((m, id) => ({ ...m, [codeOf.get(id)!]: (m[codeOf.get(id)!] ?? 0) + 1 }), {});
const attempt = async (studentId: string, questionId: string, correct: boolean, runId: string) => {
  const { kid } = await db();
  return kid.recordAttempt(studentId, { clientAttemptId: randomUUID(), questionId, correct, context: 'lesson', runId }, NOW);
};

describe('week nights', () => {
  it('shows 5 nights with only the first open, and the class target', async () => {
    const { nights } = await db();
    expect(nights.NIGHTS_PER_WEEK).toBe(5);
    const w = await nights.getWeekNights(MINA, NOW);
    expect(w.weekStart).toBe(WEEK);
    expect(w.target).toEqual({ code: '3.1', label: kidLabel('3.1') });
    expect(w.nights).toEqual([1, 2, 3, 4, 5].map((position) => ({ position, done: false, open: position === 1 })));
  });

  it('has no target when the class has none', async () => {
    const { nights } = await db();
    expect((await nights.getWeekNights(NO_TARGET_KID, NOW)).target).toBeNull();
    await expect(nights.openNight(NO_TARGET_KID, 1, NOW)).rejects.toBeInstanceOf((await db()).kid.NotFoundError);
  });
});

describe('opening a night', () => {
  it('builds a normal night from the slots, saved so a second open returns the same ids', async () => {
    const { nights } = await db();
    const a = await nights.openNight(MINA, 1, NOW);
    expect(a.night).toEqual({ id: expect.any(String), position: 1, weekStart: WEEK, done: false });
    expect(a.target).toEqual({ code: '3.1', label: kidLabel('3.1') });
    expect(a.student).toEqual({ id: MINA, displayName: 'Mina', blobColor: null, grade: 1 });
    expect(a.weekStars).toBe(0);
    const ids = a.questions.map((q) => q.id);
    expect(countBy(ids)).toEqual({ '3.1': 10, '2.2': 6, '1.8': 4 });
    expect(new Set(ids).size).toBe(ids.length);
    expect(a.questions.filter((q) => q.bonus)).toHaveLength(1);
    expect(a.questions.every((q) => !q.forYou && q.skill === codeOf.get(q.id))).toBe(true);
    const b = await nights.openNight(MINA, 1, NOW);
    expect(b.night.id).toBe(a.night.id);
    expect(b.questions.map((q) => q.id)).toEqual(ids);
    expect(b.questions.find((q) => q.bonus)?.id).toBe(a.questions.find((q) => q.bonus)?.id);
    const [{ n }] = await sql`select count(*)::int as n from wp_nights where student_id = ${MINA}`;
    expect(n).toBe(1);
  });

  it('a soft-deleted saved question drops out on reload; nothing is re-picked (Review Focus #3)', async () => {
    const { nights } = await db();
    const before = (await nights.openNight(MINA, 1, NOW)).questions.map((q) => q.id);
    await sql`update wp_questions set deleted_at = now() where id = ${before[2]}`;
    const after = (await nights.openNight(MINA, 1, NOW)).questions.map((q) => q.id);
    expect(after).toEqual(before.filter((id) => id !== before[2]));
    await sql`update wp_questions set deleted_at = null where id = ${before[2]}`;
  });

  it('a saved, unfinished night whose questions were all deleted since is picked again', async () => {
    const { nights } = await db();
    const kid = kidId(6);
    await sql`insert into wp_students (id, class_id, display_name, link_secret) values (${kid}, ${CLASS.id}, 'Gone', ${'secret-' + kid})`;
    const before = (await nights.openNight(kid, 1, NOW)).questions.map((q) => q.id);
    expect(before.length).toBe(20);
    await sql`update wp_questions set deleted_at = now() where id = any(${before}::uuid[])`;
    try {
      const after = await nights.openNight(kid, 1, NOW);
      expect(after.questions.length).toBeGreaterThan(0);
      expect(after.questions.every((q) => !before.includes(q.id))).toBe(true);
      // saved: a reload shows the same new set
      expect((await nights.openNight(kid, 1, NOW)).questions.map((q) => q.id)).toEqual(after.questions.map((q) => q.id));
      const [{ n }] = await sql`select count(*)::int as n from wp_nights where student_id = ${kid}`;
      expect(n).toBe(1);
    } finally {
      await sql`update wp_questions set deleted_at = null where id = any(${before}::uuid[])`;
    }
  });

  it('a finished night whose questions were all deleted is kept as it is', async () => {
    const { nights } = await db();
    const kid = kidId(7);
    await sql`insert into wp_students (id, class_id, display_name, link_secret) values (${kid}, ${CLASS.id}, 'Done', ${'secret-' + kid})`;
    const n = await nights.openNight(kid, 1, NOW);
    const before = n.questions.map((q) => q.id);
    await nights.completeNight(kid, n.night.id, undefined, NOW);
    await sql`update wp_questions set deleted_at = now() where id = any(${before}::uuid[])`;
    try {
      const after = await nights.openNight(kid, 1, NOW);
      expect(after.questions).toEqual([]);
      expect(after.night).toMatchObject({ id: n.night.id, done: true });
      const [row] = await sql`select question_ids from wp_nights where id = ${n.night.id}`;
      expect(row.question_ids).toEqual(before);
    } finally {
      await sql`update wp_questions set deleted_at = null where id = any(${before}::uuid[])`;
      await sql`delete from wp_star_events where student_id = ${kid}`;
    }
  });

  it('a later night is not open before the one before it is done', async () => {
    const { nights, kid } = await db();
    await expect(nights.openNight(MINA, 2, NOW)).rejects.toBeInstanceOf(kid.NotFoundError);
    await expect(nights.openNight(MINA, 0, NOW)).rejects.toBeInstanceOf(kid.NotFoundError);
    await expect(nights.openNight(MINA, 6, NOW)).rejects.toBeInstanceOf(kid.NotFoundError);
    const [{ n }] = await sql`select count(*)::int as n from wp_nights where student_id = ${MINA} and position <> 1`;
    expect(n).toBe(0);
  });

  it('with every bank empty, a night has no questions and does not throw; it fills once banks load (Review Focus #2)', async () => {
    const { nights } = await db();
    const hidden = await sql<{ id: string }[]>`
      update wp_questions set deleted_at = now() where lesson_id is null and bank_grade is null and deleted_at is null returning id`;
    try {
      const empty = await nights.openNight(EMPTY_KID, 1, NOW);
      expect(empty.questions).toEqual([]);
    } finally {
      await sql`update wp_questions set deleted_at = null where id = any(${hidden.map((h) => h.id)}::uuid[])`;
    }
    const filled = await nights.openNight(EMPTY_KID, 1, NOW);
    expect(filled.questions.length).toBe(20);
  });

  it('a break night uses the break mix', async () => {
    const { nights } = await db();
    const today = seoulDate(NOW);
    await sql`insert into wp_breaks (start_on, end_on) values (${today}, ${today})`;
    try {
      const n = await nights.openNight(BREAK_KID, 1, NOW);
      // current 5, recent 8 (2.2 has 8), spiral 7 (1.8 has only 6)
      expect(countBy(n.questions.map((q) => q.id))).toEqual({ '3.1': 5, '2.2': 8, '1.8': 6 });
    } finally {
      await sql`delete from wp_breaks where start_on = ${today}`;
    }
  });

  it('"for you" draws the kid\'s due track codes at or below the target, labelled, also on reload', async () => {
    const { nights, teacher } = await db();
    await teacher.setStudentSkill(TRACK_KID, '2.4', 'add');
    await teacher.setStudentSkill(TRACK_KID, '4.2', 'add');
    const a = await nights.openNight(TRACK_KID, 1, NOW);
    const forYou = a.questions.filter((q) => q.forYou);
    expect(forYou).toHaveLength(4);
    expect(forYou.every((q) => codeOf.get(q.id) === '2.4' && q.skill === '2.4')).toBe(true);
    expect(a.questions.filter((q) => !q.forYou).every((q) => codeOf.get(q.id) !== '2.4')).toBe(true);
    expect(a.questions.find((q) => q.bonus)?.forYou).toBeFalsy();
    const b = await nights.openNight(TRACK_KID, 1, NOW);
    expect(b.questions.map((q) => [q.id, !!q.forYou])).toEqual(a.questions.map((q) => [q.id, !!q.forYou]));
  });

  it('a track code above the target (4.2 for a 3.1 class) gets no "for you" questions', async () => {
    const { nights, teacher } = await db();
    await teacher.setStudentSkill(LEO, '4.2', 'add');
    const n = await nights.openNight(LEO, 1, NOW);
    expect(n.questions.filter((q) => q.forYou)).toHaveLength(0);
    expect(n.questions.some((q) => codeOf.get(q.id) === '4.2')).toBe(false);
  });
});

describe('attempts on ladder bank questions', () => {
  it('a night question takes answers, even after the class target moves below its code', async () => {
    const { nights } = await db();
    const q = (await nights.openNight(MINA, 1, NOW)).questions.find((x) => codeOf.get(x.id) === '3.1')!;
    const [t] = await sql`insert into wp_class_targets (class_id, code, set_on, set_at) values (${CLASS.id}, '1.8', ${seoulDate(NOW)}, clock_timestamp()) returning id`;
    try {
      await expect(attempt(MINA, q.id, true, randomUUID())).resolves.toBeDefined();
      // the same code, not in Mina's nights and now above the target, is refused for a kid without it
      const other = bankIds['3.1'].find((id) => id !== q.id)!;
      const [{ inNight }] = await sql`select exists(select 1 from wp_nights where student_id = ${JUN} and ${other} = any(question_ids)) as "inNight"`;
      expect(inNight).toBe(false);
      await expect(attempt(JUN, other, true, randomUUID())).rejects.toBeInstanceOf((await db()).kid.NotFoundError);
    } finally {
      await sql`delete from wp_class_targets where id = ${t.id}`;
    }
  });

  it('a question above the target, off the track and in no night is refused', async () => {
    const { kid } = await db();
    await expect(attempt(JUN, bankIds['4.2'][0], true, randomUUID())).rejects.toBeInstanceOf(kid.NotFoundError);
    const [{ n }] = await sql`select count(*)::int as n from wp_attempts where student_id = ${JUN}`;
    expect(n).toBe(0);
  });

  it('Practice again works for a code at or below the target that is not on the kid\'s track', async () => {
    const { kid } = await db();
    const set = await kid.getSkillPractice(JUN, '2.4', NOW);
    expect(set.length).toBeGreaterThan(0);
    expect(set.every((q) => bankIds['2.4'].includes(q.id))).toBe(true);
    await expect(kid.recordAttempt(JUN, { clientAttemptId: randomUUID(), questionId: set[0].id, correct: true, context: 'free' }, NOW)).resolves.toBeDefined();
    await sql`delete from wp_attempts where student_id = ${JUN}`;
    await sql`delete from wp_practice_days where student_id = ${JUN}`;
    await sql`delete from wp_star_events where student_id = ${JUN}`; // a free-practice star, now paid without a plan
  });
});

describe('practice for a class with a target and no plan', () => {
  const cleanJun = async () => {
    await sql`delete from wp_attempts where student_id = ${JUN}`;
    await sql`delete from wp_practice_days where student_id = ${JUN}`;
    await sql`delete from wp_star_events where student_id = ${JUN}`;
  };

  it('practice is open with a class target and no plan; closed with neither', async () => {
    const { kid } = await db();
    expect(await kid.practiceAvailable(JUN, NOW)).toBe(true);
    expect(await kid.practiceAvailable(NO_TARGET_KID, NOW)).toBe(false);
  });

  it('Practice again for a code at or below the target returns questions, and answers are accepted', async () => {
    const { kid } = await db();
    const set = await kid.getSkillPractice(JUN, '3.1', NOW);
    expect(set).toHaveLength(5);
    expect(set.every((q) => bankIds['3.1'].includes(q.id) && q.skill === '3.1')).toBe(true);
    await expect(kid.recordAttempt(JUN, { clientAttemptId: randomUUID(), questionId: set[0].id, correct: false, context: 'free' }, NOW)).resolves.toEqual({ starsAwarded: 0 });
    // the missed one comes back first
    expect((await kid.getSkillPractice(JUN, '3.1', NOW))[0].id).toBe(set[0].id);
    await cleanJun();
  });

  it('Practice again for a code above the target and off the track has no questions; on the track it does', async () => {
    const { kid } = await db();
    expect(await kid.getSkillPractice(JUN, '4.2', NOW)).toEqual([]);
    // LEO has 4.2 on his track (added above)
    const leo = await kid.getSkillPractice(LEO, '4.2', NOW);
    expect(leo.length).toBeGreaterThan(0);
    expect(leo.every((q) => bankIds['4.2'].includes(q.id))).toBe(true);
  });

  it('free practice draws ladder bank questions at or below the target, and answers are accepted', async () => {
    const { kid } = await db();
    const set = await kid.getPracticeSet(JUN, NOW);
    expect(set).toHaveLength(8);
    expect(new Set(set.map((q) => q.id)).size).toBe(8);
    expect(set.every((q) => ['3.1', '2.2', '1.8', '2.4'].includes(codeOf.get(q.id)!) && q.skill === codeOf.get(q.id))).toBe(true);
    const res = await kid.recordAttempt(JUN, { clientAttemptId: randomUUID(), questionId: set[0].id, correct: true, context: 'free' }, NOW);
    expect(res.starsAwarded).toBeGreaterThan(0);
    // the no-target class has nothing
    expect(await kid.getPracticeSet(NO_TARGET_KID, NOW)).toEqual([]);
    await cleanJun();
  });
});

describe('completing nights', () => {
  const events = async (studentId: string) =>
    sql<{ reason: string; amount: number; ref_id: string; plan_id: string | null }[]>`
      select reason, amount, ref_id, plan_id from wp_star_events where student_id = ${studentId} order by created_at, reason`;

  it('someone else\'s night is refused and pays no one (Review Focus #4)', async () => {
    const { nights, kid } = await db();
    const leoNight = await nights.openNight(LEO, 1, NOW);
    await expect(nights.completeNight(JUN, leoNight.night.id, randomUUID(), NOW)).rejects.toBeInstanceOf(kid.NotFoundError);
    await expect(nights.completeNight(JUN, 'not-a-uuid', undefined, NOW)).rejects.toBeInstanceOf(kid.NotFoundError);
    expect(await events(JUN)).toEqual([]);
    expect(await events(LEO)).toEqual([]);
    const [row] = await sql`select completed_at from wp_nights where id = ${leoNight.night.id}`;
    expect(row.completed_at).toBeNull();
  });

  it('pays 10 once, and +2 when the run\'s first try at the bonus question was right', async () => {
    const { nights } = await db();
    const n = await nights.openNight(MINA, 1, NOW);
    const run = randomUUID();
    const bonus = n.questions.find((q) => q.bonus)!;
    await attempt(MINA, bonus.id, true, run);
    await attempt(MINA, bonus.id, false, run);
    const first = await nights.completeNight(MINA, n.night.id, run, NOW);
    expect(first).toEqual({ starsAwarded: 12, weekDone: false, nightStars: 10, bonusStars: 2 });
    const again = await nights.completeNight(MINA, n.night.id, run, NOW);
    expect(again).toEqual({ starsAwarded: 0, weekDone: false, nightStars: 10, bonusStars: 2 });
    const ev = await events(MINA);
    expect(ev.map((e) => [e.reason, e.amount, e.ref_id, e.plan_id])).toEqual([
      ['night', 10, n.night.id, null],
      ['night_bonus', 2, n.night.id, null],
    ]);
    const [{ runs }] = await sql`select count(*)::int as runs from wp_track_runs where student_id = ${MINA} and run_id = ${run}`;
    expect(runs).toBe(1);
    expect((await nights.openNight(MINA, 1, NOW)).night.done).toBe(true);
  });

  it('a wrong first try at the bonus question pays no bonus', async () => {
    const { nights } = await db();
    const n = await nights.openNight(MINA, 2, NOW);
    const run = randomUUID();
    const bonus = n.questions.find((q) => q.bonus)!;
    await attempt(MINA, bonus.id, false, run);
    await attempt(MINA, bonus.id, true, run);
    expect(await nights.completeNight(MINA, n.night.id, run, NOW)).toEqual({ starsAwarded: 10, weekDone: false, nightStars: 10, bonusStars: 0 });
  });

  it('finishing all 5 pays the week bonus once, on the first night\'s id', async () => {
    const { nights } = await db();
    const w = await nights.getWeekNights(MINA, NOW);
    expect(w.nights.map((x) => [x.done, x.open])).toEqual([[true, true], [true, true], [false, true], [false, false], [false, false]]);
    let last;
    for (const position of [3, 4, 5]) {
      const n = await nights.openNight(MINA, position, NOW);
      expect(n.questions.length).toBeGreaterThan(0);
      last = await nights.completeNight(MINA, n.night.id, undefined, NOW);
      if (position < 5) expect(last.weekDone).toBe(false);
    }
    expect(last).toEqual({ starsAwarded: 20, weekDone: true, nightStars: 10, bonusStars: 0 });
    const fifth = await nights.openNight(MINA, 5, NOW);
    expect(await nights.completeNight(MINA, fifth.night.id, undefined, NOW)).toEqual({ starsAwarded: 0, weekDone: false, nightStars: 10, bonusStars: 0 });
    const first = await nights.openNight(MINA, 1, NOW);
    const week = (await events(MINA)).filter((e) => e.reason === 'night_week');
    expect(week.map((e) => [e.amount, e.ref_id, e.plan_id])).toEqual([[10, first.night.id, null]]);
    expect((await nights.getWeekNights(MINA, NOW)).nights.every((x) => x.done && x.open)).toBe(true);
  });

  it('weekStars counts this Seoul week\'s events for the kid', async () => {
    const { kid, nights } = await db();
    // 12 + 10 + 30 + 10 week bonus, all stamped now
    expect((await nights.openNight(MINA, 1, NOW)).weekStars).toBe(62);
    const stars = await kid.weekStarsFor([MINA, JUN], WEEK);
    expect(stars.get(MINA)).toBe(62);
    expect(stars.get(JUN)).toBe(0);
  });
});

describe('weekStarsFor', () => {
  it('sums every star event (no plan filter) by its Seoul date, Monday to Sunday', async () => {
    const { kid } = await db();
    const ins = (amount: number, at: string) => sql`
      insert into wp_star_events (student_id, amount, reason, ref_id, created_at) values (${JUN}, ${amount}, 'night', gen_random_uuid(), ${at})`;
    await ins(1, '2026-11-29T14:59:00Z'); // Sun 23:59 Seoul: the week before
    await ins(2, '2026-11-29T15:01:00Z'); // Mon 00:01 Seoul
    await ins(4, '2026-12-06T14:59:00Z'); // Sun 23:59 Seoul
    await ins(8, '2026-12-06T15:00:00Z'); // the next Monday
    const m = await kid.weekStarsFor([JUN], '2026-11-30');
    expect(m.get(JUN)).toBe(6);
    expect((await kid.weekStarsFor([], '2026-11-30')).size).toBe(0);
    await sql`delete from wp_star_events where student_id = ${JUN}`;
  });
});

describe('reset practice student', () => {
  it('clears its nights', async () => {
    const { nights, teacher } = await db();
    const [p] = await sql`insert into wp_students (id, class_id, display_name, link_secret, is_preview) values (${kidId(5)}, ${CLASS.id}, 'Practice', 'practice-secret', true) returning id`;
    await nights.openNight(p.id, 1, NOW);
    await teacher.resetPracticeStudent(CLASS.id);
    const [{ n }] = await sql`select count(*)::int as n from wp_nights where student_id = ${p.id}`;
    expect(n).toBe(0);
  });
});
