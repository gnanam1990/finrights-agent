import { addDays, addYears, daysBetween } from "../dates";
import type { DisputeType } from "../disputes/types";

/*
 * The only references FinRights may cite. The model never writes a citation:
 * components look rules up here by id. Summaries are plain-language
 * paraphrases of the named RBI documents. They are not legal advice, and the
 * current text should be checked on the RBI site before relying on them.
 * sourceUrl points to the RBI index page where the document can be found by
 * its reference number.
 */

export interface Rule {
  readonly id: string;
  readonly title: string;
  /** Document name, reference number and date. */
  readonly citation: string;
  readonly summary: string;
  readonly sourceUrl: string;
}

const NOTIFICATIONS = "https://www.rbi.org.in/Scripts/NotificationUser.aspx";
const MASTER_DIRECTIONS = "https://www.rbi.org.in/Scripts/BS_ViewMasterDirections.aspx";
const OMBUDSMAN_FAQ = "https://www.rbi.org.in/Scripts/FAQView.aspx?Id=153";

export const RULES: readonly Rule[] = [
  {
    id: "rbi-tat-2019",
    title: "Failed transactions must be reversed on time",
    citation:
      "RBI circular DPSS.CO.PD No.629/02.01.014/2019-20, 20 September 2019: Harmonisation of Turn Around Time (TAT) and customer compensation for failed transactions using authorised Payment Systems",
    summary:
      "For a card payment at a shop where your account was debited but the merchant got no confirmation, the reversal is due within T+5 days. After that the bank owes compensation for each day of delay.",
    sourceUrl: NOTIFICATIONS,
  },
  {
    id: "rbi-cards-2022-charges",
    title: "No charges you were not told about",
    citation:
      "RBI Master Direction – Credit Card and Debit Card – Issuance and Conduct Directions, 2022 (DoR.AUT.REC.No.27/24.01.041/2022-23, 21 April 2022)",
    summary:
      "A card issuer may not levy a charge that was not clearly disclosed when the card was issued, unless you explicitly agreed to it later.",
    sourceUrl: MASTER_DIRECTIONS,
  },
  {
    id: "rbi-cards-2022-late-fee",
    title: "Late fees only after the three-day grace",
    citation:
      "RBI Master Direction – Credit Card and Debit Card – Issuance and Conduct Directions, 2022 (DoR.AUT.REC.No.27/24.01.041/2022-23, 21 April 2022)",
    summary:
      "Counting from the payment due date on the statement, a card account may be reported as past due, or charged late payment charges, only once it has been past due for more than three days.",
    sourceUrl: MASTER_DIRECTIONS,
  },
  {
    id: "rbi-liability-2017",
    title: "Report a debit you did not authorise quickly",
    citation:
      "RBI circular DBR.No.Leg.BC.78/09.07.005/2017-18, 6 July 2017: Customer Protection – Limiting Liability of Customers in Unauthorised Electronic Banking Transactions",
    summary:
      "Relevant only if you did not authorise the extra debit. For unauthorised electronic debits, reporting quickly limits your liability, so report it to the bank promptly.",
    sourceUrl: NOTIFICATIONS,
  },
  {
    id: "rbi-emandate-2026",
    title: "Recurring card debits need notice and an opt-out",
    citation: "RBI Digital Payments – E-mandate Framework, 2026 (RBI/DPSS/2026-27/396, 21 April 2026)",
    summary:
      "The card issuer must notify you at least 24 hours before each recurring debit and let you opt out of that debit or of the whole e-mandate.",
    sourceUrl: "https://www.rbi.org.in/Scripts/NotificationUser.aspx?Id=13374",
  },
  {
    id: "rbi-ios-2021",
    title: "When the RBI Ombudsman can take your complaint",
    citation: "Reserve Bank – Integrated Ombudsman Scheme, 2021, clause 10(2)",
    summary:
      "Complain to your bank first. You can go to the RBI Ombudsman if the bank rejects the complaint, you are not satisfied with its reply, or it has not replied within 30 days. File within one year of the bank's reply, or within one year and 30 days of your complaint if there was no reply.",
    sourceUrl: OMBUDSMAN_FAQ,
  },
];

const RULE_BY_TYPE: Readonly<Record<DisputeType, string>> = {
  duplicate_debit: "rbi-liability-2017",
  failed_reversal: "rbi-tat-2019",
  unexpected_fee: "rbi-cards-2022-charges",
  late_fee_mismatch: "rbi-cards-2022-late-fee",
  recurring_subscription: "rbi-emandate-2026",
};

export const OMBUDSMAN_RULE_ID = "rbi-ios-2021";

export function ruleById(id: string): Rule | undefined {
  return RULES.find((rule) => rule.id === id);
}

export function ruleFor(type: DisputeType): Rule {
  const rule = ruleById(RULE_BY_TYPE[type]);
  if (!rule) throw new Error(`no rule for ${type}`);
  return rule;
}

/** Days the bank has to reply before the Ombudsman can take the complaint (RB-IOS 2021). */
export const OMBUDSMAN_WAIT_DAYS = 30;
/** FinRights' own reminder days. These are product reminders, not RBI deadlines. */
export const FOLLOW_UP_DAYS = [3, 7] as const;

export interface EscalationState {
  readonly complaintFiledOn: string | null;
  readonly followUps: readonly string[];
  readonly ombudsmanUnlocks: string | null;
  /** Last date to approach the Ombudsman if the bank never replies. */
  readonly ombudsmanLastDate: string | null;
  readonly ombudsmanEligible: boolean;
  readonly daysUntilUnlock: number | null;
}

/**
 * Escalation dates from the day the bank received the complaint. Assumes the
 * bank has not replied; a rejection or reply changes the dates, and this
 * demo does not track replies.
 */
export function escalationState(complaintFiledOn: string | null, today: string): EscalationState {
  if (!complaintFiledOn) {
    return { complaintFiledOn: null, followUps: [], ombudsmanUnlocks: null, ombudsmanLastDate: null, ombudsmanEligible: false, daysUntilUnlock: null };
  }
  // "No reply within 30 days": the step opens the day after the full reply period.
  const unlocks = addDays(complaintFiledOn, OMBUDSMAN_WAIT_DAYS + 1);
  const wait = daysBetween(today, unlocks);
  return {
    complaintFiledOn,
    followUps: FOLLOW_UP_DAYS.map((d) => addDays(complaintFiledOn, d)),
    ombudsmanUnlocks: unlocks,
    ombudsmanLastDate: addDays(addYears(complaintFiledOn, 1), OMBUDSMAN_WAIT_DAYS),
    ombudsmanEligible: wait <= 0,
    daysUntilUnlock: Math.max(0, wait),
  };
}
