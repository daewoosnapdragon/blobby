-- Blobby ladder bank. Run in the Supabase SQL editor. Safe to run more than once.
begin;

-- Ladder bank 2.2: 17 questions
insert into wp_questions (code, position, type, payload, stretch) select '2.2', 1, 'pick_one', '{"prompt":"Which sentence is right?","choices":["The dog are big.","The dog am big.","The dog is big."],"answer":2,"picture":"dog"}'::jsonb, false
  where not exists (select 1 from wp_questions where lesson_id is null and bank_grade is null and code = '2.2' and position = 1);
update wp_questions set type = 'pick_one', payload = '{"prompt":"Which sentence is right?","choices":["The dog are big.","The dog am big.","The dog is big."],"answer":2,"picture":"dog"}'::jsonb, stretch = false, updated_at = now() where lesson_id is null and bank_grade is null and code = '2.2' and position = 1 and deleted_at is null
  and (type <> 'pick_one' or payload <> '{"prompt":"Which sentence is right?","choices":["The dog are big.","The dog am big.","The dog is big."],"answer":2,"picture":"dog"}'::jsonb or stretch <> false);
insert into wp_questions (code, position, type, payload, stretch) select '2.2', 2, 'fill_blank', '{"before":"My cat","after":"black.","choices":["is","are","am"],"answer":0,"picture":"black-cat"}'::jsonb, false
  where not exists (select 1 from wp_questions where lesson_id is null and bank_grade is null and code = '2.2' and position = 2);
update wp_questions set type = 'fill_blank', payload = '{"before":"My cat","after":"black.","choices":["is","are","am"],"answer":0,"picture":"black-cat"}'::jsonb, stretch = false, updated_at = now() where lesson_id is null and bank_grade is null and code = '2.2' and position = 2 and deleted_at is null
  and (type <> 'fill_blank' or payload <> '{"before":"My cat","after":"black.","choices":["is","are","am"],"answer":0,"picture":"black-cat"}'::jsonb or stretch <> false);
insert into wp_questions (code, position, type, payload, stretch) select '2.2', 3, 'find_fix', '{"words":["This","ball","are","red."],"wrongIndex":2,"fixes":["am","is","be"],"answer":1}'::jsonb, false
  where not exists (select 1 from wp_questions where lesson_id is null and bank_grade is null and code = '2.2' and position = 3);
update wp_questions set type = 'find_fix', payload = '{"words":["This","ball","are","red."],"wrongIndex":2,"fixes":["am","is","be"],"answer":1}'::jsonb, stretch = false, updated_at = now() where lesson_id is null and bank_grade is null and code = '2.2' and position = 3 and deleted_at is null
  and (type <> 'find_fix' or payload <> '{"words":["This","ball","are","red."],"wrongIndex":2,"fixes":["am","is","be"],"answer":1}'::jsonb or stretch <> false);
insert into wp_questions (code, position, type, payload, stretch) select '2.2', 4, 'find_fix', '{"words":["My","dad","am","tall."],"wrongIndex":2,"fixes":["is","are","be"],"answer":0,"picture":"man"}'::jsonb, false
  where not exists (select 1 from wp_questions where lesson_id is null and bank_grade is null and code = '2.2' and position = 4);
update wp_questions set type = 'find_fix', payload = '{"words":["My","dad","am","tall."],"wrongIndex":2,"fixes":["is","are","be"],"answer":0,"picture":"man"}'::jsonb, stretch = false, updated_at = now() where lesson_id is null and bank_grade is null and code = '2.2' and position = 4 and deleted_at is null
  and (type <> 'find_fix' or payload <> '{"words":["My","dad","am","tall."],"wrongIndex":2,"fixes":["is","are","be"],"answer":0,"picture":"man"}'::jsonb or stretch <> false);
insert into wp_questions (code, position, type, payload, stretch) select '2.2', 5, 'build_it', '{"prompt":"Build it!","tiles":["The","sun","is","hot."],"distractors":["are"],"picture":"sun"}'::jsonb, false
  where not exists (select 1 from wp_questions where lesson_id is null and bank_grade is null and code = '2.2' and position = 5);
update wp_questions set type = 'build_it', payload = '{"prompt":"Build it!","tiles":["The","sun","is","hot."],"distractors":["are"],"picture":"sun"}'::jsonb, stretch = false, updated_at = now() where lesson_id is null and bank_grade is null and code = '2.2' and position = 5 and deleted_at is null
  and (type <> 'build_it' or payload <> '{"prompt":"Build it!","tiles":["The","sun","is","hot."],"distractors":["are"],"picture":"sun"}'::jsonb or stretch <> false);
insert into wp_questions (code, position, type, payload, stretch) select '2.2', 6, 'right_wrong', '{"prompt":"Is this sentence right?","sentence":"The frog are green.","right":false,"picture":"frog"}'::jsonb, false
  where not exists (select 1 from wp_questions where lesson_id is null and bank_grade is null and code = '2.2' and position = 6);
