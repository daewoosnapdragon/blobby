import { describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import { ReviewSkills } from '@/app/teacher/student/ReviewSkills';
import type { StudentSkillRow } from '@/lib/db/teacher';
import { LADDER, kidLabel } from '@/lib/ladder';

const row = (skill: string, over: Partial<StudentSkillRow> = {}): StudentSkillRow => ({
  skill, source: 'pretest', state: 'active', spacing: 3, lessonsSince: 0, removedByTeacher: false,
  addedAt: '2026-11-20 10:00:00+00', changedAt: '2026-11-25 10:00:00+00', ...over,
});
const noop = vi.fn(async () => {});

describe('ReviewSkills', () => {
  it('lists working and mastered skills by kid label, with where they came from', () => {
    render(<ReviewSkills studentId="s1" skills={[
      row('4.2'), row('4.4', { source: 'auto' }), row('5.3', { source: 'teacher' }),
      row('3.1', { state: 'mastered', spacing: 6 }), row('2.2', { source: 'next_step' }), row('5.2', { source: 'writing' }),
    ]} addAction={noop} removeAction={noop} />);
    const working = screen.getByRole('list', { name: 'Working on' });
    expect(within(working).getByText(kidLabel('4.2'))).toBeInTheDocument();
    expect(within(working).getByText('4.2 · I can add -ed for the past.')).toBeInTheDocument();
    expect(within(working).getByText('From the pretest')).toBeInTheDocument();
    expect(within(working).getByText('Added by practice')).toBeInTheDocument();
    expect(within(working).getByText('Added by you')).toBeInTheDocument();
    expect(within(working).getByText('Next step')).toBeInTheDocument();
    expect(within(working).getByText('From Friday Write')).toBeInTheDocument();
    const mastered = screen.getByRole('list', { name: 'Mastered' });
    expect(within(mastered).getByText(kidLabel('3.1'))).toBeInTheDocument();
    expect(within(mastered).getByText('Comes back every 6th lesson')).toBeInTheDocument();
  });

  it('shows an old skill key that was never mapped as it is', () => {
    render(<ReviewSkills studentId="s1" skills={[row('mystery')]} addAction={noop} removeAction={noop} />);
    expect(screen.getByText('mystery')).toBeInTheDocument();
  });

  it('says 3rd, not 3th', () => {
    render(<ReviewSkills studentId="s1" skills={[row('3.1', { state: 'mastered', spacing: 3 })]} addAction={noop} removeAction={noop} />);
    expect(screen.getByText('Comes back every 3rd lesson')).toBeInTheDocument();
  });

  it('each skill has a Remove button for this student', () => {
    const { container } = render(<ReviewSkills studentId="s1" skills={[row('4.2')]} addAction={noop} removeAction={noop} />);
    expect(screen.getByRole('button', { name: `Remove ${kidLabel('4.2')}` })).toBeInTheDocument();
    const hidden = [...container.querySelectorAll('input[type=hidden]')].map((i) => `${(i as HTMLInputElement).name}=${(i as HTMLInputElement).value}`);
    expect(hidden).toContain('studentId=s1');
    expect(hidden).toContain('skill=4.2');
  });

  it('shows removed skills as Removed by you, and offers the other ladder codes to add', () => {
    render(<ReviewSkills studentId="s1" skills={[row('4.2'), row('2.2', { state: 'removed', removedByTeacher: true })]} addAction={noop} removeAction={noop} />);
    expect(within(screen.getByRole('list', { name: 'Removed' })).getByText(kidLabel('2.2'))).toBeInTheDocument();
    const select = screen.getByLabelText('Add a skill') as HTMLSelectElement;
    const options = [...select.options].filter((o) => o.value !== '');
    expect(options.map((o) => o.value)).toEqual(LADDER.map((t) => t.code).filter((c) => c !== '4.2'));
    expect(options.find((o) => o.value === '3.1')?.textContent).toBe(kidLabel('3.1'));
    expect(screen.getByRole('button', { name: 'Add' })).toBeInTheDocument();
  });

  it('explains an empty track', () => {
    render(<ReviewSkills studentId="s1" skills={[]} addAction={noop} removeAction={noop} />);
    expect(screen.getByText(/No review skills yet/)).toBeInTheDocument();
  });
});
