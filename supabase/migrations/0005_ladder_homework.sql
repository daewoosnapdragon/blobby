-- Ladder homework: ladder codes on questions, class targets, nightly sets, breaks, and new star/skill values.
-- Safe to run more than once.

-- Ladder questions carry a code (src/lib/ladder.ts) and may be stretch questions.
alter table wp_questions add column if not exists code text;
alter table wp_questions add column if not exists stretch boolean not null default false;

-- A question has at most one of lesson / bank grade, and must have one of lesson, bank grade or code.
alter table wp_questions drop constraint if exists wp_questions_lesson_or_bank;
alter table wp_questions add constraint wp_questions_lesson_or_bank
  check (num_nonnulls(lesson_id, bank_grade) <= 1 and (lesson_id is not null or bank_grade is not null or code is not null));
-- wp_questions_bank_has_skill (0003) stays: old bank rows still need a skill.
create unique index if not exists wp_questions_ladder_pos on wp_questions (code, position)
  where lesson_id is null and bank_grade is null;

-- A kid's answers to one question, newest first: the nights' and review picks' "last answer" lookups.
create index if not exists wp_attempts_student_question_idx on wp_attempts (student_id, question_id, created_at desc);

-- Where each class is on the ladder. The newest row (by set_at) is the current target.
create table if not exists wp_class_targets (
  id       uuid primary key default gen_random_uuid(),
  class_id uuid not null references wp_classes(id),
  code     text not null,
  set_on   date not null,
  set_at   timestamptz not null default now()
);
create index if not exists wp_class_targets_class_idx on wp_class_targets (class_id, set_at desc);
alter table wp_class_targets enable row level security;
revoke all on wp_class_targets from anon, authenticated;

-- Starting target by grade, once per class. It starts with the first bellringer week (Mon 2026-12-07), or today if
-- that has passed, so a run earlier in December doesn't make that week "Week 2" (a future date counts as week 1).
insert into wp_class_targets (class_id, code, set_on)
select c.id,
       case c.grade when 1 then '3.1' when 2 then '4.1' when 3 then '6.1' when 4 then '7.1' end,
       greatest((now() at time zone 'Asia/Seoul')::date, date '2026-12-07')
from wp_classes c
where c.grade in (1, 2, 3, 4)
  and not exists (select 1 from wp_class_targets t where t.class_id = c.id);

-- A kid's homework night: the questions picked for it, kept so a reload shows the same set.
create table if not exists wp_nights (
  id                uuid primary key default gen_random_uuid(),
  student_id        uuid not null references wp_students(id),
  week_start        date not null,
  position          int  not null check (position between 1 and 5),
  target_code       text not null,
  question_ids      uuid[] not null,
  bonus_question_id uuid null references wp_questions(id),
  opened_at         timestamptz not null default now(),
  completed_at      timestamptz null,
  unique (student_id, week_start, position)
);
-- Which of question_ids are the kid's "just for you" picks, so a reload keeps their label.
alter table wp_nights add column if not exists for_you_ids uuid[] not null default '{}';
alter table wp_nights enable row level security;
revoke all on wp_nights from anon, authenticated;

-- School breaks (inclusive dates), when nights use the break mix.
create table if not exists wp_breaks (
  start_on date primary key,
  end_on   date not null,
  check (end_on >= start_on)
);
alter table wp_breaks enable row level security;
revoke all on wp_breaks from anon, authenticated;

-- New values on existing checks.
alter table wp_student_skills drop constraint if exists wp_student_skills_source_check;
alter table wp_student_skills add constraint wp_student_skills_source_check
  check (source in ('pretest', 'next_step', 'auto', 'teacher', 'writing'));
alter table wp_star_events drop constraint if exists wp_star_events_reason_check;
alter table wp_star_events add constraint wp_star_events_reason_check
  check (reason in ('lesson', 'week_bonus', 'free_correct', 'lesson_bonus', 'night', 'night_bonus', 'night_week'));
