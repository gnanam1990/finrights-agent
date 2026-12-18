import { formatRupees, parseRupees } from "../money";
import { formatDate } from "../dates";
import type { Dispute, DisputeType } from "../disputes/types";
import { OMBUDSMAN_RULE_ID, RULES, escalationState, ruleById } from "../rules/rbi";
import { getStatement, type StoredStatement } from "../store";
import type { Txn } from "../statement/types";
import type { AskFacts, Intent, LetterFact } from "./types";

/*
 * The Query tools for Ask, as plain functions over existing FinRights code:
 * statement_txns, detect_disputes, rule_reference (reads the table only) and
 * escalation_state. Every figure, date and citation is computed here.
 */

export interface AskRequest {
  readonly question: string;
  readonly statementId: string;
}

export interface FactsDeps {
  /** ISO date used for escalation maths. */
  readonly today: string;
}

const ESCALATE = /\b(ombudsman|escalat\w*|rbi|cms|appeal|next step)\b/i;
const DRAFT = /\b(draft|letter|complain\w*|write|email)\b/i;
const EXPLAIN = /\b(why|explain|disputable|how come|reason)\b/i;

export function intentOf(question: string): Intent {
  if (ESCALATE.test(question)) return "escalate";
  if (DRAFT.test(question)) return "draft";
  if (EXPLAIN.test(question)) return "explain";
  return "overview";
}

/** Keyword cues for each dispute kind, most specific first ("late fee" before "fee"). */
const CUES: readonly [DisputeType, RegExp][] = [
  ["late_fee_mismatch", /\blate\b/i],
  ["duplicate_debit", /\b(twice|duplicate|double|two times)\b/i],
  ["failed_reversal", /\b(declin\w*|fail\w*|revers\w*)\b/i],
  ["recurring_subscription", /\b(subscri\w*|autopay|recurring|monthly)\b/i],
  ["unexpected_fee", /\b(annual|membership|lifetime|fee)\b/i],
];

const AMOUNT_IN_TEXT = /\d[\d,]*(?:\.\d{1,2})?/g;

function amountsIn(question: string): number[] {
  return (question.match(AMOUNT_IN_TEXT) ?? []).flatMap((text) => {
    try {
      return [parseRupees(text)];
    } catch {
      return [];
    }
  });
}

/** The dispute a question points at: by an amount it mentions, then by kind. */
export function focusDisputeId(question: string, disputes: readonly Dispute[], txns: readonly Txn[] = []): string | null {
  const amounts = amountsIn(question);
  if (amounts.length > 0) {
    const byAmount = disputes.find(
      (d) => amounts.includes(d.amount) || d.txnIds.some((id) => amounts.includes(txns.find((t) => t.id === id)?.amount ?? -1)),
    );
    if (byAmount) return byAmount.id;
  }
  for (const [type, cue] of CUES) {
    if (!cue.test(question)) continue;
    const match = disputes.find((d) => d.type === type);
    if (match) return match.id;
  }
  return null;
}

function letterFor(stored: StoredStatement, dispute: Dispute): LetterFact {
  const { statement } = stored;
  const rule = ruleById(dispute.ruleId);
  const rows = dispute.txnIds
    .map((id) => statement.txns.find((t) => t.id === id))
    .filter((t): t is Txn => t !== undefined)
    .map((t) => `- ${formatDate(t.date)}: ${t.description}, ${t.type} ${formatRupees(t.amount)}`);
  const have = dispute.evidence.filter((e) => e.have).map((e) => `- ${e.label}`);
  const body = [
    "To the Grievance Redressal Officer,",
    statement.bank,
    "",
    `I am writing about my credit card ending XXXX${statement.cardLast4} (statement ${statement.id}).`,
    "",
    dispute.reason,
    "",
    "Transactions:",
    ...rows,
    "",
    `Amount in question: ${formatRupees(dispute.amount)}.`,
    "",
    rule ? `Relevant RBI reference: ${rule.citation}. ${rule.summary}` : "",
    "",
    "Please review these transactions, correct any amount charged in error, and reply to me in writing.",
    "If I do not receive a reply within 30 days, I may approach the RBI Ombudsman under the Reserve Bank – Integrated Ombudsman Scheme, 2021.",    "",
    "Enclosed:",
    ...have,
    "",
    "Name: [your name]",
    "Date: [date]",
  ].join("\n");
  return { disputeId: dispute.id, subject: `Complaint: ${dispute.title} (card ending XXXX${statement.cardLast4})`, body };
}

export function buildFacts(req: AskRequest, deps: FactsDeps): AskFacts | null {
  const stored = getStatement(req.statementId);
  if (!stored) return null;
  const { statement, disputes } = stored;
  const intent = intentOf(req.question);
  const matched = focusDisputeId(req.question, disputes, statement.txns);
  const needsFocus = intent === "explain" || intent === "draft";
  const escalation = escalationState(stored.complaintFiledOn, deps.today);
  return {
    statementId: statement.id,
    synthetic: true,
    bank: statement.bank,
    cardLast4: statement.cardLast4,
    intent,
    focusDisputeId: matched ?? (needsFocus ? (disputes[0]?.id ?? null) : null),
    txns: statement.txns,
    disputes,
    rules: RULES,
    escalation: {
      caseId: stored.caseId,
      today: deps.today,
      complaintFiledOn: escalation.complaintFiledOn,
      followUps: escalation.followUps,
      ombudsmanUnlocks: escalation.ombudsmanUnlocks,
      ombudsmanLastDate: escalation.ombudsmanLastDate,
      eligible: escalation.ombudsmanEligible,
      daysUntilUnlock: escalation.daysUntilUnlock,
      ruleId: OMBUDSMAN_RULE_ID,
    },
    letters: disputes.map((d) => letterFor(stored, d)),
  };
}
