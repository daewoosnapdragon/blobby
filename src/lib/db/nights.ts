import 'server-only';
import { sql } from './admin';
import { NotFoundError, audioMap, lockStudent, weekStarsFor, type LessonQuestion } from './kid';
import { countRun, loadTrack } from './track';
import { currentTarget, targetHistory } from './targets';
import { pickLessonBonus } from '../bonus';
import { seoulDate, weekStartOf } from '../dates';
import { atOrBelow, isCode, kidLabel, targetOf } from '../ladder';
import { NIGHT_WEIGHTS, arrangeNight, chooseNight, slotCodes, type NightItem } from '../night';
import { parseQuestion } from '../questions/schema';
import { STAR_VALUES } from '../stars';
import { dueSkills } from '../track';
import { UUID_RE } from '../uuid';
import type { WpNight } from '../types';

// A homework week has 5 nights, done in order. A night's questions are picked from the ladder banks the first time
// the kid opens it and saved in wp_nights, so a reload shows the same night.

export const NIGHTS_PER_WEEK = 5;

export interface WeekNights {
  weekStart: string;
  target: { code: string; label: string } | null;
  nights: { position: number; done: boolean; open: boolean }[];
}

export interface NightData {
  student: { id: string; displayName: string; blobColor: string | null; grade: number };
  weekStars: number;
  night: { id: string; position: number; weekStart: string; done: boolean };
  target: { code: string; label: string };
  questions: LessonQuestion[];
}

const label = (code: string) => ({ code, label: kidLabel(code) });

async function kidOf(studentId: string) {
  if (!UUID_RE.test(studentId)) throw new NotFoundError('student');
  const [row] = await sql<{ id: string; display_name: string; blob_color: string | null; grade: number; class_id: string }[]>`
    select s.id, s.display_name, s.blob_color, c.grade, s.class_id
    from wp_students s join wp_classes c on c.id = s.class_id where s.id = ${studentId}`;
  if (!row) throw new NotFoundError('student');
  return row;
}

/** Positions (1..5) of this kid's nights finished in the week. */
async function doneIn(studentId: string, weekStart: string): Promise<Set<number>> {
  const rows = await sql<{ position: number }[]>`
    select position from wp_nights where student_id = ${studentId} and week_start = ${weekStart} and completed_at is not null`;
  return new Set(rows.map((r) => r.position));
}

/** Night 1 is always open; night N once night N-1 is done. */
const isOpen = (position: number, done: Set<number>) => position === 1 || done.has(position - 1);

export async function getWeekNights(studentId: string, now: Date = new Date()): Promise<WeekNights> {
  const kid = await kidOf(studentId);
  const weekStart = weekStartOf(now);
  const [target, done] = await Promise.all([currentTarget(kid.class_id, now), doneIn(studentId, weekStart)]);
  return {
    weekStart,
    target: target && isCode(target.code) ? label(target.code) : null,
    nights: Array.from({ length: NIGHTS_PER_WEEK }, (_, k) => k + 1)
      .map((position) => ({ position, done: done.has(position), open: isOpen(position, done) })),
  };
}

type BankRow = { id: string; code: string; stretch: boolean; type: string; payload: unknown; correct: boolean | null; seen: string | null };

/** Playable ladder bank questions of these codes, with the kid's last answer to each. Malformed ones are left out. */
async function bankFor(studentId: string, codes: string[]): Promise<NightItem[]> {
  const items: NightItem[] = [];
  if (codes.length === 0) return items;
  const rows = await sql<BankRow[]>`
    select q.id, q.code, q.stretch, q.type, q.payload, last.correct, last.created_at::text as seen
    from wp_questions q
    left join lateral (
      select a.correct, a.created_at from wp_attempts a where a.question_id = q.id and a.student_id = ${studentId}
      order by a.created_at desc limit 1
    ) last on true
    where q.lesson_id is null and q.bank_grade is null and q.deleted_at is null and q.type <> 'watch_answer'
      and q.code = any(${codes}::text[])
    order by q.code, q.position, q.id`;
  for (const r of rows) {
    try { parseQuestion(r.type, r.payload); } catch { continue; }
    items.push({ id: r.id, code: r.code, stretch: r.stretch, lastAnswer: r.correct === null ? null : r.correct ? 'right' : 'missed', lastSeen: r.seen });
  }
  return items;
}

