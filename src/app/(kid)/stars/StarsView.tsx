import Link from 'next/link';
import type { Board } from '@/lib/board';
import { toBlobColor } from '@/lib/blobColors';
import { MiniBlob } from '@/components/blob/MiniBlob';
import { ArrowIcon, StarIcon } from '@/components/ui/icons';
import styles from './stars.module.css';

/** "512 stars earned so far" */
export function earnedLine(total: number): string {
  return `${total} ${total === 1 ? 'star' : 'stars'} earned so far`;
}

/**
 * My stars: this week's class board (top 5 places, ties shared), the kid's own week number, and their total.
 * A kid outside the top sees only their own number, never a place (design §10).
 */
export function StarsView({ board, total, viewerId }: { board: Board; total: number; viewerId: string }) {
  return (
    <main className={styles.screen}>
      <header className={styles.top}>
        <Link href="/" className={styles.back} aria-label="Back home"><span className={styles.flip}><ArrowIcon size={22} /></span></Link>
        <h1 className={styles.title}>My stars</h1>
      </header>

      <section className={styles.card} aria-labelledby="board-title">
        <h2 id="board-title" className={styles.h2}>This week</h2>
        <p className={styles.sub}>Top 5 in your class. A new week starts every Monday.</p>
        {board.top.length === 0 ? (
          <p className={styles.empty}>No stars yet this week.</p>
        ) : (
          <ol className={styles.board}>
            {board.top.map((r) => (
              <li key={r.id} className={r.id === viewerId ? `${styles.row} ${styles.mine}` : styles.row} data-testid="board-row">
                <span className={styles.place}><span className="sr-only">Place </span>{r.place}</span>
                <span className={styles.blob}><MiniBlob color={toBlobColor(r.blobColor)} size={36} /></span>
                <span className={styles.name}>{r.displayName}</span>
                <span className={styles.stars}><StarIcon size={20} />{r.stars}<span className="sr-only"> stars</span></span>
              </li>
            ))}
          </ol>
        )}
        <p className={styles.you} data-testid="you-line">You: {board.you.stars} ⭐ this week</p>
      </section>

      <section className={`${styles.card} ${styles.totalCard}`} aria-label="All my stars">
        <span className={styles.totalIcon}><StarIcon size={34} /></span>
        <p className={styles.total} data-testid="total-line">{earnedLine(total)}</p>
      </section>
    </main>
  );
}
