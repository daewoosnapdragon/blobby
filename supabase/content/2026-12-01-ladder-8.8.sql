-- Blobby ladder bank. Run in the Supabase SQL editor. Safe to run more than once.
begin;

-- Ladder bank 8.8: 1 questions
insert into wp_questions (code, position, type, payload, stretch) select '8.8', 1, 'fill_blank', '{"before":"The bird hurt","after":"wing, so it couldn''t fly.","choices":["it''s","its''","its"],"answer":2}'::jsonb, false
  where not exists (select 1 from wp_questions where lesson_id is null and bank_grade is null and code = '8.8' and position = 1);
update wp_questions set type = 'fill_blank', payload = '{"before":"The bird hurt","after":"wing, so it couldn''t fly.","choices":["it''s","its''","its"],"answer":2}'::jsonb, stretch = false, updated_at = now() where lesson_id is null and bank_grade is null and code = '8.8' and position = 1 and deleted_at is null
  and (type <> 'fill_blank' or payload <> '{"before":"The bird hurt","after":"wing, so it couldn''t fly.","choices":["it''s","its''","its"],"answer":2}'::jsonb or stretch <> false);

commit;
