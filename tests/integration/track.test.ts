import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { randomUUID } from 'node:crypto';
import { resetTestDb, TEST_DATABASE_URL } from './helpers/db';
import { seed, seedPlan, CLASS, STUDENTS, PLAN } from '../e2e/fixtures/seed';
import { isPracticeBonus } from '@/lib/bonus';
import { seoulDate } from '@/lib/dates';
import type { LegacyTrackRow } from '@/lib/legacySkills';

process.env.DATABASE_URL = TEST_DATABASE_URL;
process.env.SESSION_SECRET = 'int-secret';

const OTHER_CLASS = '00000000-0000-4000-8000-0000000000c9';
const GRADE2_KID = '00000000-0000-4000-8000-0000000000b2';
const MINA = STUDENTS.mina.id;
const LEO = STUDENTS.leo.id;
const JUN = STUDENTS.jun.id;
const pick = (prompt: string) => ({ prompt, choices: ['went', 'goed'], answer: 0 });

let sql: Awaited<ReturnType<typeof resetTestDb>>;
// ladder bank rows (no lesson, no grade), by code
const bankIds: Record<string, string[]> = { '4.2': [], '5.3': [] };
// old grade-bank rows, tagged with old skill keys only
let oldBankId = '';
let grade2BankId = '';

beforeAll(async () => {
  sql = await resetTestDb();
  await seed(sql);
  await seedPlan(sql);
  // class questions of lesson one carry a ladder code (and an old key, which no longer counts)
  await sql`update wp_questions set skill = 'was-were', code = '4.4' where id in (${PLAN.questions.q1.id}, ${PLAN.questions.q2.id})`;
  for (const [code, n] of [['4.2', 5], ['5.3', 3]] as const) {
    for (let i = 1; i <= n; i++) {
      const [r] = await sql`insert into wp_questions (code, position, type, payload) values (${code}, ${i}, 'pick_one', ${sql.json(pick(`${code} ${i}`) as never)}) returning id`;
      bankIds[code].push(r.id);
    }
  }
  const [old] = await sql`insert into wp_questions (bank_grade, skill, position, type, payload) values (${CLASS.grade}, 'past-tense', 1, 'pick_one', ${sql.json(pick('old bank') as never)}) returning id`;
  oldBankId = old.id;
  const [g2] = await sql`insert into wp_questions (bank_grade, skill, position, type, payload) values (2, 'past-tense', 1, 'pick_one', ${sql.json(pick('grade 2') as never)}) returning id`;
  grade2BankId = g2.id;
  await sql`insert into wp_classes (id, grade, name, class_code) values (${OTHER_CLASS}, 2, 'Snapdragon G2', 'GRD222')`;
  await sql`insert into wp_students (id, class_id, display_name, link_secret) values (${GRADE2_KID}, ${OTHER_CLASS}, 'Two', 'grade-2-secret')`;
});
afterAll(async () => { await sql.end(); });

const db = async () => ({ kid: await import('@/lib/db/kid'), teacher: await import('@/lib/db/teacher') });

