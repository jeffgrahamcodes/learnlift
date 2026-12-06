import { box, expect, feedbackRequests, firstDraft, getFeedbackButton, test } from './fixtures';

const DRAFT_1 =
  "Last January the river behind my grandma's house froze all the way across. It was really cold and the ice was white. Then we heard a loud crack and we ran back up the hill.";
const DRAFT_2 =
  "That January the river behind my grandma's house froze all the way across. The air hurt my teeth, and the ice was white. Then we heard a crack so loud it echoed, and we ran back up the hill.";
const STUB_FIX = 'Your paragraph needs one more detail that shows the reader what you mean.';

test('2. revise: Draft 2 carries the fix, gets its own feedback and shows its changes', async ({ page, axe }) => {
  const sent = feedbackRequests(page);
  await firstDraft(page, DRAFT_1);

  await page.getByRole('button', { name: 'Start Draft 2' }).click();
  const tabs = page.getByRole('tab');
  await expect(tabs.first()).toContainText('Draft 2');
  await expect(tabs.first()).toContainText('Writing now');
  await expect(tabs.first()).toHaveAttribute('aria-selected', 'true');
  await expect(box(page)).toHaveValue(DRAFT_1);
  await expect(box(page)).toBeFocused();
  await expect(page.getByText('One thing to fix from Draft 1')).toBeVisible();
  await expect(page.getByText('A next step from Draft 1')).toBeVisible();
  await expect(page.getByRole('tabpanel').getByText(STUB_FIX)).toBeVisible();
  await axe('writing Draft 2');

  await box(page).fill(DRAFT_2);
  await getFeedbackButton(page).click();
  await expect(page.getByTestId('ready')).toHaveText('Feedback on Draft 2 is ready.');

  // The request carries Draft 1's fix and not Draft 1's text
  expect(sent).toHaveLength(2);
  expect(sent[1]).toEqual({ text: DRAFT_2, grade: 7, previous_fix: STUB_FIX });
  expect(JSON.stringify(sent[1])).not.toContain('It was really cold');

  await expect(tabs).toHaveCount(2);
  await expect(tabs.nth(0)).toContainText('Draft 2');
  await expect(tabs.nth(0)).not.toContainText('Writing now');
  await expect(tabs.nth(1)).toContainText('Draft 1');

  const panel = page.getByRole('tabpanel');
  await expect(panel).toBeFocused();
  await expect(panel.getByText(/^Changes since Draft 1:/)).toBeVisible();
  await expect(panel.locator('ins').first()).toContainText('added:');
  await expect(panel.locator('del').first()).toContainText('removed:');
  await expect(panel.locator('del', { hasText: 'It was really cold' })).toHaveCount(1);
  await expect(panel.getByTestId('feedback').locator('q')).toHaveText('That January the river');
  await expect(panel.getByTestId('feedback')).toContainText('You partly took care of the last fix.');
  await axe('Draft 2 with changes');

  await tabs.nth(1).click();
  await expect(panel.getByTestId('feedback').locator('q')).toHaveText('Last January the river');
  await expect(panel.getByText(/Changes since/)).toHaveCount(0);
  await expect(panel.getByTestId('feedback')).not.toContainText('You partly took care');
  await axe('Draft 1 tab');
});
