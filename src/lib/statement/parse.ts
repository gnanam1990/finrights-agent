import { parseRupees } from "../money";
import { redact } from "./redact";
import type { ParsedStatement, Txn } from "./types";

/*
 * Parses the pipe-separated text a statement extractor produces:
 * "Key: value" header lines, then a DATE|DESCRIPTION|DR/CR|AMOUNT table.
 * Every description is redacted before it is stored.
 */

const TABLE_HEADER = "DATE|DESCRIPTION|DR/CR|AMOUNT";

/** DD/MM/YYYY to YYYY-MM-DD, rejecting impossible dates. */
export function toIsoDate(text: string): string {
  const match = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(text.trim());
  if (!match) throw new Error(`bad date ${text}`);
  const [, dd, mm, yyyy] = match;
  const iso = `${yyyy}-${mm}-${dd}`;
  const date = new Date(`${iso}T00:00:00Z`);
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== iso) throw new Error(`bad date ${text}`);
  return iso;
}

function headers(lines: readonly string[]): Map<string, string> {
  const map = new Map<string, string>();
  for (const line of lines) {
    const at = line.indexOf(":");
    if (at > 0) map.set(line.slice(0, at).trim().toLowerCase(), line.slice(at + 1).trim());
  }
  return map;
}

function parseRow(line: string, index: number): Txn {
  const cells = line.split("|").map((cell) => cell.trim());
  const row = index + 1;
  try {
    if (cells.length !== 4) throw new Error("expected 4 cells");
    const [date, description, drcr, amount] = cells;
    if (drcr !== "DR" && drcr !== "CR") throw new Error("expected DR or CR");
    return {
      id: `t${String(row).padStart(2, "0")}`,
      date: toIsoDate(date),
      description: redact(description).slice(0, 120),
      type: drcr === "DR" ? "debit" : "credit",
      amount: parseRupees(amount),
    };
  } catch (error) {
    throw new Error(`row ${row}: ${(error as Error).message}`);
  }
}

export function parseStatementText(id: string, text: string): ParsedStatement {
  const lines = text.replace(/\r\n/g, "\n").split("\n").map((l) => l.trim()).filter(Boolean);
  const tableAt = lines.indexOf(TABLE_HEADER);
  if (tableAt < 0) throw new Error("statement has no transaction table");
  const head = headers(lines.slice(0, tableAt));
  const txns = lines.slice(tableAt + 1).map(parseRow);
  const [start = "", end = ""] = (head.get("period") ?? "").split("-").map((p) => p.trim());
  const card = (head.get("card") ?? "").replace(/\D/g, "");
  return {
    id,
    bank: redact(head.get("bank") ?? "Unknown bank").slice(0, 80),
    cardLast4: card.slice(-4),
    periodStart: start ? toIsoDate(start) : (txns[0]?.date ?? ""),
    periodEnd: end ? toIsoDate(end) : (txns.at(-1)?.date ?? ""),
    dueDate: head.has("payment due") ? toIsoDate(head.get("payment due")!) : "",
    annualFeeAsIssued: head.has("annual fee as issued") ? parseRupees(head.get("annual fee as issued")!) : 0,
    txns,
  };
}
