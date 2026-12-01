-- Blobby ladder bank. Run in the Supabase SQL editor. Safe to run more than once.
begin;

-- Ladder bank 6.5: 3 questions
insert into wp_questions (code, position, type, payload, stretch) select '6.5', 1, 'pick_one', '{"prompt":"Which sentence is right?","choices":["Ruby put on her coat. Before she went outside.","Before she went outside. Ruby put on her coat.","Before she went outside Ruby put on her coat.","Ruby put on her coat before she went outside."],"answer":3}'::jsonb, false
  where not exists (select 1 from wp_questions where lesson_id is null and bank_grade is null and code = '6.5' and position = 1);
update wp_questions set type = 'pick_one', payload = '{"prompt":"Which sentence is right?","choices":["Ruby put on her coat. Before she went outside.","Before she went outside. Ruby put on her coat.","Before she went outside Ruby put on her coat.","Ruby put on her coat before she went outside."],"answer":3}'::jsonb, stretch = false, updated_at = now() where lesson_id is null and bank_grade is null and code = '6.5' and position = 1 and deleted_at is null
  and (type <> 'pick_one' or payload <> '{"prompt":"Which sentence is right?","choices":["Ruby put on her coat. Before she went outside.","Before she went outside. Ruby put on her coat.","Before she went outside Ruby put on her coat.","Ruby put on her coat before she went outside."],"answer":3}'::jsonb or stretch <> false);
insert into wp_questions (code, position, type, payload, stretch) select '6.5', 2, 'fill_blank', '{"before":"Ruby brushed her teeth","after":"she went to bed.","choices":["because of","then","before"],"answer":2}'::jsonb, false
  where not exists (select 1 from wp_questions where lesson_id is null and bank_grade is null and code = '6.5' and position = 2);
update wp_questions set type = 'fill_blank', payload = '{"before":"Ruby brushed her teeth","after":"she went to bed.","choices":["because of","then","before"],"answer":2}'::jsonb, stretch = false, updated_at = now() where lesson_id is null and bank_grade is null and code = '6.5' and position = 2 and deleted_at is null
  and (type <> 'fill_blank' or payload <> '{"before":"Ruby brushed her teeth","after":"she went to bed.","choices":["because of","then","before"],"answer":2}'::jsonb or stretch <> false);
insert into wp_questions (code, position, type, payload, stretch) select '6.5', 3, 'find_fix', '{"words":["After","the","game","ended","we","ate","pizza."],"wrongIndex":3,"fixes":["ended.","ended,","ending"],"answer":1}'::jsonb, false
  where not exists (select 1 from wp_questions where lesson_id is null and bank_grade is null and code = '6.5' and position = 3);
update wp_questions set type = 'find_fix', payload = '{"words":["After","the","game","ended","we","ate","pizza."],"wrongIndex":3,"fixes":["ended.","ended,","ending"],"answer":1}'::jsonb, stretch = false, updated_at = now() where lesson_id is null and bank_grade is null and code = '6.5' and position = 3 and deleted_at is null
  and (type <> 'find_fix' or payload <> '{"words":["After","the","game","ended","we","ate","pizza."],"wrongIndex":3,"fixes":["ended.","ended,","ending"],"answer":1}'::jsonb or stretch <> false);

commit;
