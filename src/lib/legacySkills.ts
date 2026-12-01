// The old grammar skill keys (Nov 26 review tracks), mapped to ladder codes (src/lib/ladder.ts) per grade.
// Old content files (content/test-week-g*.json, content/review-bank-g*.json) still tag questions with these keys;
// review tracks and new banks use ladder codes. scripts/legacy-skills-sql.ts rewrites kids' tracks with this table.
import { isCode, kidLabel, targetOf } from './ladder';
import type { SkillSource, SkillState } from './types';

type Grade = 1 | 2 | 3 | 4;

const all = (code: string): Record<Grade, string> => ({ 1: code, 2: code, 3: code, 4: code });
const split = (g12: string, g34: string): Record<Grade, string> => ({ 1: g12, 2: g12, 3: g34, 4: g34 });

/** Old skill key → ladder code, per grade (pinned in the Phase 1 plan, Task 3). */
export const LEGACY_SKILL_CODES: Record<string, Record<Grade, string>> = {
  'be': all('2.2'),
  'ing': all('3.4'),
  'sentence-ends': all('1.3'),
  'articles': split('1.8', '5.3'),
  'plurals': { 1: '3.1', 2: '3.2', 3: '3.2', 4: '3.2' },
  'past-tense': all('4.2'),
  'third-person-s': all('5.2'),
  'prepositions': split('3.6', '6.3'),
  'capitals-names': all('3.3'),
  'there-is-are': all('3.5'),
  'was-were': all('4.4'),
  'irregular-past': all('4.3'),
  'did-didnt': all('4.6'),
  'irregular-plurals': all('4.7'),
  'comparatives': all('5.5'),
  'agreement': all('7.7'),
  'compound-comma': all('5.8'),
  'because-when': all('6.4'),
  'opening-clause-comma': all('6.5'),
  'apostrophes': all('3.9'),
  'dialogue': all('6.6'),
  'adverbs': all('5.7'),
  'place-words': all('3.6'),
  // No exact match in the Overview: the closest code, flagged in the review file.
  'comma-splice': all('8.5'),
  'fragments': all('8.4'),
};

/** Old skills whose code is only the closest match; the review file flags them for Kyla. */
export const CLOSEST_CODE_SKILLS: ReadonlySet<string> = new Set(['comma-splice', 'fragments']);

/** An old skill key (still valid on questions in the old content files). */
export function isLegacySkill(x: unknown): x is string {
  return typeof x === 'string' && Object.hasOwn(LEGACY_SKILL_CODES, x);
}

export function legacyCode(oldKey: string, grade: Grade): string | null {
  return isLegacySkill(oldKey) ? LEGACY_SKILL_CODES[oldKey][grade] : null;
}

// ---- Rewriting kids' review tracks ------------------------------------------------------------------------

/** One wp_student_skills row with the kid's name and grade, as the mapping script reads it. */
export interface LegacyTrackRow {
  studentId: string; studentName: string; grade: number; skill: string;
  source: SkillSource; state: SkillState; spacing: number; lessonsSince: number; removedByTeacher: boolean;
  /** ISO timestamp */ addedAt: string;
}
export interface MergedTrackRow {
  studentId: string; code: string; source: SkillSource; state: SkillState; spacing: number; lessonsSince: number;
  removedByTeacher: boolean; addedAt: string;
}
export interface TrackReviewLine {
  studentName: string; grade: number; oldSkill: string; code: string; state: SkillState;
  /** the closest code only (comma-splice, fragments) */ flagged: boolean;
  /** the other old skills of this kid that land on the same code */ mergedWith: string[];
}

const STATE_RANK: Record<SkillState, number> = { active: 0, mastered: 1, removed: 2 };
const asGrade = (g: number): Grade | null => (g === 1 || g === 2 || g === 3 || g === 4 ? g : null);

/**
 * Each kid's old-skill rows rewritten to codes. When several rows land on one code (two old skills, or an old
 * skill and a row that already has the code), one row stays: the most active state (active, then mastered, then
 * removed; a tie goes to the earlier row) with that row's other fields, and the earliest added_at of the group.
 * The same rules as trackMappingSql.
 */
