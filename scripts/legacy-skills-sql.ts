// Usage: DATABASE_URL=<the app's database> npx tsx scripts/legacy-skills-sql.ts
//
// Moves kids' review tracks from the old skill keys to ladder codes (src/lib/legacySkills.ts). It reads every
// wp_student_skills row with the kid's name and class grade (read-only; it changes nothing) and writes two files:
//   content/review/2026-12-ladder-track-mapping.md    the review list for Kyla: student, old skill, new code,
//                                                      with closest-code skills (comma-splice, fragments) flagged
//   supabase/content/2026-12-ladder-track-mapping.sql  the SQL Kyla pastes into the Supabase SQL editor, right
//                                                      after the new app is deployed (migration 0005 and the
//                                                      bundles come before the deploy)
// The SQL doesn't depend on what the script read: it maps whatever old rows exist when it runs, merging two old
// skills that land on one code (earlier added_at, more active state), and is safe to run twice. Run the script
// again right before loading so the review list matches the data.
import fs from 'node:fs';
import path from 'node:path';
import postgres from 'postgres';
import { scriptDbOptions } from '../src/lib/db/options';
import { mergeLegacyTrack, trackMappingSql, trackReviewMarkdown, type LegacyTrackRow } from '../src/lib/legacySkills';
import { seoulDate } from '../src/lib/dates';

const REVIEW_FILE = 'content/review/2026-12-ladder-track-mapping.md';
const SQL_FILE = 'supabase/content/2026-12-ladder-track-mapping.sql';

async function main() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error('DATABASE_URL is not set');
  const sql = postgres(url, scriptDbOptions(url));
  try {
    const rows = await sql<(Omit<LegacyTrackRow, 'addedAt'> & { addedAt: Date })[]>`
      select ss.student_id as "studentId", st.display_name as "studentName", c.grade, ss.skill, ss.source, ss.state,
             ss.spacing, ss.lessons_since as "lessonsSince", ss.removed_by_teacher as "removedByTeacher", ss.added_at as "addedAt"
      from wp_student_skills ss
      join wp_students st on st.id = ss.student_id
      join wp_classes c on c.id = st.class_id
      order by st.display_name, ss.skill`;
    const result = mergeLegacyTrack(rows.map((r) => ({ ...r, addedAt: r.addedAt.toISOString() })));
    const root = path.resolve(__dirname, '..');
    fs.writeFileSync(path.join(root, REVIEW_FILE), trackReviewMarkdown(result, seoulDate(new Date())));
    fs.writeFileSync(path.join(root, SQL_FILE), trackMappingSql());
    console.log(`${result.review.length} old rows map to ${result.rows.length} code rows; ${result.unmapped.length} left as is.`);
    console.log(`  wrote ${REVIEW_FILE}`);
    console.log(`  wrote ${SQL_FILE}`);
  } finally {
    await sql.end();
  }
}

main().catch((e) => { console.error(e instanceof Error ? e.message : 'mapping failed'); process.exit(1); });
