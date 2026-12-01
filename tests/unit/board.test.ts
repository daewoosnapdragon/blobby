import { describe, it, expect } from 'vitest';
import { rankBoard, type BoardRow } from '@/lib/board';

const row = (id: string, stars: number): BoardRow => ({ id, displayName: id.toUpperCase(), blobColor: 'mint', stars });
// Given out of order on purpose: rankBoard sorts.
const rows = [row('e', 5), row('a', 30), row('g', 0), row('c', 20), row('b', 20), row('f', 5), row('d', 10)];

describe('rankBoard', () => {
  it('ranks by stars with shared places for ties (1, 2, 2, 4, 5, 5) and leaves 0-star kids out', () => {
    const { top } = rankBoard(rows, 'a');
    expect(top.map((r) => [r.id, r.place, r.stars])).toEqual([
      ['a', 1, 30], ['b', 2, 20], ['c', 2, 20], ['d', 4, 10], ['e', 5, 5], ['f', 5, 5],
    ]);
    expect(top.find((r) => r.id === 'g')).toBeUndefined();
    expect(top[0]).toMatchObject({ displayName: 'A', blobColor: 'mint' });
  });

  it('cuts after place n, keeping everyone tied at the last place', () => {
    expect(rankBoard(rows, 'a', 3).top.map((r) => r.id)).toEqual(['a', 'b', 'c']);
    expect(rankBoard(rows, 'a', 4).top.map((r) => r.id)).toEqual(['a', 'b', 'c', 'd']);
  });

  it('ties on stars list by name, so the order is stable', () => {
    const { top } = rankBoard([row('z', 3), row('m', 3), row('k', 3)], 'z');
    expect(top.map((r) => [r.id, r.place])).toEqual([['k', 1], ['m', 1], ['z', 1]]);
  });

  it('tells the viewer their own stars and whether they made the top', () => {
    expect(rankBoard(rows, 'b').you).toEqual({ stars: 20, inTop: true });
    const many = [...rows, row('h', 1), row('i', 1)];
    expect(rankBoard(many, 'h').you).toEqual({ stars: 1, inTop: false });
    expect(rankBoard(rows, 'g').you).toEqual({ stars: 0, inTop: false });
  });

  it('a viewer not in the rows gets 0 and is not in the top', () => {
    expect(rankBoard(rows, 'nobody').you).toEqual({ stars: 0, inTop: false });
  });

  it('nobody with stars means an empty top', () => {
    expect(rankBoard([row('a', 0), row('b', 0)], 'a')).toEqual({ top: [], you: { stars: 0, inTop: false } });
  });
});
