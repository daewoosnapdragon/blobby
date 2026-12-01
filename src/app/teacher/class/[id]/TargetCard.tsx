import { LADDER, kidLabel, nextCode } from '@/lib/ladder';
import styles from '../../teacher.module.css';

export function TargetCard({ classId, code, weeks, history = [], moveOnAction, setTargetAction }: {
  classId: string; code: string; weeks: number; history?: string[];
  moveOnAction: (formData: FormData) => Promise<void>; setTargetAction: (formData: FormData) => Promise<void>;
}) {
  const next = nextCode(code);
  return (
    <section className={styles.targetCard} aria-label="Class target">
      <p className={styles.targetKicker}>Target for homework</p>
      <h2 className={styles.targetTitle}>{kidLabel(code)}</h2>
      <p className={styles.sub}>Week {weeks} on this target</p>
      {next ? (
        <form action={moveOnAction}>
          <input type="hidden" name="classId" value={classId} />
          <input type="hidden" name="fromCode" value={code} />
          <button type="submit" className={styles.solid}>Move on to {next}</button>
        </form>
      ) : null}
      <p className={styles.hint}>Do nothing to stay on this target.</p>
      <form action={setTargetAction} className={styles.targetSet}>
        <input type="hidden" name="classId" value={classId} />
        <label>
          <span className={styles.hint}>Set target…</span>{' '}
          <select name="code" defaultValue={code} className={styles.targetSelect} aria-label="Set target…">
            {LADDER.map((t) => <option key={t.code} value={t.code}>{t.code}</option>)}
          </select>
        </label>
        <button type="submit" className={styles.ghost}>Set</button>
      </form>
      {history.length > 0 ? <p className={styles.hint}>Earlier targets: {history.join(', ')}</p> : null}
    </section>
  );
}