update wp_questions set type = 'right_wrong', payload = '{"prompt":"Is this sentence right?","sentence":"The frog are green.","right":false,"picture":"frog"}'::jsonb, stretch = false, updated_at = now() where lesson_id is null and bank_grade is null and code = '2.2' and position = 6 and deleted_at is null
  and (type <> 'right_wrong' or payload <> '{"prompt":"Is this sentence right?","sentence":"The frog are green.","right":false,"picture":"frog"}'::jsonb or stretch <> false);
insert into wp_questions (code, position, type, payload, stretch) select '2.2', 7, 'pick_one', '{"prompt":"A robot wrote these. Which one is right?","choices":["The boy are tall.","The boy is tall.","The boy tall."],"answer":1,"picture":"boy"}'::jsonb, false
  where not exists (select 1 from wp_questions where lesson_id is null and bank_grade is null and code = '2.2' and position = 7);
update wp_questions set type = 'pick_one', payload = '{"prompt":"A robot wrote these. Which one is right?","choices":["The boy are tall.","The boy is tall.","The boy tall."],"answer":1,"picture":"boy"}'::jsonb, stretch = false, updated_at = now() where lesson_id is null and bank_grade is null and code = '2.2' and position = 7 and deleted_at is null
  and (type <> 'pick_one' or payload <> '{"prompt":"A robot wrote these. Which one is right?","choices":["The boy are tall.","The boy is tall.","The boy tall."],"answer":1,"picture":"boy"}'::jsonb or stretch <> false);
insert into wp_questions (code, position, type, payload, stretch) select '2.2', 8, 'fill_blank', '{"before":"Nova is my sister.","after":"is five.","choices":["She","They","We"],"answer":0}'::jsonb, false
  where not exists (select 1 from wp_questions where lesson_id is null and bank_grade is null and code = '2.2' and position = 8);
update wp_questions set type = 'fill_blank', payload = '{"before":"Nova is my sister.","after":"is five.","choices":["She","They","We"],"answer":0}'::jsonb, stretch = false, updated_at = now() where lesson_id is null and bank_grade is null and code = '2.2' and position = 8 and deleted_at is null
  and (type <> 'fill_blank' or payload <> '{"before":"Nova is my sister.","after":"is five.","choices":["She","They","We"],"answer":0}'::jsonb or stretch <> false);
insert into wp_questions (code, position, type, payload, stretch) select '2.2', 9, 'build_it', '{"prompt":"Tap the tiles in order.","tiles":["She","is","my","best","friend."],"distractors":["are"]}'::jsonb, false
  where not exists (select 1 from wp_questions where lesson_id is null and bank_grade is null and code = '2.2' and position = 9);
update wp_questions set type = 'build_it', payload = '{"prompt":"Tap the tiles in order.","tiles":["She","is","my","best","friend."],"distractors":["are"]}'::jsonb, stretch = false, updated_at = now() where lesson_id is null and bank_grade is null and code = '2.2' and position = 9 and deleted_at is null
  and (type <> 'build_it' or payload <> '{"prompt":"Tap the tiles in order.","tiles":["She","is","my","best","friend."],"distractors":["are"]}'::jsonb or stretch <> false);
insert into wp_questions (code, position, type, payload, stretch) select '2.2', 10, 'odd_one_out', '{"prompt":"Three of these go with \"is\". Which one does not?","words":["my big sister","Theo","Finn and Zara","the teacher"],"answer":2}'::jsonb, false
  where not exists (select 1 from wp_questions where lesson_id is null and bank_grade is null and code = '2.2' and position = 10);
update wp_questions set type = 'odd_one_out', payload = '{"prompt":"Three of these go with \"is\". Which one does not?","words":["my big sister","Theo","Finn and Zara","the teacher"],"answer":2}'::jsonb, stretch = false, updated_at = now() where lesson_id is null and bank_grade is null and code = '2.2' and position = 10 and deleted_at is null
  and (type <> 'odd_one_out' or payload <> '{"prompt":"Three of these go with \"is\". Which one does not?","words":["my big sister","Theo","Finn and Zara","the teacher"],"answer":2}'::jsonb or stretch <> false);
insert into wp_questions (code, position, type, payload, stretch) select '2.2', 11, 'odd_one_out', '{"prompt":"Three of these go with \"is\". Which one does not?","words":["Pip","the sun","two cats","Dad"],"answer":2}'::jsonb, false
  where not exists (select 1 from wp_questions where lesson_id is null and bank_grade is null and code = '2.2' and position = 11);
update wp_questions set type = 'odd_one_out', payload = '{"prompt":"Three of these go with \"is\". Which one does not?","words":["Pip","the sun","two cats","Dad"],"answer":2}'::jsonb, stretch = false, updated_at = now() where lesson_id is null and bank_grade is null and code = '2.2' and position = 11 and deleted_at is null
  and (type <> 'odd_one_out' or payload <> '{"prompt":"Three of these go with \"is\". Which one does not?","words":["Pip","the sun","two cats","Dad"],"answer":2}'::jsonb or stretch <> false);
insert into wp_questions (code, position, type, payload, stretch) select '2.2', 12, 'pick_one', '{"prompt":"Which one is right?","choices":["The boy are happy.","The boy is happy.","The boy am happy."],"answer":1}'::jsonb, false
  where not exists (select 1 from wp_questions where lesson_id is null and bank_grade is null and code = '2.2' and position = 12);
