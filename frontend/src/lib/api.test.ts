import { afterEach, describe, expect, it, vi } from 'vitest';
import { BROWSER_TIMEOUT_MS, getFeedback, wake } from './api';

const CLIENT_ID = '6f1c2a9e-4b7d-4c1e-9a3f-2d5e8b7c1a40';
const request = { text: 'My dog Biscuit.', grade: 7 as const, previousFix: null, clientId: CLIENT_ID };

const apiFeedback = {
  whats_working: [{ quote: 'My dog Biscuit', why: 'It names the dog.' }],
  one_thing_to_fix: 'Add a detail.',
  next_step: 'Add a sound.',
  previous_fix: null,
};

function respond(status: number, body: unknown, asText = false) {
  const fetchMock = vi.fn(async () =>
    new Response(asText ? String(body) : JSON.stringify(body), {
      status,
      headers: { 'Content-Type': asText ? 'text/html' : 'application/json' },
    }),
  );
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('getFeedback', () => {
  it('sends the text, grade, previous fix and X-Client-Id to NEXT_PUBLIC_API_URL', async () => {
    const fetchMock = respond(200, { outcome: 'feedback', feedback: apiFeedback });
    await getFeedback({ ...request, previousFix: 'Add a detail.' });
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('http://api.test/api/feedback');
    expect(init.method).toBe('POST');
    expect((init.headers as Record<string, string>)['X-Client-Id']).toBe(CLIENT_ID);
    expect(JSON.parse(init.body as string)).toEqual({
      text: 'My dog Biscuit.',
      grade: 7,
      previous_fix: 'Add a detail.',
    });
    expect(init.signal).toBeInstanceOf(AbortSignal);
  });

  it('maps feedback to the browser shape', async () => {
    respond(200, { outcome: 'feedback', feedback: { ...apiFeedback, previous_fix: 'partly' } });
    expect(await getFeedback(request)).toEqual({
      outcome: 'feedback',
      feedback: {
        whatsWorking: [{ quote: 'My dog Biscuit', why: 'It names the dog.' }],
        oneThingToFix: 'Add a detail.',
        nextStep: 'Add a sound.',
        previousFix: 'partly',
      },
    });
  });

  it.each(['flagged', 'self_harm', 'concern', 'not_writing', 'write_for_me'])(
    'maps the %s outcome',
    async (outcome) => {
      respond(200, { outcome });
      expect(await getFeedback(request)).toEqual({ outcome });
    },
  );

  it.each([
    [400, 'invalid'],
    [413, 'too_long'],
    [422, 'too_long'],
    [422, 'empty'],
    [429, 'slow_down'],
    [429, 'daily_limit'],
    [502, 'coach_unavailable'],
  ])('maps status %i with %s', async (status, error) => {
    respond(status, { outcome: 'error', error });
    expect(await getFeedback(request)).toEqual({ outcome: error });
  });

  it('turns a network failure into coach_unavailable', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => Promise.reject(new TypeError('Failed to fetch'))));
    expect(await getFeedback(request)).toEqual({ outcome: 'coach_unavailable' });
  });

  it('gives up after 100 seconds with coach_unavailable', async () => {
    // AbortSignal.timeout runs on its own clock, so stand in for it and fire it by hand
    const controller = new AbortController();
    const timeout = vi.spyOn(AbortSignal, 'timeout').mockReturnValue(controller.signal);
    vi.stubGlobal(
      'fetch',
      vi.fn(
        (_url: string, init: RequestInit) =>
          new Promise((_resolve, reject) => {
            init.signal!.addEventListener('abort', () => reject(new DOMException('', 'TimeoutError')));
          }),
      ),
    );
    const pending = getFeedback(request);
    expect(timeout).toHaveBeenCalledWith(100_000);
    expect(BROWSER_TIMEOUT_MS).toBe(100_000);
    controller.abort();
    expect(await pending).toEqual({ outcome: 'coach_unavailable' });
    timeout.mockRestore();
  });

  it.each([
    ['an unknown outcome', 200, { outcome: 'surprise' }],
    ['feedback missing a part', 200, { outcome: 'feedback', feedback: { ...apiFeedback, next_step: '' } }],
    ['feedback with three strengths', 200, {
      outcome: 'feedback',
      feedback: { ...apiFeedback, whats_working: [apiFeedback.whats_working[0], apiFeedback.whats_working[0], apiFeedback.whats_working[0]] },
    }],
    ['an unknown error code', 400, { outcome: 'error', error: 'weird' }],
    ['a 500', 500, { detail: 'oops' }],
    ['a 404', 404, { detail: 'Not Found' }],
  ])('turns %s into invalid', async (_name, status, body) => {
    respond(status, body);
    expect(await getFeedback(request)).toEqual({ outcome: 'invalid' });
  });

  it("treats Render's own 502 page as coach_unavailable", async () => {
    respond(502, '<html>Bad gateway</html>', true);
    expect(await getFeedback(request)).toEqual({ outcome: 'coach_unavailable' });
  });
});

describe('wake', () => {
  it('calls /api/health', async () => {
    const fetchMock = respond(200, { status: 'ok' });
    await wake();
    expect((fetchMock.mock.calls[0] as unknown[])[0]).toBe('http://api.test/api/health');
  });

  it('never throws', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => Promise.reject(new TypeError('offline'))));
    await expect(wake()).resolves.toBeUndefined();
  });
});
