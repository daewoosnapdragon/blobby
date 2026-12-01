import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { PlayerQuestion } from '@/components/questions/QuestionPlayer';
import { QuestionPlayer } from '@/components/questions/QuestionPlayer';

vi.mock('@/lib/sound', async (orig) => ({ ...(await orig<typeof import('@/lib/sound')>()), playSound: vi.fn() }));

const mk = (id: string): PlayerQuestion => ({
  id,
  question: { type: 'pick_one', prompt: `Prompt ${id}`, choices: [`${id} right`, `${id} wrong`], answer: 0 },
});
const qs = [mk('a'), mk('b'), mk('c')];
const btn = (n: string | RegExp) => screen.getByRole('button', { name: n });
const right = (id: string) => { fireEvent.click(btn(`${id} right`)); fireEvent.click(btn('Next')); };
const wrongThenRight = (id: string) => {
  fireEvent.click(btn(`${id} wrong`));
  fireEvent.click(btn('Try again'));
  right(id);
};

function setup(comeback: boolean) {
  const onAnswer = vi.fn();
  const onFinish = vi.fn();
  render(<QuestionPlayer questions={qs} comeback={comeback} onAnswer={onAnswer} onFinish={onFinish} blobColor="mint" stars={0} />);
  return { onAnswer, onFinish };
}
afterEach(cleanup);

describe('comeback round', () => {
  it('replays a first-try miss after the last question and finishes with fixed 1', () => {
    const { onAnswer, onFinish } = setup(true);
    right('a');
    wrongThenRight('b');
    right('c');
    expect(onFinish).not.toHaveBeenCalled();
    expect(screen.getByRole('heading', { name: "Let's try these again" })).toBeTruthy();
    fireEvent.click(btn("Let's go"));
    expect(screen.getByRole('progressbar').getAttribute('aria-label')).toBe('Try again: 1 left');
    expect(screen.getAllByText('Prompt b').length).toBeGreaterThan(0);
    right('b');
    expect(onFinish).toHaveBeenCalledTimes(1);
    expect(onFinish.mock.calls[0][1]).toEqual({ fixed: 1 });
    expect(onAnswer).toHaveBeenCalledTimes(3);
  });

  it('a miss in the replay sends it to the back; finish only after a first-try right', () => {
    const { onAnswer, onFinish } = setup(true);
    wrongThenRight('a');
    right('b');
    right('c');
    fireEvent.click(btn("Let's go"));
    wrongThenRight('a');
    expect(onFinish).not.toHaveBeenCalled();
    expect(screen.getAllByText('Prompt a').length).toBeGreaterThan(0);
    right('a');
    expect(onFinish.mock.calls[0][1]).toEqual({ fixed: 1 });
    expect(onAnswer).toHaveBeenCalledTimes(3);
  });

  it('shows "Try again: N left" as visible text during the replay', () => {
    setup(true);
    wrongThenRight('a');
    wrongThenRight('b');
    right('c');
    fireEvent.click(btn("Let's go"));
    expect(screen.getByText('Try again: 2 left')).toBeVisible();
    expect(screen.getByRole('progressbar').getAttribute('aria-label')).toBe('Try again: 2 left');
    right('a');
    expect(screen.getByText('Try again: 1 left')).toBeVisible();
  });

  it('with no misses it finishes right after the last question', () => {
    const { onFinish } = setup(true);
    right('a'); right('b'); right('c');
    expect(onFinish).toHaveBeenCalledTimes(1);
    expect(screen.queryByText("Let's try these again")).toBeNull();
  });

  it('without comeback, onFinish follows the last question', () => {
    const { onFinish } = setup(false);
    right('a');
    wrongThenRight('b');
    right('c');
    expect(onFinish).toHaveBeenCalledTimes(1);
    expect(onFinish.mock.calls[0][1]).toBeUndefined();
    expect(screen.queryByText("Let's try these again")).toBeNull();
  });
});
