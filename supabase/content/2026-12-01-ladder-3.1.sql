-- Blobby ladder bank. Run in the Supabase SQL editor. Safe to run more than once.
begin;

-- Ladder bank 3.1: 6 questions
insert into wp_questions (code, position, type, payload, stretch) select '3.1', 1, 'pick_one', '{"prompt":"Pick the sentence that sounds right.","choices":["I have a ten chairs.","I have ten chairs.","I have ten chair."],"answer":1}'::jsonb, false
  where not exists (select 1 from wp_questions where lesson_id is null and bank_grade is null and code = '3.1' and position = 1);
update wp_questions set type = 'pick_one', payload = '{"prompt":"Pick the sentence that sounds right.","choices":["I have a ten chairs.","I have ten chairs.","I have ten chair."],"answer":1}'::jsonb, stretch = false, updated_at = now() where lesson_id is null and bank_grade is null and code = '3.1' and position = 1 and deleted_at is null
  and (type <> 'pick_one' or payload <> '{"prompt":"Pick the sentence that sounds right.","choices":["I have a ten chairs.","I have ten chairs.","I have ten chair."],"answer":1}'::jsonb or stretch <> false);
insert into wp_questions (code, position, type, payload, stretch) select '3.1', 2, 'pick_one', '{"prompt":"Which one would your teacher write?","choices":["Theo has 4 pencil.","Theo has 4 pencils.","Theo has a 4 pencils."],"answer":1}'::jsonb, false
  where not exists (select 1 from wp_questions where lesson_id is null and bank_grade is null and code = '3.1' and position = 2);
update wp_questions set type = 'pick_one', payload = '{"prompt":"Which one would your teacher write?","choices":["Theo has 4 pencil.","Theo has 4 pencils.","Theo has a 4 pencils."],"answer":1}'::jsonb, stretch = false, updated_at = now() where lesson_id is null and bank_grade is null and code = '3.1' and position = 2 and deleted_at is null
  and (type <> 'pick_one' or payload <> '{"prompt":"Which one would your teacher write?","choices":["Theo has 4 pencil.","Theo has 4 pencils.","Theo has a 4 pencils."],"answer":1}'::jsonb or stretch <> false);
insert into wp_questions (code, position, type, payload, stretch) select '3.1', 3, 'fill_blank', '{"before":"Nova has three","after":"at home.","choices":["dog","dogs","a dog"],"answer":1}'::jsonb, false
  where not exists (select 1 from wp_questions where lesson_id is null and bank_grade is null and code = '3.1' and position = 3);
update wp_questions set type = 'fill_blank', payload = '{"before":"Nova has three","after":"at home.","choices":["dog","dogs","a dog"],"answer":1}'::jsonb, stretch = false, updated_at = now() where lesson_id is null and bank_grade is null and code = '3.1' and position = 3 and deleted_at is null
  and (type <> 'fill_blank' or payload <> '{"before":"Nova has three","after":"at home.","choices":["dog","dogs","a dog"],"answer":1}'::jsonb or stretch <> false);
insert into wp_questions (code, position, type, payload, stretch) select '3.1', 4, 'fill_blank', '{"before":"There is one","after":"in the box.","choices":["toy","toys"],"answer":0}'::jsonb, false
  where not exists (select 1 from wp_questions where lesson_id is null and bank_grade is null and code = '3.1' and position = 4);
update wp_questions set type = 'fill_blank', payload = '{"before":"There is one","after":"in the box.","choices":["toy","toys"],"answer":0}'::jsonb, stretch = false, updated_at = now() where lesson_id is null and bank_grade is null and code = '3.1' and position = 4 and deleted_at is null
  and (type <> 'fill_blank' or payload <> '{"before":"There is one","after":"in the box.","choices":["toy","toys"],"answer":0}'::jsonb or stretch <> false);
insert into wp_questions (code, position, type, payload, stretch) select '3.1', 5, 'find_fix', '{"words":["Three","bird","are","in","the","tree."],"wrongIndex":1,"fixes":["birds","birdes","a bird"],"answer":0}'::jsonb, false
  where not exists (select 1 from wp_questions where lesson_id is null and bank_grade is null and code = '3.1' and position = 5);
update wp_questions set type = 'find_fix', payload = '{"words":["Three","bird","are","in","the","tree."],"wrongIndex":1,"fixes":["birds","birdes","a bird"],"answer":0}'::jsonb, stretch = false, updated_at = now() where lesson_id is null and bank_grade is null and code = '3.1' and position = 5 and deleted_at is null
  and (type <> 'find_fix' or payload <> '{"words":["Three","bird","are","in","the","tree."],"wrongIndex":1,"fixes":["birds","birdes","a bird"],"answer":0}'::jsonb or stretch <> false);
insert into wp_questions (code, position, type, payload, stretch) select '3.1', 6, 'build_it', '{"prompt":"Make a sentence from the tiles.","tiles":["I","have","two","red","balls."],"distractors":["ball.","a"]}'::jsonb, false
  where not exists (select 1 from wp_questions where lesson_id is null and bank_grade is null and code = '3.1' and position = 6);
update wp_questions set type = 'build_it', payload = '{"prompt":"Make a sentence from the tiles.","tiles":["I","have","two","red","balls."],"distractors":["ball.","a"]}'::jsonb, stretch = false, updated_at = now() where lesson_id is null and bank_grade is null and code = '3.1' and position = 6 and deleted_at is null
  and (type <> 'build_it' or payload <> '{"prompt":"Make a sentence from the tiles.","tiles":["I","have","two","red","balls."],"distractors":["ball.","a"]}'::jsonb or stretch <> false);

commit;
