'use client';
import { useState } from 'react';
import styles from './teacher.module.css';

/** Puts last week's stars on the clipboard as `name<TAB>stars` lines, in the order the list shows. */
export function CopyLastWeek({ rows }: { rows: { name: string; stars: number }[] }) {
  const [state, setState] = useState<'idle' | 'copied' | 'failed'>('idle');
  async function copy() {
    try {
      await navigator.clipboard.writeText(rows.map((r) => `${r.name}\t${r.stars}`).join('\n'));
      setState('copied');
    } catch {
      setState('failed');
    }
  }
  return (
    <>
      <button type="button" className={styles.ghost} onClick={() => void copy()}>Copy last week</button>
      <span role="status" className={styles.copyStatus}>
        {state === 'copied' ? 'Copied' : state === 'failed' ? 'Couldn’t copy. Select the Last week column instead.' : ''}
      </span>
    </>
  );
}