describe('review tracks in lessons', () => {
  it('a kid with no skills gets just the class questions, carrying their ladder codes', async () => {
    const { kid } = await db();
    const l = await kid.getLesson(JUN, PLAN.lessons.one.id);
    expect(l.questions).toHaveLength(2);
    expect(l.questions.every((q) => !q.forYou)).toBe(true);
    expect(l.questions.map((q) => q.skill)).toEqual(['4.4', '4.4']);
  });

  it('a kid with codes gets 3 "just for you" questions from the ladder banks, the same on reload', async () => {
    const { kid, teacher } = await db();
    await teacher.setStudentSkill(MINA, '4.2', 'add');
    await teacher.setStudentSkill(MINA, '5.3', 'add');
    const a = await kid.getLesson(MINA, PLAN.lessons.one.id);
    const forYou = a.questions.filter((q) => q.forYou);
    expect(forYou).toHaveLength(3);
    for (const q of forYou) expect([...bankIds['4.2'], ...bankIds['5.3']]).toContain(q.id);
    expect(new Set(forYou.map((q) => q.skill))).toEqual(new Set(['4.2', '5.3']));
    const b = await kid.getLesson(MINA, PLAN.lessons.one.id);
    expect(b.questions.map((q) => q.id)).toEqual(a.questions.map((q) => q.id));
  });

  it('keeps the same "just for you" questions after the kid answers one and reloads, until the lesson is finished', async () => {
    const { kid } = await db();
    const first = (await kid.getLesson(MINA, PLAN.lessons.one.id)).questions.filter((q) => q.forYou).map((q) => q.id);
    await kid.recordAttempt(MINA, { clientAttemptId: randomUUID(), questionId: first[0], correct: true, context: 'lesson', runId: randomUUID() });
    const again = (await kid.getLesson(MINA, PLAN.lessons.one.id)).questions.filter((q) => q.forYou).map((q) => q.id);
    expect(again).toEqual(first);
  });

  it('finishing the lesson lets the next play-through pick again', async () => {
    const { kid } = await db();
    const run = randomUUID();
    await kid.completeLesson(MINA, PLAN.lessons.one.id, new Date(), run);
    const [{ n }] = await sql`select count(*)::int as n from wp_review_picks where student_id = ${MINA} and lesson_id = ${PLAN.lessons.one.id}`;
    expect(n).toBe(0);
  });

  it('with a class target, "just for you" draws only due codes at or below it', async () => {
    const { kid } = await db();
    // Mina has 4.2 and 5.3 on her track; a 4.4 target leaves 5.3 out
    const [t] = await sql`insert into wp_class_targets (class_id, code, set_on) values (${CLASS.id}, '4.4', '2026-12-07') returning id`;
    try {
      const forYou = (await kid.getLesson(MINA, PLAN.lessons.two.id)).questions.filter((q) => q.forYou);
      expect(forYou.length).toBeGreaterThan(0);
      expect(forYou.every((q) => q.skill === '4.2' && bankIds['4.2'].includes(q.id))).toBe(true);
    } finally {
      await sql`delete from wp_class_targets where id = ${t.id}`;
      await sql`delete from wp_review_picks where student_id = ${MINA} and lesson_id = ${PLAN.lessons.two.id}`;
    }
  });

  it('a code with no bank questions just adds nothing', async () => {
    const { kid, teacher } = await db();
    await teacher.setStudentSkill(LEO, '8.5', 'add');
    const l = await kid.getLesson(LEO, PLAN.lessons.one.id);
    expect(l.questions.filter((q) => q.forYou)).toHaveLength(0);
  });

  it('old skill keys no longer count: an old track row and an old grade-bank question give no picks', async () => {
    const { kid, teacher } = await db();
    await sql`insert into wp_student_skills (student_id, skill, source, state) values (${JUN}, 'past-tense', 'pretest', 'active')`;
    await teacher.setStudentSkill(JUN, 'past-tense', 'add');
    const l = await kid.getLesson(JUN, PLAN.lessons.one.id);
    expect(l.questions.filter((q) => q.forYou)).toHaveLength(0);
    expect(l.questions.map((q) => q.id)).not.toContain(oldBankId);
    await sql`delete from wp_student_skills where student_id = ${JUN}`;
  });

  it('a ladder bank question takes answers from kids with its code on their track', async () => {
    const { kid, teacher } = await db();
    await expect(kid.recordAttempt(GRADE2_KID, { clientAttemptId: randomUUID(), questionId: bankIds['5.3'][0], correct: true, context: 'free' })).rejects.toBeInstanceOf(kid.NotFoundError);
    await teacher.setStudentSkill(GRADE2_KID, '5.3', 'add');
    await expect(kid.recordAttempt(GRADE2_KID, { clientAttemptId: randomUUID(), questionId: bankIds['5.3'][0], correct: true, context: 'free' })).resolves.toBeDefined();
    await sql`delete from wp_student_skills where student_id = ${GRADE2_KID}`;
    await sql`delete from wp_attempts where student_id = ${GRADE2_KID}`;
  });

  it('an old grade-bank question still takes answers from kids of its grade only', async () => {
    const { kid } = await db();
    await expect(kid.recordAttempt(MINA, { clientAttemptId: randomUUID(), questionId: oldBankId, correct: true, context: 'free' })).resolves.toBeDefined();
    await expect(kid.recordAttempt(MINA, { clientAttemptId: randomUUID(), questionId: grade2BankId, correct: true, context: 'lesson' })).rejects.toBeInstanceOf(kid.NotFoundError);
    await expect(kid.recordAttempt(GRADE2_KID, { clientAttemptId: randomUUID(), questionId: oldBankId, correct: true, context: 'lesson' })).rejects.toBeInstanceOf(kid.NotFoundError);
  });

  it('missing a code twice in a lesson run adds it to the track, once even if "finished" is sent twice', async () => {
    const { kid, teacher } = await db();
    const run = randomUUID();
    for (const q of [PLAN.questions.q1.id, PLAN.questions.q2.id]) {
      await kid.recordAttempt(JUN, { clientAttemptId: randomUUID(), questionId: q, correct: false, context: 'lesson', runId: run });
    }
    const first = await kid.completeLesson(JUN, PLAN.lessons.one.id, new Date(), run);
    await kid.completeLesson(JUN, PLAN.lessons.one.id, new Date(), run);
    expect(first.starsAwarded).toBeGreaterThan(0);
    const skills = await teacher.studentSkills(JUN);
    expect(skills.filter((s) => s.skill === '4.4')).toEqual([expect.objectContaining({ source: 'auto', state: 'active' })]);
    expect(skills.find((s) => s.skill === 'was-were')).toBeUndefined();
    const [{ n }] = await sql`select count(*)::int as n from wp_track_runs where student_id = ${JUN}`;
    expect(n).toBe(1);
  });

  it('questions without a code do not feed the track', async () => {
    const { kid, teacher } = await db();
    await sql`update wp_questions set code = null where id in (${PLAN.questions.q1.id}, ${PLAN.questions.q2.id})`;
    const run = randomUUID();
    for (const q of [PLAN.questions.q1.id, PLAN.questions.q2.id]) {
      await kid.recordAttempt(LEO, { clientAttemptId: randomUUID(), questionId: q, correct: false, context: 'lesson', runId: run });
    }
    await kid.completeLesson(LEO, PLAN.lessons.one.id, new Date(), run);
    expect((await teacher.studentSkills(LEO)).map((s) => s.skill)).toEqual(['8.5']);
    await sql`update wp_questions set code = '4.4' where id in (${PLAN.questions.q1.id}, ${PLAN.questions.q2.id})`;
  });

  it('a code Kyla removed is not added back by misses', async () => {
    const { kid, teacher } = await db();
    await teacher.setStudentSkill(JUN, '4.4', 'remove');
    const run = randomUUID();
    for (const q of [PLAN.questions.q1.id, PLAN.questions.q2.id]) {
      await kid.recordAttempt(JUN, { clientAttemptId: randomUUID(), questionId: q, correct: false, context: 'lesson', runId: run });
    }
    await kid.completeLesson(JUN, PLAN.lessons.one.id, new Date(), run);
    expect((await teacher.studentSkills(JUN)).find((s) => s.skill === '4.4')).toMatchObject({ state: 'removed', removedByTeacher: true });
    await teacher.setStudentSkill(JUN, '4.4', 'add');
    expect((await teacher.studentSkills(JUN)).find((s) => s.skill === '4.4')).toMatchObject({ state: 'active', source: 'teacher', removedByTeacher: false });
  });

  it('Kyla can only add ladder codes', async () => {
    const { teacher } = await db();
    await teacher.setStudentSkill(LEO, 'articles', 'add');
    await teacher.setStudentSkill(LEO, '3.0', 'add');
    expect((await teacher.studentSkills(LEO)).map((s) => s.skill)).toEqual(['8.5']);
  });

  it('6 right answers in a row on ladder bank questions master a code', async () => {
    const { kid, teacher } = await db();
    await teacher.setStudentSkill(LEO, '4.2', 'add');
    await sql`update wp_student_skills set source = 'pretest' where student_id = ${LEO} and skill = '4.2'`;
    const run = randomUUID();
    for (const id of bankIds['4.2']) {
      await kid.recordAttempt(LEO, { clientAttemptId: randomUUID(), questionId: id, correct: true, context: 'lesson', runId: run });
    }
    await kid.recordAttempt(LEO, { clientAttemptId: randomUUID(), questionId: bankIds['4.2'][0], correct: true, context: 'free' });
    await kid.completeLesson(LEO, PLAN.lessons.one.id, new Date(), run);
    expect((await teacher.studentSkills(LEO)).find((s) => s.skill === '4.2')).toMatchObject({ state: 'mastered', spacing: 3 });
  });

  it('a writing skill masters like an auto one', async () => {
    const { kid, teacher } = await db();
    await sql`insert into wp_student_skills (student_id, skill, source, state) values (${GRADE2_KID}, '4.2', 'writing', 'active')`;
    const run = randomUUID();
    for (const id of [...bankIds['4.2'], bankIds['4.2'][0]]) {
      await kid.recordAttempt(GRADE2_KID, { clientAttemptId: randomUUID(), questionId: id, correct: true, context: 'free', runId: run });
    }
    const { countRun } = await import('@/lib/db/track');
    await sql.begin((tx) => countRun(tx, GRADE2_KID, run, new Date()));
    expect((await teacher.studentSkills(GRADE2_KID)).find((s) => s.skill === '4.2')).toMatchObject({ state: 'mastered', source: 'writing' });
  });

  it('Practice again: up to 5 questions on one code, the kid’s missed ones first', async () => {
    const { kid } = await db();
    await kid.recordAttempt(MINA, { clientAttemptId: randomUUID(), questionId: bankIds['4.2'][3], correct: false, context: 'free' });
    const set = await kid.getSkillPractice(MINA, '4.2');
    expect(set.length).toBeGreaterThan(0);
    expect(set.length).toBeLessThanOrEqual(5);
    expect(set[0].id).toBe(bankIds['4.2'][3]);
    expect(set.every((q) => q.skill === '4.2')).toBe(true);
    expect(set.map((q) => q.id)).not.toContain(oldBankId);
  });

  it('Practice again also draws open class questions with the code', async () => {
    const { kid } = await db();
    const set = await kid.getSkillPractice(MINA, '4.4');
    expect(set.map((q) => q.id).sort()).toEqual([PLAN.questions.q1.id, PLAN.questions.q2.id].sort());
    expect(set.every((q) => !q.forYou)).toBe(true);
  });
});

