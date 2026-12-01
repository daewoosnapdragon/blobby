import { describe, expect, it } from 'vitest';
import { atOrBelow } from '@/lib/ladder';
import {
  NIGHT_WEIGHTS, NO_REPEAT_DAYS, arrangeNight, chooseNight, rankItems, slotCodes, type NightItem, type SlotCodes,
} from '@/lib/night';

const NOW = new Date('2026-12-01T10:00:00Z');
const item = (id: string, code: string, over: Partial<NightItem> = {}): NightItem => ({
  id, code, stretch: false, lastAnswer: null, lastSeen: null, ...over,
});
const many = (prefix: string, code: string, n: number) => Array.from({ length: n }, (_, i) => item(`${prefix}${i}`, code));
const SLOTS: SlotCodes = { current: ['3.1'], recent: ['2.1', '2.2'], spiral: ['1.8', '1.2'] };
const base = { slots: SLOTS, forYou: [] as string[], weights: NIGHT_WEIGHTS.normal, seed: 'kid:2026-12-01', now: NOW, classStage: 3 };

describe('weights', () => {
  it('match a normal and a break night', () => {
    expect(NIGHT_WEIGHTS.normal).toEqual({ current: 10, recent: 6, spiral: 4, forYou: 5 });
    expect(NIGHT_WEIGHTS.break).toEqual({ current: 5, recent: 8, spiral: 7, forYou: 5 });
    expect(NO_REPEAT_DAYS).toBe(21);
  });
});

describe('slotCodes', () => {
  it('uses nowExpected for recent when there is no history, and keepRecycling plus the spiral code for spiral', () => {
    expect(slotCodes({ current: '3.1', history: [], week: 1, onBreak: false })).toEqual({
      current: ['3.1'], recent: ['2.1', '2.2', '2.3', '2.6', '2.8'], spiral: ['1.8', '1.2', '1.3'],
    });
  });
  it('takes recent from history and never shows a code above the current one', () => {
    const s = slotCodes({ current: '3.3', history: ['3.2', '3.1'], week: 1, onBreak: false });
    expect(s.recent.slice(0, 2)).toEqual(['3.2', '3.1']);
    for (const c of [...s.current, ...s.recent, ...s.spiral]) expect(atOrBelow(c, '3.3')).toBe(true);
    expect([...s.recent, ...s.spiral]).not.toContain('3.3');
  });
  it('on a break, recent holds all of history plus nowExpected', () => {
    const history = ['3.2', '3.1', '2.8', '2.7', '2.5'];
    const s = slotCodes({ current: '3.3', history, week: 2, onBreak: true });
    expect(s.recent).toEqual(expect.arrayContaining([...history, '2.1', '2.2', '2.3', '2.6']));
    expect(s.recent.slice(0, history.length)).toEqual(history);
  });
  it('sends history beyond the first 3 to spiral on a normal week, and lists no code twice', () => {
    const s = slotCodes({ current: '3.3', history: ['3.2', '3.1', '2.8', '2.7', '2.5'], week: 1, onBreak: false });
    expect(s.recent).toEqual(['3.2', '3.1', '2.8']);
    expect(s.spiral).toEqual(expect.arrayContaining(['2.7', '2.5']));
    const all = [...s.current, ...s.recent, ...s.spiral];
    expect(new Set(all).size).toBe(all.length);
  });
});

describe('rankItems', () => {
  it('drops a question seen 3 days ago and answered right, picks it first when missed, and allows it after 30 days', () => {
    const fresh = item('q1', '3.1', { lastAnswer: 'right', lastSeen: '2026-11-28' });
    const other = item('q2', '3.1');
    expect(rankItems([fresh, other], 's', NOW, false).map((i) => i.id)).toEqual(['q2']);
    const missed = { ...fresh, lastAnswer: 'missed' as const };
    expect(rankItems([other, missed], 's', NOW, false)[0].id).toBe('q1');
    const old = { ...fresh, lastSeen: '2026-11-01' };
    expect(rankItems([old, other], 's', NOW, false).map((i) => i.id)).toEqual(['q2', 'q1']);
  });
  it('orders missed, then never seen, then seen long ago (oldest first)', () => {
    const items = [
      item('old2', '3.1', { lastAnswer: 'right', lastSeen: '2026-10-20' }),
      item('new', '3.1'),
      item('old1', '3.1', { lastAnswer: 'right', lastSeen: '2026-09-01' }),
      item('miss', '3.1', { lastAnswer: 'missed', lastSeen: '2026-11-30' }),
    ];
    expect(rankItems(items, 's', NOW, false).map((i) => i.id)).toEqual(['miss', 'new', 'old1', 'old2']);
  });
  it('puts stretch items first within a rank when asked', () => {
    const items = Array.from({ length: 6 }, (_, i) => item(`n${i}`, '2.1', { stretch: i === 5 }));
    expect(rankItems(items, 's', NOW, true)[0].id).toBe('n5');
  });
});

