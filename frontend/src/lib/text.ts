// Counted the same way as the server (spec W1): Unicode code points after \r\n becomes \n,
// so an emoji counts as one on both sides.

export const MAX_CHARS = 1000;

export function normalize(text: string): string {
  return text.replace(/\r\n/g, '\n');
}

export function countChars(text: string): number {
  return [...normalize(text)].length;
}
