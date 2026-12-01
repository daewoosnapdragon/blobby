# Review tracks: old skills to ladder codes

The list of each kid's old review skills and their new ladder codes isn't in this folder: it can only be made from
the real student data. To make it, someone with the app's database address runs

```
DATABASE_URL=… npx tsx scripts/legacy-skills-sql.ts
```

which rewrites this file with the list (it only reads the data; it changes nothing).

You don't need the list to load the mapping. Please check the mapping below first. After you run
`supabase/content/2026-12-ladder-track-mapping.sql` (after the app is deployed), open a few students' **Review
skills** pages: each skill now shows a ladder code (like "3.2 · …"); a skill still showing an old name (like
"plurals") wasn't moved, so ask Claude.

## The mapping

Each old skill moves to this ladder code, by the kid's grade (from `src/lib/legacySkills.ts`).

| Old skill | Grade 1 | Grade 2 | Grade 3 | Grade 4 | Note |
| --- | --- | --- | --- | --- | --- |
| be | 2.2 | 2.2 | 2.2 | 2.2 |  |
| ing | 3.4 | 3.4 | 3.4 | 3.4 |  |
| sentence-ends | 1.3 | 1.3 | 1.3 | 1.3 |  |
| articles | 1.8 | 1.8 | 5.3 | 5.3 |  |
| plurals | 3.1 | 3.2 | 3.2 | 3.2 |  |
| past-tense | 4.2 | 4.2 | 4.2 | 4.2 |  |
| third-person-s | 5.2 | 5.2 | 5.2 | 5.2 |  |
| prepositions | 3.6 | 3.6 | 6.3 | 6.3 |  |
| capitals-names | 3.3 | 3.3 | 3.3 | 3.3 |  |
| there-is-are | 3.5 | 3.5 | 3.5 | 3.5 |  |
| was-were | 4.4 | 4.4 | 4.4 | 4.4 |  |
| irregular-past | 4.3 | 4.3 | 4.3 | 4.3 |  |
| did-didnt | 4.6 | 4.6 | 4.6 | 4.6 |  |
| irregular-plurals | 4.7 | 4.7 | 4.7 | 4.7 |  |
| comparatives | 5.5 | 5.5 | 5.5 | 5.5 |  |
| agreement | 7.7 | 7.7 | 7.7 | 7.7 |  |
| compound-comma | 5.8 | 5.8 | 5.8 | 5.8 |  |
| because-when | 6.4 | 6.4 | 6.4 | 6.4 |  |
| opening-clause-comma | 6.5 | 6.5 | 6.5 | 6.5 |  |
| apostrophes | 3.9 | 3.9 | 3.9 | 3.9 |  |
| dialogue | 6.6 | 6.6 | 6.6 | 6.6 |  |
| adverbs | 5.7 | 5.7 | 5.7 | 5.7 |  |
| place-words | 3.6 | 3.6 | 3.6 | 3.6 |  |
| comma-splice | 8.5 | 8.5 | 8.5 | 8.5 | Closest code: please check. Kept on the track, but not practiced until the class reaches Stage 8. |
| fragments | 8.4 | 8.4 | 8.4 | 8.4 | Closest code: please check. Kept on the track, but not practiced until the class reaches Stage 8. |

The codes:

- 1.3 · I can end a sentence with a period.
- 1.8 · I can use a or an before a noun.
- 2.2 · I can use he is / she is / it is.
- 3.1 · I can tell one from more than one (singular / plural).
- 3.2 · I can add -s and -es to make plurals.
- 3.3 · I can find common and proper nouns.
- 3.4 · I can use is / are + -ing for now.
- 3.5 · I can use there is / there are.
- 3.6 · I can use in, on, under, and next to.
- 3.9 · I can use 's to show who owns something.
- 4.2 · I can add -ed for the past.
- 4.3 · I can use common irregular past verbs (went, ate, saw).
- 4.4 · I can use was / were.
- 4.6 · I can ask and answer with did / didn't.
- 4.7 · I can use irregular plurals (children, mice, feet).
- 5.2 · I can add -s to verbs with he / she / it.
- 5.3 · I can use a, an, and the.
- 5.5 · I can compare with -er and -est.
- 5.7 · I can tell adjectives from -ly adverbs.
- 5.8 · I can write compound sentences with FANBOYS and a comma.
- 6.3 · I can use prepositional phrases to tell where and when.
- 6.4 · I can use because / when / if clauses.
- 6.5 · I can use before / after clauses with a comma.
- 6.6 · I can punctuate dialogue.
- 7.7 · I can make the verb agree across a phrase.
- 8.4 · I can find and fix fragments.
- 8.5 · I can find and fix run-ons.

A skill you removed stays removed. When two old skills land on one code, the kid keeps one row with the more
active state, so a skill you removed comes back only when two old skills land on one code and one is still active
(for example, place-words and prepositions both land on 3.6 in grades 1 and 2).
