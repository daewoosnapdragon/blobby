// Usage: npx tsx scripts/ladder-bank-sql.ts content/ladder/banks/3.1.json [--update [--base <old.json | git:<ref>>]]
// Writes supabase/content/<today>-ladder-<code>.sql for the Supabase SQL editor. Without --update it only adds
// missing questions and updates changed ones; with --update it writes the two-part PART 1 / STOP / PART 2 script.
// The first full load uses the bundles from scripts/bundle-ladder-sql.ts; this is for a later change to one code.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { parseLadderBank } from '../src/lib/ladderBank';
import { ladderBankToSql } from '../src/lib/contentSql';
import { seoulDate } from '../src/lib/dates';

const USAGE = 'Usage: tsx scripts/ladder-bank-sql.ts <content/ladder/banks/CODE.json> [--update [--base <old.json | git:<ref>>]]';

function main() {
  const [file, ...rest] = process.argv.slice(2);
  if (!file || file.startsWith('--')) throw new Error(USAGE);
  let update = false;
  let base: string | undefined;
  for (let i = 0; i < rest.length; i++) {
    if (rest[i] === '--update') update = true;
    else if (rest[i] === '--base') { base = rest[++i]; if (!base) throw new Error(`--base needs a file or git:<ref>\n${USAGE}`); }
    else throw new Error(USAGE);
  }
  if (base && !update) throw new Error(`--base only applies with --update\n${USAGE}`);
  const b = parseLadderBank(JSON.parse(fs.readFileSync(file, 'utf8')));
  if (path.basename(file) !== `${b.code}.json`) throw new Error(`${file}: file name does not match code "${b.code}"`);
  let baseFile;
  if (update && base) {
    let text: string;
    if (base.startsWith('git:')) {
      const top = execFileSync('git', ['rev-parse', '--show-toplevel'], { encoding: 'utf8' }).trim();
      const rel = path.relative(top, path.resolve(file)).split(path.sep).join('/');
      try { text = execFileSync('git', ['show', `${base.slice(4)}:${rel}`], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }); }
      catch { throw new Error(`--base ${base}: ${rel} is not in that commit`); }
    } else text = fs.readFileSync(base, 'utf8');
    baseFile = parseLadderBank(JSON.parse(text));
  }
  const sql = ladderBankToSql(b, { update, base: baseFile });
  const out = path.join(__dirname, '..', 'supabase', 'content', `${seoulDate(new Date())}-ladder-${b.code}.sql`);
  fs.writeFileSync(out, update ? sql : ['-- Blobby ladder bank. Run in the Supabase SQL editor. Safe to run more than once.', 'begin;', '', sql, '', 'commit;', ''].join('\n'));
  console.log(`${out}: ${b.questions.length} questions`);
}

try { main(); } catch (e) { console.error(e instanceof Error ? e.message : String(e)); process.exit(1); }