describe('review tracks and the rest of the app', () => {
  it("the class page's last skill ignores review questions", async () => {
    const { kid, teacher } = await db();
    await kid.recordAttempt(LEO, { clientAttemptId: randomUUID(), questionId: PLAN.questions.q1.id, correct: true, context: 'lesson' });
    await kid.recordAttempt(LEO, { clientAttemptId: randomUUID(), questionId: bankIds['4.2'][0], correct: true, context: 'free' });
    const row = (await teacher.classStats(CLASS.id))!.rows.find((r) => r.studentId === LEO)!;
    expect(row.lastSkill).not.toBeNull();
  });

  it('review-question stars go to the plan on the kid’s home screen, not just the newest plan', async () => {
    const { kid } = await db();
    // a newer plan whose only week has not opened: home still shows the seeded plan
    const [p] = await sql`insert into wp_plans (title, kind) values ('Later plan', 'winter') returning id`;
    await sql`insert into wp_plan_assignments (plan_id, class_id) values (${p.id}, ${CLASS.id})`;
    await sql`insert into wp_weeks (plan_id, position, skill, opens_on) values (${p.id}, 1, 'Later', '2099-02-01')`;
    const now = new Date();
    const r = await kid.recordAttempt(MINA, { clientAttemptId: randomUUID(), questionId: bankIds['5.3'][1], correct: true, context: 'free' }, now);
    // bank ids are random and the day is today's: a practice bonus pays 2
    expect(r.starsAwarded).toBe(isPracticeBonus(MINA, seoulDate(now), bankIds['5.3'][1]) ? 2 : 1);
    const [ev] = await sql`select plan_id from wp_star_events where student_id = ${MINA} and reason = 'free_correct' order by created_at desc limit 1`;
    expect(ev.plan_id).toBe(PLAN.id);
  });

  it('a kid with no plan still earns a free-practice star, on no plan', async () => {
    const { kid } = await db();
    const now = new Date();
    const before = await kid.totalStarsFor(GRADE2_KID);
    const attemptId = randomUUID();
    const r = await kid.recordAttempt(GRADE2_KID, { clientAttemptId: attemptId, questionId: grade2BankId, correct: true, context: 'free' }, now);
    expect(r.starsAwarded).toBe(isPracticeBonus(GRADE2_KID, seoulDate(now), grade2BankId) ? 2 : 1);
    const ev = await sql`
      select e.plan_id, e.amount from wp_star_events e join wp_attempts a on a.id = e.ref_id
      where a.client_attempt_id = ${attemptId} and e.reason = 'free_correct'`;
    expect(ev.map((e) => [e.plan_id, e.amount])).toEqual([[null, r.starsAwarded]]);
    expect(await kid.totalStarsFor(GRADE2_KID)).toBe(before + r.starsAwarded);
  });

  it('resetting the practice student clears its review track too', async () => {
    const { teacher } = await db();
    const p = await teacher.practiceStudentFor(CLASS.id);
    await teacher.setStudentSkill(p.id, '5.3', 'add');
    await sql`insert into wp_track_runs (student_id, run_id) values (${p.id}, ${randomUUID()})`;
    await teacher.resetPracticeStudent(CLASS.id);
    expect(await teacher.studentSkills(p.id)).toEqual([]);
    const [{ n }] = await sql`select count(*)::int as n from wp_track_runs where student_id = ${p.id}`;
    expect(n).toBe(0);
  });

  it('re-running the bank SQL updates a corrected question', async () => {
    const { bankToSql } = await import('@/lib/contentSql');
    const { parseBank } = await import('@/lib/bank');
    const q = (answer: number) => ({ type: 'pick_one', prompt: 'Fixable.', choices: ['went', 'goed'], answer });
    await sql.unsafe(bankToSql(parseBank({ grade: 3, skills: { 'be': [q(1)] } })));
    await sql.unsafe(bankToSql(parseBank({ grade: 3, skills: { 'be': [q(0)] } })));
    const rows = await sql`select payload->>'answer' as answer from wp_questions where bank_grade = 3 and skill = 'be'`;
    expect(rows.map((r) => r.answer)).toEqual(['0']);
  });
});

