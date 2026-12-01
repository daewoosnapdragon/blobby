-- Blobby ladder bank. Run in the Supabase SQL editor. Safe to run more than once.
begin;

-- Ladder bank 2.1: 4 questions
insert into wp_questions (code, position, type, payload, stretch) select '2.1', 1, 'pick_one', '{"prompt":"One of these is right. Tap it.","choices":["I am happy.","I is happy.","I are happy."],"answer":0}'::jsonb, false
  where not exists (select 1 from wp_questions where lesson_id is null and bank_grade is null and code = '2.1' and position = 1);
update wp_questions set type = 'pick_one', payload = '{"prompt":"One of these is right. Tap it.","choices":["I am happy.","I is happy.","I are happy."],"answer":0}'::jsonb, stretch = false, updated_at = now() where lesson_id is null and bank_grade is null and code = '2.1' and position = 1 and deleted_at is null
  and (type <> 'pick_one' or payload <> '{"prompt":"One of these is right. Tap it.","choices":["I am happy.","I is happy.","I are happy."],"answer":0}'::jsonb or stretch <> false);
insert into wp_questions (code, position, type, payload, stretch) select '2.1', 2, 'fill_blank', '{"before":"You","after":"my friend.","choices":["is","are","am"],"answer":1}'::jsonb, false
  where not exists (select 1 from wp_questions where lesson_id is null and bank_grade is null and code = '2.1' and position = 2);
update wp_questions set type = 'fill_blank', payload = '{"before":"You","after":"my friend.","choices":["is","are","am"],"answer":1}'::jsonb, stretch = false, updated_at = now() where lesson_id is null and bank_grade is null and code = '2.1' and position = 2 and deleted_at is null
  and (type <> 'fill_blank' or payload <> '{"before":"You","after":"my friend.","choices":["is","are","am"],"answer":1}'::jsonb or stretch <> false);
insert into wp_questions (code, position, type, payload, stretch) select '2.1', 3, 'fill_blank', '{"before":"I","after":"seven years old.","choices":["is","are","am"],"answer":2}'::jsonb, false
  where not exists (select 1 from wp_questions where lesson_id is null and bank_grade is null and code = '2.1' and position = 3);
update wp_questions set type = 'fill_blank', payload = '{"before":"I","after":"seven years old.","choices":["is","are","am"],"answer":2}'::jsonb, stretch = false, updated_at = now() where lesson_id is null and bank_grade is null and code = '2.1' and position = 3 and deleted_at is null
  and (type <> 'fill_blank' or payload <> '{"before":"I","after":"seven years old.","choices":["is","are","am"],"answer":2}'::jsonb or stretch <> false);
insert into wp_questions (code, position, type, payload, stretch) select '2.1', 4, 'fill_blank', '{"before":"I","after":"eight years old.","choices":["am","is","are"],"answer":0}'::jsonb, false
  where not exists (select 1 from wp_questions where lesson_id is null and bank_grade is null and code = '2.1' and position = 4);
update wp_questions set type = 'fill_blank', payload = '{"before":"I","after":"eight years old.","choices":["am","is","are"],"answer":0}'::jsonb, stretch = false, updated_at = now() where lesson_id is null and bank_grade is null and code = '2.1' and position = 4 and deleted_at is null
  and (type <> 'fill_blank' or payload <> '{"before":"I","after":"eight years old.","choices":["am","is","are"],"answer":0}'::jsonb or stretch <> false);

commit;
