import { afterEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { ClassListView } from '@/app/teacher/views';
import type { StudentStats } from '@/lib/stats';

const row = (studentId: string, displayName: string, stars: { week: number; last: number; total: number }): StudentStats => ({
  studentId, displayName, blobColor: 'mint', weekStars: stars.week, lastWeekStars: stars.last, stars: stars.total,
  daysPracticed: 3, secondsPracticed: 600, weeksDone: 1, lastSkill: 'Plurals',
});
const rows = [
  row('s1', 'Mina', { week: 12, last: 40, total: 90 }),
  row('s2', 'Leo', { week: 0, last: 52, total: 60 }),
  row('s3', 'Jun', { week: 5, last: 0, total: 5 }),
];

afterEach(() => vi.restoreAllMocks());

describe('teacher class page', () => {
  it('notes that days and time include the in-class test weeks', () => {
    render(<ClassListView classId="c1" className="Snapdragon G1" classCode="ABC234" rows={rows.slice(0, 1)} sort="name" />);
    expect(screen.getByText('Days and time include the in-class test weeks.')).toBeInTheDocument();
  });

  it('shows This week, Last week and Total star columns for each kid', () => {
    render(<ClassListView classId="c1" className="Snapdragon G1" classCode="ABC234" rows={rows} sort="name" />);
    const headers = screen.getAllByRole('columnheader').map((h) => h.textContent);
    expect(headers).toEqual(expect.arrayContaining(['This week', 'Last week', 'Total']));
    expect(headers.indexOf('This week')).toBeLessThan(headers.indexOf('Last week'));
    expect(headers.indexOf('Last week')).toBeLessThan(headers.indexOf('Total'));
    const mina = screen.getByRole('row', { name: /Mina/ });
    expect(within(mina).getAllByRole('cell').slice(0, 3).map((c) => c.textContent)).toEqual(['12', '40', '90']);
    expect(screen.getByText("Enter last week's stars in Pokémon Classroom on Monday.")).toBeInTheDocument();
  });

  it('Copy last week puts name<TAB>stars lines on the clipboard, in the order shown', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
    render(<ClassListView classId="c1" className="Snapdragon G1" classCode="ABC234" rows={rows} sort="name" />);
    fireEvent.click(screen.getByRole('button', { name: 'Copy last week' }));
    // sorted by name: Jun, Leo, Mina
    expect(writeText).toHaveBeenCalledWith('Jun\t0\nLeo\t52\nMina\t40');
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('Copied'));
  });

  it('copies in star order when the list is sorted by stars', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
    render(<ClassListView classId="c1" className="Snapdragon G1" classCode="ABC234" rows={rows} sort="stars" />);
    fireEvent.click(screen.getByRole('button', { name: 'Copy last week' }));
    expect(writeText).toHaveBeenCalledWith('Mina\t40\nLeo\t52\nJun\t0');
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('Copied'));
  });
});