export function mergeLegacyTrack(rows: LegacyTrackRow[]): { rows: MergedTrackRow[]; review: TrackReviewLine[]; unmapped: LegacyTrackRow[] } {
  const unmapped: LegacyTrackRow[] = [];
  const mapped: { row: LegacyTrackRow; code: string }[] = [];
  const codeRows: LegacyTrackRow[] = [];
  for (const r of rows) {
    const g = asGrade(r.grade);
    const code = g ? legacyCode(r.skill, g) : null;
    if (code) mapped.push({ row: r, code });
    else if (isCode(r.skill)) codeRows.push(r);
    else unmapped.push(r);
  }
  // A row that already has a code takes part only when an old skill of the same kid lands on it.
  for (const r of codeRows) {
    if (mapped.some((m) => m.row.studentId === r.studentId && m.code === r.skill)) mapped.push({ row: r, code: r.skill });
  }

  const groups = new Map<string, { row: LegacyTrackRow; code: string }[]>();
  for (const m of mapped) {
    const key = `${m.row.studentId}\u0000${m.code}`;
    groups.set(key, [...(groups.get(key) ?? []), m]);
  }
  const out: MergedTrackRow[] = [];
  const review: TrackReviewLine[] = [];
  for (const group of groups.values()) {
    const sorted = [...group].sort((a, b) => STATE_RANK[a.row.state] - STATE_RANK[b.row.state]
      || a.row.addedAt.localeCompare(b.row.addedAt) || a.row.skill.localeCompare(b.row.skill));
    const win = sorted[0].row;
    const addedAt = group.map((m) => m.row.addedAt).sort()[0];
    out.push({
      studentId: win.studentId, code: group[0].code, source: win.source, state: win.state, spacing: win.spacing,
      lessonsSince: win.lessonsSince, removedByTeacher: win.removedByTeacher, addedAt,
    });
    const old = group.filter((m) => isLegacySkill(m.row.skill));
    for (const m of old) {
      review.push({
        studentName: m.row.studentName, grade: m.row.grade, oldSkill: m.row.skill, code: m.code, state: win.state,
        flagged: CLOSEST_CODE_SKILLS.has(m.row.skill),
        mergedWith: group.filter((o) => o !== m).map((o) => o.row.skill),
      });
    }
  }
  return { rows: out, review, unmapped };
}

/** The mapping as SQL rows: (grade, old skill, code). */
function mapValues(): string {
  const lines: string[] = [];
  for (const [k, byGrade] of Object.entries(LEGACY_SKILL_CODES)) {
    for (const g of [1, 2, 3, 4] as const) lines.push(`(${g}, '${k}', '${byGrade[g]}')`);
  }
  return lines.join(',\n    ');
}

/**
 * SQL that rewrites every kid's old-skill rows in wp_student_skills to ladder codes (the kid's class grade picks
 * the code), merging rows that land on one code by the rules of mergeLegacyTrack, then deletes the old rows.
 * It reads no data when written, so it is right whenever it runs, and safe to run twice (the second run finds no
 * old rows). Rows with keys it doesn't know are left alone.
 */
export function trackMappingSql(): string {
  const map = `map(grade, old_skill, code) as (values\n    ${mapValues()}\n  )`;
  return `-- Review tracks: old skill keys -> ladder codes (src/lib/legacySkills.ts). Safe to run twice.
-- Run right after the new app is deployed (after migration 0005 and the bundles): the old app only knows the old
-- names. When two old skills land on one code, the row keeps the earlier added_at and the more active state
-- (active, then mastered, then removed).
begin;

with ${map},
legacy as (
  select ss.student_id, ss.skill as old_skill, m.code, ss.source, ss.state, ss.spacing, ss.lessons_since,
         ss.removed_by_teacher, ss.added_at
  from wp_student_skills ss
  join wp_students st on st.id = ss.student_id
  join wp_classes c on c.id = st.class_id
  join map m on m.grade = c.grade and m.old_skill = ss.skill
),
grp as (
  select * from legacy
  union all
  select ss.student_id, ss.skill, ss.skill, ss.source, ss.state, ss.spacing, ss.lessons_since,
         ss.removed_by_teacher, ss.added_at
  from wp_student_skills ss
  where exists (select 1 from legacy l where l.student_id = ss.student_id and l.code = ss.skill)
),
ranked as (
  select g.*,
         min(added_at) over (partition by student_id, code) as first_added,
         row_number() over (partition by student_id, code
           order by case state when 'active' then 0 when 'mastered' then 1 else 2 end, added_at, old_skill) as rn
  from grp g
)
insert into wp_student_skills (student_id, skill, source, state, spacing, lessons_since, removed_by_teacher, added_at, changed_at)
select student_id, code, source, state, spacing, lessons_since, removed_by_teacher, first_added, now()
from ranked where rn = 1
on conflict (student_id, skill) do update set source = excluded.source, state = excluded.state,
  spacing = excluded.spacing, lessons_since = excluded.lessons_since, removed_by_teacher = excluded.removed_by_teacher,
  added_at = excluded.added_at, changed_at = now();

with ${map}
delete from wp_student_skills ss
using wp_students st, wp_classes c, map m
where st.id = ss.student_id and c.id = st.class_id and m.grade = c.grade and m.old_skill = ss.skill;

commit;
`;
}

