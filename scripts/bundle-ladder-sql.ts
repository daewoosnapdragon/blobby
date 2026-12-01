// Usage: npx tsx scripts/bundle-ladder-sql.ts
// Regenerates the ladder bank bundles from content/ladder/banks/*.json: supabase/content/ladder-bundle-<n>-<label>.sql,
// one per stage band (src/lib/ladderBundle.ts), each one transaction that is safe to run more than once, split into
// parts if a band would pass ~1 MB. Old ladder-bundle-*.sql files are removed first, so the folder always matches
// the banks. For a later change to one code, scripts/ladder-bank-sql.ts still writes a single-code file.
import fs from 'node:fs';
import path from 'node:path';
import { parseLadderBank } from '../src/lib/ladderBank';
import { ladderBundles } from '../src/lib/ladderBundle';

const root = path.resolve(__dirname, '..');
const BANKS = path.join(root, 'content', 'ladder', 'banks');
const OUT = path.join(root, 'supabase', 'content');

function main() {
  const banks = fs.readdirSync(BANKS).filter((f) => f.endsWith('.json')).sort().map((f) => {
    const b = parseLadderBank(JSON.parse(fs.readFileSync(path.join(BANKS, f), 'utf8')));
    if (f !== `${b.code}.json`) throw new Error(`${f}: file name does not match code "${b.code}"`);
    return b;
  });
  const bundles = ladderBundles(banks);
  for (const f of fs.readdirSync(OUT)) if (/^ladder-bundle-.*\.sql$/.test(f)) fs.rmSync(path.join(OUT, f));
  let total = 0;
  for (const b of bundles) {
    fs.writeFileSync(path.join(OUT, b.file), b.sql);
    total += b.questions;
    const kb = Math.round(Buffer.byteLength(b.sql) / 1024);
    console.log(`supabase/content/${b.file}: ${b.codes.length} codes, ${b.questions} questions, ${kb} KB (${b.codes.map((c) => c.code).join(' ')})`);
  }
  console.log(`${bundles.length} bundles, ${banks.length} codes, ${total} questions`);
}

try { main(); } catch (e) { console.error(e instanceof Error ? e.message : String(e)); process.exit(1); }
