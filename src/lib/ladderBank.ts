// Ladder bank files: content/ladder/banks/<code>.json = { "code": "3.1", "questions": [ { "type": ..., "stretch": false, ...payload } ] }.
// Rows are wp_questions with code (no lesson, no bank_grade); position counts within the file from 1.
// Server and script use only (it checks public/pictures on disk).
import fs from 'node:fs';
import path from 'node:path';
import { z } from 'zod';
import { parseQuestion, type NonWatchQuestion } from './questions/schema';
import { isCode } from './ladder';
import { contentRuleProblems, missingPictures } from './content';

export interface LadderBankQuestion { position: number; stretch: boolean; question: NonWatchQuestion }
export interface LadderBankFile { code: string; questions: LadderBankQuestion[] }

const fileSchema = z.object({ code: z.string(), questions: z.array(z.unknown()) });

const picturesDir = path.join(process.cwd(), 'public', 'pictures');
const pictureOnDisk = (name: string) => fs.existsSync(path.join(picturesDir, `${name}.svg`));

export function parseLadderBank(raw: unknown, pictureExists: (name: string) => boolean = pictureOnDisk): LadderBankFile {
  const shape = fileSchema.safeParse(raw);
  if (!shape.success) throw new Error(`Invalid ladder bank file: ${shape.error.issues.map((i) => `${i.path.join('.') || '(root)'}: ${i.message}`).join('; ')}`);
  const { code } = shape.data;
  if (!isCode(code)) throw new Error(`Invalid ladder bank file: unknown ladder code ${JSON.stringify(code)}`);
  const questions: LadderBankQuestion[] = [];
  shape.data.questions.forEach((item, i) => {
    const where = `${code}, question ${i + 1}`;
    if (!item || typeof item !== 'object' || typeof (item as { type?: unknown }).type !== 'string') throw new Error(`${where}: missing "type"`);
    const { type, stretch = false, ...payload } = item as { type: string; stretch?: unknown };
    if (typeof stretch !== 'boolean') throw new Error(`${where}: stretch must be true or false`);
    if (type === 'watch_answer') throw new Error(`${where}: a video question can't be a ladder bank question`);
    let q: NonWatchQuestion;
    try { q = parseQuestion(type, payload) as NonWatchQuestion; } catch (e) { throw new Error(`${where}: ${e instanceof Error ? e.message : String(e)}`); }
    const missing = missingPictures([q], pictureExists);
    if (missing.length) throw new Error(`${where}: picture "${missing[0]}" has no public/pictures/${missing[0]}.svg`);
    questions.push({ position: i + 1, stretch, question: q });
  });
  const rules = contentRuleProblems(questions.map((x) => x.question), code);
  if (rules.length) throw new Error(rules.join('; '));
  return { code, questions };
}

// Warnings (printed by scripts/check-ladder-banks.ts, never fatal): patterns that are often, not always, a content bug.
const DETERMINERS = new Set(['a', 'an', 'the', 'my', 'his', 'her', 'their', 'our', 'its', 'this', 'that', 'some', 'your']);
const vowelStart = (word: string | undefined) => /^[aeiou]/i.test((word ?? '').replace(/^[^a-z]+/i, ''));

/** True when putting `det` before `next` (in place of `was`) breaks a/an agreement. */
function breaksArticle(det: string, was: string, next: string | undefined): boolean {
  if (det !== 'a' && det !== 'an') return false;
  // "a" / "an" can't go before a plural ("a benches"); guess plurals by a final -s (not -ss / -us: glass, bus).
  const bare = (next ?? '').toLowerCase().replace(/[^a-z]+$/, '');
  if (/s$/.test(bare) && !/(ss|us)$/.test(bare)) return true;
  // The original article tells us the next word's sound ("an hour"); otherwise guess from its first letter.
  const vowel = was === 'an' ? true : was === 'a' ? false : vowelStart(next);
  return (det === 'an') !== vowel;
}

/**
 * build_it: two different determiner tiles after the first tile can often trade places and still make a correct
 * sentence ("fixing the fence when a goat…" ↔ "fixing a fence when the goat…"), but the app accepts only one order.
 * A determiner distractor that can replace a different determiner tile makes a second correct build too.
 * fill_blank: the blank renders with a space on each side, so `after` starting with punctuation (or `before` ending
 * with opening punctuation) shows a stray space.
 */
export function ladderBankWarnings(bank: LadderBankFile): string[] {
  const out: string[] = [];
  for (const { position, question: q } of bank.questions) {
    const where = `${bank.code}, question ${position}`;
    if (q.type === 'build_it') {
      const dets = q.tiles.map((t, i) => ({ t, i })).filter(({ t, i }) => i > 0 && DETERMINERS.has(t));
      const pairs: string[] = [];
      for (let x = 0; x < dets.length; x++) {
        for (let y = x + 1; y < dets.length; y++) {
          const [d1, d2] = [dets[x], dets[y]];
          if (d1.t === d2.t) continue;
          if (breaksArticle(d2.t, d1.t, q.tiles[d1.i + 1]) || breaksArticle(d1.t, d2.t, q.tiles[d2.i + 1])) continue;
          pairs.push(`"${d1.t}"/"${d2.t}"`);
        }
      }
      if (pairs.length) out.push(`${where}: build_it determiners may trade places (${pairs.join(', ')}): ${q.tiles.join(' ')}`);
      // A determiner distractor can stand in for a different determiner tile ("My cat is my queen." with extra "my"):
      // a lowercase one anywhere after the first tile, a capitalized one for the first tile.
      for (const d of q.distractors ?? []) {
        const low = d.toLowerCase();
        if (!DETERMINERS.has(low)) continue;
        const slots = d === low ? dets : DETERMINERS.has(q.tiles[0].toLowerCase()) && d[0] !== low[0] ? [{ t: q.tiles[0], i: 0 }] : [];
        const hits = slots.filter(({ t, i }) => t.toLowerCase() !== low && !breaksArticle(low, t.toLowerCase(), q.tiles[i + 1])).map(({ t }) => `"${t}"`);
        if (hits.length) out.push(`${where}: build_it distractor "${d}" can replace ${hits.join(', ')}: ${q.tiles.join(' ')}`);
      }
    }
    if (q.type === 'fill_blank') {
      // A straight " is closing when its side has an odd number of them ("I won!" ___ Zara. is fine).
      const after = q.after.trim();
      const before = q.before.trim();
      const oddQuotes = (x: string) => (x.match(/"/g) ?? []).length % 2 === 1;
      if (/^[.,!?;:)\]'’”…]/.test(after) || (after.startsWith('"') && oddQuotes(after))) out.push(`${where}: fill_blank after starts with punctuation (stray space): ${JSON.stringify(q.after)}`);
      if (/[(\[“‘]$/.test(before) || (before.endsWith('"') && oddQuotes(before)) || /\s[.,!?;:]/.test(q.before)) out.push(`${where}: fill_blank before has a space-before-punctuation problem: ${JSON.stringify(q.before)}`);
    }
  }
  return out;
}