describe('chooseNight', () => {
  it('fills a normal night 10 / 6 / 4', () => {
    const items = [...many('c', '3.1', 25), ...many('r', '2.1', 5), ...many('R', '2.2', 5), ...many('s', '1.8', 5), ...many('S', '1.2', 5)];
    const n = chooseNight({ ...base, items });
    expect([n.current.length, n.recent.length, n.spiral.length, n.forYou.length]).toEqual([10, 6, 4, 0]);
    expect(n.current.every((id) => id.startsWith('c'))).toBe(true);
    expect(n.recent.every((id) => /^[rR]/.test(id))).toBe(true);
    expect(n.spiral.every((id) => /^[sS]/.test(id))).toBe(true);
  });
  it('rotates through a slot\'s codes', () => {
    const items = [...many('c', '3.1', 10), ...many('r', '2.1', 10), ...many('R', '2.2', 10)];
    const n = chooseNight({ ...base, items });
    expect(n.recent.filter((id) => id.startsWith('r'))).toHaveLength(3);
    expect(n.recent.filter((id) => id.startsWith('R'))).toHaveLength(3);
  });
  it('passes a shortfall down: no current items means recent and spiral hold 20 together', () => {
    const items = [...many('r', '2.1', 10), ...many('s', '1.8', 10)];
    const n = chooseNight({ ...base, items });
    expect(n.current).toEqual([]);
    expect(n.recent.length + n.spiral.length).toBe(20);
  });
  it('returns empty lists when there is nothing to pick', () => {
    expect(chooseNight({ ...base, items: [], forYou: ['2.1'] })).toEqual({ current: [], recent: [], spiral: [], forYou: [] });
  });
  it('picks forYou from its own codes and does not borrow', () => {
    const items = [...many('c', '3.1', 25), ...many('f', '2.8', 3)];
    const n = chooseNight({ ...base, items, forYou: ['2.8'] });
    expect(n.forYou).toHaveLength(3);
    expect(n.forYou.every((id) => id.startsWith('f'))).toBe(true);
  });
  it('never repeats an id across slots', () => {
    const slots: SlotCodes = { current: ['3.1'], recent: ['2.1'], spiral: ['1.8'] };
    const items = [...many('c', '3.1', 12), ...many('r', '2.1', 8), ...many('s', '1.8', 8)];
    const n = chooseNight({ ...base, slots, items, forYou: ['3.1', '2.1', '1.8'] });
    const all = [...n.current, ...n.recent, ...n.spiral, ...n.forYou];
    expect(new Set(all).size).toBe(all.length);
    expect(all).toHaveLength(25);
  });
  it('skips a question seen recently and answered right', () => {
    const items = [item('seen', '3.1', { lastAnswer: 'right', lastSeen: '2026-11-28' }), item('ok', '3.1')];
    expect(chooseNight({ ...base, items }).current).toEqual(['ok']);
  });
  it('is the same for the same seed', () => {
    const items = [...many('c', '3.1', 25), ...many('r', '2.1', 10), ...many('R', '2.2', 10), ...many('s', '1.8', 10)];
    expect(chooseNight({ ...base, items })).toEqual(chooseNight({ ...base, items }));
    const other = chooseNight({ ...base, items, seed: 'kid:2026-12-02' });
    expect(other.current).not.toEqual(chooseNight({ ...base, items }).current);
  });
});

describe('arrangeNight', () => {
  it('puts forYou items after every 4 class items', () => {
    const cls = Array.from({ length: 20 }, (_, i) => `c${i}`);
    const out = arrangeNight(cls, ['f0', 'f1', 'f2'], 'seed');
    expect(out).toHaveLength(23);
    expect([out[4], out[9], out[14]]).toEqual(['f0', 'f1', 'f2']);
    expect([...out].filter((x) => x.startsWith('c')).sort()).toEqual([...cls].sort());
  });
  it('shuffles class items by seed, the same way each time', () => {
    const cls = Array.from({ length: 20 }, (_, i) => `c${i}`);
    expect(arrangeNight(cls, [], 'a')).toEqual(arrangeNight(cls, [], 'a'));
    expect(arrangeNight(cls, [], 'a')).not.toEqual(cls);
  });
  it('puts leftover forYou items at the end', () => {
    const out = arrangeNight(['a', 'b', 'c', 'd', 'e', 'f'], ['x', 'y', 'z'], 's');
    expect(out[4]).toBe('x');
    expect(out.slice(-2)).toEqual(['y', 'z']);
  });
});
