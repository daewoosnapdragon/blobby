import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { resetTestDb, TEST_DATABASE_URL } from './helpers/db';
import { seed, CLASS } from '../e2e/fixtures/seed';

process.env.DATABASE_URL = TEST_DATABASE_URL;
process.env.SESSION_SECRET = 'int-secret';

let sql: Awaited<ReturnType<typeof resetTestDb>>;
const T = () => import('../../src/lib/db/targets');
const NOW = new Date('2026-12-01T03:00:00Z'); // Tuesday in Seoul

beforeAll(async () => {
  sql = await resetTestDb();
  await seed(sql);
  // The migration seeds classes that exist when it runs; this class was created after, so give it the grade-1 start.
  await sql`insert into wp_class_targets (class_id, code, set_on) values (${CLASS.id}, '3.1', '2026-12-01')`;
});
afterAll(async () => { await sql.end(); });

describe('class targets', () => {
  it('starts on 3.1 in week 1', async () => {
    const { currentTarget } = await T();
    expect(await currentTarget(CLASS.id, NOW)).toEqual({ code: '3.1', setOn: '2026-12-01', weeks: 1 });
  });

  it('counts Seoul weeks, Monday to Sunday', async () => {
    const { weeksOn } = await T();
    expect(weeksOn('2026-12-01', '2026-12-06')).toBe(1);
    expect(weeksOn('2026-12-01', '2026-12-07')).toBe(2);
    expect(weeksOn('2026-11-30', '2026-11-30')).toBe(1);
  });

  it('a target set on a future date (the migration seeds Mon 2026-12-07) is week 1 until then, and in its first week', async () => {
    const { weeksOn, currentTarget } = await T();
    expect(weeksOn('2026-12-07', '2026-12-01')).toBe(1);
    expect(weeksOn('2026-12-07', '2026-12-07')).toBe(1);
    expect(weeksOn('2026-12-07', '2026-12-13')).toBe(1);
    expect(weeksOn('2026-12-07', '2026-12-14')).toBe(2);
    const [c] = await sql`insert into wp_classes (grade, name, class_code) values (2, 'Future start', 'FUT234') returning id`;
    await sql`insert into wp_class_targets (class_id, code, set_on) values (${c.id}, '4.1', '2026-12-07')`;
    expect(await currentTarget(c.id, NOW)).toEqual({ code: '4.1', setOn: '2026-12-07', weeks: 1 });
    expect(await currentTarget(c.id, new Date('2026-12-07T03:00:00Z'))).toEqual({ code: '4.1', setOn: '2026-12-07', weeks: 1 });
  });

  it('moveOn twice in a row advances once', async () => {
    const { moveOn, currentTarget } = await T();
    const [a, b] = await Promise.all([moveOn(CLASS.id, '3.1', NOW), moveOn(CLASS.id, '3.1', NOW)]);
    expect(a.code).toBe('3.2');
    expect(b.code).toBe('3.2');
    expect((await currentTarget(CLASS.id, NOW))?.code).toBe('3.2');
    const [{ n }] = await sql<{ n: number }[]>`select count(*)::int as n from wp_class_targets where class_id = ${CLASS.id}`;
    expect(n).toBe(2);
    expect((await moveOn(CLASS.id, '3.1', NOW)).code).toBe('3.2');
    const [{ m }] = await sql<{ m: number }[]>`select count(*)::int as m from wp_class_targets where class_id = ${CLASS.id}`;
    expect(m).toBe(2);
  });

  it('setTarget back to 3.1 leaves 3.2 as history; a bad code throws', async () => {
    const { setTarget, targetHistory, currentTarget } = await T();
    await setTarget(CLASS.id, '3.1', NOW);
    expect((await currentTarget(CLASS.id, NOW))?.code).toBe('3.1');
    expect(await targetHistory(CLASS.id)).toEqual(['3.2']);
    await expect(setTarget(CLASS.id, '9.99', NOW)).rejects.toThrow();
  });

  it('setTarget to the current code is a no-op', async () => {
    const { setTarget, currentTarget } = await T();
    const count = async () => (await sql<{ n: number }[]>`select count(*)::int as n from wp_class_targets where class_id = ${CLASS.id}`)[0].n;
    const before = await count();
    const later = new Date('2026-12-09T03:00:00Z');
    await setTarget(CLASS.id, '3.1', later);
    expect(await count()).toBe(before);
    expect(await currentTarget(CLASS.id, later)).toEqual({ code: '3.1', setOn: '2026-12-01', weeks: 2 });
  });

  it('moveOn waits on the class row lock and then sees the serialized result', async () => {
    const { moveOn, currentTarget } = await T();
    const count = async () => (await sql<{ n: number }[]>`select count(*)::int as n from wp_class_targets where class_id = ${CLASS.id}`)[0].n;
    const before = await count(); // current is 3.1
    let release!: () => void;
    const held = new Promise<void>((r) => { release = r; });
    let locked!: () => void;
    const gotLock = new Promise<void>((r) => { locked = r; });
    const holder = sql.begin(async (tx) => {
      await tx`select id from wp_classes where id = ${CLASS.id} for update`;
      locked();
      await held;
      // Another teacher moved the class on while we held the lock.
      await tx`insert into wp_class_targets (class_id, code, set_on, set_at) values (${CLASS.id}, '3.2', '2026-12-01', clock_timestamp())`;
    });
    await gotLock;
    let done = false;
    const mover = moveOn(CLASS.id, '3.1', NOW).then((r) => { done = true; return r; });
    try {
      await new Promise((r) => setTimeout(r, 300));
      expect(done).toBe(false);
      expect(await count()).toBe(before);
    } finally {
      release(); // never leave the class row locked, even when an assertion above fails
      await holder;
    }
    expect((await mover).code).toBe('3.2');
    expect(await count()).toBe(before + 1); // no double advance
    expect((await currentTarget(CLASS.id, NOW))?.code).toBe('3.2');
  });

  it('moveOn on the last code is a no-op', async () => {
    const { moveOn, setTarget, currentTarget } = await T();
    const { LADDER } = await import('../../src/lib/ladder');
    const last = LADDER[LADDER.length - 1].code;
    await setTarget(CLASS.id, last, NOW);
    expect((await moveOn(CLASS.id, last, NOW)).code).toBe(last);
    expect((await currentTarget(CLASS.id, NOW))?.code).toBe(last);
  });
});
