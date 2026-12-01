import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { NightData, WeekNights } from '@/lib/db/nights';
import type { HomeData } from '@/lib/db/kid';

vi.mock('@/lib/sound', async (orig) => ({ ...(await orig<typeof import('@/lib/sound')>()), playSound: vi.fn() }));
vi.mock('@/components/usePracticePing', async (orig) => ({ ...(await orig<typeof import('@/components/usePracticePing')>()), usePracticePing: vi.fn(), markActive: vi.fn() }));
vi.mock('next/link', () => ({ default: ({ children, href, ...p }: { children: React.ReactNode; href: string }) => <a href={href} {...p}>{children}</a> }));
const refresh = vi.fn();
vi.mock('next/navigation', () => ({
  useRouter: () => ({ refresh, push: vi.fn() }),
  redirect: vi.fn((to: string) => { throw new Error(`redirect ${to}`); }),
  notFound: vi.fn(() => { throw new Error('not found'); }),
}));

const KID = '00000000-0000-4000-8000-000000000002';
const NIGHT_ID = '00000000-0000-4000-8000-0000000000a1';
const NIGHT_B = '00000000-0000-4000-8000-0000000000b2';
const OTHER_KID = '00000000-0000-4000-8000-000000000003';

// ---- server data, mocked per test --------------------------------------------------------------------
const home: HomeData = {
  student: { id: KID, displayName: 'Mina', blobColor: 'mint' },
  weekStars: 40,
  plan: { id: 'p1', title: 'Spring plan' },
  weeks: [{ id: 'w1', number: 1, skill: 'be', opensOn: null, open: true, done: false, lessons: [{ id: 'l1', title: 'L1', done: false }] }],
  currentWeekId: 'w1',
};
let weekNights: WeekNights;
const fresh = (): WeekNights => ({
  weekStart: '2026-11-30',
  target: { code: '3.1', label: '3.1 · I can do it' },
  nights: [1, 2, 3, 4, 5].map((position) => ({ position, done: false, open: position === 1 })),
});
vi.mock('@/lib/db/kid', async () => ({
  NotFoundError: class NotFoundError extends Error {},
  studentFromRequest: vi.fn(async () => ({ id: KID, blob_color: 'mint' })),
  getHome: vi.fn(async () => home),
  practiceAvailable: vi.fn(async () => true),
}));
const openNight = vi.fn();
vi.mock('@/lib/db/nights', async () => ({
  NIGHTS_PER_WEEK: 5,
  getWeekNights: vi.fn(async () => weekNights),
  openNight: (...a: unknown[]) => openNight(...a),
}));

// ---- the kid APIs ------------------------------------------------------------------------------------
const calls: { url: string; body: unknown }[] = [];
const okComplete = { status: 200, data: { starsAwarded: 12, weekDone: false, nightStars: 10, bonusStars: 2, weekStars: 32, studentId: KID } };
let completeRes: { status: number; data: unknown } = okComplete;
vi.mock('@/lib/kidApi', async (orig) => ({
  ...(await orig<typeof import('@/lib/kidApi')>()),
  postWithRetry: vi.fn(async (url: string, body: unknown) => {
    calls.push({ url, body });
    if (url === '/api/attempt') return { status: 200, data: { starsAwarded: 0, studentId: KID } };
    return completeRes;
  }),
}));

import Home from '@/app/(kid)/page';
import NightPage from '@/app/(kid)/night/[position]/page';
import { NightDone } from '@/app/(kid)/night/[position]/NightDone';
import { NightScreen } from '@/app/(kid)/night/[position]/NightScreen';

beforeEach(() => {
  weekNights = fresh();
  calls.length = 0;
  refresh.mockClear();
  openNight.mockReset();
  completeRes = okComplete;
});

async function renderHome() {
  render(await Home({ searchParams: Promise.resolve({}) }));
}

