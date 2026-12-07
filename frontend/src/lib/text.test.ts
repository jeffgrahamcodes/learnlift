import { describe, expect, it } from 'vitest';
import { MAX_CHARS, countChars, normalize } from './text';

// The same cases as the backend's test_validation.py (W1)
describe('countChars and normalize', () => {
  it('counts an emoji as one', () => {
    expect(countChars('\u{1F600}')).toBe(1);
    expect(countChars('a'.repeat(999) + '\u{1F600}')).toBe(1000);
  });

  it('counts \\r\\n as one', () => {
    expect(normalize('a\r\nb')).toBe('a\nb');
    expect(countChars('a\r\nb')).toBe(3);
    expect(countChars('a'.repeat(998) + '\r\n' + 'b')).toBe(1000);
  });

  it('puts 1,000 at the limit and 1,001 over it', () => {
    expect(MAX_CHARS).toBe(1000);
    expect(countChars('a'.repeat(1000))).toBe(1000);
    expect(countChars('a'.repeat(1001))).toBe(1001);
  });

  it('leaves a lone \\n alone', () => {
    expect(normalize('a\nb')).toBe('a\nb');
  });
});
