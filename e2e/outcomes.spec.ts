import { copy, type MessageCode } from '../frontend/src/lib/copy';
import { PARAGRAPH, box, expect, getFeedbackButton, pickGrade, test } from './fixtures';

const OUTCOMES: MessageCode[] = ['flagged', 'self_harm', 'concern', 'not_writing', 'write_for_me'];

for (const code of OUTCOMES) {
  test(`6. the ${code} outcome shows its message, keeps the text and adds no draft`, async ({ page, axe }) => {
    const text = `${PARAGRAPH} [stub:${code}]`;
    await page.goto('/');
    await box(page).fill(text);
    await pickGrade(page, 7);
    await getFeedbackButton(page).click();

    const message = page.getByTestId('message');
    await expect(message).toHaveText(copy.messages[code]);
    await expect(message).toBeFocused();
    await expect(box(page)).toHaveValue(text);
    await expect(page.getByRole('tab')).toHaveCount(0);
    await expect(page.getByTestId('feedback')).toHaveCount(0);
    const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('learnlift')!));
    expect(saved.pieces[0].drafts).toEqual([]);
    expect(saved.pieces[0].unsent).toBe(text);

    if (code === 'self_harm') {
      await expect(message.getByRole('link', { name: 'Call 988' })).toHaveAttribute('href', 'tel:988');
      await expect(message.getByRole('link', { name: 'Text 988' })).toHaveAttribute('href', 'sms:988');
    }
    if (code === 'self_harm' || code === 'concern') {
      await expect(message).not.toHaveClass(/message--alert/);
    }
    await axe(`${code} message`);
  });
}
