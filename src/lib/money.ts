/** Amounts are whole paise (integers), so no rupee figure is ever a float. */

const AMOUNT = /^\d{1,3}(,\d{2,3})*(\.\d{1,2})?$|^\d+(\.\d{1,2})?$/;

export function parseRupees(text: string): number {
  const trimmed = text.trim();
  if (!AMOUNT.test(trimmed)) throw new Error(`not an amount: ${trimmed}`);
  const [whole, fraction = ""] = trimmed.replace(/,/g, "").split(".");
  return Number(whole) * 100 + Number(fraction.padEnd(2, "0"));
}

const INR = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", minimumFractionDigits: 2 });

export function formatRupees(paise: number): string {
  return INR.format(paise / 100);
}
