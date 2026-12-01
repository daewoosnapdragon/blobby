'use client';
import { Blob, type BlobColor } from '@/components/blob/Blob';
import { PillButton } from '@/components/ui/PillButton';
import { StarIcon, STAR_PATH } from '@/components/ui/icons';
import { TopBar } from '@/components/questions/TopBar';
import { Recap } from '@/components/ui/Recap';
import { FLY, useStarFly } from '@/components/useStarFly';
import type { Tally } from '@/lib/tally';
import { TrickyToday } from '../../lesson/[id]/TrickyToday';
import done from '../../lesson/[id]/lessonDone.module.css';
import styles from './night.module.css';

export type NightDoneState =
  | { kind: 'saving' }
  | { kind: 'error' }
  | {
      kind: 'saved'; firstTime: boolean; starsBefore: number; starsAfter: number;
      /** what the server paid: the night (10, or 0 for a redo), its bonus question (2 or 0), the week bonus (10 or 0) */
      nightStars: number; bonusStars: number; weekBonus: number;
    };

/** NIGHTS_PER_WEEK lives in a server-only module; night 5 is the last of the week. */
const LAST_NIGHT = 5;

/** "You fixed 4 tricky ones!": how many comeback questions the kid got right. Never a count of misses. */
export function fixedLine(n: number): string | null {
  if (n <= 0) return null;
  return `You fixed ${n} tricky ${n === 1 ? 'one' : 'ones'}!`;
}

/**
 * The night-done moment, like the lesson's: the stars fly to the counter (first time only), then what the comeback
 * round fixed, the Tricky today card, and Next night (or Home after night 5).
 */
export function NightDone({ state, position, name, color, stars, onRetry, fixed, tricky = [], tally }: {
  state: NightDoneState; position: number; name: string; color: BlobColor;
  /** the counter before the save (this week's stars) */
  stars: number;
  onRetry: () => void;
  /** comeback questions answered right */
  fixed: number;
  /** ladder codes to practice again ("Tricky today") */
  tricky?: string[];
  tally?: Tally | null;
}) {
  const saved = state.kind === 'saved' ? state : null;
  const { pill, source, flyers, landed } = useStarFly(saved, !!saved && saved.firstTime && saved.starsAfter !== saved.starsBefore);
  const shown = saved ? (landed ? saved.starsAfter : saved.starsBefore) : stars;
  const last = position >= LAST_NIGHT;
  const nextHref = last ? '/' : `/night/${position + 1}`;
  const nextLabel = last ? 'Home' : 'Next night';
  const fixedText = fixedLine(fixed);

  return (
    <div className={done.screen}>
      <TopBar closeHref="/" closeLabel="Close" current={1} total={1} stars={shown} starsRef={pill} />

      <div className={done.main}>
        <div className={done.stage}>
          <span className={`${done.dot} ${done.d1}`} />
          <span className={`${done.dot} ${done.d2}`} />
          <span className={`${done.dot} ${done.d3}`} />
          <Blob color={color} mood={state.kind === 'error' ? 'oops' : 'happy'} size="var(--ld-blob, 180px)" reaction={saved ? 'hop' : null} />
        </div>

        <div className={done.text} role="status" aria-live="polite">
          <h1 className={done.title}>Night {position} done!</h1>
          <p className={done.sub}>Nice work, {name}!</p>
          {state.kind === 'saving' ? (
            <p className={done.result}>Saving your stars…</p>
          ) : state.kind === 'error' ? (
            <p className={done.result}>That didn’t save. Check the internet, then try again.</p>
          ) : state.firstTime ? (
            <p className={done.stars}>
              <span ref={source} className={done.starIcon}><StarIcon size={34} /></span>
              +{state.nightStars} stars
            </p>
          ) : (
            <p className={done.stars}>Nice practice!</p>
          )}
          {saved && !saved.firstTime ? <p className={done.result}>You already got the stars for this one.</p> : null}
          {saved?.firstTime && saved.bonusStars > 0 ? <p className={done.bonus}>+{saved.bonusStars} bonus stars</p> : null}
          {saved?.firstTime && saved.weekBonus > 0 ? <p className={done.bonus}>+{saved.weekBonus} stars for finishing the week!</p> : null}
          {saved ? <Recap tally={tally} /> : null}
          {saved && fixedText ? <p className={styles.fixed}>{fixedText}</p> : null}
          {saved ? <TrickyToday skills={tricky} /> : null}
        </div>

        <div className={done.spacer} />

        {state.kind === 'error' ? (
          <PillButton onClick={onRetry}>Try again</PillButton>
        ) : saved ? (
          <PillButton href={nextHref}>{nextLabel}</PillButton>
        ) : (
          <PillButton disabled>{nextLabel}</PillButton>
        )}
      </div>

      {saved?.firstTime
        ? Array.from({ length: FLY }, (_, i) => (
            <svg key={i} ref={(el) => { flyers.current[i] = el; }} className={done.flyer} width="22" height="22" viewBox="0 0 24 24" aria-hidden="true">
              <path d={STAR_PATH} fill="#FFD95A" stroke="#1F1F1F" strokeWidth="1.5" strokeLinejoin="round" />
            </svg>
          ))
        : null}
    </div>
  );
}
