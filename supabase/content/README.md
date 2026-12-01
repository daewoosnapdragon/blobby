# Loading the ladder banks (Dec 2026)

Kyla, the ladder bank files put the new practice questions into the app, one file per ladder code
(`<date>-ladder-<code>.sql`). Read the batch's review file in `content/review/2026-12-ladder-banks-<batch>.md`
before you load it. You paste each file into the Supabase SQL editor, the same way as below. No terminal needed.

**Load in this order:**

1. **Migration 0005** (`supabase/migrations/0005_ladder_homework.sql`), once. It adds the code and stretch
   columns the bank files fill in.
2. **The track mapping** (`2026-12-ladder-track-mapping.sql`), once. It moves kids' review tracks from the old
   skill names to ladder codes. Read `content/review/2026-12-ladder-track-mapping.md` first.
3. **The bank files**, in any order. Each file is one part (no PART 1 / PART 2): paste the whole file and run
   it. It says "Success. No rows returned" when it worked. It only adds questions that aren't there yet and
   updates ones whose text changed, so running it twice is safe.
4. **Make the audio.** When all the bank files are in, open Plans → Read-aloud audio and press
   **Make missing audio**, and leave the page open until it says "All sentences have audio".

**Batches:**

| Batch | Files | Questions | Review file |
| --- | --- | --- | --- |
| 1. Re-tag | `2026-12-01-ladder-<code>.sql`, 35 files (1.2 to 8.8) | 653 | `content/review/2026-12-ladder-banks-retag.md` |

A later batch adds questions to the end of a bank file and makes a new SQL file for it with that day's date.
Load the newest file for each code; it includes everything in the older one.

For the developer: each bank file is checked with `npx tsx scripts/check-ladder-banks.ts` and turned into SQL
with `npx tsx scripts/ladder-bank-sql.ts content/ladder/banks/<code>.json`. Questions are matched by code and
position, so later batches only append to a bank file; never reorder or delete inside one.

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
