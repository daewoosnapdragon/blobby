import { redirect } from 'next/navigation';
import { classBoard, studentFromRequest, totalStarsFor } from '@/lib/db/kid';
import { StarsView } from './StarsView';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'My stars · Blobby' };

export default async function Stars() {
  // Read on every request so "Not you?" followed by a refresh shows the new kid.
  const student = await studentFromRequest();
  if (!student) redirect('/join');
  if (!student.blob_color) redirect('/pick');
  const [board, total] = await Promise.all([classBoard(student.class_id, student.id), totalStarsFor(student.id)]);
  return <StarsView board={board} total={total} viewerId={student.id} />;
}