/** Picks a night's questions from the class's slots and the kid's track. Ids only, in the order they're asked. */
async function pickNight(studentId: string, classId: string, weekStart: string, position: number, now: Date) {
  const target = await currentTarget(classId, now);
  if (!target || !isCode(target.code)) return null;
  const today = seoulDate(now);
  const [history, track, [brk]] = await Promise.all([
    targetHistory(classId),
    loadTrack(sql, studentId),
    sql`select 1 from wp_breaks where ${today}::date between start_on and end_on limit 1`,
  ]);
  const onBreak = !!brk;
  const week = Math.min(4, target.weeks) as 1 | 2 | 3 | 4;
  const slots = slotCodes({ current: target.code, history: history.filter(isCode), week, onBreak });
  // Track codes above the target stay on the track but aren't drilled (spec §5).
  const forYouCodes = dueSkills(track).filter((c) => isCode(c) && atOrBelow(c, target.code));
  const items = await bankFor(studentId, [...new Set([...slots.current, ...slots.recent, ...slots.spiral, ...forYouCodes])]);
  const seed = `${studentId}:${weekStart}:${position}`;
  const picked = chooseNight({
    slots, forYou: forYouCodes, items, weights: onBreak ? NIGHT_WEIGHTS.break : NIGHT_WEIGHTS.normal,
    seed, now, classStage: targetOf(target.code).stage,
  });
  const cls = [...picked.current, ...picked.recent, ...picked.spiral];
  return {
    code: target.code,
    questionIds: arrangeNight(cls, picked.forYou, seed),
    forYouIds: picked.forYou,
    // The bonus is one of the night's class questions (bank rows are never watch_answer here).
    bonusId: pickLessonBonus(cls, seed),
  };
}

async function savedNight(studentId: string, weekStart: string, position: number): Promise<WpNight | null> {
  const [row] = await sql<WpNight[]>`
    select * from wp_nights where student_id = ${studentId} and week_start = ${weekStart} and position = ${position}`;
  return row ?? null;
}

/** A saved night's questions that are still playable (not deleted since, not malformed), in its order. */
async function playable(night: WpNight): Promise<LessonQuestion[]> {
  const rows = night.question_ids.length === 0 ? [] : await sql<{ id: string; code: string | null; type: string; payload: unknown; audio: unknown }[]>`
    select id, code, type, payload, audio from wp_questions where id = any(${night.question_ids}::uuid[]) and deleted_at is null`;
  const byId = new Map(rows.map((r) => [r.id, r]));
  const forYou = new Set(night.for_you_ids);
  const questions: LessonQuestion[] = [];
  for (const id of night.question_ids) {
    const r = byId.get(id);
    if (!r) continue;
    try {
      questions.push({
        id, question: parseQuestion(r.type, r.payload), audio: audioMap(r.audio), skill: r.code,
        forYou: forYou.has(id), bonus: id === night.bonus_question_id,
      });
    } catch {
      // A malformed question is skipped rather than breaking the night.
    }
  }
  return questions;
}

/**
 * One of this week's nights, if it is open (NotFoundError otherwise). The first open picks and saves its questions;
 * later opens return the saved ones, minus any deleted or malformed since, and never pick again. The one exception is
 * an unfinished night with no playable question left (every bank was empty when it was saved, or every saved
 * question was deleted since): there is nothing to keep stable, so it is picked again.
 */
export async function openNight(studentId: string, position: number, now: Date = new Date()): Promise<NightData> {
  if (!Number.isInteger(position) || position < 1 || position > NIGHTS_PER_WEEK) throw new NotFoundError('night');
  const kid = await kidOf(studentId);
  const weekStart = weekStartOf(now);
  if (!isOpen(position, await doneIn(studentId, weekStart))) throw new NotFoundError('night');

  let night = await savedNight(studentId, weekStart, position);
  let questions = night ? await playable(night) : [];
  if (!night || (questions.length === 0 && night.completed_at === null)) {
    const picked = await pickNight(studentId, kid.class_id, weekStart, position, now);
    if (picked) {
      // Two tabs opening at once: the first write wins and both read it back. A saved night is replaced only if it is
      // still unfinished and still holds the questions read above (which had none playable).
      const seen = night?.question_ids ?? null;
      await sql`
        insert into wp_nights (student_id, week_start, position, target_code, question_ids, for_you_ids, bonus_question_id)
        values (${studentId}, ${weekStart}, ${position}, ${picked.code}, ${picked.questionIds}::uuid[], ${picked.forYouIds}::uuid[], ${picked.bonusId})
        on conflict (student_id, week_start, position) do update
          set target_code = excluded.target_code, question_ids = excluded.question_ids,
              for_you_ids = excluded.for_you_ids, bonus_question_id = excluded.bonus_question_id
          where wp_nights.completed_at is null and wp_nights.question_ids = ${seen}::uuid[]`;
      night = await savedNight(studentId, weekStart, position);
      questions = night ? await playable(night) : [];
    }
  }
  // No saved night and no class target to pick one from.
  if (!night) throw new NotFoundError('target');

  const weekStars = (await weekStarsFor([studentId], weekStart)).get(studentId) ?? 0;
  return {
    student: { id: kid.id, displayName: kid.display_name, blobColor: kid.blob_color, grade: kid.grade },
    weekStars,
    night: { id: night.id, position: night.position, weekStart, done: night.completed_at !== null },
    target: label(night.target_code),
    questions,
  };
}

