import { daysBetween } from "../dates";
import { formatRupees } from "../money";
import { ruleFor } from "../rules/rbi";
import type { ParsedStatement, Txn } from "../statement/types";
import type { Confidence, Dispute, DisputeType, EvidenceItem } from "./types";

/*
 * The five dispute types as fixed rules. No model is involved: each rule
 * reads the parsed statement and returns the disputes it can prove.
 */

/** RBI's T+5 reversal window for failed card payments at a shop. */
const REVERSAL_DAYS = 5;
/** RBI's grace before a card late fee may be charged. */
const LATE_FEE_GRACE_DAYS = 3;
const MONTHLY_MIN_GAP = 25;
const MONTHLY_MAX_GAP = 35;

const FAILED = /\b(DECLINED|FAILED|NOT DISPENSED)\b/;
const ANNUAL_FEE = /\bANNUAL (MEMBERSHIP )?FEE\b/;
const LATE_FEE = /\bLATE (PAYMENT )?FEE\b/;
const PAYMENT = /\bPAYMENT RECEIVED\b/;
const RECURRING = /\b(AUTOPAY|SUBSCRIPTION)\b/;

const debits = (s: ParsedStatement) => s.txns.filter((t) => t.type === "debit");
const credits = (s: ParsedStatement) => s.txns.filter((t) => t.type === "credit");

function dispute(
  type: DisputeType,
  txns: readonly Txn[],
  amount: number,
  fields: { title: string; reason: string; confidence: Confidence; evidence: EvidenceItem[] },
): Dispute {
  return {
    id: `d-${type.replace(/_/g, "-")}-${txns[0].id}`,
    type,
    txnIds: txns.map((t) => t.id),
    amount,
    ruleId: ruleFor(type).id,
    ...fields,
  };
}

/**
 * Identical debits (same day, merchant and amount) grouped into one dispute.
 * Medium confidence: two real purchases of the same item are possible.
 */
function duplicates(s: ParsedStatement): Dispute[] {
  const groups = new Map<string, Txn[]>();
  for (const txn of debits(s)) {
    const key = `${txn.date}|${txn.description}|${txn.amount}`;
    groups.set(key, [...(groups.get(key) ?? []), txn]);
  }
  return [...groups.values()]
    .filter((txns) => txns.length >= 2)
    .map((txns) => {
      const extra = txns.length - 1;
      return dispute("duplicate_debit", txns, extra * txns[0].amount, {
        title: "Charged more than once for one purchase",
        reason: `${txns.length} identical debits of ${formatRupees(txns[0].amount)} at the same merchant on the same day. Dispute the extra ${extra === 1 ? "one" : extra} only if you made one purchase.`,
        confidence: "medium",
        evidence: [
          { label: "Statement showing the identical debits", have: true },
          { label: "Merchant bill or receipt showing one purchase", have: false },
        ],
      });
    });
}

function failedReversals(s: ParsedStatement): Dispute[] {
  return debits(s)
    .filter((txn) => FAILED.test(txn.description))
    .filter((txn) => !credits(s).some((c) => c.amount === txn.amount && c.date >= txn.date))
    .filter((txn) => daysBetween(txn.date, s.periodEnd) > REVERSAL_DAYS)
    .map((txn) =>
      dispute("failed_reversal", [txn], txn.amount, {
        title: "Declined payment never reversed",
        reason: `The payment was declined but ${formatRupees(txn.amount)} was debited, and no reversal appears within ${REVERSAL_DAYS} days.`,
        confidence: "high",
        evidence: [
          { label: "Statement showing the debit and no reversal", have: true },
          { label: "Decline message or slip from the shop", have: false },
        ],
      }),
    );
}

function unexpectedFees(s: ParsedStatement): Dispute[] {
  if (s.annualFeeAsIssued > 0) return [];
  const fees = debits(s).filter((t) => ANNUAL_FEE.test(t.description));
  if (fees.length === 0) return [];
  const gst = debits(s).filter((t) => /\bGST\b/.test(t.description) && ANNUAL_FEE.test(t.description));
  const charged = fees.filter((t) => !gst.includes(t));
  const all = [...charged, ...gst].sort((a, b) => a.id.localeCompare(b.id));
  const total = all.reduce((sum, t) => sum + t.amount, 0);
  return [
    dispute("unexpected_fee", all, total, {
      title: "Annual fee on a lifetime-free card",
      reason: `The card was issued with no annual fee, yet ${formatRupees(total)} in annual fee and GST was charged.`,
      confidence: "medium",
      evidence: [
        { label: "Statement showing the fee and GST", have: true },
        { label: "Card offer or welcome letter saying lifetime free", have: false },
      ],
    }),
  ];
}

function lateFeeMismatches(s: ParsedStatement): Dispute[] {
  if (!s.dueDate) return [];
  const found: Dispute[] = [];
  for (const fee of debits(s).filter((t) => LATE_FEE.test(t.description))) {
    const payment = credits(s)
      .filter((c) => PAYMENT.test(c.description) && c.date >= s.dueDate && c.date <= fee.date)
      .at(0);
    if (!payment) continue;
    const late = daysBetween(s.dueDate, payment.date);
    if (late > LATE_FEE_GRACE_DAYS) continue;
    found.push(
      dispute("late_fee_mismatch", [payment, fee], fee.amount, {
        title: "Late fee inside the grace period",
        reason: `Your payment arrived ${late} days after the due date, within the ${LATE_FEE_GRACE_DAYS}-day grace, yet a ${formatRupees(fee.amount)} late fee was charged.`,
        confidence: "high",
        evidence: [
          { label: "Statement showing the due date, payment and fee", have: true },
          { label: "Payment confirmation with its date", have: false },
        ],
      }),
    );
  }
  return found;
}

function recurringCharges(s: ParsedStatement): Dispute[] {
  const groups = new Map<string, Txn[]>();
  for (const txn of debits(s).filter((t) => RECURRING.test(t.description))) {
    const key = `${txn.description}|${txn.amount}`;
    groups.set(key, [...(groups.get(key) ?? []), txn]);
  }
  return [...groups.values()]
    .filter((txns) => txns.length >= 2)
    .filter((txns) =>
      txns.slice(1).every((t, i) => {
        const gap = daysBetween(txns[i].date, t.date);
        return gap >= MONTHLY_MIN_GAP && gap <= MONTHLY_MAX_GAP;
      }),
    )
    .map((txns) =>
      dispute("recurring_subscription", txns, txns[0].amount, {
        title: "Monthly autopay to check",
        reason: `${formatRupees(txns[0].amount)} is taken every month by autopay. Dispute it only if you cancelled or never agreed to it.`,
        confidence: "low",
        evidence: [
          { label: "Statement showing each monthly debit", have: true },
          { label: "Cancellation confirmation, if you cancelled", have: false },
          { label: "Whether you got a pre-debit notice", have: false },
        ],
      }),
    );
}

export function detectDisputes(statement: ParsedStatement): Dispute[] {
  return [
    ...duplicates(statement),
    ...failedReversals(statement),
    ...unexpectedFees(statement),
    ...lateFeeMismatches(statement),
    ...recurringCharges(statement),
  ];
}