describe('track mapping SQL (old skill keys to ladder codes)', () => {
  const G2_A = '00000000-0000-4000-8000-0000000000d1';
  const G2_B = '00000000-0000-4000-8000-0000000000d2';
  const G1 = '00000000-0000-4000-8000-0000000000d3';
  type Row = { student_id: string; skill: string; source: string; state: string; spacing: number; added_at: Date };
  const rowsOf = async (ids: string[]) => sql<Row[]>`
    select student_id, skill, source, state, spacing, added_at from wp_student_skills
    where student_id = any(${ids}::uuid[]) order by student_id, skill`;

  it('rewrites old rows to codes by grade, merges two old skills on one code, and is safe to run twice', async () => {
    const { trackMappingSql, mergeLegacyTrack } = await import('@/lib/legacySkills');
    await sql`insert into wp_students (id, class_id, display_name, link_secret) values
      (${G2_A}, ${OTHER_CLASS}, 'Two A', 'map-secret-a'), (${G2_B}, ${OTHER_CLASS}, 'Two B', 'map-secret-b'),
      (${G1}, ${CLASS.id}, 'One', 'map-secret-c')`;
    await sql`insert into wp_student_skills (student_id, skill, source, state, spacing, added_at) values
      (${G2_A}, 'place-words', 'pretest', 'mastered', 6, '2026-11-01T00:00:00Z'),
      (${G2_A}, 'prepositions', 'auto', 'active', 3, '2026-11-10T00:00:00Z'),
      (${G2_A}, 'plurals', 'teacher', 'removed', 3, '2026-11-05T00:00:00Z'),
      (${G2_A}, 'mystery', 'auto', 'active', 3, '2026-11-05T00:00:00Z'),
      (${G2_B}, 'be', 'pretest', 'active', 3, '2026-11-02T00:00:00Z'),
      (${G2_B}, '2.2', 'teacher', 'removed', 3, '2026-11-25T00:00:00Z'),
      (${G1}, 'plurals', 'pretest', 'active', 3, '2026-11-03T00:00:00Z'),
      (${G1}, 'fragments', 'auto', 'mastered', 12, '2026-11-04T00:00:00Z')`;
    const ids = [G2_A, G2_B, G1];
    const before = await sql<(Omit<LegacyTrackRow, 'addedAt'> & { addedAt: Date })[]>`
      select ss.student_id as "studentId", st.display_name as "studentName", c.grade, ss.skill, ss.source, ss.state, ss.spacing,
             ss.lessons_since as "lessonsSince", ss.removed_by_teacher as "removedByTeacher", ss.added_at as "addedAt"
      from wp_student_skills ss join wp_students st on st.id = ss.student_id join wp_classes c on c.id = st.class_id
      where ss.student_id = any(${ids}::uuid[])`;
    const expected = mergeLegacyTrack(before.map((r) => ({ ...r, addedAt: r.addedAt.toISOString() })));

    await sql.unsafe(trackMappingSql());
    const once = await rowsOf(ids);
    await sql.unsafe(trackMappingSql());
    expect(await rowsOf(ids)).toEqual(once);

    const at = (r: Row) => r.added_at.toISOString();
    expect(once.map((r) => [r.student_id, r.skill, r.source, r.state, r.spacing, at(r)])).toEqual([
      [G2_A, '3.2', 'teacher', 'removed', 3, '2026-11-05T00:00:00.000Z'],
      [G2_A, '3.6', 'auto', 'active', 3, '2026-11-01T00:00:00.000Z'],
      [G2_A, 'mystery', 'auto', 'active', 3, '2026-11-05T00:00:00.000Z'],
      [G2_B, '2.2', 'pretest', 'active', 3, '2026-11-02T00:00:00.000Z'],
      [G1, '3.1', 'pretest', 'active', 3, '2026-11-03T00:00:00.000Z'],
      [G1, '8.4', 'auto', 'mastered', 12, '2026-11-04T00:00:00.000Z'],
    ]);
    // the script's review list and the SQL agree
    const fromTs = expected.rows.map((r) => [r.studentId, r.code, r.source, r.state, r.spacing, r.addedAt]).sort((a, b) => `${a[0]}${a[1]}`.localeCompare(`${b[0]}${b[1]}`));
    expect(fromTs).toEqual(once.filter((r) => r.skill !== 'mystery').map((r) => [r.student_id, r.skill, r.source, r.state, r.spacing, at(r)]));
    expect(expected.unmapped.map((r) => r.skill)).toEqual(['mystery']);
  });
});
