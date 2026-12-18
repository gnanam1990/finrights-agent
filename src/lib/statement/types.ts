export type TxnType = "debit" | "credit";

export interface Txn {
  /** Stable reference within one statement, such as t01. */
  readonly id: string;
  /** ISO date, YYYY-MM-DD. */
  readonly date: string;
  /** Redacted description. */
  readonly description: string;
  readonly type: TxnType;
  /** Whole paise. */
  readonly amount: number;
}

export interface ParsedStatement {
  readonly id: string;
  readonly bank: string;
  readonly cardLast4: string;
  readonly periodStart: string;
  readonly periodEnd: string;
  readonly dueDate: string;
  /** The annual fee the card was issued with, in paise. Zero means lifetime free. */
  readonly annualFeeAsIssued: number;
  readonly txns: readonly Txn[];
}