describe('home with a class target', () => {
  it('shows the target and 5 night tiles: night 1 links to /night/1, nights 2-5 are locked', async () => {
    await renderHome();
    expect(screen.getByRole('heading', { name: '3.1 · I can do it' })).toBeInTheDocument();
    const rail = screen.getByTestId('week-rail');
    for (const n of [1, 2, 3, 4, 5]) expect(within(rail).getByText(new RegExp(`^Night ${n}`))).toBeInTheDocument();
    const links = within(rail).getAllByRole('link');
    expect(links.map((a) => a.getAttribute('href'))).toEqual(['/night/1']);
    expect(screen.getByText('5 more nights to finish the week')).toBeInTheDocument();
    // the practice and stamps cards stay
    expect(screen.getByRole('link', { name: /Free practice/ })).toHaveAttribute('href', '/practice');
    expect(screen.getByRole('link', { name: /My stamps/ })).toHaveAttribute('href', '/stamps');
    // not the plan view
    expect(screen.queryByText('Spring plan')).toBeNull();
  });

  it('done nights are checked and linked, the next one is highlighted, and the count goes down', async () => {
    weekNights.nights = weekNights.nights.map((n) => ({ ...n, done: n.position <= 2, open: n.position <= 3 }));
    await renderHome();
    const rail = screen.getByTestId('week-rail');
    expect(within(rail).getAllByRole('link').map((a) => a.getAttribute('href'))).toEqual(['/night/1', '/night/2', '/night/3']);
    expect(within(rail).getByText('Night 3 · you are here')).toBeInTheDocument();
    expect(screen.getByText('3 more nights to finish the week')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Keep going/ })).toHaveAttribute('href', '/night/3');
  });

  it('one night left is singular; all 5 done is "Week done!"', async () => {
    weekNights.nights = weekNights.nights.map((n) => ({ ...n, done: n.position <= 4, open: true }));
    await renderHome();
    expect(screen.getByText('1 more night to finish the week')).toBeInTheDocument();
    act(() => { document.body.innerHTML = ''; });
    weekNights.nights = weekNights.nights.map((n) => ({ ...n, done: true, open: true }));
    await renderHome();
    expect(screen.getByText('Week done!')).toBeInTheDocument();
  });

  it('with no target it shows the plan view', async () => {
    weekNights.target = null;
    await renderHome();
    expect(screen.getByText('Spring plan')).toBeInTheDocument();
    expect(screen.queryByText(/^Night 1/)).toBeNull();
  });
});

const saved = { kind: 'saved' as const, firstTime: true, starsBefore: 20, starsAfter: 32, nightStars: 10, bonusStars: 2, weekBonus: 0 };

describe('NightDone', () => {
  const base = { name: 'Mina', color: 'mint' as const, stars: 20, onRetry: () => {}, position: 2 };
  afterEach(() => { document.body.innerHTML = ''; });

  it('shows the stars, the fixed line (plural), the Tricky today card and Next night', () => {
    render(<NightDone {...base} state={saved} fixed={4} tricky={['3.1']} />);
    expect(screen.getByText('+10 stars')).toBeInTheDocument();
    expect(screen.getByText('+2 bonus stars')).toBeInTheDocument();
    expect(screen.getByText('You fixed 4 tricky ones!')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Tricky today' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Next night/ })).toHaveAttribute('href', '/night/3');
  });

  it('fixed 1 is singular', () => {
    render(<NightDone {...base} state={saved} fixed={1} />);
    expect(screen.getByText('You fixed 1 tricky one!')).toBeInTheDocument();
  });

  it('fixed 0 shows no fixed line', () => {
    render(<NightDone {...base} state={saved} fixed={0} />);
    expect(screen.queryByText(/You fixed/)).toBeNull();
    expect(screen.getByText('Nothing tricky today!')).toBeInTheDocument();
  });

  it('night 5 goes Home, and a finished week says so', () => {
    render(<NightDone {...base} position={5} state={{ ...saved, weekBonus: 10 }} fixed={0} />);
    expect(screen.getByRole('link', { name: /^Home/ })).toHaveAttribute('href', '/');
    expect(screen.getByText('+10 stars for finishing the week!')).toBeInTheDocument();
  });

  it('a redo says "Nice practice!" with no stars', () => {
    render(<NightDone {...base} state={{ ...saved, firstTime: false }} fixed={0} />);
    expect(screen.getByText('Nice practice!')).toBeInTheDocument();
    expect(screen.queryByText(/\+\d+ stars/)).toBeNull();
  });
});

const nightData = (questions: NightData['questions']): NightData => ({
  student: { id: KID, displayName: 'Mina', blobColor: 'mint', grade: 3 },
  weekStars: 20,
  night: { id: NIGHT_ID, position: 1, weekStart: '2026-11-30', done: false },
  target: { code: '3.1', label: '3.1 · I can do it' },
  questions,
});
const pick = (id: string, code = '3.1') => ({
  id, audio: {}, skill: code, question: { type: 'pick_one' as const, prompt: `Prompt ${id}`, choices: [`${id} right`, `${id} wrong`], answer: 0 },
});
const btn = (n: string | RegExp) => screen.getByRole('button', { name: n });

describe('NightScreen', () => {
  afterEach(() => { document.body.innerHTML = ''; });

  it('an empty night says homework is on the way, with a Home button', () => {
    render(<NightScreen data={nightData([])} />);
    expect(screen.getByText('Homework is on the way. Check back soon!')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Home/ })).toHaveAttribute('href', '/');
  });

  it('shows the target at the top, replays misses, records lesson attempts with a runId, then completes the night', async () => {
    render(<NightScreen data={nightData([pick('a'), pick('b')])} />);
    expect(screen.getByText('3.1 · I can do it')).toBeInTheDocument();
    fireEvent.click(btn('a wrong'));
    fireEvent.click(btn('Try again'));
    fireEvent.click(btn('a right'));
    fireEvent.click(btn('Next'));
    fireEvent.click(btn('b right'));
    fireEvent.click(btn('Next'));
    fireEvent.click(btn("Let's go"));
    fireEvent.click(btn('a right'));
    fireEvent.click(btn('Next'));
    await waitFor(() => expect(calls.map((c) => c.url)).toEqual(['/api/attempt', '/api/attempt', '/api/night-complete']));
    const attempt = calls[0].body as { context: string; runId: string };
    expect(attempt.context).toBe('lesson');
    expect(attempt.runId).toMatch(/^[0-9a-f-]{36}$/);
    expect(calls[2].body).toEqual({ nightId: NIGHT_ID, runId: attempt.runId });
    expect(await screen.findByText('+10 stars')).toBeInTheDocument();
    expect(screen.getByText('You fixed 1 tricky one!')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Next night/ })).toHaveAttribute('href', '/night/2');
    expect(refresh).not.toHaveBeenCalled();
  });
});

