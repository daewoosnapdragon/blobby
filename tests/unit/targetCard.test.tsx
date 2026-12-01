import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { TargetCard } from '@/app/teacher/class/[id]/TargetCard';
import { kidLabel } from '@/lib/ladder';

const noop = async () => {};

describe('TargetCard', () => {
  it('shows the label, week, Move on and the stay line', () => {
    render(<TargetCard classId="c1" code="3.1" weeks={2} moveOnAction={noop} setTargetAction={noop} />);
    expect(screen.getByText(kidLabel('3.1'))).toBeInTheDocument();
    expect(screen.getByText('Week 2 on this target')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Move on to 3.2' })).toBeInTheDocument();
    expect(screen.getByText('Do nothing to stay on this target.')).toBeInTheDocument();
    expect(screen.getByRole('combobox', { name: 'Set target…' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Set' })).toBeInTheDocument();
  });
});
