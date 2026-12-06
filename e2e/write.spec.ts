import { randomUUID } from 'node:crypto';
import { copy } from '../frontend/src/lib/copy';
import {
  API,
  PARAGRAPH,
  box,
  expect,
  feedbackRequests,
  getFeedbackButton,
  pickGrade,
  test,
} from './fixtures';

test('home opens with no console errors and no axe violations in either mode', async ({ page, axe }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await axe('home, first visit');
});

test('1. first visit: write, pick a grade and get feedback in three labeled parts', async ({ page, axe }) => {
  const health = page.waitForRequest((r) => r.url() === `${API}/api/health`);
  await page.goto('/');
  await health;

  await expect(page.getByText(copy.firstVisitIntro)).toBeVisible();
  await expect(page.getByText(copy.aiNote)).toBeVisible();
  await expect(page.getByText(copy.storageNote)).toBeVisible();
  await axe('first visit');

  await box(page).click();
  await page.keyboard.type('M');
  await expect(page).toHaveURL(/\/pieces\/[0-9a-f-]{36}$/);
  await expect(box(page)).toBeFocused();
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('learnlift')!));
  expect(saved.pieces).toHaveLength(1);
  expect(saved.pieces[0].unsent).toBe('M');

  await page.keyboard.type(PARAGRAPH.slice(1));
  await expect(box(page)).toBeFocused();
  await pickGrade(page, 7);
  await axe('writing Draft 1');
  await getFeedbackButton(page).click();

  const feedback = page.getByTestId('feedback');
  await expect(feedback).toBeVisible();
  await expect(feedback.getByRole('heading', { level: 3 })).toHaveText([
    "What's working",
    'One thing to fix',
    'A next step',
  ]);
  await expect(feedback.locator('q').first()).toHaveText('My dog Biscuit barked');
  await expect(page.getByRole('tabpanel')).toBeFocused();
  await expect(page.getByTestId('ready')).toHaveText('Feedback on Draft 1 is ready.');
  await axe('Draft 1 feedback');
});

test("5. over the limit and empty text don't send, and the API turns away 1,001 characters", async ({
  page,
  request,
  axe,
}) => {
  const sent = feedbackRequests(page);
  await page.goto('/');
  await pickGrade(page, 6);

  await getFeedbackButton(page).click({ force: true });
  await expect(page.getByTestId('send-hint')).toHaveText(copy.cantSendEmpty);

  await box(page).fill('a'.repeat(1012));
  await expect(page.getByTestId('counter')).toHaveText('12 characters over the limit');
  await expect(box(page)).toHaveValue('a'.repeat(1012));
  await expect(getFeedbackButton(page)).toHaveAttribute('aria-disabled', 'true');
  await getFeedbackButton(page).click({ force: true });
  await expect(page.getByTestId('send-hint')).toHaveText(copy.cantSendTooLong);
  await axe('over the limit');

  await box(page).fill('   \n  ');
  await getFeedbackButton(page).click({ force: true });
  await expect(page.getByTestId('send-hint')).toHaveText(copy.cantSendEmpty);
  expect(sent).toHaveLength(0);

  const response = await request.post(`${API}/api/feedback`, {
    data: { text: 'a'.repeat(1001), grade: 7, previous_fix: null },
    headers: { 'X-Client-Id': randomUUID() },
  });
  expect(response.status()).toBe(422);
  expect(await response.json()).toEqual({ outcome: 'error', error: 'too_long' });
});

test('8. pressing Get feedback twice quickly sends one request', async ({ page }) => {
  const sent = feedbackRequests(page);
  await page.route('**/api/feedback', async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 500));
    await route.continue();
  });
  await page.goto('/');
  await box(page).fill(PARAGRAPH);
  await pickGrade(page, 8);
  await getFeedbackButton(page).dblclick();
  await getFeedbackButton(page).click({ force: true });
  await expect(page.getByTestId('feedback')).toBeVisible();
  expect(sent).toHaveLength(1);
});

test('9. a slow response shows the getting-ready message, with the box read-only', async ({ page, axe }) => {
  await page.route('**/api/feedback', async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 6000));
    await route.continue();
  });
  await page.goto('/');
  await box(page).fill(PARAGRAPH);
  await pickGrade(page, 7);
  await getFeedbackButton(page).click();

  const status = page.getByTestId('status');
  await expect(status).toContainText(copy.waiting);
  await expect(getFeedbackButton(page)).toHaveText('Getting feedback…');
  await expect(getFeedbackButton(page)).toHaveAttribute('aria-disabled', 'true');
  await expect(box(page)).toHaveAttribute('readonly', '');
  await expect(status).not.toContainText(copy.waitingLong);
  await expect(status).toContainText(copy.waitingLong, { timeout: 7000 });
  await axe('waiting, getting ready');
  await expect(page.getByTestId('feedback')).toBeVisible({ timeout: 15000 });
});
