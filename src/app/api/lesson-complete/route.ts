import { NextResponse } from 'next/server';
import { z } from 'zod';
import { UUID_RE } from '@/lib/uuid';
import { NotFoundError, completeLesson, studentFromRequest, weekStarsOf } from '@/lib/db/kid';

export const dynamic = 'force-dynamic';

const Body = z.object({ lessonId: z.string().regex(UUID_RE), runId: z.string().regex(UUID_RE).optional() });

export async function POST(req: Request) {
  const student = await studentFromRequest();
  if (!student) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: 'bad_request' }, { status: 400 });
  try {
    const now = new Date();
    const result = await completeLesson(student.id, parsed.data.lessonId, now, parsed.data.runId);
    // weekStars (this Seoul week, the pill) and studentId are server truth for the lesson-done moment (R24, Review Focus #2).
    return NextResponse.json({ ...result, weekStars: await weekStarsOf(student.id, now), studentId: student.id });
  } catch (e) {
    if (e instanceof NotFoundError) return NextResponse.json({ error: 'not_found' }, { status: 404 });
    throw e;
  }
}
