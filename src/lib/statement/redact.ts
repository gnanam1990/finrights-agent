/**
 * Card and account numbers: runs of eight or more digits in any script,
 * optionally split by up to three spaces (any kind, NBSP included), dashes
 * (any kind) or underscores, even when glued to letters (such as ORD4111…).
 * Only the last four digits are kept. Slashes and dots are not separators,
 * so dates and amounts stay readable.
 */
export const LONG_NUMBER = /\p{Nd}(?:[\s\p{Pd}_]{0,3}\p{Nd}){7,}/gu;

const DIGIT = /\p{Nd}/u;

export function redact(text: string): string {
  return text.replace(LONG_NUMBER, (match) => `XXXX${[...match].filter((c) => DIGIT.test(c)).slice(-4).join("")}`);
}
