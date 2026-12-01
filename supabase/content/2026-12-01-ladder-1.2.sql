-- Blobby ladder bank. Run in the Supabase SQL editor. Safe to run more than once.
begin;

-- Ladder bank 1.2: 12 questions
insert into wp_questions (code, position, type, payload, stretch) select '1.2', 1, 'fill_blank', '{"before":"","after":"bag is blue.","choices":["my","My"],"answer":1,"picture":"backpack"}'::jsonb, false
  where not exists (select 1 from wp_questions where lesson_id is null and bank_grade is null and code = '1.2' and position = 1);
update wp_questions set type = 'fill_blank', payload = '{"before":"","after":"bag is blue.","choices":["my","My"],"answer":1,"picture":"backpack"}'::jsonb, stretch = false, updated_at = now() where lesson_id is null and bank_grade is null and code = '1.2' and position = 1 and deleted_at is null
  and (type <> 'fill_blank' or payload <> '{"before":"","after":"bag is blue.","choices":["my","My"],"answer":1,"picture":"backpack"}'::jsonb or stretch <> false);
insert into wp_questions (code, position, type, payload, stretch) select '1.2', 2, 'find_fix', '{"words":["I","see","a","frog.","it","is","green."],"wrongIndex":4,"fixes":["It","It.","it,"],"answer":0,"picture":"frog"}'::jsonb, false
  where not exists (select 1 from wp_questions where lesson_id is null and bank_grade is null and code = '1.2' and position = 2);
update wp_questions set type = 'find_fix', payload = '{"words":["I","see","a","frog.","it","is","green."],"wrongIndex":4,"fixes":["It","It.","it,"],"answer":0,"picture":"frog"}'::jsonb, stretch = false, updated_at = now() where lesson_id is null and bank_grade is null and code = '1.2' and position = 2 and deleted_at is null
  and (type <> 'find_fix' or payload <> '{"words":["I","see","a","frog.","it","is","green."],"wrongIndex":4,"fixes":["It","It.","it,"],"answer":0,"picture":"frog"}'::jsonb or stretch <> false);
insert into wp_questions (code, position, type, payload, stretch) select '1.2', 3, 'build_it', '{"prompt":"Make a sentence from the tiles.","tiles":["The","cake","is","in","my","hat."],"distractors":["the"],"picture":"birthday-cake"}'::jsonb, false
  where not exists (select 1 from wp_questions where lesson_id is null and bank_grade is null and code = '1.2' and position = 3);
update wp_questions set type = 'build_it', payload = '{"prompt":"Make a sentence from the tiles.","tiles":["The","cake","is","in","my","hat."],"distractors":["the"],"picture":"birthday-cake"}'::jsonb, stretch = false, updated_at = now() where lesson_id is null and bank_grade is null and code = '1.2' and position = 3 and deleted_at is null
  and (type <> 'build_it' or payload <> '{"prompt":"Make a sentence from the tiles.","tiles":["The","cake","is","in","my","hat."],"distractors":["the"],"picture":"birthday-cake"}'::jsonb or stretch <> false);
insert into wp_questions (code, position, type, payload, stretch) select '1.2', 4, 'fill_blank', '{"before":"","after":"frog can jump.","choices":["the","The"],"answer":1}'::jsonb, false
  where not exists (select 1 from wp_questions where lesson_id is null and bank_grade is null and code = '1.2' and position = 4);
update wp_questions set type = 'fill_blank', payload = '{"before":"","after":"frog can jump.","choices":["the","The"],"answer":1}'::jsonb, stretch = false, updated_at = now() where lesson_id is null and bank_grade is null and code = '1.2' and position = 4 and deleted_at is null
  and (type <> 'fill_blank' or payload <> '{"before":"","after":"frog can jump.","choices":["the","The"],"answer":1}'::jsonb or stretch <> false);
insert into wp_questions (code, position, type, payload, stretch) select '1.2', 5, 'fill_blank', '{"before":"I like to swim.","after":"is fun.","choices":["it","It","it."],"answer":1}'::jsonb, false
  where not exists (select 1 from wp_questions where lesson_id is null and bank_grade is null and code = '1.2' and position = 5);
update wp_questions set type = 'fill_blank', payload = '{"before":"I like to swim.","after":"is fun.","choices":["it","It","it."],"answer":1}'::jsonb, stretch = false, updated_at = now() where lesson_id is null and bank_grade is null and code = '1.2' and position = 5 and deleted_at is null
  and (type <> 'fill_blank' or payload <> '{"before":"I like to swim.","after":"is fun.","choices":["it","It","it."],"answer":1}'::jsonb or stretch <> false);
insert into wp_questions (code, position, type, payload, stretch) select '1.2', 6, 'find_fix', '{"words":["Theo","has","a","hat.","his","hat","is","blue."],"wrongIndex":4,"fixes":["His","His.","his,"],"answer":0}'::jsonb, false
  where not exists (select 1 from wp_questions where lesson_id is null and bank_grade is null and code = '1.2' and position = 6);
update wp_questions set type = 'find_fix', payload = '{"words":["Theo","has","a","hat.","his","hat","is","blue."],"wrongIndex":4,"fixes":["His","His.","his,"],"answer":0}'::jsonb, stretch = false, updated_at = now() where lesson_id is null and bank_grade is null and code = '1.2' and position = 6 and deleted_at is null
  and (type <> 'find_fix' or payload <> '{"words":["Theo","has","a","hat.","his","hat","is","blue."],"wrongIndex":4,"fixes":["His","His.","his,"],"answer":0}'::jsonb or stretch <> false);
