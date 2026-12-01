import { test, expect } from '@playwright/test';
import { CLASS, STUDENTS, PLAN } from './fixtures/seed';

// No teacher session here (the e2e auth stand-in in fixtures/fakeAuth.ts isn't running and no email below is on
// TEACHER_EMAILS), so teacher auth must fail closed.
test.describe('teacher side fails closed without a teacher session', () => {
  for (const path of ['/teacher', `/teacher/class/${CLASS.id}`, `/teacher/student/${STUDENTS.mina.id}`,
    '/teacher/plans', `/teacher/editor/${PLAN.lessons.one.id}`, '/teacher/editor/preview', '/teacher/account']) {
    test(`${path} redirects to login`, async ({ page }) => {
      await page.goto(path);
      await expect(page).toHaveURL(/\/teacher\/login$/);
      await expect(page.getByRole('heading', { name: 'Blobby teacher' })).toBeVisible();
      await expect(page).toHaveTitle('Sign in · Blobby teacher');
    });
  }

  test('login gives the same neutral answer for any email', async ({ page }) => {
    for (const email of ['stranger@example.com', 'kyla@example.com']) {
      await page.goto('/teacher/login');
      await page.getByLabel('Email').fill(email);
      await page.getByRole('button', { name: 'Email me a link instead' }).click();
      await expect(page).toHaveURL(/sent=1/);
      await expect(page.getByRole('status')).toHaveText('If that email can sign in, a link is on its way. Check your email.');
    }
  });

  test('login shows email and password sign-in', async ({ page }) => {
    await page.goto('/teacher/login');
    await expect(page.getByLabel('Email')).toBeVisible();
    await expect(page.getByLabel('Password')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Sign in', exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Email me a link instead' })).toBeVisible();
  });

  test('password sign-in fails neutrally without Supabase', async ({ page }) => {
    await page.goto('/teacher/login');
    await page.getByLabel('Email').fill('kyla@example.com');
    await page.getByLabel('Password').fill('whatever1');
    await page.getByRole('button', { name: 'Sign in', exact: true }).click();
    await expect(page).toHaveURL(/error=signin/);
    await expect(page.getByRole('alert').filter({ hasText: "That email and password didn't work." })).toBeVisible();
  });

  test('asking for a link with no email does not claim one was sent', async ({ page }) => {
    await page.goto('/teacher/login');
    await page.getByRole('button', { name: 'Email me a link instead' }).click();
    await page.waitForTimeout(1500);
    await expect(page).not.toHaveURL(/sent=1/);
    await expect(page.getByRole('status')).toHaveCount(0);
  });

  test('a bad callback code goes back to login', async ({ page }) => {
    await page.goto('/teacher/auth/callback?code=nope');
    await expect(page).toHaveURL(/\/teacher\/login/);
  });

  test('kid pages are untouched by the teacher middleware', async ({ page }) => {
    await page.goto('/join');
    await expect(page).toHaveURL(/\/join$/);
  });
});

test('the cards page needs a teacher session', async ({ page }) => {
  await page.goto(`/teacher/class/${CLASS.id}/cards`);
  await expect(page).toHaveURL(/\/teacher\/login$/);
});

test('a card secret that was replaced lands on the friendly problem page', async ({ page }) => {
  await page.goto('/s/an-old-reissued-secret');
  await expect(page).toHaveURL(/\/link-problem$/);
});
