-- Blobby ladder bank. Run in the Supabase SQL editor. Safe to run more than once.
begin;

-- Ladder bank 7.1: 1 questions
insert into wp_questions (code, position, type, payload, stretch) select '7.1', 1, 'find_fix', '{"words":["Theo","and","Milo","was","playing","soccer."],"wrongIndex":3,"fixes":["is","were","am"],"answer":1,"picture":"soccer-ball"}'::jsonb, false
  where not exists (select 1 from wp_questions where lesson_id is null and bank_grade is null and code = '7.1' and position = 1);
update wp_questions set type = 'find_fix', payload = '{"words":["Theo","and","Milo","was","playing","soccer."],"wrongIndex":3,"fixes":["is","were","am"],"answer":1,"picture":"soccer-ball"}'::jsonb, stretch = false, updated_at = now() where lesson_id is null and bank_grade is null and code = '7.1' and position = 1 and deleted_at is null
  and (type <> 'find_fix' or payload <> '{"words":["Theo","and","Milo","was","playing","soccer."],"wrongIndex":3,"fixes":["is","were","am"],"answer":1,"picture":"soccer-ball"}'::jsonb or stretch <> false);

commit;
