import { notFound, redirect } from 'next/navigation';
import { blobScene } from '@/lib/scene';
import { sceneNow } from '@/lib/sceneOverride';
import { NotFoundError, studentFromRequest } from '@/lib/db/kid';
import { openNight, type NightData } from '@/lib/db/nights';
import { NotOpenScreen } from '@/components/ui/KidProblems';
import { koKid } from '@/lib/copy.ko';
import { NightScreen } from './NightScreen';

export const dynamic = 'force-dynamic';

export default async function NightPage({ params, searchParams }: { params: Promise<{ position: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { position: raw } = await params;
  const sp = await searchParams;
  // Only plain digits: "1.0", "1e0" or "0x1" are not night numbers.
  const position = /^\d+$/.test(raw) ? Number(raw) : NaN;
  if (!Number.isInteger(position)) notFound();
  // Read on every request: after "Not you?" a refresh of this page must show the new kid.
  const student = await studentFromRequest();
  if (!student) redirect('/join');
  let data: NightData;
  try {
    data = await openNight(student.id, position);
  } catch (e) {
    // A night that isn't open yet (or past 5, or no class target): the same screen as a locked lesson.
    if (e instanceof NotFoundError) return <NotOpenScreen message="Let’s go back home." backLabel="Back home" parentNote={koKid.notOpenNight} />;
    throw e;
  }
  // Keyed by the night: a refresh that brings another night (a sibling switched in) starts a fresh play, never a
  // mix of two kids' questions and comeback queues.
  return <NightScreen key={data.night.id} data={data} hat={blobScene(sceneNow(sp['scene-date']), 12).hat} />;
}
