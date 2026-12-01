import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { StarsView, earnedLine } from '@/app/(kid)/stars/StarsView';
import { rankBoard, type BoardRow } from '@/lib/board';

const kid = (id: string, displayName: string, stars: number): BoardRow => ({ id, displayName, blobColor: 'mint', stars });
const rows = [kid('a', 'Nova', 30), kid('b', 'Finn', 20), kid('c', 'Milo', 20), kid('d', 'Otto', 10), kid('e', 'Ruby', 5), kid('f', 'Theo', 2), kid('g', 'Pip', 0)];

describe('My stars page', () => {
  it('shows the top 5 places with name and stars, and the kid’s own line', () => {
    render(<StarsView board={rankBoard(rows, 'b')} total={512} viewerId="b" />);
    const board = screen.getAllByTestId('board-row').map((r) => r.textContent);
    expect(board).toEqual([
      'Place 1Nova30 stars', 'Place 2Finn20 stars', 'Place 2Milo20 stars', 'Place 4Otto10 stars', 'Place 5Ruby5 stars',
    ]);
    expect(screen.getByTestId('you-line')).toHaveTextContent('You: 20 ⭐ this week');
    expect(screen.getByText('512 stars earned so far')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'This week' })).toBeInTheDocument();
  });

  it('a kid outside the top sees only their own number, never a place', () => {
    render(<StarsView board={rankBoard(rows, 'f')} total={40} viewerId="f" />);
    expect(screen.queryByText('Theo')).toBeNull();
    expect(screen.getByTestId('you-line')).toHaveTextContent('You: 2 ⭐ this week');
    expect(document.body.textContent).not.toMatch(/Place 6|6th/);
  });

  it('says so when nobody has stars yet this week', () => {
    render(<StarsView board={rankBoard([kid('g', 'Pip', 0)], 'g')} total={0} viewerId="g" />);
    expect(screen.getByText('No stars yet this week.')).toBeInTheDocument();
    expect(screen.getByTestId('you-line')).toHaveTextContent('You: 0 ⭐ this week');
    expect(screen.getByText('0 stars earned so far')).toBeInTheDocument();
  });

  it('earnedLine says 1 star, not 1 stars', () => {
    expect(earnedLine(1)).toBe('1 star earned so far');
    expect(earnedLine(512)).toBe('512 stars earned so far');
  });
});
