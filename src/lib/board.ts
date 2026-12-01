// The class leaderboard for a week (design §10). Pure: the caller picks the rows (never the practice student).

export interface BoardRow { id: string; displayName: string; blobColor: string | null; stars: number }

export interface Board {
  /** the top n places, ties sharing a place (1, 2, 2, 4); kids with 0 stars are never on it */
  top: (BoardRow & { place: number })[];
  /** the viewer's own stars; a kid outside the top sees only this number, never a rank */
  you: { stars: number; inTop: boolean };
}

/**
 * Competition ranking by stars, most first. Everyone tied at place n stays on the board, so it can hold more than
 * n kids. Ties list by name, so the order doesn't shuffle between loads.
 */
export function rankBoard(rows: BoardRow[], viewerId: string, n = 5): Board {
  const sorted = rows
    .filter((r) => r.stars > 0)
    .sort((a, b) => b.stars - a.stars || a.displayName.localeCompare(b.displayName) || a.id.localeCompare(b.id));
  const top: Board['top'] = [];
  for (const [i, r] of sorted.entries()) {
    const place = i > 0 && r.stars === sorted[i - 1].stars ? top[i - 1].place : i + 1;
    if (place > n) break; // places only grow, so nobody after this makes it either
    top.push({ ...r, place });
  }
  const me = rows.find((r) => r.id === viewerId);
  return { top, you: { stars: me?.stars ?? 0, inTop: top.some((r) => r.id === viewerId) } };
}
