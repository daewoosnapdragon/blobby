'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { NonWatchQuestion, Question } from '@/lib/questions/schema';
import { spokenStrings } from '@/lib/spoken';
import { playSound } from '@/lib/sound';
import { dingRate, nextRoll, reactionFor, sparklesAt } from '@/lib/roll';
import { ALMOST_LINES, RIGHT_LINES, answerLine, pickLine, titlePool } from '@/lib/feedbackLines';
import { addToTally, type Tally } from '@/lib/tally';
import { Blob, type BlobColor, type Hat, type Mood, type Reaction } from '@/components/blob/Blob';
import { useNudge } from '@/components/blob/useNudge';
import { HearIt } from '@/components/ui/HearIt';
import { PillButton } from '@/components/ui/PillButton';
import { StarIcon, STAR_PATH } from '@/components/ui/icons';
import { ListenTap } from './ListenTap';
import { PickOne } from './PickOne';
import { FindFix } from './FindFix';
import { BuildIt } from './BuildIt';
import { SortIt } from './SortIt';
import { FillBlank } from './FillBlank';
import { RightWrong } from './RightWrong';
import { OddOneOut } from './OddOneOut';
import { PictureFirst } from './PictureFirst';
import { TapAll } from './TapAll';
import { MatchPairs } from './MatchPairs';
import { TopBar } from './TopBar';
import { WatchAnswer } from './WatchAnswer';
import { QuestionPicture } from './QuestionPicture';
import { rightOrder, type Status } from './types';
import s from './questions.module.css';

export type PlayerQuestion = {
  /** the wp_questions id; attempts are recorded under it (for watch_answer, the parent's id) */
  id: string;
  question: Question;
  /** spoken text -> audio URL (wp_questions.audio) */
  audio?: Record<string, string>;
  /** a review-track question chosen for this kid */
  forYou?: boolean;
  /** the lesson's bonus question: pays bonusStars on a first-try right */
  bonus?: boolean;
};

/** One answerable step: watch_answer is expanded into its inner questions. */
export type AnsweredQuestion = { id: string; question: NonWatchQuestion };

export type QuestionPlayerProps = {
  questions: PlayerQuestion[];
  /** the FIRST try at each step only; later tries are practice and not reported */
  onAnswer: (q: AnsweredQuestion, correct: boolean) => void;
  /** after Next on the last step */
  onFinish: (tally: Tally, extra?: { fixed: number }) => void;
  blobColor: BlobColor;
  /** seasonal hat for the kid's own blob (Seoul date, from the server) */
  hat?: Hat | null;
  /** the number on the star counter */
  stars: number;
  /** Grades 1–2: read the prompt aloud as each question appears (spec 5.7) */
  autoRead?: boolean;
  /** stars per first-try right answer, shown on the right card ("+1 star"); 0 in lessons */
  answerStars?: number;
  /** stars noted on a bonus question's right card, instead of answerStars */
  bonusStars?: number;
  closeHref?: string;
  /** the close button's accessible name */
  closeLabel?: string;
  /** no top bar: the teacher's editor preview shows just the question */
  bare?: boolean;
  /** a night: first-try misses come back after the last question (no onAnswer, no stars) */
  comeback?: boolean;
  /** a small visible line under the top bar (a night's target); the comeback round shows "Try again: N left" there */
  caption?: string;
};

/** A video step (watch_answer's first step) or one answerable question. */
type Step = { key: string; id: string; forYou?: boolean; bonus?: boolean } & ({ video: string; question?: undefined; audio?: undefined } | { question: NonWatchQuestion; audio: Record<string, string>; video?: undefined });

