# Ladder homework: design

*Status: draft for Kyla's approval · Dec 1, 2026*

## Why

Blobby started as winter-break practice. Kyla now wants it to be **her students' homework**, through winter
break and on into the school year. It should be anchored in the **Grammar Ladder** that her bellringers follow
from next week (Scope and Sequence Sheet, Grammar Ladder folder in Drive). It should also be **personal**: each
kid gets more practice on the errors they actually make, in the app and in their Friday Writes.

Homework is **pure review**. It does not mirror the bellringer week (Notice, Compare, Imitate, Edit, Write).
Every night is a mix of the class's current target, the targets before it, and the kid's own trouble spots.
Writing stays in a separate paper journal. Kyla wants enough questions that kids can't just tap through and
forget, and it should be a good way to study.

**Who:** Kyla's four Snapdragon classes only: G1 (12), G2 (14), G3 (13), G4 (14). These are advanced classes,
so questions should feel that way. No other teacher or class uses the app.

## Goals

1. **Ladder codes everywhere.** Questions, banks, kids' personal tracks and teacher views use ladder codes
   (3.1, 4.4, …) and their "I can" lines. The app's home-made skill list (`src/lib/skills.ts`) is retired.
2. **Each class has a current target.** Starting targets: G1 **3.1**, G2 **4.1**, G3 **6.1**, G4 **7.1**.
   There are no X.0 codes. Each Monday Kyla taps **Move on** (to the next code in the ladder) or **Stay**.
3. **Homework is assembled from code banks (approach A, picked).** A week has 5 sessions ("nights"). Each night
   is built fresh from the banks:
   - **class slots:** current target, recent targets, older spiral
   - **just-for-you slots:** the kid's personal codes
   - **one reading passage**
4. **Missed questions come back at the end of the night.** The night isn't finished until each one is answered
   right on the first try of its comeback.
5. **About 15 minutes a night, tops.**
6. **Big banks, little repetition.** About **200 questions per current-target code**, about a third ⭐ stretch.
   A kid doesn't see the same question within about 3 weeks, unless they missed it.
7. **A Friday Write error checklist** for Kyla. She ticks the errors she sees in a kid's Friday Write, taken from
   the Scope and Sequence "Common errors at this stage" tables. Each error maps to a ladder code, and ticking it
   feeds that code into the kid's personal practice.
8. **Reading passages** tied to the ladder:
   - one short original passage a night (stories and short nonfiction)
   - comprehension and background knowledge
   - one grammar-in-context question
   - read-aloud for G1–G2
9. **One word-part question a night** (un-, mis-, anti-, port, …), from the Sheet's word part for each code
   (Kyla, Dec 1: keep word parts).
10. **Weekly stars.** Stars count Monday to Sunday. Each week Kyla adds them to Pokémon Classroom, and the
    weekly count goes back to 0. Kids can also see their **total stars earned** ever, and a **class
    leaderboard** for the week. Stars are never wiped (Kyla, Dec 1).
11. **Winter break keeps each class on its last target** and leans on review of earlier codes (Kyla, Dec 1:
    option a).

## Non-goals

