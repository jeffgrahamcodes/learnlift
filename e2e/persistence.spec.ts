import { copy } from '../frontend/src/lib/copy';
import { PARAGRAPH, box, expect, firstDraft, getFeedbackButton, pickGrade, test } from './fixtures';

test('3. unsent text, drafts and feedback survive a reload and a new browser', async ({ page, browser }) => {
  await firstDraft(page, PARAGRAPH);
  await page.getByRole('button', { name: 'Start Draft 2' }).click();
  await box(page).fill('Unsent words for Draft 2.');
  const address = page.url();

  await page.reload();
  const tabs = page.getByRole('tab');
  await expect(tabs.first()).toContainText('Writing now');
  await expect(tabs.first()).toHaveAttribute('aria-selected', 'true');
  await expect(box(page)).toHaveValue('Unsent words for Draft 2.');
  await tabs.nth(1).click();
  await expect(page.getByTestId('feedback').locator('q')).toHaveText('My dog Biscuit barked');

  // A new browser with the same storage, as after closing and reopening it
  const context = await browser.newContext({
    storageState: await page.context().storageState(),
    viewport: { width: 1366, height: 768 },
  });
  const again = await context.newPage();
  const errors: string[] = [];
  again.on('console', (msg) => msg.type() === 'error' && errors.push(msg.text()));
  await again.goto(address);
  await expect(again.getByRole('tab').first()).toHaveAttribute('aria-selected', 'true');
  await expect(box(again)).toHaveValue('Unsent words for Draft 2.');

  // Send it, then reopen: the newest draft's tab is selected, with its feedback
  await box(again).fill('Sent words for Draft 2, with more detail.');
  await getFeedbackButton(again).click();
  await expect(again.getByTestId('ready')).toHaveText('Feedback on Draft 2 is ready.');
  await again.reload();
  await expect(again.getByRole('tab').first()).toContainText('Draft 2');
  await expect(again.getByRole('tab').first()).toHaveAttribute('aria-selected', 'true');
  await expect(again.getByTestId('feedback').locator('q')).toHaveText('Sent words for Draft');
  await expect(again.getByRole('button', { name: 'Start Draft 3' })).toBeVisible();
  expect(errors).toEqual([]);
  await context.close();
});

test('corrupt saved data: the app starts empty and keeps a backup', async ({ page }) => {
  await page.goto('/');
  await page.evaluate(() => localStorage.setItem('learnlift', '{"version": 1, "pieces": [broken'));
  await page.reload();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('New piece');
  await expect(page.getByText(copy.firstVisitIntro)).toBeVisible();
  const backups = await page.evaluate(() =>
    Object.keys(localStorage)
      .filter((key) => /^learnlift:backup:\d+$/.test(key))
      .map((key) => localStorage.getItem(key)),
  );
  expect(backups).toEqual(['{"version": 1, "pieces": [broken']);
});

test('a localStorage that throws: the notice shows and the loop still works', async ({ page, axe }) => {
  await page.addInitScript(() => {
    Storage.prototype.setItem = () => {
      throw new DOMException('The quota has been exceeded.', 'QuotaExceededError');
    };
  });
  await page.goto('/');
  await expect(page.getByText(copy.storageNotWorking)).toBeVisible();
  await axe('storage notice');
  await box(page).fill(PARAGRAPH);
  await pickGrade(page, 6);
  await getFeedbackButton(page).click();
  await expect(page.getByTestId('feedback')).toBeVisible();
  await page.getByRole('button', { name: 'Start Draft 2' }).click();
  await expect(box(page)).toHaveValue(PARAGRAPH);
});