const TYPE_LABEL: Record<NonWatchQuestion['type'], string> = {
  listen_tap: 'Listen and tap',
  pick_one: 'Pick the right one',
  find_fix: 'Find and fix',
  build_it: 'Build it',
  sort_it: 'Sort it',
  fill_blank: 'Fill the blank',
  right_wrong: 'Yes or no',
  odd_one_out: 'Odd one out',
  picture_first: 'Picture first',
  tap_all: 'Tap them all',
  match_pairs: 'Match pairs',
};
const TYPE_TINT: Record<NonWatchQuestion['type'], string> = {
  listen_tap: '#A9D3FF',
  pick_one: '#B7E1D1',
  find_fix: '#FFB5C1',
  build_it: '#FFE59A',
  sort_it: '#A9D3FF',
  fill_blank: '#B7E1D1',
  right_wrong: '#FFB5C1',
  odd_one_out: '#FFD95A',
  picture_first: '#FFE59A',
  tap_all: '#A9D3FF',
  match_pairs: '#B7E1D1',
};
const HINT: Record<NonWatchQuestion['type'], string> = {
  listen_tap: 'Listen again, then look at each word.',
  pick_one: 'Read each sentence slowly.',
  find_fix: 'Look closely at each word.',
  build_it: 'Check the order of the words.',
  sort_it: 'Look at each word again.',
  fill_blank: 'Try each word in the sentence.',
  right_wrong: 'Read it once more, slowly.',
  odd_one_out: 'Say each word. Which one is different?',
  picture_first: 'Look at the picture again.',
  tap_all: 'Look at every word. Did you miss one?',
  match_pairs: 'Say each pair out loud.',
};

function ask(q: NonWatchQuestion, found: boolean): string {
  switch (q.type) {
    case 'fill_blank':
      return 'Which word fits?';
    case 'find_fix':
      return found ? 'Now pick the fix.' : 'Tap the mistake.';
    default:
      return q.prompt;
  }
}

/**
 * What Hear it reads, and what autoplay reads. listen_tap never reads its choices, and match pairs never reads a left
 * next to its right (lefts first, then rights in screen order): either would give the answer away.
 */
function readAloud(q: NonWatchQuestion): { all: string[]; auto: string[] } {
  if (q.type === 'listen_tap') {
    const t = [q.prompt.trim(), q.audioText.trim()];
    return { all: t, auto: t };
  }
  if (q.type === 'match_pairs') {
    const order = rightOrder(q);
    const t = [q.prompt, ...q.pairs.map((p) => p.left), ...order.map((r) => q.pairs[r].right)];
    const all = [...new Set(t.map((x) => x.trim()).filter(Boolean))];
    return { all, auto: all.slice(0, 1) };
  }
  const all = spokenStrings(q);
  return { all, auto: all.slice(0, 1) };
}

/** Pop for a tap on an enabled button inside the answer area. */
function popOnTap(e: React.MouseEvent) {
  const b = (e.target as HTMLElement).closest('button');
  if (b && b.getAttribute('aria-disabled') !== 'true' && !b.disabled) playSound('pop');
}

function Body({ q, status, onAnswer, onFound }: { q: NonWatchQuestion; status: Status; onAnswer: (c: boolean) => void; onFound: (f: boolean) => void }) {
  switch (q.type) {
    case 'listen_tap': return <ListenTap q={q} status={status} onAnswer={onAnswer} />;
    case 'pick_one': return <PickOne q={q} status={status} onAnswer={onAnswer} />;
    case 'find_fix': return <FindFix q={q} status={status} onAnswer={onAnswer} onFound={onFound} />;
    case 'build_it': return <BuildIt q={q} status={status} onAnswer={onAnswer} />;
    case 'sort_it': return <SortIt q={q} status={status} onAnswer={onAnswer} />;
    case 'fill_blank': return <FillBlank q={q} status={status} onAnswer={onAnswer} />;
    case 'right_wrong': return <RightWrong q={q} status={status} onAnswer={onAnswer} />;
    case 'odd_one_out': return <OddOneOut q={q} status={status} onAnswer={onAnswer} />;
    case 'picture_first': return <PictureFirst q={q} status={status} onAnswer={onAnswer} />;
    case 'tap_all': return <TapAll q={q} status={status} onAnswer={onAnswer} />;
    case 'match_pairs': return <MatchPairs q={q} status={status} onAnswer={onAnswer} />;
  }
}

/**
 * Plays questions one at a time: immediate feedback, retry until right, Next. Reused by lessons (Task 8),
 * free practice (Task 12) and watch-and-answer (Task 14).
 */
