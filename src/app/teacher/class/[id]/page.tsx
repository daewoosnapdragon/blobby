import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { requireTeacherUser } from '@/lib/supabase/server';
import { classStats } from '@/lib/db/teacher';
import { currentTarget, targetHistory } from '@/lib/db/targets';
import { signOut, tryAsStudent, resetPracticeStudentAction, moveOnAction, setTargetAction } from '../../actions';
import { TargetCard } from './TargetCard';
import { ClassListView, TeacherShell } from '../../views';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Class' };

export default async function ClassPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ sort?: string; reset?: string }> }) {
  const me = await requireTeacherUser();
  const { id } = await params;
  const { sort, reset } = await searchParams;
  const view = await classStats(id);
  if (!view) notFound();
  const [target, history] = await Promise.all([currentTarget(id), targetHistory(id)]);
  return (
    <TeacherShell signOut={signOut} who={me.name ?? me.email}>
      <ClassListView classId={id} className={view.className} classCode={view.classCode} rows={view.rows} sort={sort === 'stars' ? 'stars' : 'name'}
        tryAction={tryAsStudent} resetAction={resetPracticeStudentAction} reset={reset === '1'}
        targetCard={<TargetCard classId={id} code={target?.code ?? null} weeks={target?.weeks ?? null} history={history} moveOnAction={moveOnAction} setTargetAction={setTargetAction} />} />
    </TeacherShell>
  );
}
