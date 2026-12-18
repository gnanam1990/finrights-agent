/**
 * Card and account numbers: runs of eight or more digits in any script,
 * optionally split by spaces or dashes, even when glued to letters (such as
 * ORD4111…). Only the last four digits are kept.
 */
export const LONG_NUMBER = /\p{Nd}(?:[ -]?\p{Nd}){7,}/gu;

const DIGIT = /\p{Nd}/u;

export function redact(text: string): string {
  return text.replace(LONG_NUMBER, (match) => `XXXX${[...match].filter((c) => DIGIT.test(c)).slice(-4).join("")}`);
}