- **Measuring anything.** No reading levels, scores, grades or percentages for kids, parents or Kyla. Kids may
  get help at home. (This keeps the original design's "not an assessment" rule.)
- **Free writing in the app.** Friday Writes stay in the paper journal.
- **Mirroring the bellringer days** in homework.
- **Lining up passages** with Into Reading or any reading curriculum.
- **Other teachers or classes,** and banks pitched for anyone but Kyla's four classes.
- **A class-wide "trickiest code" report** (still parked, as in the review-tracks design).
- **Editing bank questions inside the app in this project.** Banks are reviewed as files and re-imported, as
  the review banks are today. Kyla's existing per-lesson editor stays for the old plans.

## Anti-goals (it fails even if it works if…)

- **Kids can tap through without thinking.** Missed questions must come back, and question types that are hard
  to guess should carry the load.
- **Kids notice repeats** within a few weeks.
- **Questions feel babyish** to Snapdragon kids, or lean on the slide's mentor sentence.
  - Use the mentor sentence about once a lesson at most.
  - Vocabulary should be rich, with stretch questions in every night.
- **Kids are tested on a target the class hasn't reached.** Stretch can use the stage's "now expected" skills,
  never a later target. Example: G2 at 4.1 does not get irregular past (4.3) as a right answer.
- **The leaderboard shames anyone.** It names only the top of the board, never a bottom rank (§10).
- **Kids are punished:**
  - wrong answers never take stars away
  - unfinished nights simply lapse at the end of the week
  - no streaks
  - the done screen shows what to practice, never a score
- **Kyla has a weekly chore she can forget that breaks homework.** If she doesn't tap anything on Monday, the
  class stays on its target and homework still goes out.
- **Real student names** in questions, or one kid's errors shown to another.

## Constraints

- **Existing rules hold:**
  - answers are checked in the browser
  - attempts are idempotent (`client_attempt_id`)
  - stars and completion are idempotent
  - every kid read and write goes through server routes with the service-role key
  - all `wp_` tables keep RLS on with no policies
  - all "today" logic uses the `Asia/Seoul` date
  - migrations are SQL files Kyla pastes into the Supabase SQL editor
  - never touch Pokémon Classroom's tables
- **Bank questions live in `wp_questions`,** because `wp_attempts.question_id` references it. Today's review-bank
  rows (`lesson_id` null, `bank_grade` set, `skill` set) show the pattern.
- **Timeline:**
  - Bellringers start the week of **Dec 7**.
  - The in-class test weeks were planned from about **Dec 10**.
  - Winter break starts in **late December** and runs 4–5 weeks.
  - After break, the same system carries on as school-year homework.
- **Content accuracy is Kyla's top content rule:** obvious mistakes make people stop using a thing. Every bank
  and passage gets her review before import. She has said not to hold back on volume for the sake of her review
  time.
- **Copy:** American English, sentence case, phone first (390px).

## Approaches

How a night's questions come to exist:

- **A. Assembled from code banks each night (picked by Kyla, Dec 1).**
  - Kyla sets each class's target on Mondays, and the server fills each night's slots from the banks.
  - Within a slot it picks missed questions first, then never-seen ones, then the least recently seen, with a
    no-repeat window.
  - It extends today's "just for you" picker (`chooseReview` in `src/lib/track.ts`) instead of replacing it.
  - **Stay** just means fresh questions on the same target. Error ticks and missed questions flow in on their own.
  - **Cost:** lessons stop being fixed, authored lists. Previews show "a sample night," and stars are paid per
    night.
- **B. Fixed weekly lesson sets per target, with review slots filled automatically.** This keeps today's plan →
  week → lesson model and editor. But a **Stay** week repeats a set or needs extra sets written ahead, and every
  kid sees the bank in the same order. Not chosen.
- **C. Weeks scheduled by date in advance,** like the winter plan. This fights the Monday decision every week.
  Dropped.

## Design

### 1. Ladder codes

- **`src/lib/ladder.ts`, generated from the Sheet's Overview tab:** every code (0.1 … 10.x) with:
  - stage
  - stage name
  - strand
  - "I can" line
  - terms
  - its position in ladder order

  A small script turns a CSV export of the Overview tab into the file, so a Sheet edit is a regeneration, not
  hand-typing.
- **"Next code"** is the next row in ladder order. Moving past a stage's last target goes to the next stage's
  first.
- **Per-stage data** also comes from the stage tabs:
  - "Now expected (from earlier stages)" codes
  - "Keep recycling" codes
  - each target's "Spiral back in" code per week

  These drive the spiral slots (§3).
- **Questions carry `code`.** Reuse the `wp_questions.skill` column to hold the ladder code, or add a `code`
  column. This is the builder's call; old skill keys must not be confused with codes either way.
- **Kid screens** show the "I can" line, with the code small beside it, for example "3.1 · I can tell one from
  more than one." This replaces skill labels everywhere: the lesson top, "just for you," "Tricky today," and
  Practice again.
- **Teacher screens** show code + "I can."

### 2. Class targets and Mondays

- **New table `wp_class_targets`:** one row per class per change (`class_id`, `code`, `set_on` Seoul date,
  `set_at`). It is history, never edited.
  - The current target is the latest row.
  - "Recent targets" are the distinct earlier codes, newest first.
- **The class page shows** the current target (code, "I can", and how many weeks it has been current) and three
  controls:
  - **Move on** sets the next code.
  - **Stay** sets nothing. It's only a reassurance that this is the default.
  - **Set target…** is a picker for going back or correcting a mistake.
- **A change applies to nights opened after it.** A night already opened keeps its questions (§3).
- **Seeding:** the migration or a seed file sets G1 3.1, G2 4.1, G3 6.1, G4 7.1.

### 3. The week and the night

- **A homework week** runs Monday to Sunday (Seoul).
  - It has **5 nights**, all available from Monday. Kids do them across the week, in order.
  - Nights not done by Sunday lapse. There is no penalty and no carry-over.
  - This replaces dated plan weeks for this kind of homework. The old winter and test plans stay readable
    but stop being assigned.
- **A night's contents.** Starting numbers are tunable constants, to be trimmed if the test weeks show more than
  15 minutes:

  | Slot | Count | Drawn from |
  |---|---|---|
  | Current target | 10 | the class's current code |
  | Recent | 6 | the class's last 3 distinct earlier targets; before the class has any, the stage's "now expected" codes |
  | Spiral | 4 | the stage's "Keep recycling" codes, this week's "Spiral back in" code, and any earlier class targets |
  | Just for you | 5 | the kid's personal track (§5) |
  | Passage | 1 passage, about 4 questions | the passage bank for the current or a recent code (§7) |
  | Word part | 1 | the word part of the current code, or a recent code's (§8) |

  - Class slots are mixed across the night, not in blocks. Just-for-you questions keep their small label.
  - The passage comes about two-thirds of the way through, not last, so a tired kid still meets fresh questions
    after it.
- **Choosing within a slot** generalizes `chooseReview`:
  1. Missed questions first: the kid's last answer to it was wrong.
  2. Then never-seen questions.
  3. Then the least recently seen.
  4. Skip anything the kid saw in the last 21 days unless it was missed.

  If a slot runs dry, it borrows from the next slot down (current → recent → spiral). A slot never repeats a
  question within a night.
- **Stable once opened.** The chosen question ids are saved when the kid first opens a night (like
  `wp_review_picks`), so a reload shows the same night. New table `wp_nights`:
  - `id`, `student_id`, `week_start` (Seoul Monday), `position` 1–5
  - `question_ids uuid[]`, `passage_id`
  - `opened_at`, `completed_at`
  - unique (`student_id`, `week_start`, `position`)
- **Stars:** 10 per night finished (first time only), a 10-star week bonus when all 5 are done, and the existing
  bonus question (+2) chosen from the night's class questions. These use the same idempotent star events, with
  `ref_id` = the night id or week key. Redoing a night pays nothing. Free-practice stars keep working as today.
  How stars are counted and shown is in §10.
- **Winter break (Kyla: option a):** class targets freeze on the last target before break. The night's numbers
  shift for break (tunable): current target **5**, recent **8**, spiral **7**. Recent and spiral then draw on all
  the codes the class has done plus the stage's "now expected" and "Keep recycling" codes. Break needs no change
  from Kyla: a `wp_breaks` row (or a constant) with the break's start and end dates switches the weights.
- **Practice student:** "Try it as a student" plays real nights for the class's practice student, so Kyla sees
  exactly what kids get. **Reset practice student** also clears its nights.

### 4. Missed questions come back

- **When a kid's first try at a question is wrong,** they still retry until right, as today. The question also
  goes into a comeback queue for the end of the night.
- **After the last question, the comeback round plays the queue.** A comeback question cleared on its first try
  leaves the queue. A miss sends it to the back of the queue. The night finishes when the queue is empty.
- **Only first tries are saved as attempts,** as today. The comeback round is practice and isn't reported, so
  the kid's "missed" status for that question stands until they meet it again on a later night.
- **The done screen** says something encouraging about the comebacks ("You fixed 4 tricky ones!"). It never
  shows a count of misses as a score.
- **A night with no misses** goes straight to done.

### 5. Personal tracks in codes

- **`wp_student_skills.skill` holds a ladder code.** The rules in `src/lib/track.ts` keep working on codes:
  - missed twice in one night → joins the track
  - 6 right in a row → mastered and spaced out (3, 6, 12)
  - a miss brings a mastered code back
  - at most 4 automatic actives
  - Kyla's removals stick
- **New source `writing`** for codes added from the Friday Write checklist (§6).
  - It behaves like `auto`: it can be mastered and spaced out.
  - It is not counted against the 4-automatic limit, because Kyla chose it.
  - Ticking the same code again reactivates it. *(Claude's call.)*
- **Existing pretest skills are mapped to codes.** For example, `be` → 2.1–2.3, `ing` → 3.4, `plurals` → 3.1,
  `past-tense` → 4.2, `third-person-s` → 5.2, `articles` → 1.8 or 5.3 by grade, `there-is-are` → 3.5. Kyla
  checks the mapping before it is applied with a SQL file.
- **Personal codes above the class's current target are not drilled.** Example: a G1 kid flagged for past tense
  (4.2) while the class is on Stage 3. The row stays, but it gets no questions until the class's target passes
  it. This also covers developmental errors ("model it, don't mark it").
- **Lower codes are drilled from that code's bank.** A G4 kid with 3.1 gets 3.1 questions, stretch ones first.

### 6. Friday Write error checklist

- **Error → code map, a reviewed file.** Every row of every stage's "Common errors at this stage" table becomes
  an error key with its stage, colour type (🔴 target, 🟡 Korean L1, ⚪ developmental), example, and the
  ladder code it comes from. Claude drafts the mapping and Kyla checks it. A few errors may map to two codes;
  pick the one whose bank practices the fix.
- **The checklist screen**, reached from the class page ("Friday Write check"):
  - Pick a kid. Their errors are shown as tick boxes:
    - the class's current stage table first
    - then earlier stages' tables, collapsed
    - each with its example, for example "No plural -s · two cat / many book"
  - Tick what you see, then **Save and next kid**. It's built for a stack of 12–14 papers in one sitting, and
    must work on a laptop and a phone.
- **What a tick does:**
  - It saves a row in `wp_writing_errors` (`student_id`, `error_key`, `code`, `seen_on`, `created_at`).
  - It adds or reactivates that code on the kid's track with source `writing`.
  - If the code is above the class's current target, the row is saved but nothing is drilled yet (§5).
- **The student page's Review skills section** shows codes with "I can" lines and where each came from:
  - Pretest
  - From Friday Write
  - Added by practice
  - Added by you

  Recent Friday Write ticks are listed underneath.

### 7. Reading passages

- **A new question type, `read_answer`,** modeled on `watch_answer`. It has:
  - a title
  - the passage text (paragraphs)
  - an optional picture
  - `code` (the ladder target it features)
  - `genre` (story or nonfiction)
  - nested questions: the existing non-container types

  The passage shows on its own screen first ("Read it, then tap Start"). Each question then shows a collapsible
  passage panel, so kids can look back.
- **Read-aloud:** the whole passage gets audio for G1–G2, generated by the existing TTS pipeline per paragraph.
  "Hear it" is available, but not autoplayed, in G3–G4.
- **Questions per passage: about 4.**
  - 1 grammar-in-context question on the featured code, for example "Tap the sentence that tells what was
    happening when the lights went out."
  - 2–3 reading-skill questions, each tagged with a skill: main idea, key details, sequence, cause and effect,
    inference, word meaning from context, or character feelings and motives.
- **Grammar in passages** stays inside the class's taught and expected codes, plus the featured code used
  heavily.
- **Length by grade (starting point):**

  | Grade | Length |
  |---|---|
  | G1 | 4–6 sentences |
  | G2 | 6–8 sentences |
  | G3 | 1–2 short paragraphs |
  | G4 | 2 paragraphs |

- **Passage bank:** about **20 passages per current-target code** (5 a week for up to 4 weeks). Passages use the
  same no-repeat window. Reading-skill questions count as attempts but feed no ladder track.
- **Passage questions do count toward the comeback round** (§4).

### 8. Content

- **Bank files,** one per code (`content/ladder/<code>.json`). Each question has:
  - its type and payload
  - `code`
  - `stretch: true|false`
  - an optional picture from `public/pictures`

  They are imported with the existing importer, extended for codes, stretch and `read_answer`. The importer
  rejects unknown codes, pictures that don't exist, and the schema's usual errors.
- **One bank per code, shared by all four classes.** *(Claude's call, after the builder check.)*
  - Every question in code X's bank uses only grammar at or below X: that code, its stage's "now expected"
    codes, and earlier stages. It never uses a later target.
  - That makes the bank safe for any class whose target is at or past X. For example, a 4.4 question written
    for G2 is fine for G3 and G4 spiral slots.
  - Older classes get a bank's ⭐ stretch questions first.
  - Re-tagged questions (below) join a bank only if they follow the same rule.
  - `bank_grade` is no longer used for ladder banks. Authorization is "the code is at or below the kid's class
    target, or is on the kid's track."
- **Pitch:** each code's bank is written for the class that is on it (3.x for G1, 4.x for G2, 6.x for G3,
  7.x for G4), at an advanced level:
  - rich vocabulary
  - the cast names (Nova, Finn, Milo, Otto, Ruby, Theo, Pip, Zara)
  - about one silly sentence in eight
  - about a third ⭐ stretch
  - the mentor sentence used sparingly

  Kyla approved the second-draft sample (`content/review/2026-12-01-ladder-week1-sample.md`) as the direction.
- **Sizes:**

  | Bank | Size |
  |---|---|
  | Current-target codes | about 200 questions (50 a week for up to 4 weeks) and 20 passages |
  | Recent and spiral codes (earlier stages) | about 60 questions each, enough for 5 weeks of break-weighted nights |
  | Word parts | about 25 questions per word part |

- **Reusing reviewed questions:** today's test-week and review-bank questions (about 730) are re-tagged with a
  ladder code **only where a question clearly practices one code**, and the rest are dropped. They mostly
  cover the earlier-stage codes the recent and spiral slots need, such as 2.1–2.3, 3.4, 3.5, 4.2, 4.3, 4.4,
  5.2, 5.5, 6.4 and 6.5. The re-tag list goes to Kyla as a review file.
- **Order of writing:**
  1. The four starting codes (3.1, 4.1, 6.1, 7.1), and the earlier codes their recent and spiral slots draw on.
  2. Each class's next code (3.2, 4.2, 6.2, 7.2) a week ahead of when it's likely needed.
  3. Passages and word parts.

  After that, stay at least one code ahead of each class.
- **Review files:** one per batch, in the style of `content/review/`, so Kyla can read new sentences in one
  place.

### 8b. Word parts

- **Where they come from:** the Sheet's Word parts tab and each code's "Word part" column (un- for 3.1,
  re- for 3.2, mis- for 4.1, anti- for 6.1, port / aqua / manu for 7.1, …).
- **Banks:** one bank per word part (`content/ladder/word-parts/<part>.json`), about 25 questions each. Questions
  use the existing types, for example "*Untidy* means ___" (pick one), match word to meaning, sort words by part,
  odd one out.
- **In a night:** one question, from the current code's word part (or parts); in a week, about one night in
  three draws from a recent code's part instead. Word-part questions join the comeback round but feed no ladder
  track. They are tagged with their word part, not a code, so the importer accepts word-part keys from the
  Word parts tab.
- **Pitch:** the same advanced level as the grammar banks, with the words chosen for the grade of the class that
  is on the code.

### 9. Phasing

| Phase | What | Needed by |
|---|---|---|
| 1 | Codes (§1), class targets and Mondays (§2), weekly nights (§3), comeback round (§4), tracks in codes and pretest mapping (§5); banks for the starting codes and their recent and spiral codes | The test weeks (about Dec 10) |
| 2 | Friday Write checklist (§6), error → code map | The first Friday Writes come back (about Dec 14) |
| 1 | Weekly stars, totals and leaderboard (§10) | The test weeks, since stars start counting then |
| 3 | Reading passages (§7) and the passage bank; word parts (§8b) | Before winter break |

**Fallback if Phase 1 is late for the test weeks:** load the 3.1 / 4.1 / 6.1 / 7.1 questions as a fixed
one-week plan in today's lesson model, so kids still practice ladder content. Switch to nights when ready.
*(Claude's call.)*

### 10. Stars: weekly, total, leaderboard

- **Weeks:** a star week is the homework week, Monday to Sunday (Seoul). Every star event belongs to the week
  of its Seoul date. Nothing is ever deleted; "back to 0" is just a new week starting.
- **No more plans in star totals:** today's totals only count star events of plans assigned to the kid
  (`starEventsFor`). Night stars have no plan, so totals become "all of this kid's events" (weekly: those in
  the week). The pre-break test-star reset (`docs/reset-test-stars.md`) is retired: Kyla said keep stars.
  Test-week stars count in their week like any other.
- **Kids see:**
  - **This week's stars** in the home star pill (the number that goes to Pokémon Classroom). It resets each
    Monday.
  - **Total stars earned** since they started, on the stamps page (or a small "my stars" page), with a line
    like "512 stars earned so far."
  - **This week's leaderboard** for their class *(Claude's proposal, Kyla said "maybe")*: the **top 5** by this
    week's stars, with blob colors and display names, plus the kid's own count ("You: 84 ⭐"). Kids outside the
    top 5 see only their own number, never a rank. Ties share a place. It resets with the week. The practice
    student never appears.
- **Kyla sees,** on the class page:
  - each kid's stars **this week** and **last week** (last week is the number she enters into Pokémon Classroom
    on Monday morning), and their total
  - a week picker for older weeks
  - "Copy" puts the list as name + stars on the clipboard, to make the entry quick. *(Claude's call.)*

## Open questions for Kyla

- None left. Answered Dec 1:
  - winter break (option a)
  - stars (keep them; weekly; total and leaderboard)
  - word parts (keep)

## Left to the builder

- Table and column names, indexes, and whether `code` reuses the `skill` column.
- The exact Monday control layout on the class page, and the checklist's look, within the anti-goals.
- How the home screen shows the week's 5 nights. Reuse the rail's look.
- Seeding scheme for stable choices, and the exact no-repeat window (about 21 days).
- How passage audio is split and cached.
- The kid-facing wording for nights, the comeback round and the done screen. Use the existing copy pools'
  tone; no scores.
