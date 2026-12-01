import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { NonWatchQuestion } from '@/lib/questions/schema';
import { FillBlank } from '@/components/questions/FillBlank';

type FB = Extract<NonWatchQuestion, { type: 'fill_blank' }>;
const mk = (before: string, after: string): FB => ({
  type: 'fill_blank',
  before,
  after,
  choices: ['dogs', 'cats'],
  answer: 0,
});
const sentence = () => document.querySelector('p')!.textContent!.replace('blank', '');

afterEach(cleanup);

describe('FillBlank spacing', () => {
  it.each([['.'], [','], ['?'], ['!'], ['”']])('no space before "%s" after the blank', (p) => {
    render(<FillBlank q={mk('I see two', p)} status="idle" onAnswer={vi.fn()} />);
    expect(sentence()).toBe(`I see two ${p}`);
  });

  it('no space before punctuation once the blank is filled', () => {
    const { rerender } = render(<FillBlank q={mk('I see two', '.')} status="idle" onAnswer={vi.fn()} />);
    fireEvent.click(screen.getByRole('button', { name: 'dogs' }));
    rerender(<FillBlank q={mk('I see two', '.')} status="right" onAnswer={vi.fn()} />);
    expect(document.querySelector('p')!.textContent).toBe('I see two dogs.');
  });

  it('keeps a space before a normal word', () => {
    render(<FillBlank q={mk('I see', 'at the park.')} status="idle" onAnswer={vi.fn()} />);
    expect(sentence()).toBe('I see  at the park.');
  });

  it('no space after an opening quote before the blank', () => {
    render(<FillBlank q={mk('She said “', 'is nice.')} status="idle" onAnswer={vi.fn()} />);
    expect(sentence()).toBe('She said “ is nice.');
  });
});
