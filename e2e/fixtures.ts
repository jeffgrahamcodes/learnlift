import AxeBuilder from '@axe-core/playwright';
import { test as base, expect, type Page } from '@playwright/test';

export { expect };

export const PARAGRAPH =
  'My dog Biscuit barked at the thunder all night, and in the morning he hid under the porch until the sun came out.';
export const API = 'http://localhost:8100';

type Fixtures = {
  /** Console errors a test expects, like the browser's own line for a 502 it set up */
  allowConsoleErrors: (pattern: RegExp) => void;
  /** Checks the page against WCAG 2.1 A and AA, in light and dark mode */
  axe: (state?: string) => Promise<void>;
};

export const test = base.extend<Fixtures & { consoleErrors: { allowed: RegExp[]; seen: string[] } }>({
  consoleErrors: async ({}, use) => {
    await use({ allowed: [], seen: [] });
  },

  page: async ({ page, consoleErrors }, use) => {
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.seen.push(msg.text());
    });
    page.on('pageerror', (error) => consoleErrors.seen.push(`pageerror: ${error.message}`));
    await use(page);
    const unexpected = consoleErrors.seen.filter((text) => !consoleErrors.allowed.some((re) => re.test(text)));
    expect(unexpected, 'browser console errors').toEqual([]);
  },

  allowConsoleErrors: async ({ consoleErrors }, use) => {
    await use((pattern) => consoleErrors.allowed.push(pattern));
  },

  axe: async ({ page }, use) => {
    await use(async (state = 'page') => {
      for (const colorScheme of ['light', 'dark'] as const) {
        await page.emulateMedia({ colorScheme });
        await settle(page);
        const results = await new AxeBuilder({ page })
          .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
          .analyze();
        const violations = results.violations.map((v) => ({
          rule: v.id,
          help: v.help,
          nodes: v.nodes.map((n) => n.target.join(' ')),
        }));
        expect(violations, `axe: ${state} in ${colorScheme} mode`).toEqual([]);
      }
      await page.emulateMedia({ colorScheme: null });
    });
  },
});

/** Waits for the feedback parts to finish rising in, and for any other finite animation,
 *  so axe sees final colors. Framer Motion animates some of this from script, which
 *  getAnimations() doesn't list, so the parts' opacity is checked directly too. */
export async function settle(page: Page) {
  await page.waitForFunction(
    () =>
      Array.from(document.querySelectorAll('.part')).every(
        (el) => getComputedStyle(el).opacity === '1',
      ) &&
      document
        .getAnimations()
        .every((a) => a.playState !== 'running' || a.effect?.getTiming().iterations === Infinity),
  );
}

// ---------- Steps a student takes ----------

export const box = (page: Page) => page.getByLabel('Your writing', { exact: true });
export const getFeedbackButton = (page: Page) =>
  page.getByRole('button', { name: /^(Get feedback|Getting feedback…)$/ });

export async function pickGrade(page: Page, grade: 6 | 7 | 8) {
  await page.getByRole('radio', { name: `${grade}th` }).check();
}

/** On a fresh browser: open home, write, pick a grade and get Draft 1's feedback. */
export async function firstDraft(page: Page, text = PARAGRAPH, grade: 6 | 7 | 8 = 7) {
  await page.goto('/');
  await box(page).fill(text);
  await pickGrade(page, grade);
  await getFeedbackButton(page).click();
  await expect(page.getByRole('tab', { name: /Draft 1/ })).toBeVisible();
  await expect(page.getByTestId('feedback')).toBeVisible();
}

export function feedbackRequests(page: Page) {
  const bodies: Record<string, unknown>[] = [];
  page.on('request', (request) => {
    if (request.url().endsWith('/api/feedback') && request.method() === 'POST') {
      bodies.push(request.postDataJSON());
    }
  });
  return bodies;
}

export async function noSidewaysScroll(page: Page) {
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow, 'page scrolls sideways').toBeLessThanOrEqual(0);
}
