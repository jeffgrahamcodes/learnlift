import { PARAGRAPH, box, expect, firstDraft, getFeedbackButton, noSidewaysScroll, test } from './fixtures';

for (const width of [320, 683]) {
  test(`11. at ${width}px wide the loop works, tabs wrap newest-first, and nothing scrolls sideways`, async ({
    page,
    axe,
  }) => {
    await page.setViewportSize({ width, height: 700 });
    await page.goto('/');
    await noSidewaysScroll(page);
    await axe(`first visit at ${width}px`);

    await firstDraft(page, PARAGRAPH);
    await page.setViewportSize({ width, height: 700 });
    for (const n of [2, 3]) {
      await page.getByRole('button', { name: `Start Draft ${n}` }).click();
      await box(page).fill(`${PARAGRAPH} Draft ${n} adds this sentence.`);
      await getFeedbackButton(page).click();
      await expect(page.getByTestId('ready')).toHaveText(`Feedback on Draft ${n} is ready.`);
    }
    await page.getByRole('button', { name: 'Start Draft 4' }).click();
    await noSidewaysScroll(page);
    await axe(`writing Draft 4 at ${width}px`);

    const tabs = page.getByRole('tab');
    await expect(tabs).toHaveCount(4);
    const panel = await page.getByRole('tabpanel').boundingBox();
    const newest = await tabs.nth(0).boundingBox();
    const oldest = await tabs.nth(3).boundingBox();
    // The newest row sits against the panel
    expect(Math.abs(newest!.y + newest!.height - panel!.y)).toBeLessThanOrEqual(1);
    if (width === 320) {
      // Older drafts wrap onto rows above it
      expect(oldest!.y).toBeLessThan(newest!.y);
    }

    await tabs.nth(1).click();
    await noSidewaysScroll(page);
    await axe(`Draft 3 with changes at ${width}px`);

    await page.goto('/');
    await noSidewaysScroll(page);
    await axe(`home at ${width}px`);
  });
}
