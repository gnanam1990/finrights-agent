import { detectDisputes } from "../disputes/detect";
import type { Dispute } from "../disputes/types";
import { parseRupees } from "../money";
import { parseStatementText, toIsoDate } from "./parse";
import { redact } from "./redact";
import type { ParsedStatement, Txn, TxnType } from "./types";

/*
 * Reads a statement file the user picks, in their browser only. Nothing here
 * fetches, stores or logs: the caller hands in the file's text and gets back
 * a case in the same shape as the synthetic store's, or a message to show.
 *
 * Two formats are read:
 * - the pipe-table text the built-in sample uses (DATE|DESCRIPTION|DR/CR|AMOUNT);
 * - a CSV export with a header row: Date, Description (or Narration, Details,
 *   Particulars) and either Amount with a Type (DR/CR) column, or Debit and
 *   Credit columns. "Key,value" lines above the header fill in bank, card,
 *   period, payment due and annual fee.
 * PDF and images are not read.
 */

export const UPLOAD_STATEMENT_ID = "UPLOAD-LOCAL";
export const MAX_UPLOAD_BYTES = 256 * 1024;
export const MAX_UPLOAD_ROWS = 500;
/** How far down the file the CSV header row may sit. */
const MAX_HEADER_SCAN_LINES = 30;
const TEXT_TABLE_HEADER = "DATE|DESCRIPTION|DR/CR|AMOUNT";
/** ₹10 crore in paise: anything larger is a misplaced number, not a card charge. */
const MAX_AMOUNT_PAISE = 1_000_000_000;
/** Error text is capped and redacted so a bad cell can never show a card number. */
const MAX_ERROR_LENGTH = 240;

export type UploadFormat = "text" | "csv";

export interface UploadedCase {
  readonly id: typeof UPLOAD_STATEMENT_ID;
  readonly source: "upload";
  readonly format: UploadFormat;
  readonly statement: ParsedStatement;
  readonly disputes: readonly Dispute[];
  readonly caseId: string;
  readonly complaintFiledOn: null;
}

export type UploadCheck = { readonly ok: true } | { readonly ok: false; readonly error: string };
export type UploadResult = { readonly ok: true; readonly case: UploadedCase } | { readonly ok: false; readonly error: string };

const PDF_MESSAGE =
  "PDF statements are not read yet. Export the statement from your bank as CSV or text and upload that instead.";
const FORMAT_MESSAGE = "FinRights reads CSV or text statement exports (.csv or .txt) only.";

function extensionOf(name: string): string {
  const dot = name.lastIndexOf(".");
  return dot < 0 ? "" : name.slice(dot + 1).toLowerCase();
}

/** Checks a picked file before it is read: its name and size only. */
export function checkUploadFile(file: { readonly name: string; readonly size: number }): UploadCheck {
  const ext = extensionOf(file.name);
  if (ext === "pdf") return { ok: false, error: PDF_MESSAGE };
  if (ext !== "csv" && ext !== "txt") return { ok: false, error: FORMAT_MESSAGE };
  if (file.size <= 0) return { ok: false, error: "The file is empty." };
  if (file.size > MAX_UPLOAD_BYTES) {
    return { ok: false, error: `The file is larger than ${MAX_UPLOAD_BYTES / 1024} KB. Upload one statement period at a time.` };
  }
  return { ok: true };
}

/** DD/MM/YYYY, DD-MM-YYYY, DD.MM.YYYY or YYYY-MM-DD to YYYY-MM-DD. */
function flexibleIsoDate(text: string): string {
  const value = text.trim();
  const iso = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (iso) return toIsoDate(`${iso[3]}/${iso[2]}/${iso[1]}`);
  const dmy = /^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/.exec(value);
  if (dmy) return toIsoDate(`${dmy[1].padStart(2, "0")}/${dmy[2].padStart(2, "0")}/${dmy[3]}`);
  throw new Error("bad date");
}

/** A date cell as ISO, with a message that never repeats the cell. */
function dateCell(text: string): string {
  try {
    return flexibleIsoDate(text);
  } catch {
    throw new Error("expected a date such as DD/MM/YYYY in the date column");
  }
}

/** Strips a leading rupee sign or code. The message never repeats the cell. */
function amountOf(text: string): number {
  let paise: number;
  try {
    paise = parseRupees(text.trim().replace(/^(?:₹|rs\.?|inr)\s*/i, ""));
  } catch {
    throw new Error("expected an amount such as 1,234.50");
  }
  if (!Number.isSafeInteger(paise) || paise > MAX_AMOUNT_PAISE) throw new Error("amount is too large to be a card charge");
  return paise;
}

