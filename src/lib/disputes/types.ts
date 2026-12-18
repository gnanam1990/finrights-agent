export const DISPUTE_TYPES = [
  "duplicate_debit",
  "failed_reversal",
  "unexpected_fee",
  "late_fee_mismatch",
  "recurring_subscription",
] as const;

export type DisputeType = (typeof DISPUTE_TYPES)[number];

export type Confidence = "high" | "medium" | "low";

export interface EvidenceItem {
  readonly label: string;
  /** True when the statement itself already proves this item. */
  readonly have: boolean;
}

export interface Dispute {
  readonly id: string;
  readonly type: DisputeType;
  readonly title: string;
  /** The transactions the dispute rests on, in statement order. */
  readonly txnIds: readonly string[];
  /** The amount in question, in paise. */
  readonly amount: number;
  readonly confidence: Confidence;
  /** Why the rule flagged it, written by code. */
  readonly reason: string;
  readonly ruleId: string;
  readonly evidence: readonly EvidenceItem[];
}
