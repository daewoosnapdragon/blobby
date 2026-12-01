# Review tracks: old skills to ladder codes

The list of each kid's old review skills and their new ladder codes isn't in this folder: it can only be made from
the real student data. To make it, someone with the app's database address runs

```
DATABASE_URL=… npx tsx scripts/legacy-skills-sql.ts
```

which rewrites this file with the list (it only reads the data; it changes nothing).

You don't need the list to load the mapping. After you run `supabase/content/2026-12-ladder-track-mapping.sql`,
open a few students' **Review skills** pages: each skill now shows a ladder code (like "3.2 · …"); a skill still
showing an old name (like "plurals") wasn't moved, so ask Claude. Comma-splice
and fragments skills land on the closest codes, 8.5 and 8.4, so they wait until the class reaches Stage 8.
