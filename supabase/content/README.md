# Loading the ladder banks (Dec 2026)

Kyla, these files put the new ladder homework into the app: about 3,200 practice questions for 43 ladder codes.
You paste each file into the Supabase SQL editor (SQL Editor → New query → paste → **Run**). No terminal needed.
Before you load, have a look at the review index, `content/review/2026-12-ladder-README.md`: it lists every
review file and a few things for you to decide.

Steps 1 and 2 only add things, and the app kids use now leaves them alone, so they're safe any time. Do steps 3 and 4
together, when kids are least likely to be practicing: a weekday morning, Korea time (say 9 to 11 am), while
they're at school. Not in the evening: that's when they do homework. The audio (step 5) can run on its own
afterwards.

## Steps, in order

1. **Migration 0005** (`supabase/migrations/0005_ladder_homework.sql`). It adds what ladder homework needs (codes
   on questions, class targets, nights, breaks) and starts each class at its grade's target, counted from Monday,
   Dec 7. It only adds things, so the app kids are using now keeps working after it.
2. **The six bundles** (`ladder-bundle-1-…sql` to `ladder-bundle-6-…sql`), in any order. Paste bundle 4 first:
   it's the smallest, so it's a quick test that pasting and running works. Paste the whole file and run it. Each
   one is a bit under 1 MB; the editor may take a few seconds to paste and run it. The app kids use now ignores
   these questions (they belong to no lesson and no grade), so nothing changes for kids yet.
3. **Deploy the app.** The new app needs what steps 1 and 2 added: the migration's tables, and questions for the
   first night.
4. **The track mapping** (`supabase/content/2026-12-ladder-track-mapping.sql`), right after the deploy. It moves
   each kid's review skills from the old skill names to ladder codes. Not before the deploy: the old app only
   knows the old names, so it would stop mixing in "just for you" questions and add the old names back as kids
   play.
5. **Make the audio.** Open **Plans → Read-aloud audio** and press **Make missing audio**. Leave the page open
   until it says "All sentences have audio". The new questions have about 12,000 sentences to read aloud, and the
   card makes about 20 at a time (roughly 5 to 15 seconds each time), so plan on **roughly 1 to 2 hours**. It may be
   quicker, because sentences that already have audio are reused. If it stops with a message, wait a minute and
   press it again; what it already made is saved. You can also press **Stop** and come back later. Until it's done,
   new questions have no "Hear it" button. (You can start this right after step 2 if you like: the card in the app
   kids use now already counts the new questions.)

## What each bundle has

| File | Codes | Questions |
| --- | --- | --- |
| `ladder-bundle-1-stages-1-2.sql` | 1.2, 1.3, 1.8, 2.1, 2.2, 2.3, 2.6, 2.8 | 484 |
| `ladder-bundle-2-stage-3.sql` | 3.1, 3.2, 3.3, 3.4, 3.5, 3.6, 3.8, 3.9 | 668 |
| `ladder-bundle-3-stage-4.sql` | 4.1, 4.2, 4.3, 4.4, 4.6, 4.7 | 583 |
| `ladder-bundle-4-stage-5.sql` | 5.2, 5.3, 5.5, 5.6, 5.7, 5.8 | 305 |
| `ladder-bundle-5-stage-6.sql` | 6.1, 6.2, 6.3, 6.4, 6.5, 6.6, 6.7 | 699 |
| `ladder-bundle-6-stages-7-8.sql` | 7.1, 7.2, 7.3, 7.6, 7.7, 8.4, 8.5, 8.8 | 440 |

That's 3,179 questions in all. The top of each file lists its codes with how many questions (and stretch
questions) each one has.

## What success looks like

- Each file says **"Success. No rows returned"** when it worked.
- On a student's page, **Review skills** now shows ladder codes (like "3.2 · …") instead of the old skill names.
- On your class page, the **Target for homework** card shows the class's starting target (G1 3.1, G2 4.1,
  G3 6.1, G4 7.1).
- The Read-aloud audio card counts down to "All sentences have audio".

## If something goes wrong

- **A bundle or the track mapping shows an error:** nothing was changed. Each of these files is all-or-nothing.
  Copy the error message and send it to Claude.
- **The migration shows an error:** copy the error and send it to Claude.
- **Not sure whether a file ran?** Run it again. Every file here is safe to run more than once: the second run
  changes nothing. Questions you deleted in the app stay deleted.

## After loading

Each Monday, move each class on (or not) and copy last week's stars: see `docs/mondays.md`. For winter break,
paste the `wp_breaks` line from `docs/mondays.md` with break's first and last day, so nights mix in more review.

