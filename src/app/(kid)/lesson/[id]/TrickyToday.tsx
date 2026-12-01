import Link from 'next/link';
import { kidLabel } from '@/lib/ladder';
import styles from './lessonDone.module.css';

/** End-of-lesson card: what to practice again, by ladder code and its "I can" words. Never a score or a count of mistakes. */
export function TrickyToday({ skills }: { skills: string[] }) {
  if (skills.length === 0) return <p className={styles.trickyNone}>Nothing tricky today!</p>;
  return (
    <section className={styles.tricky} aria-labelledby="tricky-title">
      <h2 id="tricky-title" className={styles.trickyTitle}>Tricky today</h2>
      <ul className={styles.trickyList}>
        {skills.map((k) => (
          <li key={k} className={styles.trickyItem}>
            <span>{kidLabel(k)}</span>
            <Link href={`/practice?skill=${encodeURIComponent(k)}`} className={styles.trickyBtn} aria-label={`Practice again: ${kidLabel(k)}`}>Practice again</Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
