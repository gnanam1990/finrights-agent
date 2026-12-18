import type { Dispute } from "../disputes/types";
import type { Rule } from "../rules/rbi";
import type { Txn } from "../statement/types";

/*
 * Everything the Ask screen may show, computed by FinRights code. The browser
 * gets all of it to render components by reference; the model only gets the
 * references and kinds (see modelInput in program.ts).
 */

export const INTENTS = ["overview", "explain", "draft", "escalate"] as const;
export type Intent = (typeof INTENTS)[number];

export type AskMode = "live" | "replay";
export type ReplayReason = "no_key" | "provider_unavailable" | "invalid_output" | "busy";

export interface EscalationFact {
  readonly caseId: string;
  readonly today: string;
  readonly complaintFiledOn: string | null;
  readonly followUps: readonly string[];
  readonly ombudsmanUnlocks: string | null;
  readonly ombudsmanLastDate: string | null;
  /** Computed by code from the RB-IOS 2021 thirty-day rule. The model cannot change it. */
  readonly eligible: boolean;
  readonly daysUntilUnlock: number | null;
  readonly ruleId: string;
}

export interface LetterFact {
  readonly disputeId: string;
  readonly subject: string;
  readonly body: string;
}

export interface AskFacts {
  readonly statementId: string;
  readonly synthetic: true;
  readonly bank: string;
  readonly cardLast4: string;
  readonly intent: Intent;
  readonly focusDisputeId: string | null;
  readonly txns: readonly Txn[];
  readonly disputes: readonly Dispute[];
  readonly rules: readonly Rule[];
  readonly escalation: EscalationFact;
  readonly letters: readonly LetterFact[];
}