## For the developer

The bundles are made from the bank files with `npx tsx scripts/bundle-ladder-sql.ts` (it rewrites every
`ladder-bundle-*.sql`; grouping and splitting are in `src/lib/ladderBundle.ts`, and a band that would pass
~1 MB is split into `…-part-1`, `…-part-2`). Check the banks first with `npx tsx scripts/check-ladder-banks.ts`.
Questions are matched by code and position, so a later change only appends to a bank file; never reorder or
delete inside one. For a later change to one code, `npx tsx scripts/ladder-bank-sql.ts content/ladder/banks/<code>.json`
writes a single `<date>-ladder-<code>.sql` (add `--update` for the PART 1 / PART 2 kind). The track mapping SQL
comes from `DATABASE_URL=… npx tsx scripts/legacy-skills-sql.ts`, which also writes the per-kid review list.

# Loading the Nov 26 content pass

Kyla, these eight files put this content pass into the app: the new names, the new prompts, the silly
rewrites, and the new questions (Q13 to Q15 in every test-week lesson, Q11 in every review-bank skill).
You paste them into the Supabase SQL editor. No terminal needed.

The list of everything that changed, to read before you load, is `content/review/2026-11-26-content-pass.md`.

## When, and how long

It takes about 20 to 30 minutes for all eight files plus the audio. Do it in one sitting, in the evening
(Korea time), when kids aren't practicing.

The test-star reset these files used to come before (`docs/reset-test-stars.md`) is retired: stars are
kept now, so there is no reset to plan around.

## What each file does

| File | Changes | Adds |
| --- | --- | --- |
| `2026-11-26-test-week-g1.sql` | 42 questions | 15 questions |
| `2026-11-26-test-week-g2.sql` | 40 questions | 15 questions |
| `2026-11-26-test-week-g3.sql` | 43 questions | 15 questions |
| `2026-11-26-test-week-g4.sql` | 40 questions | 15 questions |
| `2026-11-26-review-bank-g1.sql` | 65 questions | 10 questions |
| `2026-11-26-review-bank-g2.sql` | 73 questions | 10 questions |
| `2026-11-26-review-bank-g3.sql` | 60 questions | 9 questions |
| `2026-11-26-review-bank-g4.sql` | 75 questions | 10 questions |

That is 438 changed and 99 new in all. A changed question keeps its place in the app, so kids' answers and
stars stay with it. The rest of the questions are not touched.

## Steps

1. **Deploy the app first.** The Plans page needs its "Read-aloud audio" card for step 3.
2. **Load the files one at a time,** in any order. For each file:
   1. Open the file and copy **PART 1**: from the top down to the line that says `STOP`.
   2. Paste it into the SQL editor and run it. It only reads; it changes nothing.
   3. Read the list. Any question you edited in the app shows up here, with the week, the lesson title
      (or, for a review bank, the skill) and the question's position. `app_text` is the whole question as
      it is in the app now; `file_text` is what the file had before. No rows means nothing of yours is
      replaced, so go on to PART 2.
      For each row: open that lesson (or the review skill) in the app's editor, find the question at that
      position, and copy its text somewhere safe. PART 2 replaces it with the file's version. Afterwards,
      make your edit again in the editor.
   4. Copy **PART 2**: from the line `>>> PART 2 STARTS HERE <<<` to the end of the file.
   5. Paste it into the SQL editor and run it. It says "Success. No rows returned" when it worked.
      If it shows an error instead, nothing was changed: PART 2 is all-or-nothing. Copy the error message
      and send it to Claude.
3. **Make the audio.** When all eight files are done, open Plans → Read-aloud audio and press
   **Make missing audio**. It makes 20 sentences at a time and keeps going on its own. Leave the page open
   until it says "All sentences have audio". If it stops with a message, wait a minute and press it again;
   what it already made is saved.
4. **Kids wait until then.** Every lesson and every review skill changes, so kids should not use Blobby from
   the first PART 2 until the audio card says "All sentences have audio". Until then, new questions have no
   "Hear it" button, and on changed questions tapping "Hear it" shows "Try again".

Running a file twice is safe: the second run changes nothing (but see the note on the test-stars reset
above). Questions you deleted in the app stay deleted.

## For the developer

Each file was made with
`npx tsx scripts/content-to-sql.ts supabase/content/2026-11-26-<name>.sql --update --base git:ad59bb8 content/<name>.json`.
`ad59bb8` is the content as it was before this pass (main before it was merged); keep the base pinned to it,
since `main` holds the new content after the merge. PART 1 lists the questions whose text in the app is not
that version, so only Kyla's own edits show up.
