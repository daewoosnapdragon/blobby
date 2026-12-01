import { LADDER_DATA, SPIRAL_DATA, STAGE_DATA } from '@/lib/ladder.data';

export interface LadderTarget {
  code: string;
  stage: number;
  stageName: string;
  strand: string;
  iCan: string;
  terms: string;
  wordPart: string;
  order: number;
}

export interface StageInfo {
  stage: number;
  nowExpected: string[];
  keepRecycling: string[];
}

export const LADDER: readonly LadderTarget[] = LADDER_DATA;

const BY_CODE = new Map(LADDER.map((t) => [t.code, t]));

export function isCode(x: unknown): x is string {
  return typeof x === 'string' && BY_CODE.has(x);
}

export function targetOf(code: string): LadderTarget {
  const t = BY_CODE.get(code);
  if (!t) throw new Error(`unknown ladder code "${code}"`);
  return t;
}

export function nextCode(code: string): string | null {
  return LADDER[targetOf(code).order + 1]?.code ?? null;
}

export function atOrBelow(code: string, ceiling: string): boolean {
  return targetOf(code).order <= targetOf(ceiling).order;
}

export function stageInfo(stage: number): StageInfo {
  const s = STAGE_DATA[stage];
  if (!s) throw new Error(`unknown ladder stage ${stage}`);
  return { stage, nowExpected: s.nowExpected, keepRecycling: s.keepRecycling };
}

export function spiralBackIn(code: string, week: 1 | 2 | 3 | 4): string | null {
  targetOf(code);
  return SPIRAL_DATA[code]?.[week - 1] ?? null;
}

export function kidLabel(code: string): string {
  return `${code} · ${targetOf(code).iCan}`;
}
