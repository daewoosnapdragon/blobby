-- Blobby ladder bank. Run in the Supabase SQL editor. Safe to run more than once.
begin;

-- Ladder bank 6.3: 2 questions
insert into wp_questions (code, position, type, payload, stretch) select '6.3', 1, 'fill_blank', '{"before":"We waited","after":"the bus stop.","choices":["in","at","to"],"answer":1}'::jsonb, false
  where not exists (select 1 from wp_questions where lesson_id is null and bank_grade is null and code = '6.3' and position = 1);
update wp_questions set type = 'fill_blank', payload = '{"before":"We waited","after":"the bus stop.","choices":["in","at","to"],"answer":1}'::jsonb, stretch = false, updated_at = now() where lesson_id is null and bank_grade is null and code = '6.3' and position = 1 and deleted_at is null
  and (type <> 'fill_blank' or payload <> '{"before":"We waited","after":"the bus stop.","choices":["in","at","to"],"answer":1}'::jsonb or stretch <> false);
insert into wp_questions (code, position, type, payload, stretch) select '6.3', 2, 'sort_it', '{"prompt":"Which word goes with each one: on, in, or at?","groups":["on","in","at"],"items":[{"text":"Monday","group":0},{"text":"July","group":1},{"text":"7 o''clock","group":2},{"text":"my birthday","group":0},{"text":"the morning","group":1},{"text":"night","group":2}]}'::jsonb, false
  where not exists (select 1 from wp_questions where lesson_id is null and bank_grade is null and code = '6.3' and position = 2);
update wp_questions set type = 'sort_it', payload = '{"prompt":"Which word goes with each one: on, in, or at?","groups":["on","in","at"],"items":[{"text":"Monday","group":0},{"text":"July","group":1},{"text":"7 o''clock","group":2},{"text":"my birthday","group":0},{"text":"the morning","group":1},{"text":"night","group":2}]}'::jsonb, stretch = false, updated_at = now() where lesson_id is null and bank_grade is null and code = '6.3' and position = 2 and deleted_at is null
  and (type <> 'sort_it' or payload <> '{"prompt":"Which word goes with each one: on, in, or at?","groups":["on","in","at"],"items":[{"text":"Monday","group":0},{"text":"July","group":1},{"text":"7 o''clock","group":2},{"text":"my birthday","group":0},{"text":"the morning","group":1},{"text":"night","group":2}]}'::jsonb or stretch <> false);

commit;