export function QuestionPlayer({
  questions, onAnswer, onFinish, blobColor, hat = null, stars, autoRead = false, answerStars = 0, bonusStars = 0, closeHref = '/', closeLabel = 'Close lesson', bare = false, comeback = false, caption,
}: QuestionPlayerProps) {
  const nudge = useNudge();
  const steps = useMemo(
    () =>
      questions.flatMap((pq): Step[] => {
        const audio = pq.audio ?? {};
        const wa = pq.question;
        if (wa.type === 'watch_answer') {
          return [
            { key: `${pq.id}:video`, id: pq.id, video: wa.youtubeId },
            ...wa.questions.map((inner, i) => ({ key: `${pq.id}:${i}`, id: pq.id, question: inner, audio })),
          ];
        }
        return [{ key: pq.id, id: pq.id, question: wa, audio, forYou: pq.forYou, bonus: pq.bonus }];
      }),
    [questions],
  );
  const [index, setIndex] = useState(0);
  // 'main': the questions; 'intro': the "try these again" card; 'comeback': replaying the queue (replayIdx is the step)
  const [phase, setPhase] = useState<'main' | 'intro' | 'comeback'>('main');
  const [replayIdx, setReplayIdx] = useState(0);
  // bumped on every advance, so a replayed question remounts fresh
  const [pos, setPos] = useState(0);
  const queue = useRef<number[]>([]);
  const replayTotal = useRef(0);
  const cleared = useRef(new Set<number>());
  const [status, setStatus] = useState<Status>('idle');
  const [firstTry, setFirstTry] = useState(true);
  const [rightFirst, setRightFirst] = useState(false);
  const [reaction, setReaction] = useState<{ kind: Reaction; n: number } | null>(null);
  const [found, setFound] = useState(false);
  // first-try rights in a row this session; the lines are picked once per answer, never on a re-render
  const [roll, setRoll] = useState(0);
  const [feedback, setFeedback] = useState<{ title: string; bubble: string } | null>(null);
  const lastTitle = useRef<string | null>(null);
  const lastBubble = useRef<string | null>(null);
  const tally = useRef<Tally>({});
  const actionRef = useRef<HTMLButtonElement & HTMLAnchorElement>(null);
  const askRef = useRef<HTMLDivElement>(null);
  const pillRef = useRef<HTMLDivElement>(null);
  const noteStar = useRef<HTMLSpanElement>(null);
  const flyer = useRef<SVGSVGElement>(null);
  // Set when the focused button is about to unmount (Try again, Next): focus goes to the prompt so it's read out.
  const focusAsk = useRef(false);

  const replay = phase === 'comeback';
  const step = steps[replay ? replayIdx : Math.min(index, steps.length - 1)];
  // the editor preview is just the question: no bonus, no tally
  const bonus = !bare && !replay && !!step?.bonus;
  const noteStars = replay ? 0 : bonus ? bonusStars : answerStars;

  useEffect(() => {
    if (status !== 'idle') actionRef.current?.focus({ preventScroll: true });
    else if (focusAsk.current) {
      focusAsk.current = false;
      askRef.current?.focus({ preventScroll: true });
    }
  }, [status, pos, phase]);

  // A first-try right answer with a star on it: the star flies from the card to the counter (transform only;
  // skipped under reduced motion, where the note and the counter say it).
  const flies = status === 'right' && rightFirst && noteStars > 0;
  useEffect(() => {
    if (!flies) return;
    let reduce = false;
    try { reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch {}
    const el = flyer.current;
    if (reduce || !el || typeof el.animate !== 'function') return;
    let anim: Animation | undefined;
    // wait for the feedback card to finish popping in, so the star starts where the card really is
    const t = setTimeout(() => {
      const from = noteStar.current?.getBoundingClientRect();
      const to = pillRef.current?.querySelector('svg')?.getBoundingClientRect();
      if (!from || !to) return;
      el.style.left = `${from.left + from.width / 2 - 11}px`;
      el.style.top = `${from.top + from.height / 2 - 11}px`;
      const dx = to.left + to.width / 2 - (from.left + from.width / 2);
      const dy = to.top + to.height / 2 - (from.top + from.height / 2);
      anim = el.animate(
        [
          { transform: 'translate(0, 0) scale(0.7)', visibility: 'visible' },
          { transform: `translate(${dx * 0.15}px, -30px) scale(1.2)`, offset: 0.3, visibility: 'visible' },
          { transform: `translate(${dx}px, ${dy}px) scale(0.8)`, visibility: 'visible' },
        ],
        { duration: 700, easing: 'cubic-bezier(0.77, 0, 0.175, 1)', fill: 'both' },
      );
      anim.finished.then(() => anim?.cancel()).catch(() => {});
    }, 260);
    return () => { clearTimeout(t); anim?.cancel(); };
  }, [flies, pos]);

  if (!step) return null;
  if (phase === 'intro') {
    const n = queue.current.length;
    return (
      <div className={s.screen}>
        {bare ? null : <TopBar closeHref={closeHref} closeLabel={closeLabel} starsRef={pillRef} current={0} total={n} stars={stars} label={`Try again: ${n} left`} caption={`Try again: ${n} left`} />}
        <div className={s.main}>
          <section className={s.qCard} aria-labelledby="comeback-title" style={{ alignItems: 'center', textAlign: 'center' }}>
            <div className={s.qBlob}>
              <Blob color={blobColor} mood="idle" size="var(--q-blob, 136px)" hat={hat} accessory={nudge === 'bedtime' ? 'pajamas' : null} />
            </div>
            <h2 id="comeback-title" className={s.ask} tabIndex={-1} ref={(el) => el?.focus({ preventScroll: true })}>Let&apos;s try these again</h2>
          </section>
          <div className={s.spacer} />
          <PillButton onClick={startComeback}>Let&apos;s go</PillButton>
        </div>
      </div>
    );
  }
  // Progress counts the questions only; the video step sits before the first one.
  const qSteps = steps.filter((x) => x.question);
  const done = steps.slice(0, index).filter((x) => x.question).length;
  const left = queue.current.length + 1;
  const barProps = replay
    ? { current: replayTotal.current - left, total: replayTotal.current, label: `Try again: ${left} left`, caption: `Try again: ${left} left` }
    : { current: done + 1, total: qSteps.length, label: undefined, caption };
  if (!step.question) {
    return (
      <div className={s.screen}>
        {bare ? null : <TopBar closeHref={closeHref} closeLabel={closeLabel} starsRef={pillRef} current={done} total={qSteps.length} stars={stars}
          label={`Watch the video, then ${qSteps.length} ${qSteps.length === 1 ? 'question' : 'questions'}`} caption={caption} />}
        <div className={s.main}>
          <WatchAnswer key={step.key} youtubeId={step.video} onDone={next} />
        </div>
      </div>
    );
  }
  const q = step.question;

  function answer(correct: boolean) {
    if (status !== 'idle') return;
    if (firstTry) {
      if (!replay) onAnswer({ id: step.id, question: q }, correct);
      setRightFirst(correct);
      setFirstTry(false);
    }
    const now = nextRoll(roll, firstTry, correct);
    setRoll(now);
    const title = pickLine(titlePool(correct, now), lastTitle.current);
    const said = (correct ? answerLine(q) : null) ?? pickLine(correct ? RIGHT_LINES : ALMOST_LINES, lastBubble.current);
    lastTitle.current = title;
    lastBubble.current = said;
    setFeedback({ title, bubble: said });
    setStatus(correct ? 'right' : 'wrong');
    // The tap's pop (~80 ms) finishes first, then the result sound.
    setTimeout(() => (correct ? playSound('ding', { rate: dingRate(now) }) : playSound('boop')), 90);
    setReaction((r) => ({ kind: reactionFor(correct, now), n: (r?.n ?? 0) + 1 }));
  }

  function reset() {
    focusAsk.current = true;
    setPos((p) => p + 1);
    setStatus('idle');
    setFirstTry(true);
    setRightFirst(false);
    setReaction(null);
    setFound(false);
  }

  function startComeback() {
    replayTotal.current = queue.current.length;
    setReplayIdx(queue.current.shift() as number);
    setPhase('comeback');
    reset();
  }

  function next() {
    if (replay) {
      if (rightFirst) cleared.current.add(replayIdx);
      else queue.current.push(replayIdx);
      if (queue.current.length === 0) {
        onFinish(tally.current, { fixed: cleared.current.size });
        return;
      }
      setReplayIdx(queue.current.shift() as number);
      reset();
      return;
    }
    if (step.question && !bare) tally.current = addToTally(tally.current, step.question);
    if (comeback && step.question && !rightFirst && !queue.current.includes(index)) queue.current.push(index);
    if (index + 1 >= steps.length) {
      if (comeback && queue.current.length > 0) {
        setPhase('intro');
        return;
      }
      if (comeback) onFinish(tally.current, { fixed: 0 });
      else onFinish(bare ? {} : tally.current);
      return;
    }
    setIndex(index + 1);
    reset();
  }

  const mood: Mood = status === 'right' ? 'happy' : status === 'wrong' ? 'oops' : 'idle';
  const idle = bonus && (q.type === 'fill_blank' || q.type === 'find_fix') ? `Bonus! ${ask(q, found)}` : ask(q, found);
  const bubble = status !== 'idle' && feedback ? feedback.bubble : idle;
  const sparkles = status === 'right' && sparklesAt(roll);
  const aloud = readAloud(q);

  return (
    <div className={s.screen}>
      {bare ? null : <TopBar closeHref={closeHref} closeLabel={closeLabel} starsRef={pillRef} current={barProps.current} total={barProps.total} stars={stars} label={barProps.label} caption={barProps.caption} />}

      {/* phone: fills the screen, feedback at the bottom (D-Question). Wider: a centered column, feedback right under the answers. */}
      <div className={s.main}>
        <section className={s.qCard} aria-labelledby="q-ask">
          <span className={s.tags}>
            <span className={s.tag} style={{ background: TYPE_TINT[q.type] }}>{TYPE_LABEL[q.type]}</span>
            {step.forYou ? <span className={`${s.tag} ${s.forYou}`}>Just for you</span> : null}
            {bonus ? <span className={`${s.tag} ${s.bonusTag}`}><StarIcon size={12} />Bonus!</span> : null}
          </span>
          <div className={s.qRow}>
            <div className={s.qBlob}>
              <Blob key={reaction?.n ?? 0} color={blobColor} mood={mood} size="var(--q-blob, 136px)" reaction={reaction?.kind ?? null} hat={hat} accessory={nudge === 'bedtime' ? 'pajamas' : null} />
              {sparkles ? (
                <span key={`sparkles${reaction?.n}`} data-testid="sparkles" aria-hidden="true" className={s.sparkles}>
                  <span className={s.sparkle} /><span className={s.sparkle} /><span className={s.sparkle} />
                </span>
              ) : null}
            </div>
            <div className={s.bubble}>
              {/* Picture first shows its picture big, as the question itself; no small copy here. */}
              {q.type === 'picture_first' ? null : <QuestionPicture key={step.key} name={q.picture} className={s.qPicture} />}
              {/* Both lines share one grid cell, so the card keeps its height when the words change. */}
              <div className={s.askStack}>
                <div id="q-ask" ref={askRef} tabIndex={-1} className={s.ask}>{bubble}</div>
                <div className={s.ask} aria-hidden="true" style={{ visibility: 'hidden' }}>{idle}</div>
              </div>
              {/* No audio made for this question (read-aloud is off for now): no button, rather than one that only says "Try again". */}
              {aloud.all.some((t) => step.audio?.[t]) ? (
                <HearIt key={step.key + pos} texts={aloud.all} audio={step.audio ?? {}} autoPlay={autoRead} autoPlayTexts={aloud.auto} />
              ) : null}
            </div>
          </div>
        </section>

        {/* A soft pop on every answer tap (words, tiles, choices). Hear it sits outside this box, so read-aloud is never popped over. */}
        <div key={step.key + pos} className={s.body} onClickCapture={popOnTap}>
          <Body q={q} status={status} onAnswer={answer} onFound={setFound} />
        </div>

        <div className={s.spacer} />

        <div role="status" aria-live="polite" className={s.feedbackSlot}>
          {status === 'right' ? (
            <div className={`${s.feedback} ${s.right}`} data-result="right">
              <div className={s.feedbackText}>
                <div className={s.feedbackTitle}>{feedback?.title}</div>
                {noteStars > 0 && rightFirst ? (
                  <div className={s.feedbackNote}>
                    <span ref={noteStar} className={s.noteStar}><StarIcon size={16} /></span>
                    +{noteStars} {noteStars === 1 ? 'star' : 'stars'}
                  </div>
                ) : null}
              </div>
              <PillButton size="sm" onClick={next} ref={actionRef}>Next</PillButton>
            </div>
          ) : status === 'wrong' ? (
            <div className={`${s.feedback} ${s.wrong}`} data-result="wrong">
              <div className={s.feedbackText}>
                <div className={s.feedbackTitle}>{feedback?.title}</div>
                <div className={s.feedbackNote} data-hint="">{HINT[q.type]}</div>
              </div>
              <button type="button" className={s.tryAgain} onClick={() => { focusAsk.current = true; setStatus('idle'); }} ref={actionRef}>Try again</button>
            </div>
          ) : null}
        </div>
      </div>

      {flies ? (
        <svg ref={flyer} className={s.flyer} width="22" height="22" viewBox="0 0 24 24" aria-hidden="true">
          <path d={STAR_PATH} fill="#FFD95A" stroke="#1F1F1F" strokeWidth="1.5" strokeLinejoin="round" />
        </svg>
      ) : null}
    </div>
  );
}