update wp_questions set type = 'pick_one', payload = '{"prompt":"Which one is right?","choices":["The boy are happy.","The boy is happy.","The boy am happy."],"answer":1}'::jsonb, stretch = false, updated_at = now() where lesson_id is null and bank_grade is null and code = '2.2' and position = 12 and deleted_at is null
  and (type <> 'pick_one' or payload <> '{"prompt":"Which one is right?","choices":["The boy are happy.","The boy is happy.","The boy am happy."],"answer":1}'::jsonb or stretch <> false);
insert into wp_questions (code, position, type, payload, stretch) select '2.2', 13, 'pick_one', '{"prompt":"A robot wrote these. Which one is right?","choices":["He are my brother.","He is my brother.","He am my brother."],"answer":1}'::jsonb, false
  where not exists (select 1 from wp_questions where lesson_id is null and bank_grade is null and code = '2.2' and position = 13);
update wp_questions set type = 'pick_one', payload = '{"prompt":"A robot wrote these. Which one is right?","choices":["He are my brother.","He is my brother.","He am my brother."],"answer":1}'::jsonb, stretch = false, updated_at = now() where lesson_id is null and bank_grade is null and code = '2.2' and position = 13 and deleted_at is null
  and (type <> 'pick_one' or payload <> '{"prompt":"A robot wrote these. Which one is right?","choices":["He are my brother.","He is my brother.","He am my brother."],"answer":1}'::jsonb or stretch <> false);
insert into wp_questions (code, position, type, payload, stretch) select '2.2', 14, 'find_fix', '{"words":["Otto","are","in","my","class."],"wrongIndex":1,"fixes":["is","am","be"],"answer":0}'::jsonb, false
  where not exists (select 1 from wp_questions where lesson_id is null and bank_grade is null and code = '2.2' and position = 14);
update wp_questions set type = 'find_fix', payload = '{"words":["Otto","are","in","my","class."],"wrongIndex":1,"fixes":["is","am","be"],"answer":0}'::jsonb, stretch = false, updated_at = now() where lesson_id is null and bank_grade is null and code = '2.2' and position = 14 and deleted_at is null
  and (type <> 'find_fix' or payload <> '{"words":["Otto","are","in","my","class."],"wrongIndex":1,"fixes":["is","am","be"],"answer":0}'::jsonb or stretch <> false);
insert into wp_questions (code, position, type, payload, stretch) select '2.2', 15, 'build_it', '{"prompt":"Build the sentence.","tiles":["It","is","a","big","box."],"distractors":["are","am"]}'::jsonb, false
  where not exists (select 1 from wp_questions where lesson_id is null and bank_grade is null and code = '2.2' and position = 15);
update wp_questions set type = 'build_it', payload = '{"prompt":"Build the sentence.","tiles":["It","is","a","big","box."],"distractors":["are","am"]}'::jsonb, stretch = false, updated_at = now() where lesson_id is null and bank_grade is null and code = '2.2' and position = 15 and deleted_at is null
  and (type <> 'build_it' or payload <> '{"prompt":"Build the sentence.","tiles":["It","is","a","big","box."],"distractors":["are","am"]}'::jsonb or stretch <> false);
insert into wp_questions (code, position, type, payload, stretch) select '2.2', 16, 'pick_one', '{"prompt":"A robot wrote these. Which one is right?","choices":["One cat are on the bed.","One cat were on the bed.","One cat is on the bed."],"answer":2}'::jsonb, false
  where not exists (select 1 from wp_questions where lesson_id is null and bank_grade is null and code = '2.2' and position = 16);
update wp_questions set type = 'pick_one', payload = '{"prompt":"A robot wrote these. Which one is right?","choices":["One cat are on the bed.","One cat were on the bed.","One cat is on the bed."],"answer":2}'::jsonb, stretch = false, updated_at = now() where lesson_id is null and bank_grade is null and code = '2.2' and position = 16 and deleted_at is null
  and (type <> 'pick_one' or payload <> '{"prompt":"A robot wrote these. Which one is right?","choices":["One cat are on the bed.","One cat were on the bed.","One cat is on the bed."],"answer":2}'::jsonb or stretch <> false);
insert into wp_questions (code, position, type, payload, stretch) select '2.2', 17, 'fill_blank', '{"before":"My brother","after":"scared of the dark, but I am not.","choices":["is","are","am"],"answer":0}'::jsonb, true
  where not exists (select 1 from wp_questions where lesson_id is null and bank_grade is null and code = '2.2' and position = 17);
update wp_questions set type = 'fill_blank', payload = '{"before":"My brother","after":"scared of the dark, but I am not.","choices":["is","are","am"],"answer":0}'::jsonb, stretch = true, updated_at = now() where lesson_id is null and bank_grade is null and code = '2.2' and position = 17 and deleted_at is null
  and (type <> 'fill_blank' or payload <> '{"before":"My brother","after":"scared of the dark, but I am not.","choices":["is","are","am"],"answer":0}'::jsonb or stretch <> true);

commit;
