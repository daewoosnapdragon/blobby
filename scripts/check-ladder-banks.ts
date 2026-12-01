// Usage: npx tsx scripts/check-ladder-banks.ts [content/ladder/banks/<code>.json ...]
// Validates ladder bank files (default: every file in content/ladder/banks) and prints `code  total  stretch`.
// A file's name must be <code>.json. Writes nothing; exits 1 on any error.
// Also prints `WARN ...` lines (ladderBankWarnings: swappable build_it determiners, fill_blank stray spaces before a blank); warnings never fail.
import fs from 'node:fs';
import path from 'node:path';
import { parseLadderBank, ladderBankWarnings } from '../src/lib/ladderBank';

const dir = path.join(__dirname, '..', 'content', 'ladder', 'banks');
const args = process.argv.slice(2);
const files = args.length ? args : fs.existsSync(dir) ? fs.readdirSync(dir).filter((f) => f.endsWith('.json')).sort().map((f) => path.join(dir, f)) : [];

let failed = false;
for (const file of files) {
  try {
    const b = parseLadderBank(JSON.parse(fs.readFileSync(file, 'utf8')));
    if (path.basename(file) !== `${b.code}.json`) throw new Error(`${file}: file name does not match code "${b.code}" (expected ${b.code}.json)`);
    console.log(`${b.code}  ${b.questions.length}  ${b.questions.filter((x) => x.stretch).length}`);
    for (const w of ladderBankWarnings(b)) console.log(`WARN ${w}`);
  } catch (e) {
    failed = true;
    console.log(`FAIL ${file}: ${e instanceof Error ? e.message : String(e)}`);
  }
}
process.exit(failed ? 1 : 0);
