import { copy } from '../frontend/src/lib/copy';
import { PARAGRAPH, box, expect, firstDraft, getFeedbackButton, pickGrade, test } from './fixtures';

test.describe('dark mode', () => {
  test.use({ colorScheme: 'dark' });

  test('axe passes on home, the writing panel, a draft with changes, a message and a dialog', async ({
    page,
    axe,
  }) => {
    await page.goto('/');
    expect(await page.evaluate(() => matchMedia('(prefers-color-scheme: dark)').matches)).toBe(true);
    await axe('first visit');
    await firstDraft(page, PARAGRAPH);
    await page.getByRole('button', { name: 'Start Draft 2' }).click();
    await axe('writing panel with the carried fix');
    await box(page).fill(`${PARAGRAPH} [stub:not_writing]`);
    await getFeedbackButton(page).click();
    await expect(page.getByTestId('message')).toBeVisible();
    await axe('a message');
    await box(page).fill(`${PARAGRAPH} The yard was full of branches.`);
    await getFeedbackButton(page).click();
    await expect(page.getByTestId('ready')).toHaveText('Feedback on Draft 2 is ready.');
    await axe('a draft with changes');
    await page.getByRole('tabpanel').getByRole('button', { name: 'Delete draft' }).click();
    await axe('a dialog');
    await page.getByRole('dialog').getByRole('button', { name: 'Keep it' }).click();
    await page.goto('/');
    await axe('home');
  });
});

test.describe('reduced motion', () => {
  test.use({ reducedMotion: 'reduce' });

  test('the feedback parts appear at once and the status text replaces the dots', async ({ page }) => {
    let release: () => void = () => {};
    const held = new Promise<void>((resolve) => (release = resolve));
    await page.route('**/api/feedback', async (route) => {
      await held;
      await route.continue();
    });
    await page.goto('/');
    await box(page).fill(PARAGRAPH);
    await pickGrade(page, 6);
    await getFeedbackButton(page).click();

    const status = page.getByTestId('status');
    await expect(status).toContainText(copy.waiting);
    await expect(status.locator('.dots')).toBeHidden();
    release();

    const parts = page.getByTestId('feedback').locator('.part');
    await expect(parts).toHaveCount(3);
    const opacities = await parts.evaluateAll((els) => els.map((el) => getComputedStyle(el).opacity));
    expect(opacities).toEqual(['1', '1', '1']);
  });

  test('without reduced motion the dots show while waiting', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    let release: () => void = () => {};
    const held = new Promise<void>((resolve) => (release = resolve));
    await page.route('**/api/feedback', async (route) => {
      await held;
      await route.continue();
    });
    await page.goto('/');
    await box(page).fill(PARAGRAPH);
    await pickGrade(page, 6);
    await getFeedbackButton(page).click();
    await expect(page.getByTestId('status').locator('.dots')).toBeVisible();
    release();
    await expect(page.getByTestId('feedback')).toBeVisible();
  });
});