describe('NightScreen after a sibling switch', () => {
  afterEach(() => { document.body.innerHTML = ''; });
  const playOne = () => { fireEvent.click(btn('a right')); fireEvent.click(btn('Next')); };

  it('a completion naming another kid refreshes the page', async () => {
    completeRes = { status: 200, data: { ...okComplete.data, studentId: OTHER_KID, starsAwarded: 10, bonusStars: 0 } };
    render(<NightScreen data={nightData([pick('a')])} />);
    playOne();
    await waitFor(() => expect(refresh).toHaveBeenCalled());
    expect(screen.queryByText(/didn’t save/)).toBeNull();
  });

  it('a 404 from night-complete refreshes instead of blaming the internet', async () => {
    completeRes = { status: 404, data: null };
    render(<NightScreen data={nightData([pick('a')])} />);
    playOne();
    await waitFor(() => expect(refresh).toHaveBeenCalled());
    await act(async () => {});
    expect(screen.queryByText(/didn’t save/)).toBeNull();
    expect(screen.queryByRole('button', { name: 'Try again' })).toBeNull();
  });
});

describe('night page', () => {
  afterEach(() => { document.body.innerHTML = ''; });
  const page = (position: string) => NightPage({ params: Promise.resolve({ position }), searchParams: Promise.resolve({}) });

  it('rejects a position that is not a whole number before opening a night', async () => {
    for (const p of ['abc', '1.5', '2x', '']) await expect(page(p)).rejects.toThrow('not found');
    expect(openNight).not.toHaveBeenCalled();
  });

  it('opens the night by its number', async () => {
    openNight.mockResolvedValue(nightData([pick('a')]));
    render(await page('1'));
    expect(openNight).toHaveBeenCalledWith(KID, 1);
    expect(screen.getByText('3.1 · I can do it')).toBeInTheDocument();
  });

  it('a locked night is not open, with a way back home', async () => {
    const { NotFoundError } = await import('@/lib/db/kid');
    openNight.mockRejectedValue(new NotFoundError('night'));
    render(await page('3'));
    expect(screen.getByText('This isn’t open yet')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Back home/ })).toHaveAttribute('href', '/');
    // the parent note talks about homework, not a lesson (수업)
    const { koKid } = await import('@/lib/copy.ko');
    expect(screen.getByText(koKid.notOpenNight)).toBeInTheDocument();
    expect(screen.queryByText(/수업/)).toBeNull();
  });

  it('a refresh that brings another night (another kid) starts a fresh play', async () => {
    openNight.mockResolvedValue(nightData([pick('a'), pick('b')]));
    const { rerender } = render(await page('1'));
    fireEvent.click(btn('a wrong')); // a first-try miss queued for the comeback round
    fireEvent.click(btn('Try again'));
    fireEvent.click(btn('a right'));
    fireEvent.click(btn('Next'));
    expect(screen.getAllByText('Prompt b').length).toBeGreaterThan(0);
    const other = nightData([pick('x'), pick('y')]);
    openNight.mockResolvedValue({ ...other, student: { ...other.student, id: OTHER_KID }, night: { ...other.night, id: NIGHT_B } });
    rerender(await page('1'));
    // B's night from its first question, not A's place in the night
    expect(screen.getAllByText('Prompt x').length).toBeGreaterThan(0);
    fireEvent.click(btn('x right'));
    fireEvent.click(btn('Next'));
    fireEvent.click(btn('y right'));
    fireEvent.click(btn('Next'));
    // no comeback round carried over from A's miss
    expect(screen.queryByText("Let's try these again")).toBeNull();
  });
});
