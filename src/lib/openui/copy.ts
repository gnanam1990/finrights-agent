import type { AskFacts } from "./types";

/*
 * Every sentence an Ask screen shows is written here, by FinRights. The model
 * only picks a title key and at most one note key, so it cannot add digits,
 * promises, filing claims, advice or an early "the Ombudsman step is open".
 * The escalation note is chosen from the code-computed lock state.
 */

export const TITLE_KEYS = ["charges", "explain", "draft", "escalation"] as const;
export type TitleKey = (typeof TITLE_KEYS)[number];

export const TITLE_TEXT: Readonly<Record<TitleKey, string>> = {
  charges: "Charges that look wrong",
  explain: "Why this charge is disputable",
  draft: "Draft complaint to your bank",
  escalation: "Can you go to the RBI Ombudsman?",
};

export const NOTE_KEYS = ["overview", "explain", "low_confidence", "draft", "escalation_status", "none_found", "check_rules"] as const;
export type NoteKey = (typeof NOTE_KEYS)[number];

export type Tone = "info" | "warn" | "ok";

export interface Copy {
  readonly text: string;
  readonly tone: Tone;
}

const FIXED: Readonly<Record<Exclude<NoteKey, "escalation_status">, Copy>> = {
  overview: { text: "These charges look wrong under the rules FinRights checks. Open one to see why.", tone: "info" },
  explain: { text: "FinRights flagged this from your statement and the RBI rule shown. Your bank decides the outcome.", tone: "info" },
  low_confidence: { text: "Dispute this one only if you cancelled it or never agreed to it.", tone: "warn" },
  draft: { text: "This is only a draft. Check it, add your name, and send it yourself if it is accurate.", tone: "warn" },
  none_found: { text: "FinRights found no charges that break the rules it checks.", tone: "ok" },
  check_rules: { text: "Rule summaries are plain-language paraphrases. Check the current RBI text before you rely on them.", tone: "info" },
};

function escalationCopy(facts: AskFacts): Copy {
  const e = facts.escalation;
  if (!e.complaintFiledOn) return { text: "Complain to your bank first. The Ombudsman step only opens after that.", tone: "warn" };
  if (!e.eligible) return { text: "The Ombudsman step stays locked until the bank's reply period ends. Follow up with the bank meanwhile.", tone: "warn" };
  return { text: "The bank's reply period has passed. FinRights only prepares drafts; filing with the Ombudsman is your decision.", tone: "info" };
}

export function noteCopy(key: NoteKey, facts: AskFacts): Copy {
  return key === "escalation_status" ? escalationCopy(facts) : FIXED[key];
}

export const isTitleKey = (value: unknown): value is TitleKey => (TITLE_KEYS as readonly unknown[]).includes(value);
export const isNoteKey = (value: unknown): value is NoteKey => (NOTE_KEYS as readonly unknown[]).includes(value);
