import { test, expect, type Page } from '@playwright/test';
import type http from 'node:http';
import { NIGHTS } from './fixtures/seed';
import { signInTeacher, startFakeAuth } from './fixtures/fakeAuth';

const { class: CLASS, kid: KID, questions: QUESTIONS } = NIGHTS;

let auth: http.Server;
test.beforeAll(async () => {
  auth = await startFakeAuth();
});
test.afterAll(async () => {
  await new Promise((r) => auth.close(r));
});

const rightCard = (page: Page) => page.locator('[role="status"] [data-result="right"]');
const wrongCard = (page: Page) => page.locator('[role="status"] [data-result="wrong"]');
const bonusTag = (page: Page) => page.getByText('Bonus!', { exact: true });
const choice = (page: Page, text: string) => page.getByRole('button', { name: text, exact: true });

/** The seeded question on screen now (each has its own right sentence). */
async function onScreen(page: Page) {
  await expect(page.locator('[role="status"] [data-result]')).toHaveCount(0);
  for (const q of QUESTIONS) if (await choice(page, q.right).isVisible()) return q;
  throw new Error('none of the seeded questions is on screen');
}

async function answerRight(page: Page, right: string) {
  await choice(page, right).click();
  await expect(rightCard(page)).toBeVisible();
  await page.getByRole('button', { name: 'Next', exact: true }).click();
}

test('a night: one miss comes back, fixed; 10 stars this week; night 2 opens; the teacher moves the class on', async ({ page, context, baseURL }) => {
  await page.goto(`/s/${KID.secret}`);
  await expect(page.getByRole('heading', { name: `Hi, ${KID.name}!` })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Night 1 · you are here' })).toBeVisible();
  await page.getByRole('link', { name: 'Keep going' }).click();
  await expect(page).toHaveURL(/\/night\/1$/);

  // The night is the 4 seeded questions. The bonus question is missed first (so it pays no +2) and the rest are
  // right first try: 10 stars in all.
  const total = QUESTIONS.length;
  let missed: string | null = null;
  for (let n = 1; n <= total; n++) {
    await expect(page.getByRole('progressbar', { name: `Question ${n} of ${total}` })).toBeVisible();
    const q = await onScreen(page);
    if (await bonusTag(page).isVisible()) {
      missed = q.right;
      await choice(page, q.wrong).click();
      await expect(wrongCard(page)).toBeVisible();
      await page.getByRole('button', { name: 'Try again', exact: true }).click();
    }
    await answerRight(page, q.right);
  }
  expect(missed).not.toBeNull();

  // The missed one comes back after the last question.
  await expect(page.getByRole('heading', { name: 'Let\'s try these again' })).toBeVisible();
  await page.getByRole('button', { name: 'Let\'s go' }).click();
  await expect(page.getByText('Try again: 1 left')).toBeVisible();
  await expect(choice(page, missed!)).toBeVisible();
  await answerRight(page, missed!);

  await expect(page.getByRole('heading', { name: 'Night 1 done!' })).toBeVisible();
  await expect(page.getByText('+10 stars')).toBeVisible();
  await expect(page.getByText(/bonus stars/)).toHaveCount(0);
  await expect(page.getByText('You fixed 1 tricky one!')).toBeVisible();
  await expect(page.getByRole('link', { name: 'Next night' })).toHaveAttribute('href', '/night/2');

  // Home: night 1 done (✓), night 2 open.
  await page.getByRole('link', { name: 'Close' }).click();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByRole('link', { name: 'Night 1 · done' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Night 2 · you are here' })).toHaveAttribute('href', '/night/2');
  await expect(page.getByText('4 more nights to finish the week')).toBeVisible();
  await expect(page.getByLabel('My stars: 10 this week')).toBeVisible();

  // My stars: 10 this week, on the board and in the total.
  await page.goto('/stars');
  await expect(page.getByTestId('you-line')).toHaveText('You: 10 ⭐ this week');
  await expect(page.getByText('10 stars earned so far')).toBeVisible();

  // The teacher: Move on from 3.1, and the card offers the next rung.
  await signInTeacher(context, baseURL!);
  await page.goto(`/teacher/class/${CLASS.id}`);
  await expect(page.getByRole('button', { name: 'Move on to 3.2' })).toBeVisible();
  await page.getByRole('button', { name: 'Move on to 3.2' }).click();
  await expect(page.getByRole('button', { name: 'Move on to 3.3' })).toBeVisible();
  await expect(page.getByText('Earlier targets: 3.1')).toBeVisible();
});
