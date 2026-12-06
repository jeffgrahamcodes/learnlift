'use client';

import type { Ref } from 'react';
import { copy, type MessageCode } from '@/lib/copy';

// Errors and limits sit on Highlighter orange. Everything else is a plain panel in ink,
// and the self-harm and concern messages never look like an alert.
const ALERTS: ReadonlySet<MessageCode> = new Set([
  'invalid',
  'too_long',
  'empty',
  'slow_down',
  'daily_limit',
  'coach_unavailable',
]);

export default function OutcomeMessage({
  code,
  ref,
}: {
  code: MessageCode;
  ref?: Ref<HTMLDivElement>;
}) {
  const alert = ALERTS.has(code);
  return (
    <div
      ref={ref}
      tabIndex={-1}
      className={alert ? 'message message--alert' : 'message'}
      data-testid="message"
      data-code={code}
    >
      {code === 'self_harm' ? (
        <p>
          {copy.selfHarm.before}
          <a href="tel:988" aria-label="Call 988">
            {copy.selfHarm.call}
          </a>
          {copy.selfHarm.between}
          <a href="sms:988" aria-label="Text 988">
            {copy.selfHarm.text}
          </a>
          {copy.selfHarm.after}
        </p>
      ) : (
        <p>{copy.messages[code]}</p>
      )}
    </div>
  );
}