/** Splits one CSV line, honouring double quotes and "" escapes. */
export function splitCsvLine(line: string): string[] {
  const cells: string[] = [];
  let cell = "";
  let quoted = false;
  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (quoted) {
      if (ch === '"' && line[i + 1] === '"') {
        cell += '"';
        i += 1;
      } else if (ch === '"') quoted = false;
      else cell += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ",") {
      cells.push(cell.trim());
      cell = "";
    } else cell += ch;
  }
  cells.push(cell.trim());
  return cells;
}

const normalise = (header: string) =>
  header
    .toLowerCase()
    .replace(/\(.*?\)/g, " ")
    .replace(/[^a-z/]+/g, " ")
    .trim();

const COLUMN_NAMES = {
  date: ["date", "txn date", "transaction date", "posting date", "value date"],
  description: ["description", "narration", "details", "particulars", "transaction details", "remarks"],
  amount: ["amount", "transaction amount", "txn amount"],
  type: ["type", "dr/cr", "cr/dr", "debit/credit", "transaction type", "txn type"],
  debit: ["debit", "debit amount", "withdrawal", "withdrawal amount", "withdrawals"],
  credit: ["credit", "credit amount", "deposit", "deposit amount", "deposits"],
} as const;

type Column = keyof typeof COLUMN_NAMES;
type Columns = Partial<Record<Column, number>>;

function findColumns(cells: readonly string[]): Columns | null {
  const names = cells.map(normalise);
  const columns: Columns = {};
  for (const column of Object.keys(COLUMN_NAMES) as Column[]) {
    const at = names.findIndex((name) => (COLUMN_NAMES[column] as readonly string[]).includes(name));
    if (at >= 0) columns[column] = at;
  }
  const hasAmounts =
    (columns.amount !== undefined && columns.type !== undefined) ||
    (columns.debit !== undefined && columns.credit !== undefined);
  return columns.date !== undefined && columns.description !== undefined && hasAmounts ? columns : null;
}

function typeOf(text: string): TxnType {
  const value = text.trim().toUpperCase();
  if (value === "DR" || value === "D" || value === "DEBIT") return "debit";
  if (value === "CR" || value === "C" || value === "CREDIT") return "credit";
  throw new Error("expected DR or CR in the type column");
}

interface CsvRow {
  readonly date: string;
  readonly description: string;
  readonly type: TxnType;
  readonly amount: number;
}

function typeAndAmount(cells: readonly string[], columns: Columns): { type: TxnType; amount: number } {
  if (columns.amount !== undefined && columns.type !== undefined) {
    return { type: typeOf(cells[columns.type] ?? ""), amount: amountOf(cells[columns.amount] ?? "") };
  }
  // Blank or zero means the column is unused on this row.
  const read = (cell: string | undefined) => ((cell ?? "").trim() ? amountOf(cell ?? "") : 0);
  const debit = read(cells[columns.debit!]);
  const credit = read(cells[columns.credit!]);
  if (debit > 0 && credit > 0) throw new Error("both a debit and a credit amount");
  if (debit === 0 && credit === 0) throw new Error("no debit or credit amount");
  return debit > 0 ? { type: "debit", amount: debit } : { type: "credit", amount: credit };
}

function csvRow(cells: readonly string[], columns: Columns, row: number): CsvRow {
  try {
    const description = (cells[columns.description!] ?? "").trim();
    if (!description) throw new Error("empty description");
    return {
      date: dateCell(cells[columns.date!] ?? ""),
      description: redact(description.toUpperCase()).slice(0, 120),
      ...typeAndAmount(cells, columns),
    };
  } catch (error) {
    throw new Error(`row ${row}: ${(error as Error).message}`);
  }
}

/** "Key,value" or "Key: value" lines above the header. */
function metadata(lines: readonly string[]): Map<string, string> {
  const map = new Map<string, string>();
  for (const line of lines) {
    const [key = "", ...rest] = splitCsvLine(line);
    const colon = key.indexOf(":");
    const name = (colon > 0 ? key.slice(0, colon) : key).trim().toLowerCase();
    const value = (colon > 0 ? [key.slice(colon + 1), ...rest] : rest).join(",").trim();
    if (name && value) map.set(name, value);
  }
  return map;
}

