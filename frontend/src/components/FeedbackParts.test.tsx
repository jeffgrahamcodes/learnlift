import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { Feedback } from '@/lib/storage';
import FeedbackParts from './FeedbackParts';

const feedback: Feedback = {
  whatsWorking: [
    { quote: 'Biscuit barked at the thunder', why: 'You can hear the storm.' },
    { quote: 'hid under the porch', why: 'It shows he was scared.' },
  ],
  oneThingToFix: 'Your ending is quick.',
  nextStep: 'Add what you saw after the storm.',
  previousFix: null,
};

function reduceMotion(on: boolean) {
  vi.stubGlobal(
    'matchMedia',
    vi.fn((query: string) => ({
      matches: on && query.includes('reduce'),
      media: query,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      addListener: vi.fn(),
      removeListener: vi.fn(),
    })),
  );
}

describe('FeedbackParts', () => {
  it("shows three labeled parts in order, with the student's quotes", () => {
    render(<FeedbackParts feedback={feedback} />);
    const labels = screen.getAllByRole('heading', { level: 3 }).map((h) => h.textContent);
    expect(labels).toEqual(["What's working", 'One thing to fix', 'A next step']);
    const quotes = Array.from(document.querySelectorAll('q')).map((q) => q.textContent);
    expect(quotes).toEqual(['Biscuit barked at the thunder', 'hid under the porch']);
    expect(screen.getByText('Your ending is quick.')).toBeInTheDocument();
    expect(screen.getByText('Add what you saw after the storm.')).toBeInTheDocument();
  });

  it('starts hidden and rises in when feedback has just arrived', () => {
    reduceMotion(false);
    render(<FeedbackParts feedback={feedback} animate />);
    const parts = document.querySelectorAll('.part');
    expect(parts).toHaveLength(3);
    parts.forEach((part) => expect((part as HTMLElement).style.opacity).toBe('0'));
  });

  it('shows the parts at once with reduced motion', () => {
    reduceMotion(true);
    render(<FeedbackParts feedback={feedback} animate />);
    document.querySelectorAll('.part').forEach((part) => {
      expect((part as HTMLElement).style.opacity).not.toBe('0');
    });
  });

  it('shows the parts at once when looking back at older feedback', () => {
    reduceMotion(false);
    render(<FeedbackParts feedback={feedback} />);
    document.querySelectorAll('.part').forEach((part) => {
      expect((part as HTMLElement).style.opacity).not.toBe('0');
    });
  });
});