const cell = (s: string) => s.replace(/\|/g, '\\|').replace(/\n/g, ' ');
const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** The mapping itself (old skill -> code per grade), with the codes' words and the notes Kyla should check. */
export function mappingTableMarkdown(): string {
  const codes = [...new Set(Object.values(LEGACY_SKILL_CODES).flatMap((g) => Object.values(g)))]
    .sort((a, b) => targetOf(a).order - targetOf(b).order);
  const note = (k: string) => (CLOSEST_CODE_SKILLS.has(k)
    ? `Closest code: please check. Kept on the track, but not practiced until the class reaches Stage ${targetOf(LEGACY_SKILL_CODES[k][1]).stage}.`
    : '');
  return [
    '## The mapping',
    '',
    'Each old skill moves to this ladder code, by the kid\'s grade (from `src/lib/legacySkills.ts`).',
    '',
    '| Old skill | Grade 1 | Grade 2 | Grade 3 | Grade 4 | Note |',
    '| --- | --- | --- | --- | --- | --- |',
    ...Object.entries(LEGACY_SKILL_CODES).map(([k, g]) => `| ${k} | ${g[1]} | ${g[2]} | ${g[3]} | ${g[4]} | ${note(k)} |`),
    '',
    'The codes:',
    '',
    ...codes.map((c) => `- ${cell(kidLabel(c))}`),
    '',
    'A skill you removed stays removed. When two old skills land on one code, the kid keeps one row with the more',
    'active state, so a skill you removed comes back only when two old skills land on one code and one is still active',
    '(for example, place-words and prepositions both land on 3.6 in grades 1 and 2).',
    '',
  ].join('\n');
}

/** The review file Kyla reads before loading the track mapping SQL: each kid's old skills and their new codes. */
export function trackReviewMarkdown(result: ReturnType<typeof mergeLegacyTrack>, today: string): string {
  const byName = (a: { studentName: string }, b: { studentName: string }) => a.studentName.localeCompare(b.studentName);
  const lines = [...result.review].sort((a, b) => byName(a, b) || a.oldSkill.localeCompare(b.oldSkill));
  const note = (l: TrackReviewLine) => [
    l.flagged ? 'Closest code: please check' : '',
    l.mergedWith.length > 0 ? `Merged with ${l.mergedWith.join(', ')} (kept: ${l.state})` : '',
  ].filter(Boolean).join('; ');
  const row = (l: TrackReviewLine) => `| ${cell(l.studentName)} | ${l.grade} | ${l.oldSkill} | ${cell(kidLabel(l.code))} | ${note(l)} |`;
  const flagged = lines.filter((l) => l.flagged);
  const out = [
    `# Review tracks: old skills to ladder codes (${today})`,
    '',
    'Each kid\'s review skills move from the old skill names to ladder codes. Read this list, then load',
    '`supabase/content/2026-12-ladder-track-mapping.sql` in the Supabase SQL editor, right after the new app is deployed.',
    'When two old skills land on one code, the kid keeps one row: the earlier start date and the more active state',
    '(working on, then mastered, then removed).',
    '',
    `${plural(lines.length, 'row', 'rows')} rewritten, ${plural(result.unmapped.length, 'row', 'rows')} left as is.`,
    '',
    mappingTableMarkdown(),
  ];
  if (flagged.length > 0) {
    out.push('## Please check', '', 'These old skills have no exact ladder code, so they got the closest one.', '',
      '| Student | Grade | Old skill | New code | Note |', '| --- | --- | --- | --- | --- |', ...flagged.map(row), '');
  }
  out.push('## Every kid', '', '| Student | Grade | Old skill | New code | Note |', '| --- | --- | --- | --- | --- |', ...lines.map(row), '');
  if (result.unmapped.length > 0) {
    out.push('## Left as is', '', 'The app ignores these rows (an unknown skill, or a grade without a mapping).', '',
      '| Student | Grade | Skill |', '| --- | --- | --- |',
      ...[...result.unmapped].sort(byName).map((r) => `| ${cell(r.studentName)} | ${r.grade} | ${cell(r.skill)} |`), '');
  }
  return out.join('\n');
}
