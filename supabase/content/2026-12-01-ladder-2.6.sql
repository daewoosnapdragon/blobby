-- Blobby ladder bank. Run in the Supabase SQL editor. Safe to run more than once.
begin;

-- Ladder bank 2.6: 1 questions
insert into wp_questions (code, position, type, payload, stretch) select '2.6', 1, 'pick_one', '{"prompt":"Which one is right?","choices":["I is have a cat.","I have a cat.","I am have a cat."],"answer":1,"picture":"cat"}'::jsonb, false
  where not exists (select 1 from wp_questions where lesson_id is null and bank_grade is null and code = '2.6' and position = 1);
update wp_questions set type = 'pick_one', payload = '{"prompt":"Which one is right?","choices":["I is have a cat.","I have a cat.","I am have a cat."],"answer":1,"picture":"cat"}'::jsonb, stretch = false, updated_at = now() where lesson_id is null and bank_grade is null and code = '2.6' and position = 1 and deleted_at is null
  and (type <> 'pick_one' or payload <> '{"prompt":"Which one is right?","choices":["I is have a cat.","I have a cat.","I am have a cat."],"answer":1,"picture":"cat"}'::jsonb or stretch <> false);

commit;
