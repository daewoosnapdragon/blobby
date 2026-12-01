'use client';
import { useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import type { NightData } from '@/lib/db/nights';
import type { Hat } from '@/components/blob/Blob';
import { toBlobColor } from '@/lib/blobColors';
import { newId, postWithRetry } from '@/lib/kidApi';
import { trickyToday } from '@/lib/tricky';
import { STAR_VALUES } from '@/lib/stars';
import type { Tally } from '@/lib/tally';
import { QuestionPlayer } from '@/components/questions/QuestionPlayer';
import { useRecordAttempt } from '@/components/questions/useRecordAttempt';
import { usePracticePing } from '@/components/usePracticePing';
import { WhoAreYouScreen } from '@/components/ui/KidProblems';
import { ProblemScreen } from '@/components/ui/ProblemScreen';
import { PillButton } from '@/components/ui/PillButton';
import { NightDone, type NightDoneState } from './NightDone';

type CompleteRes = {
  starsAwarded: number; weekDone: boolean; nightStars: number; bonusStars: number; weekStars: number; studentId: string;
};

/** A night with no questions yet (the banks for the class's target are empty). */
function EmptyNight({ data }: { data: NightData }) {
  return (
    <ProblemScreen
      title="Homework is on the way. Check back soon!"
      color={toBlobColor(data.student.blobColor)}
      action={<PillButton href="/">Home</PillButton>}
    />
  );
}

/** Plays one night, with the comeback round, and saves it (see NightPlay). */
export function NightScreen({ data, hat = null }: { data: NightData; hat?: Hat | null }) {
  if (data.questions.length === 0) return <EmptyNight data={data} />;
  return <NightPlay data={data} hat={hat} />;
}

/**
 * Plays a night and saves it, like LessonScreen. Every write goes to whoever the cookie says NOW (the API reads it per
 * request); when a response names a different kid than this page was rendered for, the page refreshes itself so
 * the screen shows that kid too.
 */
function NightPlay({ data, hat }: { data: NightData; hat: Hat | null }) {
  const router = useRouter();
  const latest = useRef(data);
  latest.current = data;
  const [phase, setPhase] = useState<'play' | 'done' | 'signedOut'>('play');
  const [done, setDone] = useState<NightDoneState>({ kind: 'saving' });
  const [tally, setTally] = useState<Tally | null>(null);
  const [fixed, setFixed] = useState(0);
  // One id per play-through of this night: its answers update the kid's review track once.
  const [runId] = useState(() => newId());
  const answers = useRef<{ skill: string | null | undefined; right: boolean }[]>([]);
  const skillOf = useRef(new Map(data.questions.map((q) => [q.id, q.skill])));
  // Every answer's save; night-complete waits for them so the bonus question is on the server first.
  const pending = useRef<Promise<void>[]>([]);

  usePracticePing();
  const record = useRecordAttempt({
    context: 'lesson',
    studentId: data.student.id,
    onSignedOut: () => setPhase('signedOut'),
    runId,
  });
  const onAnswer: typeof record = (q, correct) => {
    answers.current.push({ skill: skillOf.current.get(q.id), right: correct });
    const p = record(q, correct);
    pending.current.push(p);
    return p;
  };

  async function finish(t?: Tally, extra?: { fixed: number }) {
    if (t) setTally(t);
    if (extra) setFixed(extra.fixed);
    setPhase('done');
    setDone({ kind: 'saving' });
    await Promise.allSettled(pending.current);
    const page = latest.current;
    const r = await postWithRetry<CompleteRes>('/api/night-complete', { nightId: page.night.id, runId });
    if (r.status === 401) return setPhase('signedOut');
    // Not this kid's night (a sibling switched in) or not open: the refreshed page shows the right screen, so no
    // "check the internet" error and no Try again that would finish another kid's night.
    if (r.status === 404) return router.refresh();
    if (r.status !== 200 || !r.data) return setDone({ kind: 'error' });
    const res = r.data;
    const sameKid = res.studentId === page.student.id;
    // After a kid switch only the server's answer counts; otherwise a night already done is a redo.
    const firstTime = sameKid ? !page.night.done : res.starsAwarded > 0;
    setDone({
      kind: 'saved',
      firstTime,
      starsBefore: res.weekStars - res.starsAwarded,
      starsAfter: res.weekStars,
      nightStars: res.nightStars,
      bonusStars: res.bonusStars,
      weekBonus: res.weekDone ? STAR_VALUES.nightWeek : 0,
    });
    if (!sameKid) router.refresh();
  }

  if (phase === 'signedOut') return <WhoAreYouScreen />;
  if (phase === 'done') {
    return (
      <NightDone
        state={done}
        position={data.night.position}
        name={data.student.displayName}
        color={toBlobColor(data.student.blobColor)}
        stars={data.weekStars}
        onRetry={() => void finish()}
        fixed={fixed}
        tricky={trickyToday(answers.current)}
        tally={tally}
      />
    );
  }
  return (
    <QuestionPlayer
      questions={data.questions}
      onAnswer={onAnswer}
      onFinish={(t, extra) => void finish(t, extra)}
      comeback
      caption={data.target.label}
      blobColor={toBlobColor(data.student.blobColor)}
      hat={hat}
      stars={data.weekStars}
      bonusStars={data.night.done ? 0 : STAR_VALUES.nightBonus}
      closeLabel="Close night"
      autoRead={data.student.grade <= 2}
    />
  );
}
