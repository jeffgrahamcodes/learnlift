import type { Locator, Page } from '@playwright/test';
import { PARAGRAPH, box, expect, firstDraft, getFeedbackButton, test } from './fixtures';

async function expectFocusVisible(page: Page) {
  const focus = await page.evaluate(() => {
    const el = document.activeElement as HTMLElement | null;
    if (!el || el === document.body) return { ok: false, what: 'nothing focused' };
    const style = getComputedStyle(el);
    return {
      ok: el.matches(':focus-visible') && style.outlineStyle !== 'none' && parseFloat(style.outlineWidth) >= 2,
      what: `${el.tagName} ${el.getAttribute('role') ?? ''} ${el.textContent?.slice(0, 30)}`,
    };
  });
  expect(focus.ok, `focus ring on ${focus.what}`).toBe(true);
}

/** Presses Tab (or Shift+Tab) until the target has focus, checking the ring at each stop. */
async function tabTo(page: Page, target: Locator, backwards = false, limit = 25) {
  for (let i = 0; i < limit; i++) {
    await page.keyboard.press(backwards ? 'Shift+Tab' : 'Tab');
    await expectFocusVisible(page);
    if (await target.evaluate((el) => el === document.activeElement)) return;
  }
  throw new Error(`Could not reach ${target} with the keyboard`);
}

test('10. the whole loop works with the keyboard alone, with focus always visible', async ({ page, axe }) => {
  await page.goto('/');

  await tabTo(page, box(page));
  await page.keyboard.type(PARAGRAPH);
  await tabTo(page, page.getByRole('radio', { name: '6th' }));
  await page.keyboard.press('ArrowRight'); // moves to 7th and picks it
  await expect(page.getByRole('radio', { name: '7th' })).toBeChecked();
  await tabTo(page, getFeedbackButton(page));
  await page.keyboard.press('Enter');

  const panel = page.getByRole('tabpanel');
  await expect(page.getByTestId('feedback')).toBeVisible();
  await expect(panel).toBeFocused();
  await expectFocusVisible(page);

  // Revise
  await tabTo(page, page.getByRole('button', { name: 'Start Draft 2' }));
  await page.keyboard.press('Enter');
  await expect(box(page)).toBeFocused();
  await expectFocusVisible(page);
  await page.keyboard.press('ControlOrMeta+End');
  await page.keyboard.type(' The next day the yard was full of branches.');
  await tabTo(page, getFeedbackButton(page));
  await page.keyboard.press('Enter');
  await expect(page.getByTestId('ready')).toHaveText('Feedback on Draft 2 is ready.');
  await expect(panel).toBeFocused();

  // Move between the draft tabs with the arrow keys, Home and End
  const tabs = page.getByRole('tab');
  await tabTo(page, tabs.nth(0), true);
  await page.keyboard.press('ArrowRight');
  await expect(tabs.nth(1)).toBeFocused();
  await expect(tabs.nth(1)).toHaveAttribute('aria-selected', 'true');
  await expectFocusVisible(page);
  await page.keyboard.press('Home');
  await expect(tabs.nth(0)).toHaveAttribute('aria-selected', 'true');
  await page.keyboard.press('End');
  await expect(tabs.nth(1)).toHaveAttribute('aria-selected', 'true');
  await expect(panel.getByText(/Changes since/)).toHaveCount(0); // Draft 1's panel

  // Delete Draft 1 through the dialog
  await tabTo(page, panel.getByRole('button', { name: 'Delete draft' }));
  await page.keyboard.press('Enter');
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByRole('button', { name: 'Keep it' })).toBeFocused();
  await expectFocusVisible(page);
  await axe('delete dialog from the keyboard');
  await page.keyboard.press('Shift+Tab');
  await expect(dialog.getByRole('button', { name: 'Delete draft' })).toBeFocused();
  await expectFocusVisible(page);
  await page.keyboard.press('Enter');
  await expect(tabs).toHaveCount(1);
  await expect(tabs.first()).toContainText('Draft 2');
  await expect(tabs.first()).toBeFocused();
  await expectFocusVisible(page);
});

test('clicking a draft tab right after the page opens draws no focus ring', async ({ page }) => {
  // Radix focuses the tab from script on mousedown, which Chrome would ring when nothing on
  // the page has had focus yet
  await firstDraft(page, PARAGRAPH);
  await page.getByRole('button', { name: 'Start Draft 2' }).click();
  await page.reload();
  const draft1 = page.getByRole('tab', { name: /Draft 1/ });
  await draft1.click();
  await expect(draft1).toHaveAttribute('aria-selected', 'true');
  await expect(draft1).toBeFocused();
  expect(await draft1.evaluate((el) => el.matches(':focus-visible'))).toBe(false);
});