function parseCsv(text: string): ParsedStatement {
  const lines = text.split("\n").map((line) => line.trim());
  let headerAt = -1;
  let columns: Columns | null = null;
  for (let i = 0; i < Math.min(lines.length, MAX_HEADER_SCAN_LINES) && !columns; i += 1) {
    columns = findColumns(splitCsvLine(lines[i]));
    if (columns) headerAt = i;
  }
  if (!columns) {
    throw new Error(
      "no header row found. The CSV needs Date, Description and Amount columns, with a Type (DR/CR) column, or Debit and Credit columns instead of Amount",
    );
  }
  const found = columns;
  const head = metadata(lines.slice(0, headerAt).filter(Boolean));
  const dataLines = lines.slice(headerAt + 1).filter((line) => splitCsvLine(line).some(Boolean));
  if (dataLines.length > MAX_UPLOAD_ROWS) throw new Error(`a statement may have at most ${MAX_UPLOAD_ROWS} transactions`);
  const rows = dataLines.map((line, i) => csvRow(splitCsvLine(line), found, i + 1));
  if (rows.length === 0) throw new Error("the file has no transactions");
  return statementFrom(rows, head);
}

/** Orders rows oldest first (newest-first exports are common) and numbers them. */
function statementFrom(rows: readonly CsvRow[], head: Map<string, string>): ParsedStatement {
  const ordered = rows
    .map((row, index) => ({ row, index }))
    .sort((a, b) => a.row.date.localeCompare(b.row.date) || a.index - b.index)
    .map(({ row }) => row);
  // Pad to the row count's width so ids sort in statement order past t99.
  const width = Math.max(2, String(ordered.length).length);
  const txns: Txn[] = ordered.map((row, i) => ({ id: `t${String(i + 1).padStart(width, "0")}`, ...row }));
  const period = periodOf(head.get("period") ?? "");
  const card = (head.get("card") ?? "").replace(/\D/g, "");
  const fee = head.get("annual fee as issued");
  return {
    id: UPLOAD_STATEMENT_ID,
    bank: redact(head.get("bank") ?? "Uploaded statement").slice(0, 80),
    cardLast4: card.slice(-4),
    periodStart: period?.[0] ?? txns[0].date,
    periodEnd: period?.[1] ?? txns[txns.length - 1].date,
    dueDate: optionalDate(head.get("payment due")),
    annualFeeAsIssued: fee ? amountOf(fee) : 0,
    txns,
  };
}

const DATE_TEXT = /\d{4}-\d{2}-\d{2}|\d{1,2}[-/.]\d{1,2}[-/.]\d{4}/g;

/** "01/01/2025 - 31/01/2025", "01/01/2025-31/01/2025" or "… to …"; null when unreadable. */
function periodOf(text: string): [string, string] | null {
  const dates = text.match(DATE_TEXT);
  if (!dates || dates.length !== 2) return null;
  try {
    return [flexibleIsoDate(dates[0]), flexibleIsoDate(dates[1])];
  } catch {
    return null;
  }
}

function optionalDate(text: string | undefined): string {
  if (!text) return "";
  try {
    return flexibleIsoDate(text);
  } catch {
    return "";
  }
}

function parseText(text: string): ParsedStatement {
  const rows = text.split("\n").filter((line) => line.includes("|")).length - 1;
  if (rows > MAX_UPLOAD_ROWS) throw new Error(`a statement may have at most ${MAX_UPLOAD_ROWS} transactions`);
  const statement = parseStatementText(UPLOAD_STATEMENT_ID, text);
  if (statement.txns.length === 0) throw new Error("the file has no transactions");
  return statement;
}

/** Parses a picked file's text into a dispute case, or explains why it could not. */
export function parseUploadedStatement(name: string, text: string): UploadResult {
  const ext = extensionOf(name);
  const body = text.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n");
  if (ext === "pdf" || body.startsWith("%PDF")) return { ok: false, error: PDF_MESSAGE };
  if (ext !== "csv" && ext !== "txt") return { ok: false, error: FORMAT_MESSAGE };
  if (body.includes("\u0000")) return { ok: false, error: `This file is not a text export. ${FORMAT_MESSAGE}` };
  const isText = body.split("\n").some((line) => line.trim() === TEXT_TABLE_HEADER);
  try {
    const statement = isText ? parseText(body) : parseCsv(body);
    return {
      ok: true,
      case: {
        id: UPLOAD_STATEMENT_ID,
        source: "upload",
        format: isText ? "text" : "csv",
        statement,
        disputes: detectDisputes(statement),
        caseId: `case-${UPLOAD_STATEMENT_ID}`,
        complaintFiledOn: null,
      },
    };
  } catch (error) {
    const message = redact((error as Error).message).slice(0, MAX_ERROR_LENGTH);
    return { ok: false, error: `Could not read this statement: ${message}.` };
  }
}
