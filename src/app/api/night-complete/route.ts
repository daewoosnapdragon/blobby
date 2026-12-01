import { NextResponse } from 'next/server';
import { z } from 'zod';
import { UUID_RE } from '@/lib/uuid';
import { weekStartOf } from '@/lib/dates';
import { NotFoundError, studentFromRequest, weekStarsFor } from '@/lib/db/kid';
import { completeNight } from '@/lib/db/nights';

export const dynamic = 'force-dynamic';

const Body = z.object({ nightId: z.string().regex(UUID_RE), runId: z.string().regex(UUID_RE).optional() });

export async function POST(req: Request) {
  const student = await studentFromRequest();
  if (!student) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: 'bad_request' }, { status: 400 });
  try {
    const now = new Date();
    const result = await completeNight(student.id, parsed.data.nightId, parsed.data.runId, now);
    // weekStars and studentId are server truth for the night-done moment.
    const weekStars = (await weekStarsFor([student.id], weekStartOf(now))).get(student.id) ?? 0;
    return NextResponse.json({ ...result, weekStars, studentId: student.id });
  } catch (e) {
    if (e instanceof NotFoundError) return NextResponse.json({ error: 'not_found' }, { status: 404 });
    throw e;
  }
}