/**
 * Finishes a night once: 10 stars, +2 when the run's first try at the night's bonus question was right, and a 10-star
 * week bonus when all 5 of that week's nights are done. Repeats pay nothing but report what the night already paid.
 * Night stars belong to no plan, and count in the Seoul week of `now` (the moment of finishing), not the night's week.
 */
export async function completeNight(
  studentId: string,
  nightId: string,
  runId: string | undefined,
  now: Date = new Date(),
): Promise<{ starsAwarded: number; weekDone: boolean; nightStars: number; bonusStars: number }> {
  return sql.begin(async (tx) => {
    await lockStudent(tx, studentId);
    if (!UUID_RE.test(nightId)) throw new NotFoundError('night');
    const [night] = await tx<WpNight[]>`select * from wp_nights where id = ${nightId} and student_id = ${studentId}`;
    // A night with no questions (empty banks) has nothing to finish.
    if (!night || night.question_ids.length === 0) throw new NotFoundError('night');
    const run = runId && UUID_RE.test(runId) ? runId : null;
    let starsAwarded = 0;
    let nightStars = 0;
    let bonusStars = 0;

    const [fresh] = await tx`
      update wp_nights set completed_at = ${now} where id = ${nightId} and completed_at is null returning id`;
    if (fresh) {
      const [ev] = await tx`
        insert into wp_star_events (student_id, plan_id, amount, reason, ref_id, created_at)
        values (${studentId}, null, ${STAR_VALUES.night}, 'night', ${nightId}, ${now})
        on conflict (student_id, reason, ref_id) do nothing returning id`;
      if (ev) nightStars = STAR_VALUES.night;
      if (night.bonus_question_id && run) {
        const [first] = await tx<{ correct: boolean }[]>`
          select correct from wp_attempts
          where student_id = ${studentId} and run_id = ${run} and question_id = ${night.bonus_question_id}
          order by created_at asc, id asc limit 1`;
        if (first?.correct) {
          const [bonusEv] = await tx`
            insert into wp_star_events (student_id, plan_id, amount, reason, ref_id, created_at)
            values (${studentId}, null, ${STAR_VALUES.nightBonus}, 'night_bonus', ${nightId}, ${now})
            on conflict (student_id, reason, ref_id) do nothing returning id`;
          if (bonusEv) bonusStars = STAR_VALUES.nightBonus;
        }
      }
      starsAwarded = nightStars + bonusStars;
    } else {
      // Already finished (a retried POST or a second tab): report what this night paid, pay nothing now.
      const paid = await tx<{ reason: string; amount: number }[]>`
        select reason, amount from wp_star_events
        where student_id = ${studentId} and ref_id = ${nightId} and reason in ('night', 'night_bonus')`;
      for (const p of paid) {
        if (p.reason === 'night') nightStars = p.amount;
        else bonusStars = p.amount;
      }
    }

    // Checked even on a repeat call: harmless, because the week insert is itself idempotent.
    const week = await tx<{ id: string; position: number; done: boolean }[]>`
      select id, position, (completed_at is not null) as done from wp_nights
      where student_id = ${studentId} and week_start = ${night.week_start}`;
    let weekDone = false;
    const first = week.find((n) => n.position === 1);
    if (first && week.filter((n) => n.done).length === NIGHTS_PER_WEEK) {
      const [bonus] = await tx`
        insert into wp_star_events (student_id, plan_id, amount, reason, ref_id, created_at)
        values (${studentId}, null, ${STAR_VALUES.nightWeek}, 'night_week', ${first.id}, ${now})
        on conflict (student_id, reason, ref_id) do nothing returning id`;
      if (bonus) {
        starsAwarded += STAR_VALUES.nightWeek;
        weekDone = true;
      }
    }
    if (run) await countRun(tx, studentId, run, now);
    return { starsAwarded, weekDone, nightStars, bonusStars };
  });
}
