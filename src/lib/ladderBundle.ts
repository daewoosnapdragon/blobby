// Groups ladder bank files into a few SQL "bundles" for the Supabase SQL editor: one file per stage band, each one
// transaction, split into parts when a band would be too big to paste. scripts/bundle-ladder-sql.ts writes them.
import type { LadderBankFile } from '@/lib/ladderBank';
import { ladderBankToSql } from '@/lib/contentSql';
import { targetOf } from '@/lib/ladder';

export interface LadderBundleBand { n: number; stages: number[]; label: string; title: string }

export const LADDER_BUNDLE_BANDS: readonly LadderBundleBand[] = [
  { n: 1, stages: [1, 2], label: 'stages-1-2', title: 'stages 1 and 2' },
  { n: 2, stages: [3], label: 'stage-3', title: 'stage 3' },
  { n: 3, stages: [4], label: 'stage-4', title: 'stage 4' },
  { n: 4, stages: [5], label: 'stage-5', title: 'stage 5' },
  { n: 5, stages: [6], label: 'stage-6', title: 'stage 6' },
  { n: 6, stages: [7, 8], label: 'stages-7-8', title: 'stages 7 and 8' },
];

/** The Supabase SQL editor gets slow or refuses past roughly 1 MB, so stay under it. */
export const LADDER_BUNDLE_MAX_BYTES = 1_000_000;

export interface LadderBundleCode { code: string; questions: number; stretch: number }
export interface LadderBundle { file: string; band: number; codes: LadderBundleCode[]; questions: number; sql: string }

interface Part { i: number; of: number }

function render(band: LadderBundleBand, banks: LadderBankFile[], part?: Part): string {
  const codes = banks.map(summary);
  const total = codes.reduce((s, c) => s + c.questions, 0);
  const width = Math.max(4, ...codes.map((c) => c.code.length));
  const header = [
    `-- Blobby ladder questions: bundle ${band.n}, ${band.title}${part ? ` (part ${part.i} of ${part.of})` : ''}.`,
    '-- Copy all of this to a new Supabase SQL editor query and press Run (choose "Run without RLS" if asked).',
    '-- Safe to run more than once: it adds questions that are missing and updates ones that changed.',
    '-- Questions you deleted in the app stay deleted. If anything goes wrong, nothing changes.',
    '-- Load migration 0005 first. The bundles can go in any order, before the new app is deployed.',
    '--',
    `-- ${'code'.padEnd(width)}  questions  stretch`,
    ...codes.map((c) => `-- ${c.code.padEnd(width)}  ${String(c.questions).padEnd(9)}  ${c.stretch}`),
    `-- ${total} questions in ${codes.length} ${codes.length === 1 ? 'code' : 'codes'}.`,
  ];
  return [...header, '', 'begin;', '', ...banks.flatMap((b) => [ladderBankToSql(b), '']), 'commit;', ''].join('\n');
}

function summary(b: LadderBankFile): LadderBundleCode {
  return { code: b.code, questions: b.questions.length, stretch: b.questions.filter((q) => q.stretch).length };
}

function bundle(band: LadderBundleBand, banks: LadderBankFile[], part?: Part): LadderBundle {
  const codes = banks.map(summary);
  return {
    file: `ladder-bundle-${band.n}-${band.label}${part ? `-part-${part.i}` : ''}.sql`,
    band: band.n,
    codes,
    questions: codes.reduce((s, c) => s + c.questions, 0),
    sql: render(band, banks, part),
  };
}

const size = (s: string) => Buffer.byteLength(s, 'utf8');

/**
 * One bundle per stage band that has banks (empty bands are skipped), codes in ladder order. A band whose file would
 * pass `maxBytes` is split into parts, filled in ladder order; a bank is never split across files.
 */
export function ladderBundles(banks: LadderBankFile[], opts: { maxBytes?: number } = {}): LadderBundle[] {
  const max = opts.maxBytes ?? LADDER_BUNDLE_MAX_BYTES;
  const seen = new Set<string>();
  for (const b of banks) {
    if (seen.has(b.code)) throw new Error(`ladder bank ${b.code} is given more than once`);
    seen.add(b.code);
  }
  const sorted = [...banks].sort((a, b) => targetOf(a.code).order - targetOf(b.code).order);
  for (const b of sorted) {
    const stage = targetOf(b.code).stage;
    if (!LADDER_BUNDLE_BANDS.some((band) => band.stages.includes(stage))) throw new Error(`ladder bank ${b.code}: stage ${stage} is in no bundle`);
  }
  const out: LadderBundle[] = [];
  for (const band of LADDER_BUNDLE_BANDS) {
    const mine = sorted.filter((b) => band.stages.includes(targetOf(b.code).stage));
    if (!mine.length) continue;
    if (size(render(band, mine)) <= max) { out.push(bundle(band, mine)); continue; }
    // Fill parts greedily, measuring with the longest part label the split could need.
    const worst: Part = { i: mine.length, of: mine.length };
    const parts: LadderBankFile[][] = [];
    let cur: LadderBankFile[] = [];
    for (const b of mine) {
      if (size(render(band, [b], worst)) > max) throw new Error(`ladder bank ${b.code} is too big for one file (over ${max} bytes)`);
      if (cur.length && size(render(band, [...cur, b], worst)) > max) { parts.push(cur); cur = []; }
      cur.push(b);
    }
    parts.push(cur);
    parts.forEach((p, i) => out.push(bundle(band, p, { i: i + 1, of: parts.length })));
  }
  return out;
}
