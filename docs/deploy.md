# Deploying Blobby

Blobby runs on Vercel and talks to the `wp_` tables in the shared Supabase project. This page lists the settings
it needs and the order to load content in. See also `docs/teacher-login.md`, `docs/audio.md` and
`docs/reset-test-stars.md`.

## Environment variables (Vercel → Settings → Environment Variables)

| Name | What to put there |
| --- | --- |
| `DATABASE_URL` | The Supabase **shared transaction pooler** string (Supabase → Connect → Transaction pooler, with **Use IPv4 connection** switched on), port **6543**. Not the session pooler (port 5432: only 15 clients, pages fail with "max clients reached") and not `db.<project-ref>.supabase.co` (IPv6-only, Vercel can't reach it); the app logs a warning if it sees either: `postgres://postgres.<project-ref>:<password>@<…>.pooler.supabase.com:6543/postgres`. The user is `postgres.<project-ref>`, not plain `postgres`. SSL is turned on by the app itself (`ssl: 'require'` in production), so the string needs no `sslmode`. |
| `SESSION_SECRET` | 32 or more random characters (for example the output of `openssl rand -base64 32`). It signs the kids' sign-in cookies; changing it signs every kid out. |
| `APP_URL` | The app's public address, no trailing slash, e.g. `https://blobby.example.com`. Used for QR cards and the teacher sign-in link. Required in production. |
| `SUPABASE_URL` | The project URL, `https://<project-ref>.supabase.co`. |
| `SUPABASE_ANON_KEY` | The anon (public) key. Used only for teacher sign-in. |
| `SUPABASE_SERVICE_ROLE_KEY` | The service role key. Server only; used for the audio Storage bucket. Never expose it to the browser. |
| `TEACHER_EMAILS` | Comma-separated emails allowed into `/teacher`. |
| `OPENAI_API_KEY` | For read-aloud audio when the editor saves a question (and for the content importer). |
| `TTS_MODEL`, `TTS_VOICE` | Optional. Default `tts-1` and `nova`. |

The scripts in `scripts/` read the same variables from the shell. They also use SSL for any database host
that isn't `localhost`.

## Database changes (migrations)

The app's tables come from the SQL files in `supabase/migrations/`, run in order in the Supabase SQL editor.
**Run a new migration before the code that needs it is deployed** (before merging to `main`): the app's queries use
the new columns right away, so deploying first makes kid and class pages fail until the migration runs. Running a
migration early is safe, because the old code ignores the new columns. Each file can be run more than once.

- `0001_wp_init.sql`: all the tables, locked down.
- `0002_preview_student.sql`: the practice student behind **Try it as a student**.
- `0004_player_feel.sql`: must run before the player-feel code deploys, because `getLesson` selects `wp_review_picks.bonus_question_id` and `completeLesson` inserts star events with reason `lesson_bonus`.
- `0005_ladder_homework.sql`: must run before the ladder homework code deploys, because kid and class pages read `wp_class_targets`, `wp_nights` and `wp_questions.code`. It only adds tables and columns and widens checks, so the old app keeps working after it. Load order (`supabase/content/README.md` has the steps): 1 migration 0005, 2 the six ladder bundles, 3 deploy the app, 4 the track mapping, 5 Make missing audio. The bundles go before the deploy because the old app ignores ladder bank rows (no lesson, no grade) and the new app needs them for the first night; the track mapping goes after, because the old app only knows the old skill names. Do steps 3 and 4 on a weekday morning, Korea time, while kids are at school.

## Region

Put the Vercel functions next to the database. Blobby's Supabase project is in **Sydney (`ap-southeast-2`)**, so
`vercel.json` pins the functions to **`syd1`** (Sydney). Every page makes several database calls in a row, so a
far-away region makes every screen slow: with the functions in Washington, D.C. (Vercel's default, `iad1`), each
click waited on several trips across the Pacific. If the database ever moves, change `vercel.json` to the matching
Vercel region (Vercel → Settings → Functions shows the list).

## Loading content, in order

1. Roster: `npx tsx scripts/import-roster.ts <roster.csv>` (prints counts only).
2. Test plan, before the in-class test weeks: `npx tsx scripts/import-content.ts content/<test-plan>.json`.
3. The two test weeks run (spec §10).
4. Reset the test stars (`docs/reset-test-stars.md`). This also takes the test plan off every kid's home.
5. Winter plan: `npx tsx scripts/import-content.ts content/<winter-plan>.json`.

Importing the winter plan **early** (during the test weeks) is also safe. Home shows the newest assigned plan
that has an open week the kid hasn't finished (else the newest with any open week). While no winter week is
open, that is the test plan. As soon as the first winter week opens, home switches to the winter plan, even
for a kid who hasn't finished the test weeks. Until the reset, the test lessons stay reachable by a direct week
or lesson link, and their questions stay in free practice. So run the reset before the first winter week opens.

Re-importing a file keeps what the teacher changed in the app (week skills and dates, lesson titles, edited
and deleted questions) and prints what it kept. Add `--overwrite` only when the file should replace those edits.

Content changes loaded by SQL (like the Nov 26 content pass) use the files in `supabase/content/`. Kyla runs
them in the Supabase SQL editor, one file at a time, as its `README.md` says. Then she opens Plans →
Read-aloud audio, presses **Make missing audio**, and leaves it until it says "All sentences have audio".

## Read-aloud voice: shutdown date

OpenAI lists its TTS models for shutdown on **Jan 6, 2027**. Audio already made stays in Storage and keeps
working; only new audio (editor saves, new imports) needs a voice service after that date. Swapping providers is
a one-file change in `src/lib/tts.ts` (see `docs/audio.md`).
