-- Blobby ladder bank. Run in the Supabase SQL editor. Safe to run more than once.
begin;

-- Ladder bank 3.8: 4 questions
insert into wp_questions (code, position, type, payload, stretch) select '3.8', 1, 'find_fix', '{"words":["She","don''t","come","to","the","park."],"wrongIndex":1,"fixes":["doesn''t","not","do"],"answer":0}'::jsonb, false
  where not exists (select 1 from wp_questions where lesson_id is null and bank_grade is null and code = '3.8' and position = 1);
update wp_questions set type = 'find_fix', payload = '{"words":["She","don''t","come","to","the","park."],"wrongIndex":1,"fixes":["doesn''t","not","do"],"answer":0}'::jsonb, stretch = false, updated_at = now() where lesson_id is null and bank_grade is null and code = '3.8' and position = 1 and deleted_at is null
  and (type <> 'find_fix' or payload <> '{"words":["She","don''t","come","to","the","park."],"wrongIndex":1,"fixes":["doesn''t","not","do"],"answer":0}'::jsonb or stretch <> false);
insert into wp_questions (code, position, type, payload, stretch) select '3.8', 2, 'pick_one', '{"prompt":"Pick the sentence that sounds right.","choices":["One boy don''t know the answer, but the other kids do.","One boy doesn''t know the answer, but the other kids does.","One boy doesn''t know the answer, but the other kids do."],"answer":2}'::jsonb, true
  where not exists (select 1 from wp_questions where lesson_id is null and bank_grade is null and code = '3.8' and position = 2);
update wp_questions set type = 'pick_one', payload = '{"prompt":"Pick the sentence that sounds right.","choices":["One boy don''t know the answer, but the other kids do.","One boy doesn''t know the answer, but the other kids does.","One boy doesn''t know the answer, but the other kids do."],"answer":2}'::jsonb, stretch = true, updated_at = now() where lesson_id is null and bank_grade is null and code = '3.8' and position = 2 and deleted_at is null
  and (type <> 'pick_one' or payload <> '{"prompt":"Pick the sentence that sounds right.","choices":["One boy don''t know the answer, but the other kids do.","One boy doesn''t know the answer, but the other kids does.","One boy doesn''t know the answer, but the other kids do."],"answer":2}'::jsonb or stretch <> true);
insert into wp_questions (code, position, type, payload, stretch) select '3.8', 3, 'find_fix', '{"words":["My","little","brother","don''t","like","ghost","stories,","but","I","do."],"wrongIndex":3,"fixes":["doesn''t","isn''t","aren''t"],"answer":0}'::jsonb, false
  where not exists (select 1 from wp_questions where lesson_id is null and bank_grade is null and code = '3.8' and position = 3);
update wp_questions set type = 'find_fix', payload = '{"words":["My","little","brother","don''t","like","ghost","stories,","but","I","do."],"wrongIndex":3,"fixes":["doesn''t","isn''t","aren''t"],"answer":0}'::jsonb, stretch = false, updated_at = now() where lesson_id is null and bank_grade is null and code = '3.8' and position = 3 and deleted_at is null
  and (type <> 'find_fix' or payload <> '{"words":["My","little","brother","don''t","like","ghost","stories,","but","I","do."],"wrongIndex":3,"fixes":["doesn''t","isn''t","aren''t"],"answer":0}'::jsonb or stretch <> false);
insert into wp_questions (code, position, type, payload, stretch) select '3.8', 4, 'pick_one', '{"prompt":"Tap the sentence with no mistakes.","choices":["Milo doesn''t likes carrots.","Milo don''t like carrots.","Milo not likes carrots.","Milo doesn''t like carrots."],"answer":3}'::jsonb, false
  where not exists (select 1 from wp_questions where lesson_id is null and bank_grade is null and code = '3.8' and position = 4);
update wp_questions set type = 'pick_one', payload = '{"prompt":"Tap the sentence with no mistakes.","choices":["Milo doesn''t likes carrots.","Milo don''t like carrots.","Milo not likes carrots.","Milo doesn''t like carrots."],"answer":3}'::jsonb, stretch = false, updated_at = now() where lesson_id is null and bank_grade is null and code = '3.8' and position = 4 and deleted_at is null
  and (type <> 'pick_one' or payload <> '{"prompt":"Tap the sentence with no mistakes.","choices":["Milo doesn''t likes carrots.","Milo don''t like carrots.","Milo not likes carrots.","Milo doesn''t like carrots."],"answer":3}'::jsonb or stretch <> false);

commit;
