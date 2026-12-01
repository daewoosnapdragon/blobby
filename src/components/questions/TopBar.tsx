import Link from 'next/link';
import type { Ref } from 'react';
import { StarCount } from '@/components/ui/StarCount';
import { CloseIcon } from '@/components/ui/icons';
import { MuteToggle } from '@/components/ui/MuteToggle';
import s from './questions.module.css';

/** Close, progress, stars: the lesson's top bar (D-Question). Shared by the player and the lesson-done moment. */
export function TopBar({
  closeHref = '/', closeLabel = 'Close lesson', current, total, stars, starsRef, label, caption,
}: {
  /** overrides the progress bar's accessible name */
  label?: string;
  /** a small visible line under the bar (a night's target, or "Try again: 2 left" in the comeback round) */
  caption?: string;
  closeHref?: string; closeLabel?: string; current: number; total: number; stars: number; starsRef?: Ref<HTMLDivElement>;
}) {
  const pct = total > 0 ? Math.round((current / total) * 100) : 0;
  const bar = (
    <div className={s.topBar}>
      <Link href={closeHref} className={s.close} aria-label={closeLabel}>
        <CloseIcon />
      </Link>
      <div
        className={s.progress}
        role="progressbar"
        aria-label={label ?? `Question ${current} of ${total}`}
        aria-valuemin={0}
        aria-valuemax={total}
        aria-valuenow={current}
      >
        <div className={s.progressFill} style={{ width: `${pct}%` }} />
      </div>
      <MuteToggle />
      <StarCount value={stars} variant="plain" ref={starsRef} />
    </div>
  );
  if (!caption) return bar;
  return (
    <div className={s.topWrap}>
      {bar}
      <p className={s.caption}>{caption}</p>
    </div>
  );
}
