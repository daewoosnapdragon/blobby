// Night composition rules (pure). A homework night mixes the class's current target, recent targets, spiral
// codes and a kid's own "for you" skills. The data layer loads codes and the kid's answers, calls these, and
// saves the result. No clock reads here: "now" always comes in as a parameter.
import { seoulDate } from './dates';
import { atOrBelow, isCode, spiralBackIn, stageInfo, targetOf } from './ladder';

export type Weights = { current: number; recent: number; spiral: number; forYou: number };

export const NIGHT_WEIGHTS: { normal: Weights; break: Weights } = {
  normal: { current: 10, recent: 6, spiral: 4, forYou: 5 },
  break: { current: 5, recent: 8, spiral: 7, forYou: 5 },
};

/** A question answered right isn't shown again for this many days (missed questions excepted). */
export const NO_REPEAT_DAYS = 21;

export interface SlotCodes { current: string[]; recent: string[]; spiral: string[] }

export interface NightItem {
  id: string;
  code: string;
  stretch: boolean;
  lastAnswer: 'missed' | 'right' | null;
  lastSeen: string | null;
}

/** FNV-1a, for choices that are stable for a seed. */
export function seededHash(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
  return h;
}

/**
 * The codes each class slot draws from.
 * current: the class target. recent: the first 3 of history (most recent first), or the stage's nowExpected when
 * there's no history; on a break, all of history plus nowExpected. spiral: keepRecycling, this week's spiral
 * back-in code, then history beyond the first 3. Only codes at or below current, never current itself, and no
 * code in two lists (recent wins).
 */
export function slotCodes(i: { current: string; history: string[]; week: 1 | 2 | 3 | 4; onBreak: boolean }): SlotCodes {
  const { nowExpected, keepRecycling } = stageInfo(targetOf(i.current).stage);
  const recentRaw = i.onBreak
    ? [...i.history, ...nowExpected]
    : i.history.length > 0 ? i.history.slice(0, 3) : nowExpected;
  const back = spiralBackIn(i.current, i.week);
  const spiralRaw = [...keepRecycling, ...(back ? [back] : []), ...i.history.slice(3)];
  const taken = new Set([i.current]);
  const keep = (codes: string[]) => codes.filter((c) => {
    if (taken.has(c) || !isCode(c) || !atOrBelow(c, i.current)) return false;
    taken.add(c);
    return true;
  });
  const recent = keep(recentRaw);
  const spiral = keep(spiralRaw);
  return { current: [i.current], recent, spiral };
}

const DAY_MS = 86_400_000;

/** Whole Seoul calendar days from lastSeen to now; null when lastSeen can't be read. */
function daysSince(lastSeen: string, now: Date): number | null {
  const seen = new Date(lastSeen);
  if (isNaN(+seen)) return null;
  return (Date.parse(seoulDate(now)) - Date.parse(seoulDate(seen))) / DAY_MS;
}

/**
 * Items in the order to pick them: missed, then never seen, then seen NO_REPEAT_DAYS+ ago (oldest first).
 * Items seen within the window and not missed are dropped. Within a rank, stretch items come first when
 * preferStretch, then a seeded hash.
 */
export function rankItems(items: NightItem[], seed: string, now: Date, preferStretch: boolean): NightItem[] {
  const rank = (it: NightItem) => (it.lastAnswer === 'missed' ? 0 : it.lastSeen === null ? 1 : 2);
  const seenAt = (it: NightItem) => {
    const t = it.lastSeen === null ? NaN : Date.parse(it.lastSeen);
    return isNaN(t) ? -Infinity : t;
  };
  return items
    .filter((it) => {
      if (rank(it) !== 2) return true;
      const d = daysSince(it.lastSeen!, now);
      return d === null || d >= NO_REPEAT_DAYS;
    })
    .sort((a, b) =>
      rank(a) - rank(b)
      || (preferStretch ? Number(b.stretch) - Number(a.stretch) : 0)
      || (rank(a) === 2 ? seenAt(a) - seenAt(b) : 0)
      || seededHash(seed + a.id) - seededHash(seed + b.id));
}

/** Up to n ids from codes, taking turns across codes from a seed-chosen start. Adds what it takes to used. */
function pick(codes: string[], byCode: Map<string, NightItem[]>, n: number, salt: string, i: {
  seed: string; now: Date; classStage: number;
}, used: Set<string>): string[] {
  const live = [...new Set(codes)].filter((c) => (byCode.get(c)?.length ?? 0) > 0);
  if (live.length === 0 || n <= 0) return [];
  const start = seededHash(`${i.seed}:${salt}`) % live.length;
  const order = [...live.slice(start), ...live.slice(0, start)];
  const queues = order.map((c) => {
    const preferStretch = isCode(c) && targetOf(c).stage < i.classStage;
    return rankItems(byCode.get(c)!.filter((it) => !used.has(it.id)), i.seed, i.now, preferStretch);
  });
  const out: string[] = [];
  for (let k = 0; out.length < n; k++) {
    // Each item has one code, so queues never share an id once used ones are filtered out above.
    const open = queues.filter((q) => q.length > 0);
    if (open.length === 0) break;
    const next = open[k % open.length].shift()!;
    used.add(next.id);
    out.push(next.id);
  }
  return out;
}

/**
 * The item ids for one night. Each slot rotates through its codes taking ranked items; a slot's shortfall goes
 * to the next slot down (current → recent → spiral). forYou draws from its own codes and doesn't borrow.
 * No id appears twice.
 */
export function chooseNight(i: {
  slots: SlotCodes; forYou: string[]; items: NightItem[]; weights: Weights; seed: string; now: Date; classStage: number;
}): { current: string[]; recent: string[]; spiral: string[]; forYou: string[] } {
  const byCode = new Map<string, NightItem[]>();
  const ids = new Set<string>();
  for (const it of i.items) {
    if (ids.has(it.id)) continue; // a repeated row never becomes a repeated question
    ids.add(it.id);
    const list = byCode.get(it.code);
    if (list) list.push(it); else byCode.set(it.code, [it]);
  }
  const used = new Set<string>();
  let carry = 0;
  const slot = (name: 'current' | 'recent' | 'spiral') => {
    const want = i.weights[name] + carry;
    const got = pick(i.slots[name], byCode, want, name, i, used);
    carry = want - got.length;
    return got;
  };
  const current = slot('current');
  const recent = slot('recent');
  const spiral = slot('spiral');
  const forYou = pick(i.forYou, byCode, i.weights.forYou, 'forYou', i, used);
  return { current, recent, spiral, forYou };
}

/** A seeded PRNG (mulberry32) for shuffles that are stable for a seed. */
function rng(seed: string): () => number {
  let a = seededHash(seed);
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const FOR_YOU_EVERY = 4;
const FOR_YOU_SLOTS = 5;

/** Class items shuffled by seed, with forYou items after class items 4, 8, 12, 16 and 20; leftovers at the end. */
export function arrangeNight<T>(cls: T[], forYou: T[], seed: string): T[] {
  const shuffled = [...cls];
  const rand = rng(seed);
  for (let k = shuffled.length - 1; k > 0; k--) {
    const j = Math.floor(rand() * (k + 1));
    [shuffled[k], shuffled[j]] = [shuffled[j], shuffled[k]];
  }
  const out: T[] = [];
  let f = 0;
  shuffled.forEach((c, k) => {
    out.push(c);
    const placed = k + 1;
    if (placed % FOR_YOU_EVERY === 0 && placed <= FOR_YOU_EVERY * FOR_YOU_SLOTS && f < forYou.length) out.push(forYou[f++]);
  });
  return [...out, ...forYou.slice(f)];
}
