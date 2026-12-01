import 'server-only';
import { sql } from './admin';
import { isCode, nextCode } from '../ladder';
import { seoulDate } from '../dates';

export interface ClassTarget { code: string; setOn: string; weeks: number }

/** The Monday on or before a YYYY-MM-DD date, as a day count. A calendar date has no time zone, so UTC is safe. */
function mondayDay(date: string): number {
  const day = Math.floor(Date.parse(`${date}T00:00:00Z`) / 86_400_000);
  const dow = new Date(day * 86_400_000).getUTCDay(); // 0 = Sunday
  return day - ((dow + 6) % 7);
}

/** Seoul weeks (Monday to Sunday) from setOn to today, counting the current one: 1 in the week it was set. */
export function weeksOn(setOn: string, today: string): number {
  return Math.max(1, (mondayDay(today) - mondayDay(setOn)) / 7 + 1);
}

export async function currentTarget(classId: string, now: Date = new Date()): Promise<ClassTarget | null> {
  const [row] = await sql<{ code: string; set_on: string }[]>`
    select code, set_on::text as set_on from wp_class_targets where class_id = ${classId} order by set_at desc, id limit 1`;
  return row ? { code: row.code, setOn: row.set_on, weeks: weeksOn(row.set_on, seoulDate(now)) } : null;
}

/** Distinct earlier codes, newest first, excluding the current one. */
export async function targetHistory(classId: string): Promise<string[]> {
  const rows = await sql<{ code: string }[]>`
    select code from wp_class_targets where class_id = ${classId} order by set_at desc, id`;
  const seen = new Set<string>(rows.slice(0, 1).map((r) => r.code));
  const out: string[] = [];
  for (const { code } of rows.slice(1)) {
    if (!seen.has(code)) { seen.add(code); out.push(code); }
  }
  return out;
}

/**
 * Advances the class one rung, only if it is still on `fromCode`. The wp_classes row is locked for the
 * check and the insert, so two Move on clicks serialize and the second sees the first's result.
 */
export async function moveOn(classId: string, fromCode: string, now: Date = new Date()): Promise<{ code: string }> {
  return sql.begin(async (tx) => {
    await tx`select id from wp_classes where id = ${classId} for update`;
    const [cur] = await tx<{ code: string }[]>`
      select code from wp_class_targets where class_id = ${classId} order by set_at desc, id limit 1`;
    const current = cur?.code ?? null;
    const next = nextCode(fromCode);
    if (current !== fromCode || next === null) return { code: current ?? fromCode };
    // clock_timestamp so set_at strictly orders rows written in one transaction-free sequence of calls.
    await tx`insert into wp_class_targets (class_id, code, set_on, set_at) values (${classId}, ${next}, ${seoulDate(now)}, clock_timestamp())`;
    return { code: next };
  });
}

export async function setTarget(classId: string, code: string, now: Date = new Date()): Promise<void> {
  if (!isCode(code)) throw new Error(`Not a ladder code: ${code}`);
  await sql.begin(async (tx) => {
    await tx`select id from wp_classes where id = ${classId} for update`;
    // Same code again (a stray double tap on Set) changes nothing, so "Week N" is not reset.
    const [cur] = await tx<{ code: string }[]>`
      select code from wp_class_targets where class_id = ${classId} order by set_at desc, id limit 1`;
    if (cur?.code === code) return;
    await tx`insert into wp_class_targets (class_id, code, set_on, set_at) values (${classId}, ${code}, ${seoulDate(now)}, clock_timestamp())`;
  });
}