insert into wp_questions (code, position, type, payload, stretch) select '1.2', 7, 'tap_all', '{"prompt":"Tap every word that needs a capital letter.","words":["we","see","the","moon.","it","is","so","big."],"answers":[0,4]}'::jsonb, false
  where not exists (select 1 from wp_questions where lesson_id is null and bank_grade is null and code = '1.2' and position = 7);
update wp_questions set type = 'tap_all', payload = '{"prompt":"Tap every word that needs a capital letter.","words":["we","see","the","moon.","it","is","so","big."],"answers":[0,4]}'::jsonb, stretch = false, updated_at = now() where lesson_id is null and bank_grade is null and code = '1.2' and position = 7 and deleted_at is null
  and (type <> 'tap_all' or payload <> '{"prompt":"Tap every word that needs a capital letter.","words":["we","see","the","moon.","it","is","so","big."],"answers":[0,4]}'::jsonb or stretch <> false);
insert into wp_questions (code, position, type, payload, stretch) select '1.2', 8, 'fill_blank', '{"before":"I like dogs.","after":"are cute.","choices":["They","they"],"answer":0}'::jsonb, false
  where not exists (select 1 from wp_questions where lesson_id is null and bank_grade is null and code = '1.2' and position = 8);
update wp_questions set type = 'fill_blank', payload = '{"before":"I like dogs.","after":"are cute.","choices":["They","they"],"answer":0}'::jsonb, stretch = false, updated_at = now() where lesson_id is null and bank_grade is null and code = '1.2' and position = 8 and deleted_at is null
  and (type <> 'fill_blank' or payload <> '{"before":"I like dogs.","after":"are cute.","choices":["They","they"],"answer":0}'::jsonb or stretch <> false);
insert into wp_questions (code, position, type, payload, stretch) select '1.2', 9, 'fill_blank', '{"before":"The ghost was lonely.","after":"wanted a friend.","choices":["It","it","and it"],"answer":0}'::jsonb, true
  where not exists (select 1 from wp_questions where lesson_id is null and bank_grade is null and code = '1.2' and position = 9);
update wp_questions set type = 'fill_blank', payload = '{"before":"The ghost was lonely.","after":"wanted a friend.","choices":["It","it","and it"],"answer":0}'::jsonb, stretch = true, updated_at = now() where lesson_id is null and bank_grade is null and code = '1.2' and position = 9 and deleted_at is null
  and (type <> 'fill_blank' or payload <> '{"before":"The ghost was lonely.","after":"wanted a friend.","choices":["It","it","and it"],"answer":0}'::jsonb or stretch <> true);
insert into wp_questions (code, position, type, payload, stretch) select '1.2', 10, 'find_fix', '{"words":["We","went","to","the","library.","we","found","a","book","about","ghosts."],"wrongIndex":5,"fixes":["We","we,","Us"],"answer":0}'::jsonb, true
  where not exists (select 1 from wp_questions where lesson_id is null and bank_grade is null and code = '1.2' and position = 10);
update wp_questions set type = 'find_fix', payload = '{"words":["We","went","to","the","library.","we","found","a","book","about","ghosts."],"wrongIndex":5,"fixes":["We","we,","Us"],"answer":0}'::jsonb, stretch = true, updated_at = now() where lesson_id is null and bank_grade is null and code = '1.2' and position = 10 and deleted_at is null
  and (type <> 'find_fix' or payload <> '{"words":["We","went","to","the","library.","we","found","a","book","about","ghosts."],"wrongIndex":5,"fixes":["We","we,","Us"],"answer":0}'::jsonb or stretch <> true);
insert into wp_questions (code, position, type, payload, stretch) select '1.2', 11, 'fill_blank', '{"before":"Zara looked out the window.","after":"was snowing!","choices":["it","It","and it"],"answer":1}'::jsonb, true
  where not exists (select 1 from wp_questions where lesson_id is null and bank_grade is null and code = '1.2' and position = 11);
update wp_questions set type = 'fill_blank', payload = '{"before":"Zara looked out the window.","after":"was snowing!","choices":["it","It","and it"],"answer":1}'::jsonb, stretch = true, updated_at = now() where lesson_id is null and bank_grade is null and code = '1.2' and position = 11 and deleted_at is null
  and (type <> 'fill_blank' or payload <> '{"before":"Zara looked out the window.","after":"was snowing!","choices":["it","It","and it"],"answer":1}'::jsonb or stretch <> true);
insert into wp_questions (code, position, type, payload, stretch) select '1.2', 12, 'find_fix', '{"words":["The","rain","stopped.","the","sun","came","out."],"wrongIndex":3,"fixes":["Then","They","The"],"answer":2}'::jsonb, true
  where not exists (select 1 from wp_questions where lesson_id is null and bank_grade is null and code = '1.2' and position = 12);
update wp_questions set type = 'find_fix', payload = '{"words":["The","rain","stopped.","the","sun","came","out."],"wrongIndex":3,"fixes":["Then","They","The"],"answer":2}'::jsonb, stretch = true, updated_at = now() where lesson_id is null and bank_grade is null and code = '1.2' and position = 12 and deleted_at is null
  and (type <> 'find_fix' or payload <> '{"words":["The","rain","stopped.","the","sun","came","out."],"wrongIndex":3,"fixes":["Then","They","The"],"answer":2}'::jsonb or stretch <> true);

commit;
