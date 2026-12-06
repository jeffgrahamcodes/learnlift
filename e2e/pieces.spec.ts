import { copy } from '../frontend/src/lib/copy';
import { PARAGRAPH, box, expect, firstDraft, getFeedbackButton, test } from './fixtures';

test('4. deleting a draft and a piece asks first, and focus lands in the right place', async ({ page, axe }) => {
  await firstDraft(page, PARAGRAPH);
  await page.getByRole('button', { name: 'Start Draft 2' }).click();
  await box(page).fill(`${PARAGRAPH} Then the rain stopped.`);
  await getFeedbackButton(page).click();
  const tabs = page.getByRole('tab');
  await expect(tabs).toHaveCount(2);

  const deleteDraft = page.getByRole('tabpanel').getByRole('button', { name: 'Delete draft' });
  const dialog = page.getByRole('dialog');

  await deleteDraft.click();
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole('heading', { name: 'Delete Draft 2?' })).toBeVisible();
  await expect(dialog.getByRole('button', { name: 'Keep it' })).toBeFocused();
  await axe('delete draft dialog');
  await dialog.getByRole('button', { name: 'Keep it' }).click();
  await expect(dialog).toBeHidden();
  await expect(deleteDraft).toBeFocused();
  await expect(tabs).toHaveCount(2);

  await deleteDraft.click();
  await expect(dialog).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(deleteDraft).toBeFocused();
  await expect(tabs).toHaveCount(2);

  await deleteDraft.click();
  await dialog.getByRole('button', { name: 'Delete draft' }).click();
  await expect(tabs).toHaveCount(1);
  await expect(tabs.first()).toContainText('Draft 1');
  await expect(tabs.first()).toBeFocused();

  // Deleting the last draft leaves the piece with no tabs and focus on the H1
  await page.getByRole('tabpanel').getByRole('button', { name: 'Delete draft' }).click();
  await dialog.getByRole('button', { name: 'Delete draft' }).click();
  await expect(tabs).toHaveCount(0);
  await expect(page.getByRole('heading', { level: 1 })).toBeFocused();
  await expect(box(page)).toHaveValue('');
  await expect(page.getByRole('heading', { level: 2, name: 'Draft 3' })).toBeVisible();

  // Write again so the piece is listed, then delete it from home
  await box(page).fill('A fresh start for this piece.');
  await page.getByRole('link', { name: 'Your writing' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Your writing' })).toBeVisible();
  await axe('home with a piece');

  const deletePiece = page.getByRole('button', { name: /^Delete piece/ });
  await deletePiece.click();
  await expect(dialog.getByRole('heading', { name: 'Delete this piece?' })).toBeVisible();
  await expect(dialog).toContainText(`This deletes "${copy.newPiece}" from this browser.`);
  await expect(dialog.getByRole('button', { name: 'Keep it' })).toBeFocused();
  await axe('delete piece dialog');
  await dialog.getByRole('button', { name: 'Keep it' }).click();
  await expect(deletePiece).toBeFocused();
  await expect(page.getByRole('list', { name: 'Your pieces' }).getByRole('listitem')).toHaveCount(1);

  await deletePiece.click();
  await dialog.getByRole('button', { name: 'Delete piece' }).click();
  await expect(page.getByRole('list', { name: 'Your pieces' })).toHaveCount(0);
  await expect(page.getByRole('heading', { level: 1, name: 'Your writing' })).toBeFocused();
  await axe('home after deleting');
});

test('rename: Enter saves and Esc cancels', async ({ page, axe }) => {
  await firstDraft(page, PARAGRAPH);
  const title = page.getByRole('heading', { level: 1 });
  await expect(title).toHaveText('My dog Biscuit barked at the…');

  await page.getByRole('button', { name: 'Rename' }).click();
  const input = page.getByLabel('Title');
  await expect(input).toBeFocused();
  await expect(input).toHaveValue('My dog Biscuit barked at the…');
  await axe('renaming');
  await input.fill('Biscuit and the storm');
  await input.press('Enter');
  await expect(title).toHaveText('Biscuit and the storm');
  await expect(page.getByRole('button', { name: 'Rename' })).toBeFocused();

  await page.getByRole('button', { name: 'Rename' }).click();
  await page.getByLabel('Title').fill('Something else');
  await page.getByLabel('Title').press('Escape');
  await expect(title).toHaveText('Biscuit and the storm');
  await expect(page.getByLabel('Title')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Rename' })).toBeFocused();

  await page.reload();
  await expect(title).toHaveText('Biscuit and the storm');
});

test('home lists pieces most recent first and hides an empty one; an unknown ID is not found', async ({
  page,
  axe,
}) => {
  await firstDraft(page, 'Alpha paragraph about a frozen river in January.');
  await page.goto('/');

  await page.getByRole('button', { name: 'Start a new piece' }).click();
  await expect(page).toHaveURL(/\/pieces\//);
  await expect(box(page)).toBeFocused();
  await page.keyboard.type('Beta words not sent yet.');

  await page.goto('/');
  await page.getByRole('button', { name: 'Start a new piece' }).click();
  await expect(box(page)).toBeFocused();
  await page.goto('/'); // left empty

  const rows = page.getByRole('list', { name: 'Your pieces' }).getByRole('listitem');
  await expect(rows).toHaveCount(2);
  await expect(rows.nth(0).getByRole('link')).toHaveText('New piece');
  await expect(rows.nth(0)).toContainText('Not sent yet');
  await expect(rows.nth(1).getByRole('link')).toHaveText('Alpha paragraph about a frozen river…');
  await expect(rows.nth(1)).toContainText('Feedback on Draft 1');
  await axe('home with two pieces');

  await page.goto('/pieces/00000000-0000-4000-8000-000000000000');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(copy.pieceNotFoundTitle);
  await expect(page.getByText(copy.pieceNotFound)).toBeVisible();
  await expect(page.getByRole('main').getByRole('link', { name: 'Your writing' })).toBeVisible();
  await axe('piece not found');
});

test('after a first visit, the header link goes to the list of pieces', async ({ page }) => {
  await firstDraft(page, PARAGRAPH);
  await expect(page).toHaveURL(/\/pieces\//);
  await page.getByRole('banner').getByRole('link', { name: 'Your writing' }).click();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Your writing' })).toBeVisible();
  await expect(page.getByRole('list', { name: 'Your pieces' }).getByRole('listitem')).toHaveCount(1);
});
