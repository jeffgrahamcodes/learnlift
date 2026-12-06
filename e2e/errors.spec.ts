import { copy, type MessageCode } from '../frontend/src/lib/copy';
import { PARAGRAPH, box, expect, getFeedbackButton, pickGrade, test } from './fixtures';

const CORS = {
  'access-control-allow-origin': 'http://localhost:3100',
  'access-control-expose-headers': 'Retry-After',
};

const CASES: { name: string; code: MessageCode; status?: number; abort?: boolean }[] = [
  { name: 'a 502', code: 'coach_unavailable', status: 502 },
  { name: 'a 429 slow_down', code: 'slow_down', status: 429 },
  { name: 'a 429 daily_limit', code: 'daily_limit', status: 429 },
  { name: 'an aborted request', code: 'coach_unavailable', abort: true },
];

for (const c of CASES) {
  test(`7. ${c.name} shows its message, keeps the text, and the next try works`, async ({
    page,
    axe,
    allowConsoleErrors,
  }) => {
    // The browser logs its own line for a failed request; that's expected here
    allowConsoleErrors(/Failed to load resource/);
    await page.route(
      '**/api/feedback',
      (route) =>
        c.abort
          ? route.abort('failed')
          : route.fulfill({
              status: c.status,
              headers: { ...CORS, ...(c.status === 429 ? { 'Retry-After': '60' } : {}) },
              contentType: 'application/json',
              body: JSON.stringify({ outcome: 'error', error: c.code }),
            }),
      { times: 1 },
    );
    await page.goto('/');
    await box(page).fill(PARAGRAPH);
    await pickGrade(page, 7);
    await getFeedbackButton(page).click();

    const message = page.getByTestId('message');
    await expect(message).toHaveText(copy.messages[c.code]);
    await expect(message).toHaveClass(/message--alert/);
    await expect(message).toBeFocused();
    await expect(box(page)).toHaveValue(PARAGRAPH);
    await expect(getFeedbackButton(page)).toHaveText('Get feedback');
    await axe(`${c.code} message`);

    await getFeedbackButton(page).click();
    await expect(page.getByTestId('feedback')).toBeVisible();
    await expect(page.getByTestId('message')).toHaveCount(0);
  });
}

test("the stand-in's own failure ends in the couldn't-be-reached message", async ({
  page,
  allowConsoleErrors,
}) => {
  allowConsoleErrors(/Failed to load resource/);
  await page.goto('/');
  await box(page).fill(`${PARAGRAPH} [stub:fail]`);
  await pickGrade(page, 8);
  await getFeedbackButton(page).click();
  await expect(page.getByTestId('message')).toHaveText(copy.messages.coach_unavailable);
  await expect(box(page)).toHaveValue(`${PARAGRAPH} [stub:fail]`);
});
