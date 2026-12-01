# Ladder Homework, Phase 1 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Turn Blobby into weekly ladder homework: ladder codes everywhere, a current target per class set on
Mondays, 5 nights a week assembled from code banks, missed questions coming back at the end of each night,
weekly stars with a total and a leaderboard, and the first banks of questions. These are design §1–§5, §8
(Phase 1 banks), §9 Phase 1 and §10.

**Architecture:**
- **Pure rules** are new unit-tested modules:
  - `src/lib/ladder.ts`: codes, order, stage spiral data
  - `src/lib/night.ts`: slot codes and picking
  - `src/lib/board.ts`: leaderboard ranking
- **Thin data layers** sit over them: `src/lib/db/targets.ts` and `src/lib/db/nights.ts`.
- **A night is saved** (`wp_nights`) the first time it is opened, so it stays stable. Its questions are bank
  rows in `wp_questions` with a `code`.
- **Stars** become "all of a kid's star events," bucketed by Seoul week.

**Tech Stack:** Next.js 15 App Router, React 19, TypeScript strict, `postgres` (porsager), zod 4, Vitest +
Testing Library, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-01-ladder-homework-design.md` (approved Dec 1, 2026). Read it with this
plan. Phase 2 (Friday Write checklist) and Phase 3 (passages, word parts) get their own plans.

## Global Constraints

- **Database:**
  - New tables and columns only, all `wp_`. Never touch non-`wp_` tables.
  - Migrations are SQL files Kyla pastes into the Supabase SQL editor. They must be safe to run twice.
  - RLS is on for every new table, with `revoke all … from anon, authenticated`.
- **Data access:** kids never talk to Supabase directly. Every kid read and write goes through server code with
  the service role, and every route reads the student cookie per request.
- **Dates:** all "today" and "this week" logic uses the `Asia/Seoul` date (`seoulDate` in `src/lib/dates.ts`).
  A week is Monday–Sunday.
- **Idempotency:** attempts dedupe on `client_attempt_id`. Star events stay unique on `(student_id, reason,
  ref_id)`. Completing a night twice pays once.
- **Copy:** American English, sentence case, no `text-transform: uppercase`. Kids never see a score,
  percentage, miss count or bottom rank.
- **Layout:** phone first at 390px, touch targets ≥ 44px. Existing design tokens and components (PillButton,
  Card, StarCount, Rail look).
- **Starting targets:** G1 `3.1`, G2 `4.1`, G3 `6.1`, G4 `7.1`. There are no X.0 codes.
- **A normal night** has `current 10, recent 6, spiral 4, forYou 5`. **A break night** has `current 5,
  recent 8, spiral 7, forYou 5`. **No-repeat window:** 21 days, missed questions excepted. **5 nights a week.**
- **Stars:** 10 per night (first finish), 10 week bonus when all 5 are done, +2 bonus question. Free practice is
  unchanged (1, bonus 2). Stars are never deleted.
- **Leaderboard:** top 5 of this week's stars per class. Ties share a place. Kids outside the top 5 see only
  their own number. The practice student never appears.
- **Questions never use real student names.** The cast is Nova, Finn, Milo, Otto, Ruby, Theo, Pip, Zara.

## Review Focus

1. **Kyla double-taps Move on, or two tabs both submit.** The class should advance exactly one code. Task 5
   pins `moveOn` as compare-and-set on the code she saw.
2. **Kyla moves a class onto a code whose bank isn't loaded yet (0 questions).** The night still builds from
   the other slots, and if everything is empty, home says homework is on the way instead of crashing. Pinned in
   Task 6 (borrowing) and Task 7 (empty night).
3. **A night's saved question is deleted, or the kid reloads mid-night.** The reload shows the same night minus
   the deleted question, and finishing still pays once. Pinned in Task 7.
4. **A sibling taps "Not you?" mid-night.** Completing the old kid's night as the new kid is refused (404), and
   no stars go to either. Pinned in Task 7.
5. **A night finished at 00:01 Monday (Seoul).** Its stars count in the new week, and last week's number Kyla
   copies doesn't change after Monday. Pinned in Task 10.

---

## File Structure

```
content/ladder/source/*.csv           Sheet exports (Overview, Stage 0–10, Word parts, Spiral review); already committed
scripts/build-ladder.ts               CSVs → src/lib/ladder.data.ts
src/lib/ladder.data.ts                generated: targets, stage info, spiral-back-in per code/week
src/lib/ladder.ts                     code helpers over the data
src/lib/legacySkills.ts               old skill key → ladder code (per grade), for tracks and re-tagging
supabase/migrations/0005_ladder_homework.sql
src/lib/ladderBank.ts                 parse/validate content/ladder/banks/<code>.json
src/lib/contentSql.ts                 + ladderBankToSql (PART 1 / PART 2 like bankToSql)
scripts/ladder-bank-sql.ts            bank file → supabase/content/<date>-ladder-<code>.sql
scripts/check-ladder-banks.ts         validates every bank file, prints counts per code
src/lib/track.ts, src/lib/tricky.ts   SkillKey → ladder code strings
src/lib/db/track.ts                   bank lookups by code; skillPractice by code
src/lib/db/targets.ts                 class targets
src/lib/night.ts                      slot codes, picking, arranging (pure)
src/lib/db/nights.ts                  week nights, open, complete
src/lib/dates.ts                      + weekStartOf
src/lib/board.ts                      leaderboard ranking (pure)
src/lib/db/kid.ts                     stars by week/total; recordAttempt authorizes night questions
src/components/questions/QuestionPlayer.tsx   + comeback round
src/app/(kid)/night/[position]/…      night page, NightScreen, NightDone
src/app/api/night-complete/route.ts
src/app/(kid)/page.tsx, home/Rail.tsx  this week's nights
src/app/(kid)/stars/page.tsx           leaderboard + total
src/app/teacher/class/[id]/…           TargetCard, star columns, Copy
```

---

### Task 1: Ladder data and helpers

**Files:**
- Create: `scripts/build-ladder.ts`, `src/lib/ladder.data.ts` (generated, committed), `src/lib/ladder.ts`
- Test: `tests/unit/ladder.test.ts`

**Interfaces:**
- Produces (`src/lib/ladder.ts`):
  - `interface LadderTarget { code: string; stage: number; stageName: string; strand: string; iCan: string; terms: string; wordPart: string; order: number }`
  - `interface StageInfo { stage: number; nowExpected: string[]; keepRecycling: string[] }`
  - `LADDER: readonly LadderTarget[]` (in ladder order)
  - `isCode(x: unknown): x is string`
  - `targetOf(code: string): LadderTarget` (throws on unknown)
  - `nextCode(code: string): string | null`
  - `atOrBelow(code: string, ceiling: string): boolean` (by `order`)
  - `stageInfo(stage: number): StageInfo`
  - `spiralBackIn(code: string, week: 1 | 2 | 3 | 4): string | null`
  - `kidLabel(code: string): string`, giving `"3.1 · I can tell one from more than one (singular / plural)."`

- [ ] **Step 1: Write the failing tests** in `tests/unit/ladder.test.ts`:
  - `LADDER` has 89 targets, and none ends in `.0`.
  - `nextCode('3.1') === '3.2'`, `nextCode('3.9') === '4.1'`, and `nextCode` of the last code is `null`.
  - `atOrBelow('2.6','3.1')`, `!atOrBelow('4.2','3.1')`, and `atOrBelow('3.1','3.1')` are all true.
  - Stage info:
    - `stageInfo(3).nowExpected` deep-equals `['2.1','2.2','2.3','2.6','2.8']`
    - `stageInfo(3).keepRecycling` deep-equals `['1.8','2.1','2.2','2.3','2.6','1.2','1.3']`
    - `stageInfo(4).keepRecycling` deep-equals `['3.1','3.2','3.4','3.8','3.3','2.6']`
  - Spiral back in:
    - `spiralBackIn('3.1',1) === '1.8'`, `spiralBackIn('4.1',1) === '2.6'`
    - `spiralBackIn('6.1',1) === '4.4'`, `spiralBackIn('7.1',4) === '6.3'`
  - `kidLabel('7.1') === '7.1 · I can use the past progressive (was / were + -ing).'`
  - `isCode('3.1')` is true; `isCode('3.0')` and `isCode('past-tense')` are false.
- [ ] **Step 2:** Run `npx vitest run tests/unit/ladder.test.ts`. Expected: FAIL (module missing).
- [ ] **Step 3: Write `scripts/build-ladder.ts <sourceDir>`**, which writes `src/lib/ladder.data.ts`.
  - **Targets:** from `Overview.csv`.
  - **`nowExpected` / `keepRecycling`:** from each `Stage N.csv`. The rows are labelled in column A ("Now
    expected (from earlier stages)" in the intro block, with the value in column C; "Keep recycling" under
    "Spiral review").
  - **`spiralBackIn` per code and week:** from the target rows (columns `Code`, `Week` "1 · Introduce"…, and
    `Spiral back in`).
  - **Code extraction:** pull every code with `/\d+\.\d+(?:\s*[–-]\s*\d+\.\d+)?/g`, expand ranges within one
    stage (`2.1–2.3` → 2.1, 2.2, 2.3), keep the text's order, and de-duplicate.

  Then generate the file (`npx tsx scripts/build-ladder.ts content/ladder/source`) and write
  `src/lib/ladder.ts` over it.
- [ ] **Step 4:** Run the tests. Expected: PASS. Also run `npx tsc --noEmit`. Expected: no errors.
- [ ] **Step 5:** Commit with `feat: ladder codes from the Scope and Sequence`.

### Task 2: Migration 0005

**Files:**
- Create: `supabase/migrations/0005_ladder_homework.sql`
- Modify: `src/lib/types.ts` (new row types and the widened unions), `scripts/check-schema.ts` if it lists tables
- Test: `tests/integration/schema.test.ts`

**Interfaces:**
- Produces these tables and columns:
  - `wp_questions.code text null`, `wp_questions.stretch boolean not null default false`.
    - The lesson/bank check becomes `num_nonnulls(lesson_id, bank_grade) <= 1 and (lesson_id is not null or
      bank_grade is not null or code is not null)`.
    - Unique index `wp_questions_ladder_pos` on `(code, position) where lesson_id is null and bank_grade is null`.
  - `wp_class_targets(id uuid pk default gen_random_uuid(), class_id uuid not null references wp_classes, code text not null, set_on date not null, set_at timestamptz not null default now())`
    - Index on `(class_id, set_at desc)`.
    - Seeded once per class by grade (1→3.1, 2→4.1, 3→6.1, 4→7.1) `where not exists` a row for that class.
  - `wp_nights(id uuid pk default gen_random_uuid(), student_id uuid not null references wp_students, week_start date not null, position int not null check (position between 1 and 5), target_code text not null, question_ids uuid[] not null, bonus_question_id uuid null references wp_questions, opened_at timestamptz not null default now(), completed_at timestamptz null, unique (student_id, week_start, position))`
  - `wp_breaks(start_on date primary key, end_on date not null, check (end_on >= start_on))`
  - The `wp_student_skills.source` check adds `'writing'`.
  - The `wp_star_events.reason` check adds `'night'`, `'night_bonus'`, `'night_week'`.
- TS types:
  - `StarReason` adds `'night' | 'night_bonus' | 'night_week'`
  - `SkillSource` adds `'writing'`
  - new `WpClassTarget` and `WpNight`

- [ ] **Step 1: Write failing integration tests** in `schema.test.ts`:
  - The new tables exist.
  - anon can't select `wp_class_targets` or `wp_nights`.
  - A bank row with only `code` set inserts; a row with no lesson, grade or code is rejected.
  - Each existing class (inserted before the migration's seed runs) has exactly one target row matching its
    grade.
  - Applying the migration file a second time doesn't error and doesn't duplicate seed rows.
- [ ] **Step 2:** Run `npm run test:int -- tests/integration/schema.test.ts`. Expected: FAIL.
- [ ] **Step 3:** Write the migration, following `0003_review_tracks.sql` (`if not exists`, `drop constraint
  if exists`, RLS and revoke), and update the types.
- [ ] **Step 4:** Run the schema tests, then the whole integration suite. Expected: PASS. The existing
  constraint tests still pass, since old rows satisfy the new check.
- [ ] **Step 5:** Commit with `feat: migration 0005 for ladder homework`.

### Task 3: Tracks, Tricky today and labels in ladder codes

**Files:**
- Create: `src/lib/legacySkills.ts`, `scripts/legacy-skills-sql.ts`
- Modify:
  - `src/lib/track.ts`, `src/lib/tricky.ts`, `src/lib/db/track.ts`
  - `src/lib/db/kid.ts` (`getSkillPractice`)
  - `src/lib/db/teacher.ts` (`studentSkills`, `setStudentSkill`)
  - `src/app/teacher/student/ReviewSkills.tsx`
  - `src/app/(kid)/lesson/[id]/TrickyToday.tsx`
  - the practice route that takes `skill`
- Delete: `src/lib/skills.ts` (and `tests/unit/skills.test.ts`) once nothing imports it.
- Test: `tests/unit/track.test.ts`, `tests/unit/trickyToday.test.tsx`, `tests/unit/reviewSkills.test.tsx`,
  `tests/unit/legacySkills.test.ts`, `tests/integration/track.test.ts`

**Interfaces:**
- Consumes: `isCode`, `kidLabel`, `targetOf` (Task 1).
- Produces:
  - In `track.ts` and `tricky.ts`, `SkillKey` is replaced by `string` codes validated with `isCode`. Signatures
    are otherwise unchanged (`dueSkills`, `chooseReview`, `afterLesson`, `trickyToday`).
  - `afterLesson` treats `source: 'writing'` like `'auto'` for mastering, but doesn't count it toward
    `MAX_AUTO_ACTIVE` and never picks it to give way.
  - `LEGACY_SKILL_CODES: Record<string, Record<1 | 2 | 3 | 4, string>>` (old key → code per grade).
  - `legacyCode(oldKey: string, grade: 1 | 2 | 3 | 4): string | null`
  - `skillPractice(studentId, code, openClassQuestionIds, missed)`, drawing from the code bank (`lesson_id is
    null and bank_grade is null and code = $code`) as well as from open class questions.
  - `setStudentSkill(studentId, code, change)` rejects `!isCode(code)`.

- [ ] **Step 1: Write failing tests:**
  - **track.test.ts:** existing cases ported to codes (`'3.1'`, `'4.2'`, …). New: a `writing` skill masters
    after 6 right like `auto`. Four active `auto` skills plus a `writing` skill: an auto-add still works by
    giving way (the writing skill isn't counted).
  - **legacySkills.test.ts:**
    - `legacyCode('be',1) === '2.2'`
    - `legacyCode('articles',1) === '1.8'`, `legacyCode('articles',3) === '5.3'`
    - `legacyCode('plurals',1) === '3.1'`, `legacyCode('plurals',2) === '3.2'`
    - `legacyCode('past-tense',4) === '4.2'`
    - `legacyCode('nope',1) === null`
    - every mapped value passes `isCode`
  - **trickyToday.test.tsx:** the card shows `kidLabel` text ("3.1 · I can tell one from more than one…").
  - **reviewSkills.test.tsx:** rows show `kidLabel`. The add picker lists ladder codes. Source `writing` shows
    "From Friday Write".
- [ ] **Step 2:** Run `npx vitest run tests/unit/track.test.ts tests/unit/legacySkills.test.ts tests/unit/trickyToday.test.tsx tests/unit/reviewSkills.test.tsx`. Expected: FAIL.
- [ ] **Step 3: Implement.**
  - **`LEGACY_SKILL_CODES` table, pinned here.** Values are the same for G1–G4 unless noted.

    | Old skill | Code |
    |---|---|
    | `be` | 2.2 |
    | `ing` | 3.4 |
    | `sentence-ends` | 1.3 |
    | `articles` | 1.8 (G1–G2), 5.3 (G3–G4) |
    | `plurals` | 3.1 (G1), 3.2 (G2–G4) |
    | `past-tense` | 4.2 |
    | `third-person-s` | 5.2 |
    | `prepositions` | 3.6 (G1–G2), 6.3 (G3–G4) |
    | `capitals-names` | 3.3 |
    | `there-is-are` | 3.5 |
    | `was-were` | 4.4 |
    | `irregular-past` | 4.3 |
    | `did-didnt` | 4.6 |
    | `irregular-plurals` | 4.7 |
    | `comparatives` | 5.5 |
    | `agreement` | 7.7 |
    | `compound-comma` | 5.8 |
    | `because-when` | 6.4 |
    | `opening-clause-comma` | 6.5 |
    | `apostrophes` | 3.9 |
    | `dialogue` | 6.6 |
    | `adverbs` | 5.7 |
    | `place-words` | 3.6 |
    | `comma-splice` | the closest Overview code, flagged in the review file |
    | `fragments` | the closest Overview code, flagged in the review file |

  - **`scripts/legacy-skills-sql.ts`** prints:
    - a review list (student name, old skill, new code) to `content/review/2026-12-ladder-track-mapping.md`
    - a SQL file `supabase/content/2026-12-ladder-track-mapping.sql` that rewrites each `wp_student_skills` row
      to its code. When two old skills map to one code, keep the earlier `added_at` and the "more active" state.
  - **Code paths:** replace `isSkillKey` and `SKILLS[...]` uses with `isCode` and `kidLabel`.
- [ ] **Step 4:** Run the unit tests and `npm run test:int -- tests/integration/track.test.ts`. Expected: PASS.
  Then run `npx tsc --noEmit`. Expected: no references to `src/lib/skills`.
- [ ] **Step 5:** Commit with `feat: review tracks speak ladder codes`.

### Task 4: Ladder bank files, validation and SQL

**Files:**
- Create: `src/lib/ladderBank.ts`, `scripts/check-ladder-banks.ts`, `scripts/ladder-bank-sql.ts`
- Modify: `src/lib/contentSql.ts`
- Test: `tests/unit/ladderBank.test.ts`, `tests/unit/contentSql.test.ts`, `tests/integration/content.test.ts`

**Interfaces:**
- Bank file format, `content/ladder/banks/<code>.json`:

  ```json
  { "code": "3.1", "questions": [ { "type": "...", "stretch": false, ...payload } ] }
  ```

- Produces:
  - `interface LadderBankQuestion { position: number; stretch: boolean; question: NonWatchQuestion }`
  - `interface LadderBankFile { code: string; questions: LadderBankQuestion[] }`
  - `parseLadderBank(raw: unknown): LadderBankFile`. It throws with `"<code>, question N: …"` on:
    - an unknown code
    - a `watch_answer`
    - a schema error
    - a missing picture (`missingPictures`)
    - `contentRuleProblems`
    - a file name / code mismatch (checked by the script)
  - `ladderBankToSql(b: LadderBankFile, opts?: SqlOptions<LadderBankFile>): string`. It mirrors `bankToSql`,
    keyed by `(code, position)` on rows with `lesson_id is null and bank_grade is null`, writes `stretch`, and
    has the same PART 1 / STOP / PART 2 layout.
  - `npx tsx scripts/check-ladder-banks.ts` prints `code  total  stretch` per file and exits 1 on any error.
  - `npx tsx scripts/ladder-bank-sql.ts content/ladder/banks/3.1.json [--update --base <old.json>]` writes
    `supabase/content/<today>-ladder-3.1.sql`.

- [ ] **Step 1: Write failing tests:**
  - `parseLadderBank` accepts a 3-question file, and positions are 1..3.
  - It rejects `"code":"3.0"`, a `watch_answer`, and `"picture":"not-a-picture"`, each with its message.
  - `stretch` defaults to false.
  - `ladderBankToSql` output contains `code = '3.1' and position = 2` and `stretch`.
  - Integration: running the generated SQL twice on the test DB gives 3 rows, not 6.
- [ ] **Step 2:** Run `npx vitest run tests/unit/ladderBank.test.ts tests/unit/contentSql.test.ts`. Expected: FAIL.
- [ ] **Step 3:** Implement, reusing `parseQuestion`, `missingPictures`, `contentRuleProblems` and the
  `contentSql` helpers.
- [ ] **Step 4:** Run the unit tests and `npm run test:int -- tests/integration/content.test.ts`. Expected: PASS.
- [ ] **Step 5:** Commit with `feat: ladder bank files, checks and SQL`.

### Task 5: Class targets and the Monday control

**Files:**
- Create: `src/lib/db/targets.ts`, `src/app/teacher/class/[id]/TargetCard.tsx`
- Modify: `src/app/teacher/actions.ts`, `src/app/teacher/class/[id]/page.tsx`, `src/app/teacher/views.tsx`
- Test: `tests/integration/targets.test.ts`, `tests/unit/targetCard.test.tsx`

**Interfaces:**
- Consumes: `nextCode`, `isCode`, `kidLabel` (Task 1); `wp_class_targets` (Task 2).
- Produces:
  - `currentTarget(classId: string): Promise<{ code: string; setOn: string; weeks: number } | null>`.
    `weeks` is the number of Seoul weeks since `setOn`, counting the current one, so it's 1 in the week it was
    set.
  - `targetHistory(classId: string): Promise<string[]>`: distinct earlier codes, newest first, excluding
    current.
  - `moveOn(classId: string, fromCode: string, now?: Date): Promise<{ code: string }>`. It inserts
    `nextCode(fromCode)` only if the current code is still `fromCode`, otherwise it returns the current code
    unchanged. At the ladder's end it is a no-op.
  - `setTarget(classId: string, code: string, now?: Date): Promise<void>`. It throws on `!isCode`.
  - The server actions `moveOnAction(formData)` (fields `classId`, `fromCode`) and `setTargetAction(formData)`
    (fields `classId`, `code`) call `requireTeacherUser`.
  - **`<TargetCard>` shows:**
    - `kidLabel(code)`
    - "Week N on this target"
    - a **Move on to {next code}** button
    - a line "Do nothing to stay on this target."
    - a **Set target…** `<select>` of all codes with a **Set** button

- [ ] **Step 1: Write failing tests:**
  - Integration:
    - The seeded G1 class's `currentTarget` is `3.1` with weeks 1.
    - `moveOn(c,'3.1')` twice in a row leaves the current target at `3.2`, with exactly 2 rows in history
      (Review Focus #1).
    - `setTarget(c,'3.1')` after that makes `targetHistory` `['3.2']`.
    - `setTarget(c,'9.99')` throws.
  - Unit: TargetCard renders the label, "Move on to 3.2", and the stay line.
- [ ] **Step 2:** Run `npm run test:int -- tests/integration/targets.test.ts` and `npx vitest run tests/unit/targetCard.test.tsx`. Expected: FAIL.
- [ ] **Step 3:** Implement. The class page puts TargetCard above the student list.
- [ ] **Step 4:** Run both test files. Expected: PASS.
- [ ] **Step 5:** Commit with `feat: class targets with Move on and Set target`.

### Task 6: Night composition rules (pure)

**Files:**
- Create: `src/lib/night.ts`
- Modify: `src/lib/track.ts`. `chooseReview` keeps its signature but delegates ranking to `night.ts`'s
  `rankItems`.
- Test: `tests/unit/night.test.ts`

**Interfaces:**
- Consumes: `stageInfo`, `spiralBackIn`, `atOrBelow`, `targetOf` (Task 1).
- Produces:
  - `type Weights = { current: number; recent: number; spiral: number; forYou: number }`
  - `NIGHT_WEIGHTS: { normal: Weights; break: Weights }` (values in Global Constraints)
  - `NO_REPEAT_DAYS = 21`
  - `interface SlotCodes { current: string[]; recent: string[]; spiral: string[] }`
  - `slotCodes(i: { current: string; history: string[]; week: 1|2|3|4; onBreak: boolean }): SlotCodes`
  - `interface NightItem { id: string; code: string; stretch: boolean; lastAnswer: 'missed' | 'right' | null; lastSeen: string | null }`
  - `rankItems(items: NightItem[], seed: string, now: Date, preferStretch: boolean): NightItem[]`. Order:
    missed, then never seen, then seen ≥ 21 days ago (oldest first). Items seen within 21 days and not missed
    are dropped. Within a rank, stretch comes first when `preferStretch`, then a seeded hash.
  - `chooseNight(i: { slots: SlotCodes; forYou: string[]; items: NightItem[]; weights: Weights; seed: string; now: Date; classStage: number }): { current: string[]; recent: string[]; spiral: string[]; forYou: string[] }`
  - `arrangeNight<T>(cls: T[], forYou: T[], seed: string): T[]`. Class items are shuffled by seed, and
    forYou items go after class items 4, 8, 12, 16, 20; leftovers go at the end.

**Rules the code must follow:**
- **`slotCodes`:**
  - `current = [current]`.
  - **Normal week:** `recent` = the first 3 of `history`, or, if history is empty,
    `stageInfo(stage).nowExpected`.
  - **Break:** `recent` = all of `history` plus `nowExpected`.
  - `spiral` = `keepRecycling` ∪ `spiralBackIn(current, week)` ∪ (`history` beyond the first 3), in that order.
  - Every list keeps only codes `atOrBelow(code, current)` and never `current`, de-duplicated across lists
    (recent wins over spiral).
- **`chooseNight`:**
  - Each slot rotates through its codes (seeded start), taking ranked items.
  - A slot's shortfall is added to the next slot down: current → recent → spiral.
  - forYou picks from `forYou` codes the same way and doesn't borrow.
  - No id appears twice in a night.
  - `preferStretch` is true for an item whose code's stage is below `classStage`.

- [ ] **Step 1: Write failing tests:**
  - `slotCodes({current:'3.1',history:[],week:1,onBreak:false})` deep-equals
    `{current:['3.1'], recent:['2.1','2.2','2.3','2.6','2.8'], spiral:['1.8','1.2','1.3']}`.
  - With `history:['3.2','3.1']` and current `3.3`: `recent` starts `['3.2','3.1']`, and no code above 3.3
    appears anywhere.
  - `onBreak:true` makes `recent` include all history plus nowExpected.
  - `chooseNight` with 25 current items, 10 recent, 10 spiral and `NIGHT_WEIGHTS.normal` returns 10 / 6 / 4.
  - With 0 current items (Review Focus #2), current is `[]` and recent plus spiral together hold 20 when
    available.
  - With everything empty, all lists are empty.
  - A question seen 3 days ago and answered right is not picked. The same question missed is picked first.
    Seen 30 days ago, it is eligible.
  - No duplicate ids across slots.
  - The same seed gives the same result.
  - `arrangeNight` places forYou items at indexes 4, 9, 14 (after 4, 8 and 12 class items) for 20 class items
    and 3 forYou.
- [ ] **Step 2:** Run `npx vitest run tests/unit/night.test.ts tests/unit/track.test.ts`. Expected: FAIL in night.test.ts.
- [ ] **Step 3:** Implement `night.ts` and point `chooseReview`'s ranking at `rankItems`. Existing track tests
  must still pass: they have no dates within 21 days, so the window doesn't change them.
- [ ] **Step 4:** Run the tests. Expected: PASS.
- [ ] **Step 5:** Commit with `feat: night composition rules`.

### Task 7: Nights data layer and attempt authorization

**Files:**
- Create: `src/lib/db/nights.ts`, `src/app/api/night-complete/route.ts`
- Modify:
  - `src/lib/dates.ts` (`weekStartOf`)
  - `src/lib/db/kid.ts` (`recordAttempt` authorization)
  - `src/lib/db/teacher.ts` (`resetPracticeStudent` clears `wp_nights`)
- Test: `tests/unit/dates.test.ts`, `tests/integration/nights.test.ts`

**Interfaces:**
- Consumes: `currentTarget`, `targetHistory` (Task 5); `slotCodes`, `chooseNight`, `arrangeNight`,
  `NIGHT_WEIGHTS` (Task 6); `loadTrack`, `dueSkills`, `countRun` (`src/lib/db/track.ts`); `pickLessonBonus`;
  `LessonQuestion`.
- Produces:
  - `weekStartOf(now: Date): string`: the Seoul Monday as `YYYY-MM-DD`.
  - `NIGHTS_PER_WEEK = 5`
  - `interface WeekNights { weekStart: string; target: { code: string; label: string } | null; nights: { position: number; done: boolean; open: boolean }[] }`.
    `open` is true for position 1, and for N > 1 when N−1 is done. Nights are done in order.
  - `getWeekNights(studentId: string, now?: Date): Promise<WeekNights>`. `target` is null when the class has
    none; the home screen then falls back to the old plan view.
  - `interface NightData { student: { id; displayName; blobColor; grade }; weekStars: number; night: { id: string; position: number; weekStart: string; done: boolean }; target: { code: string; label: string }; questions: LessonQuestion[] }`
  - `openNight(studentId: string, position: number, now?: Date): Promise<NightData>`
    - It throws `NotFoundError` if the position isn't open.
    - On first open it builds and saves `wp_nights`:
      - the week number for `spiralBackIn` is `min(4, currentTarget.weeks)`
      - `onBreak` comes from a `wp_breaks` row covering today
      - `seed = studentId:weekStart:position`
      - the bonus comes from the class picks
      - forYou codes are `dueSkills(track)` filtered to `atOrBelow(code, current)`, so codes above the target
        are kept but not drilled (spec §5)
    - Later opens return the saved ids, skipping deleted or invalid questions. It never re-picks.
    - LessonQuestion `forYou` is true for forYou picks.
  - `completeNight(studentId: string, nightId: string, runId: string | undefined, now?: Date): Promise<{ starsAwarded: number; weekDone: boolean; nightStars: number; bonusStars: number }>`
    - It locks the student, checks `wp_nights.student_id = studentId` (otherwise `NotFoundError`), and sets
      `completed_at` once.
    - Star events:
      - `('night', nightId, 10)`
      - `('night_bonus', nightId, 2)` when the run's first attempt at `bonus_question_id` was right
      - `('night_week', <id of this week's position-1 night>, 10)` when all 5 are complete
    - It runs `countRun` and is idempotent. `plan_id` is null on all of these.
  - `recordAttempt` also authorizes a ladder bank question (`lesson_id` and `bank_grade` both null) when any of
    these holds:
    - its id is in one of this student's `wp_nights.question_ids`
    - its `code` is `atOrBelow` the class's current target
    - its `code` is on the kid's track

    "Practice again" draws bank questions that aren't in any night, so the last two cases are needed.
  - `POST /api/night-complete {nightId, runId}` → `{ ...completeNight result, weekStars, studentId }`, with 401
    and 404 like `/api/lesson-complete`.

- [ ] **Step 1: Write failing tests:**
  - **Unit:** `weekStartOf(new Date('2026-12-06T15:30:00Z'))` (Mon 00:30 Seoul) is `'2026-12-07'`, and
    `weekStartOf(new Date('2026-12-06T14:30:00Z'))` (Sun 23:30 Seoul) is `'2026-12-01'`.
  - **Integration** (seed the G1 class at 3.1 and load small banks for 3.1, 2.2 and 1.8):
    - `getWeekNights` shows 5 nights with only position 1 open.
    - `openNight(kid,1)` twice returns the same ids, and soft-deleting one of them returns the rest (Review
      Focus #3).
    - `openNight(kid,2)` before night 1 is done throws `NotFoundError`.
    - With every bank empty, `openNight` still returns `questions: []` without throwing (Review Focus #2).
    - Attempts:
      - recording an attempt on a night question succeeds
      - an attempt on a bank question whose code is above the class target, not on the kid's track, and not in
        any of the kid's nights throws `NotFoundError`
      - a track code above the target (`4.2` for a 3.1 class) gets no forYou questions
    - Completing:
      - `completeNight` twice pays 10 once
      - finishing all 5 pays the week bonus once
      - a correct first try on the bonus question pays 2
    - `completeNight(otherKid, night.id)` throws `NotFoundError` and creates no star events (Review Focus #4).
- [ ] **Step 2:** Run `npx vitest run tests/unit/dates.test.ts` and `npm run test:int -- tests/integration/nights.test.ts`. Expected: FAIL.
- [ ] **Step 3:** Implement. The route mirrors `src/app/api/lesson-complete/route.ts`.
- [ ] **Step 4:** Run the tests. Expected: PASS.
- [ ] **Step 5:** Commit with `feat: weekly nights, saved per kid, with stars`.

### Task 8: Comeback round in the question player

**Files:**
- Modify: `src/components/questions/QuestionPlayer.tsx`, `src/components/questions/TopBar.tsx` (label)
- Test: `tests/unit/comeback.test.tsx`

**Interfaces:**
- Produces new `QuestionPlayerProps`:
  - `comeback?: boolean` (default false, so lessons and practice are unchanged)
  - `onFinish: (tally: Tally, extra?: { fixed: number }) => void`

**Behavior:**
- With `comeback`, a step whose first try was wrong is queued.
- After the last step, a heading card "Let's try these again" shows, then queued steps replay.
- In the replay `onAnswer` is never called:
  - right on the first try of that replay → cleared
  - wrong → retry until right as usual, then sent to the back of the queue
- `onFinish` fires when the queue is empty, with `fixed` = the number of distinct questions cleared.
- The top bar label reads "Try again: N left".
- Bonus stars never show in the replay.

- [ ] **Step 1: Write failing tests** (Testing Library, with the same helpers as `questions.test.tsx`):
  - With 3 right/wrong questions, answering Q2 wrong first then right, and the others right: after Q3, "Let's
    try these again" appears, then Q2 again.
  - Answering it right calls `onFinish` with `{fixed:1}`, and `onAnswer` was called exactly 3 times.
  - Missing the comeback once re-queues it, so `onFinish` comes only after a first-try right.
  - Without `comeback`, behavior is unchanged: `onFinish` follows Q3.
- [ ] **Step 2:** Run `npx vitest run tests/unit/comeback.test.tsx`. Expected: FAIL.
- [ ] **Step 3:** Implement with a queue held in a ref, plus a `phase: 'main' | 'intro' | 'comeback'` state.
- [ ] **Step 4:** Run it with `tests/unit/questions.test.tsx` and `tests/unit/recap.test.tsx`. Expected: PASS.
- [ ] **Step 5:** Commit with `feat: missed questions come back at the end`.

### Task 9: Kid screens for nights

**Files:**
- Create: `src/app/(kid)/night/[position]/page.tsx`, `NightScreen.tsx`, `NightDone.tsx`, `night.module.css`
- Modify: `src/app/(kid)/page.tsx`, `src/app/(kid)/home/Rail.tsx`, `src/app/(kid)/home/home.module.css`
- Test: `tests/unit/nightScreens.test.tsx`

**Interfaces:**
- Consumes: `getWeekNights`, `openNight` (Task 7); `QuestionPlayer` with `comeback` (Task 8); `trickyToday`,
  `TrickyToday` (Task 3); `/api/night-complete`.
- **Home:** when `getWeekNights().target` isn't null, it shows:
  - a card with the class's `kidLabel`, the 5 nights on the Rail ("Night 1"…"Night 5", done ✓, the next one
    highlighted, later ones locked)
  - "N more nights to finish the week" / "Week done!"
  - the practice and stamps cards as today

  Otherwise it shows today's plan view.
- **Night page:**
  - The top shows `kidLabel(target)`.
  - It plays with `comeback` and records attempts with `context: 'lesson'` and a `runId`.
  - On finish it POSTs `/api/night-complete`.
  - **NightDone** shows the stars like LessonDone, then:
    - "You fixed {n} tricky ones!" when `fixed > 0` (singular "one")
    - the Tricky today card
    - **Next night** or **Home**
- **Empty night** (`questions.length === 0`): "Homework is on the way. Check back soon!" with a Home button.

- [ ] **Step 1: Write failing tests:**
  - Home renders 5 night tiles with night 1 linked to `/night/1` and nights 2–5 not linked.
  - NightDone with `fixed:4` shows "You fixed 4 tricky ones!", and with `fixed:1`, "You fixed 1 tricky one!".
  - With `fixed:0` there is no fixed line.
  - The empty night shows the "on the way" copy.
- [ ] **Step 2:** Run `npx vitest run tests/unit/nightScreens.test.tsx`. Expected: FAIL.
- [ ] **Step 3:** Implement. NightScreen follows `LessonScreen.tsx`: same `postWithRetry`, sign-out handling,
  `router.refresh()` on a different `studentId`, and `usePracticePing`.
- [ ] **Step 4:** Run it with `tests/unit/kidScreens.test.ts` and `tests/unit/doneScreens.test.tsx`. Expected: PASS.
- [ ] **Step 5:** Commit with `feat: nights on the kid screens`.

### Task 10: Weekly stars, total and leaderboard

**Files:**
- Create: `src/lib/board.ts`, `src/app/(kid)/stars/page.tsx`, `stars.module.css`
- Modify:
  - `src/lib/db/kid.ts` (`starEventsFor`, `totalStarsFor`, new week functions, free-practice star without a
    plan)
  - `src/app/(kid)/page.tsx` (pill = this week, link to /stars)
  - `src/app/(kid)/stamps/page.tsx` (total line)
  - `src/lib/db/teacher.ts`, `src/lib/stats.ts`, `src/app/teacher/views.tsx` (star columns, Copy)
  - `docs/reset-test-stars.md` (marked retired)
- Test: `tests/unit/board.test.ts`, `tests/integration/progress.test.ts`, `tests/unit/classList.test.tsx`

**Interfaces:**
- Produces:
  - `starEventsFor(studentIds)` returns all of those kids' events, with no plan filter.
  - `totalStarsFor(studentId)`: all-time total.
  - `weekStarsFor(studentIds: string[], weekStart: string): Promise<Map<string, number>>`. It sums events whose
    `(created_at at time zone 'Asia/Seoul')::date` is in `[weekStart, weekStart + 6]`.
  - `interface BoardRow { id: string; displayName: string; blobColor: string | null; stars: number }`
  - `rankBoard(rows: BoardRow[], viewerId: string, n = 5): { top: (BoardRow & { place: number })[]; you: { stars: number; inTop: boolean } }`.
    Rows with 0 stars are left out of `top`, and ties share a place (competition ranking: 1, 2, 2, 4).
  - `classBoard(classId: string, viewerId: string, now?: Date)` uses `rankBoard` over non-preview students.
  - **Kid `/stars` page:**
    - "This week" leaderboard (top 5: place, MiniBlob, name, stars)
    - "You: N ⭐ this week"
    - "N stars earned so far" (total)
  - **Teacher class list:**
    - columns **This week**, **Last week** and **Total**
    - a **Copy last week** button that copies `name<TAB>stars` lines in display order
    - a note "Enter last week's stars in Pokémon Classroom on Monday."
  - Free-practice correct answers pay even when the kid has no plan, with `plan_id` null.

- [ ] **Step 1: Write failing tests:**
  - **board.test.ts:**
    - with stars 30, 20, 20, 10, 5, 5, 0, places are 1, 2, 2, 4, 5, 5, and the 0-star kid isn't in `top`
    - a viewer outside the top gets `inTop:false` and their own stars
    - a preview student passed in is the caller's job, covered in the integration test
  - **progress.test.ts:**
    - a night completed at `2026-12-06T15:01:00Z` (Mon 00:01 Seoul) counts in week `2026-12-07`, not
      `2026-12-01` (Review Focus #5)
    - `totalStarsFor` includes night stars and test-plan stars
    - `classBoard` never lists the practice student
  - **classList.test.tsx:** the This week / Last week / Total headers render, and Copy writes the expected text
    to a mocked clipboard.
- [ ] **Step 2:** Run `npx vitest run tests/unit/board.test.ts tests/unit/classList.test.tsx` and `npm run test:int -- tests/integration/progress.test.ts`. Expected: FAIL.
- [ ] **Step 3:** Implement. Update callers of `totalStarsFor` that meant "this break" (home pill, lesson and
  night screens' counter) to use this week's stars.
- [ ] **Step 4:** Run the tests and the full unit suite (`npm test`). Expected: PASS.
- [ ] **Step 5:** Commit with `feat: weekly stars, total and leaderboard`.

### Task 11: First banks (content)

**Files:**
- Create:
  - `content/ladder/banks/<code>.json` for each code below
  - `content/review/2026-12-ladder-banks-<batch>.md`, a review file per batch
  - `supabase/content/2026-12-*-ladder-<code>.sql`
- Modify: `supabase/content/README.md` (a loading section for ladder banks and migration 0005)

**Interfaces:**
- Consumes: the bank format and scripts (Task 4); `slotCodes` (Task 6); `legacyCode` (Task 3).

**Writing rules (from the spec §8 and Kyla's feedback on the sample):**
- Advanced vocabulary and longer sentences.
- About ⅓ `"stretch": true`.
- The mentor sentence at most about once per 20 questions.
- About 1 silly sentence in 8.
- Cast names only.
- **Grammar ceiling:** nothing above the bank's own code, except that code's stage "now expected" codes.
  Example: no irregular past as a right answer in 4.1 or 4.2.
- Prefer types that are hard to guess: Build it, Find and fix, Sort it, Tap all, Match pairs. Right or wrong
  at most about 1 in 10.
- Pictures only from `public/pictures`.
- `content/review/2026-12-01-ladder-week1-sample.md` (second draft) is the approved model.

**Batches,** each validated and with its own review file:
1. **Re-tag:** go through the ~730 questions in `content/test-week-g*.json` and `content/review-bank-g*.json`.
   - Start from `legacyCode(skill, grade)`.
   - Keep a question only if it clearly practices exactly one code and meets that code's ceiling. Copy it into
     that code's bank file.
   - The review file lists each kept question with its new code, and counts the dropped ones.
2. **Starting codes:** `3.1`, `4.1`, `6.1`, `7.1`, **200 each**.
3. **Spiral codes:** every code in `slotCodes` (normal and break) for the four starting targets, topped up to
   **60 each** after the re-tag. Print the list with a one-off `tsx -e` over `slotCodes` and put it in the
   review file.
4. **Next codes:** `3.2`, `4.2`, `6.2`, `7.2`, **200 each**, a week after batch 2.

- [ ] **Step 1:** For each batch, write the bank files.
- [ ] **Step 2:** Run `npx tsx scripts/check-ladder-banks.ts`. Expected: exit 0, and the printed counts match
  the batch's targets (±5%), with stretch at 30–40%.
- [ ] **Step 3:** Generate SQL per bank (`scripts/ladder-bank-sql.ts`) and update the README's loading
  section. Load order: migration 0005, then the track mapping SQL (Task 3), then the bank SQL files, then
  **Make missing audio**.
- [ ] **Step 4:** Commit each batch with `content: ladder banks <batch>` and send Kyla the review file. Batch 2
  must be imported before the test weeks.

### Task 12: End-to-end night and wrap-up

**Files:**
- Create: `tests/e2e/nights.spec.ts`
- Modify: `tests/e2e/setup-db.ts` (seed a class target and small banks), `docs/plan.md` (pointer to this plan),
  `docs/teacher-login.md` or a new `docs/mondays.md`. The doc covers Kyla's Monday routine (Move on or Stay,
  copy last week's stars) and the one-line SQL to add winter break's dates to `wp_breaks`.

- [ ] **Step 1: Write the failing e2e test:**
  - A kid on the G1 seed class opens Night 1, answers one question wrong then right, and the rest right.
  - They see "Let's try these again" and answer it right.
  - They see "You fixed 1 tricky one!", go back home, and Night 1 shows ✓ with Night 2 open.
  - The `/stars` page shows 10 this week.
  - Then, as the teacher, Move on shows "Move on to 3.3" next.
- [ ] **Step 2:** Run `npm run test:e2e -- tests/e2e/nights.spec.ts`. Expected: FAIL, then PASS after fixing
  any wiring gaps.
- [ ] **Step 3:** Run the whole suite: `npm test`, `npm run test:int`, `npm run test:e2e`, `npx tsc --noEmit`,
  `npm run build`. Expected: all pass.
- [ ] **Step 4:** Commit with `test: nights end to end; docs: Monday routine`.

## Fallback (spec §9)

If Tasks 5–9 aren't merged by the test weeks: import the batch 2 banks as a one-week plan in today's lesson
format with `scripts/import-content.ts`. That's 5 lessons per class from the starting code's bank, 12–20
questions each, so kids practice ladder content. Switch the class to nights once Task 12 passes.
