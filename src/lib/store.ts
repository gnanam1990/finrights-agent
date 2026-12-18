import { detectDisputes } from "./disputes/detect";
import type { Dispute } from "./disputes/types";
import { parseStatementText } from "./statement/parse";
import { SYNTHETIC_STATEMENT_TEXT } from "./statement/samples";
import type { ParsedStatement } from "./statement/types";

/*
 * Read-only store of synthetic statements. FinRights does not accept or keep
 * real statements yet, so there is nothing personal to store.
 */

interface Seed {
  readonly id: string;
  readonly text: string;
  /** The day the (synthetic) bank received the holder's complaint, or null. */
  readonly complaintFiledOn: string | null;
}

const SEEDS: readonly Seed[] = [{ id: "SYN-1001", text: SYNTHETIC_STATEMENT_TEXT, complaintFiledOn: "2026-11-25" }];

export interface StoredStatement {
  readonly id: string;
  readonly synthetic: true;
  readonly statement: ParsedStatement;
  readonly disputes: readonly Dispute[];
  readonly caseId: string;
  readonly complaintFiledOn: string | null;
}

const cache = new Map<string, StoredStatement>();

export function getStatement(id: string): StoredStatement | null {
  const hit = cache.get(id);
  if (hit) return hit;
  const seed = SEEDS.find((s) => s.id === id);
  if (!seed) return null;
  const statement = parseStatementText(seed.id, seed.text);
  const stored: StoredStatement = {
    id: seed.id,
    synthetic: true,
    statement,
    disputes: detectDisputes(statement),
    caseId: `case-${seed.id}`,
    complaintFiledOn: seed.complaintFiledOn,
  };
  cache.set(id, stored);
  return stored;
}

export interface StatementSummary {
  readonly id: string;
  readonly synthetic: true;
  readonly bank: string;
  readonly cardLast4: string;
  readonly txnCount: number;
  readonly disputeCount: number;
  readonly disputedAmount: number;
}

export function listStatements(): StatementSummary[] {
  return SEEDS.map((seed) => getStatement(seed.id)!).map((s) => ({
    id: s.id,
    synthetic: true,
    bank: s.statement.bank,
    cardLast4: s.statement.cardLast4,
    txnCount: s.statement.txns.length,
    disputeCount: s.disputes.length,
    disputedAmount: s.disputes.reduce((sum, d) => sum + d.amount, 0),
  }));
}
