import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { trickyToday } from '@/lib/tricky';
import { TrickyToday } from '@/app/(kid)/lesson/[id]/TrickyToday';
import { QuestionPlayer } from '@/components/questions/QuestionPlayer';
import type { NonWatchQuestion } from '@/lib/questions/schema';

vi.mock('@/lib/sound', async (orig) => ({ ...(await orig<typeof import('@/lib/sound')>()), playSound: vi.fn() }));
vi.mock('@/components/usePracticePing', async (orig) => ({ ...(await orig<typeof import('@/components/usePracticePing')>()), markActive: vi.fn() }));
vi.mock('next/link', () => ({ default: ({ children, href, ...p }: { children: React.ReactNode; href: string }) => <a href={href} {...p}>{children}</a> }));

describe('trickyToday', () => {
  it('lists codes missed 2 or more times, most missed first, at most 2', () => {
    const answers = [
      { skill: '5.3', right: false }, { skill: '5.3', right: false }, { skill: '5.3', right: false },
      { skill: '4.2', right: false }, { skill: '4.2', right: false },
      { skill: '3.1', right: false }, { skill: '3.1', right: false },
      { skill: '2.2', right: false }, { skill: '2.2', right: true },
      { skill: null, right: false }, { skill: null, right: false },
    ];
    expect(trickyToday(answers)).toEqual(['5.3', '4.2']);
  });
  it('ignores old skill keys and unknown codes, and gives nothing for a good lesson', () => {
    expect(trickyToday([{ skill: 'past-tense', right: false }, { skill: 'past-tense', right: false }])).toEqual([]);
    expect(trickyToday([{ skill: '3.0', right: false }, { skill: '3.0', right: false }])).toEqual([]);
    expect(trickyToday([{ skill: '2.2', right: true }])).toEqual([]);
  });
});

describe('TrickyToday card', () => {
  it('names each tricky code with its kid label, with Practice again', () => {
    render(<TrickyToday skills={['3.1']} />);
    expect(screen.getByText('Tricky today')).toBeInTheDocument();
    expect(screen.getByText('3.1 · I can tell one from more than one (singular / plural).')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Practice again: 3.1 · I can tell one from more than one (singular / plural).' }))
      .toHaveAttribute('href', '/practice?skill=3.1');
  });
  it('cheers when nothing was tricky, with no scores', () => {
    const { container } = render(<TrickyToday skills={[]} />);
    expect(screen.getByText('Nothing tricky today!')).toBeInTheDocument();
    expect(container.textContent).not.toMatch(/\d/);
  });
});

describe('Just for you label', () => {
  const pick: NonWatchQuestion = { type: 'pick_one', prompt: 'Pick.', choices: ['went', 'goed'], answer: 0 };
  it('shows on review questions only', () => {
    const { rerender } = render(<QuestionPlayer questions={[{ id: 'q1', question: pick, forYou: true }]} onAnswer={vi.fn()} onFinish={vi.fn()} blobColor="mint" stars={0} />);
    expect(screen.getByText('Just for you')).toBeInTheDocument();
    rerender(<QuestionPlayer questions={[{ id: 'q2', question: pick }]} onAnswer={vi.fn()} onFinish={vi.fn()} blobColor="mint" stars={0} />);
    expect(screen.queryByText('Just for you')).toBeNull();
  });
});
