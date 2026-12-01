import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import type postgres from 'postgres';
import { resetTestDb } from './helpers/db';
import { parseLadderBank } from '@/lib/ladderBank';
import { ladderBundles } from '@/lib/ladderBundle';

const root = path.resolve(__dirname, '../..');
const BUNDLE = 'ladder-bundle-4-stage-5.sql';
let sql: ReturnType<typeof postgres>;

beforeAll(async () => { sql = await resetTestDb(); });
afterAll(async () => { await sql.end(); });

const ladderRows = async () => (await sql<{ code: string; n: number; stretch: number }[]>`
  select code, count(*)::int as n, count(*) filter (where stretch)::int as stretch from wp_questions
  where lesson_id is null and bank_grade is null group by code order by code`).map((r) => ({ ...r }));

describe('ladder bundle SQL', () => {
  it('loads each question of the bundle once, even when run twice', async () => {
    const text = fs.readFileSync(path.join(root, 'supabase/content', BUNDLE), 'utf8');
    const codes = [...text.matchAll(/^-- Ladder bank (\S+): (\d+) questions$/gm)].map((m) => m[1]);
    expect(codes.length).toBeGreaterThan(0);
    const banks = codes.map((c) => parseLadderBank(JSON.parse(fs.readFileSync(path.join(root, 'content/ladder/banks', `${c}.json`), 'utf8'))));
    // The committed file matches what the bank files make now.
    expect(ladderBundles(banks).map((b) => b.sql)).toEqual([text]);
    const expected = banks.map((b) => ({ code: b.code, n: b.questions.length, stretch: b.questions.filter((q) => q.stretch).length }))
      .sort((a, b) => a.code.localeCompare(b.code));

    await sql.unsafe(text);
    expect(await ladderRows()).toEqual(expected);
    const before = await sql`select id, updated_at from wp_questions order by id`;
    await sql.unsafe(text);
    expect(await ladderRows()).toEqual(expected);
    expect(await sql`select id, updated_at from wp_questions order by id`).toEqual(before);
  });
});
