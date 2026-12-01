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
