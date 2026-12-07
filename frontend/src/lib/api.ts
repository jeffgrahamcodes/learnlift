// Talking to the API (spec "Talking to the API", E1, E3, E5). NEXT_PUBLIC_API_URL is read
// here and nowhere else.

import type { MessageCode } from './copy';
import type { Feedback, Grade, Strength } from './storage';

export type Outcome = { outcome: 'feedback'; feedback: Feedback } | { outcome: MessageCode };

export const BROWSER_TIMEOUT_MS = 100_000;

const MODEL_OUTCOMES = ['flagged', 'self_harm', 'concern', 'not_writing', 'write_for_me'] as const;
const ERROR_CODES = [
  'invalid',
  'too_long',
  'empty',
  'slow_down',
  'daily_limit',
  'coach_unavailable',
] as const;
const FIX_STATUSES = ['fixed', 'partly', 'not_yet'] as const;

function apiUrl(path: string): string {
  const base = (process.env.NEXT_PUBLIC_API_URL ?? '').replace(/\/+$/, '');
  return `${base}${path}`;
}

const isString = (value: unknown): value is string =>
  typeof value === 'string' && value.trim() !== '';

function toFeedback(data: unknown): Feedback | null {
  if (!data || typeof data !== 'object') return null;
  const raw = data as Record<string, unknown>;
  const strengths = raw.whats_working;
  if (!Array.isArray(strengths) || strengths.length < 1 || strengths.length > 2) return null;
  const whatsWorking: Strength[] = [];
  for (const s of strengths) {
    if (!s || !isString(s.quote) || !isString(s.why)) return null;
    whatsWorking.push({ quote: s.quote, why: s.why });
  }
  if (!isString(raw.one_thing_to_fix) || !isString(raw.next_step)) return null;
  const status = raw.previous_fix ?? null;
  if (status !== null && !FIX_STATUSES.includes(status as (typeof FIX_STATUSES)[number])) {
    return null;
  }
  return {
    whatsWorking,
    oneThingToFix: raw.one_thing_to_fix,
    nextStep: raw.next_step,
    previousFix: status as Feedback['previousFix'],
  };
}

function fromResponse(status: number, body: unknown): Outcome {
  const data = (body && typeof body === 'object' ? body : {}) as Record<string, unknown>;

  if (status === 200) {
    if (data.outcome === 'feedback') {
      const feedback = toFeedback(data.feedback);
      return feedback ? { outcome: 'feedback', feedback } : { outcome: 'invalid' };
    }
    if (MODEL_OUTCOMES.includes(data.outcome as (typeof MODEL_OUTCOMES)[number])) {
      return { outcome: data.outcome as MessageCode };
    }
    return { outcome: 'invalid' };
  }

  if (data.outcome === 'error' && ERROR_CODES.includes(data.error as (typeof ERROR_CODES)[number])) {
    return { outcome: data.error as MessageCode };
  }
  // No body we recognize, for example Render's own page while the server wakes or restarts
  if (status === 429) return { outcome: 'slow_down' };
  if (status === 502 || status === 503 || status === 504) return { outcome: 'coach_unavailable' };
  if (status === 413) return { outcome: 'too_long' };
  return { outcome: 'invalid' };
}

export async function getFeedback(request: {
  text: string;
  grade: Grade;
  previousFix: string | null;
  clientId: string;
}): Promise<Outcome> {
  const signal = AbortSignal.timeout(BROWSER_TIMEOUT_MS);
  let response: Response;
  try {
    response = await fetch(apiUrl('/api/feedback'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Client-Id': request.clientId },
      body: JSON.stringify({
        text: request.text,
        grade: request.grade,
        previous_fix: request.previousFix,
      }),
      signal,
    });
  } catch {
    // Offline, blocked, aborted or timed out
    return { outcome: 'coach_unavailable' };
  }

  let body: unknown = null;
  try {
    body = await response.json();
  } catch {
    if (signal.aborted) return { outcome: 'coach_unavailable' };
    // A body that isn't JSON; the status decides
  }
  return fromResponse(response.status, body);
}

/** Wakes the server on page load (E1). Never throws. */
export async function wake(): Promise<void> {
  try {
    await fetch(apiUrl('/api/health'), { cache: 'no-store' });
  } catch {
    // The student may be offline; getFeedback will say so if it matters
  }
}
