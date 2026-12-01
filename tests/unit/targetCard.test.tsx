import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { TargetCard } from '@/app/teacher/class/[id]/TargetCard';
import { kidLabel, LADDER } from '@/lib/ladder';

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

  it('hides Move on at the end of the ladder', () => {
    const last = LADDER[LADDER.length - 1].code;
    render(<TargetCard classId="c1" code={last} weeks={1} moveOnAction={noop} setTargetAction={noop} />);
    expect(screen.queryByRole('button', { name: /Move on/ })).toBeNull();
    expect(screen.getByText('Do nothing to stay on this target.')).toBeInTheDocument();
  });

  it('with no target yet, still offers Set target… (and no Move on or week line)', () => {
    render(<TargetCard classId="c1" code={null} weeks={null} moveOnAction={noop} setTargetAction={noop} />);
    expect(screen.getByRole('heading', { name: 'No target yet' })).toBeInTheDocument();
    expect(screen.queryByText(/Week \d+ on this target/)).toBeNull();
    expect(screen.queryByRole('button', { name: /Move on/ })).toBeNull();
    expect(screen.queryByText('Do nothing to stay on this target.')).toBeNull();
    const select = screen.getByRole('combobox', { name: 'Set target…' });
    expect(select).toBeRequired();
    expect(select).toHaveValue('');
    expect(screen.getByRole('option', { name: '3.1' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Set' })).toBeInTheDocument();
  });
});
