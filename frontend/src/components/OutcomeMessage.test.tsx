import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { copy, type MessageCode } from '@/lib/copy';
import OutcomeMessage from './OutcomeMessage';

const CODES = Object.keys(copy.messages) as MessageCode[];
const ALERTS: MessageCode[] = ['invalid', 'too_long', 'empty', 'slow_down', 'daily_limit', 'coach_unavailable'];

describe('OutcomeMessage', () => {
  it.each(CODES)('shows the %s text from copy.ts', (code) => {
    render(<OutcomeMessage code={code} />);
    expect(screen.getByTestId('message')).toHaveTextContent(copy.messages[code]);
  });

  it('links call and text 988 in the self-harm message', () => {
    render(<OutcomeMessage code="self_harm" />);
    expect(screen.getByRole('link', { name: 'Call 988' })).toHaveAttribute('href', 'tel:988');
    expect(screen.getByRole('link', { name: 'Text 988' })).toHaveAttribute('href', 'sms:988');
    expect(screen.getByTestId('message').textContent).toBe(copy.messages.self_harm);
  });

  it.each(['self_harm', 'concern', 'flagged', 'not_writing', 'write_for_me'] as MessageCode[])(
    'gives %s no alert styling',
    (code) => {
      render(<OutcomeMessage code={code} />);
      const message = screen.getByTestId('message');
      expect(message).not.toHaveClass('message--alert');
      expect(message).not.toHaveAttribute('role', 'alert');
    },
  );

  it.each(ALERTS)('puts the %s error on the orange highlighter', (code) => {
    render(<OutcomeMessage code={code} />);
    expect(screen.getByTestId('message')).toHaveClass('message--alert');
  });

  it('can take focus', () => {
    render(<OutcomeMessage code="slow_down" />);
    expect(screen.getByTestId('message')).toHaveAttribute('tabindex', '-1');
  });
});
