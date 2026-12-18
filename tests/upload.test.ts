import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { SYNTHETIC_STATEMENT_TEXT } from "@/lib/statement/samples";
import {
  MAX_UPLOAD_BYTES,
  MAX_UPLOAD_ROWS,
  UPLOAD_STATEMENT_ID,
  checkUploadFile,
  parseUploadedStatement,
} from "@/lib/statement/upload";
import { getStatement } from "@/lib/store";
import { redact } from "@/lib/statement/redact";

const SAMPLE_CSV = readFileSync(new URL("../public/samples/finrights-synthetic-statement.csv", import.meta.url), "utf8");

function ok(name: string, text: string) {
  const result = parseUploadedStatement(name, text);
  if (!result.ok) throw new Error(`expected a parsed case, got: ${result.error}`);
  return result.case;
}

function failure(name: string, text: string): string {
  const result = parseUploadedStatement(name, text);
  if (result.ok) throw new Error("expected the upload to be rejected");
  return result.error;
}

describe("upload file checks", () => {
  it("accepts CSV and text exports", () => {
    expect(checkUploadFile({ name: "statement.csv", size: 2_000 })).toEqual({ ok: true });
    expect(checkUploadFile({ name: "Statement.TXT", size: 2_000 })).toEqual({ ok: true });
  });

  it("explains that PDF and images are not read yet", () => {
    const pdf = checkUploadFile({ name: "statement.pdf", size: 2_000 });
    expect(pdf.ok).toBe(false);
    if (!pdf.ok) expect(pdf.error).toMatch(/PDF/);
    const png = checkUploadFile({ name: "screenshot.png", size: 2_000 });
    expect(png.ok).toBe(false);
    if (!png.ok) expect(png.error).toMatch(/CSV or text/);
  });

  it("rejects empty and oversized files", () => {
    expect(checkUploadFile({ name: "a.csv", size: 0 }).ok).toBe(false);
    expect(checkUploadFile({ name: "a.csv", size: MAX_UPLOAD_BYTES + 1 }).ok).toBe(false);
  });
});

describe("parsing an uploaded text export", () => {
  it("turns the pipe-table text into the same case as the built-in sample", () => {
    const uploaded = ok("statement.txt", SYNTHETIC_STATEMENT_TEXT);
    const seed = getStatement("SYN-1001")!;
    expect(uploaded.id).toBe(UPLOAD_STATEMENT_ID);
    expect(uploaded.format).toBe("text");
    expect(uploaded.complaintFiledOn).toBeNull();
    expect(uploaded.statement.txns).toEqual(seed.statement.txns);
    expect(uploaded.statement.cardLast4).toBe("1234");
    expect(uploaded.disputes.map((d) => d.type)).toEqual(seed.disputes.map((d) => d.type));
    expect(uploaded.disputes.reduce((n, d) => n + d.amount, 0)).toBe(seed.disputes.reduce((n, d) => n + d.amount, 0));
  });

  it("names the bad row when a line cannot be read", () => {
    const broken = SYNTHETIC_STATEMENT_TEXT.replace("05/10/2026|GROCER", "31/02/2026|GROCER");
    expect(failure("statement.txt", broken)).toMatch(/row 2/);
  });
});

describe("parsing an uploaded CSV", () => {
  it("reads the repo's sample CSV into the five synthetic disputes", () => {
    const uploaded = ok("finrights-synthetic-statement.csv", SAMPLE_CSV);
    const seed = getStatement("SYN-1001")!;
    expect(uploaded.format).toBe("csv");
    expect(uploaded.statement.txns).toEqual(seed.statement.txns);
    expect(uploaded.statement.periodStart).toBe("2026-10-01");
    expect(uploaded.statement.dueDate).toBe("2026-10-20");
    expect(uploaded.disputes.map((d) => d.type)).toEqual(seed.disputes.map((d) => d.type));
  });

  it("reads a Type column, quoted amounts and other date styles", () => {
    const csv = [
      "Date,Narration,Type,Amount",
      '2026-10-08,Cafe Arabica POS 4821,Debit,"1,180.00"',
      '08-10-2026,"Cafe Arabica POS 4821",DR,"1,180.00"',
      "09/10/2026,Payment received - thank you,Credit,500",
    ].join("\n");
    const { statement, disputes } = ok("export.csv", csv);
    expect(statement.txns.map((t) => [t.date, t.type, t.amount])).toEqual([
      ["2026-10-08", "debit", 118_000],
      ["2026-10-08", "debit", 118_000],
      ["2026-10-09", "credit", 50_000],
    ]);
    expect(statement.txns[0].description).toBe("CAFE ARABICA POS 4821");
    expect(statement.periodStart).toBe("2026-10-08");
    expect(statement.periodEnd).toBe("2026-10-09");
    expect(disputes.map((d) => d.type)).toEqual(["duplicate_debit"]);
  });

  it("reads separate Debit and Credit columns", () => {
    const csv = [
      "Txn Date,Description,Debit,Credit",
      "02/10/2026,STREAMFLIX SUBSCRIPTION AUTOPAY,649.00,",
      "22/10/2026,PAYMENT RECEIVED,,12000.00",
    ].join("\r\n");
    const { statement } = ok("export.csv", csv);
    expect(statement.txns.map((t) => [t.type, t.amount])).toEqual([
      ["debit", 64_900],
      ["credit", 1_200_000],
    ]);
  });

  it("redacts card and account numbers and keeps only the last four", () => {
    const csv = [
      "Bank,Demo Bank 123456789012",
      "Card,4111-1111-1111-9876",
      "Date,Description,Type,Amount",
      "02/10/2026,UPI TO 9876543210123 REF,DR,10.00",
    ].join("\n");
    const { statement } = ok("export.csv", csv);
    expect(statement.cardLast4).toBe("9876");
    expect(statement.bank).toBe("Demo Bank XXXX9012");
    expect(statement.txns[0].description).toBe("UPI TO XXXX0123 REF");
    expect(JSON.stringify(statement)).not.toMatch(/\d{8}/);
  });

  it("explains what is missing when the CSV has no usable header", () => {
    expect(failure("export.csv", "a,b,c\n1,2,3")).toMatch(/Date.*Description.*Amount/);
  });

  it("names the bad row and the problem", () => {
    const csv = "Date,Description,Type,Amount\n02/10/2026,SHOP,DR,10.00\n03/10/2026,SHOP,maybe,10.00";
    expect(failure("export.csv", csv)).toMatch(/row 2.*DR or CR/);
  });

  it("rejects a file with no transactions", () => {
    expect(failure("export.csv", "Date,Description,Type,Amount\n")).toMatch(/no transactions/);
  });

  it(`rejects more than ${MAX_UPLOAD_ROWS} transactions`, () => {
    const rows = Array.from({ length: MAX_UPLOAD_ROWS + 1 }, () => "02/10/2026,SHOP,DR,1.00");
    expect(failure("export.csv", ["Date,Description,Type,Amount", ...rows].join("\n"))).toMatch(/at most/);
  });
});

describe("unsupported uploads", () => {
  it("refuses PDF bytes even when named .txt", () => {
    expect(failure("statement.txt", "%PDF-1.7\n...")).toMatch(/PDF/);
  });

  it("refuses an unknown extension", () => {
    expect(failure("statement.xlsx", "Date,Description,Type,Amount")).toMatch(/CSV or text/);
  });
});

describe("review fixes", () => {
  it("redacts card numbers split by runs of spaces, NBSP, underscores or dashes of any kind", () => {
    for (const card of ["4111  1111  1111  1111", "4111 - 1111 - 1111 - 1111", "4111\u00a01111\u00a01111\u00a01111", "4111_1111_1111_1111", "4111\u20131111\u20131111\u20131111"]) {
      expect(redact(`PAYMENT ${card}`)).toBe("PAYMENT XXXX1111");
    }
  });

  it("never echoes a card number from a bad cell in an error", () => {
    const csv = "Date,Description,Amount,Type\n01/01/2025,SHOP,4111 1111 1111 1111,DR";
    const amountError = failure("export.csv", csv);
    expect(amountError).toMatch(/row 1/);
    expect(amountError).not.toMatch(/\d{4}\D?\d{4}/);
    const dateError = failure("export.csv", "Date,Description,Amount,Type\n4111111111111111,SHOP,1.00,DR");
    expect(dateError).not.toMatch(/\d{8}/);
    const textError = failure("s.txt", "DATE|DESCRIPTION|DR/CR|AMOUNT\n01/10/2026|SHOP|DR|4111111111111111x");
    expect(textError).not.toMatch(/\d{8}/);
  });

  it("treats 0.00 in the unused Debit or Credit column as empty", () => {
    const csv = "Date,Description,Debit,Credit\n01/01/2025,SHOP,100.00,0.00\n02/01/2025,REFUND,0,50.00";
    expect(ok("export.csv", csv).statement.txns.map((t) => [t.type, t.amount])).toEqual([
      ["debit", 10_000],
      ["credit", 5_000],
    ]);
  });

  it("rejects absurdly large amounts instead of showing them", () => {
    const csv = "Date,Description,Amount,Type\n01/01/2025,SHOP,4111111111111111,DR";
    expect(failure("export.csv", csv)).toMatch(/too large/);
  });

  it("reads a period written without spaces and ignores one it cannot read", () => {
    const rows = "Date,Description,Type,Amount\n05/01/2025,SHOP,DR,1.00";
    expect(ok("e.csv", `Period,01/01/2025-31/01/2025\n${rows}`).statement.periodEnd).toBe("2025-01-31");
    expect(ok("e.csv", `Period,sometime\n${rows}`).statement.periodStart).toBe("2025-01-05");
  });

  it("numbers more than 99 rows so ids still sort in order", () => {
    const rows = Array.from({ length: 120 }, () => "02/10/2026,SHOP,DR,1.00");
    const ids = ok("e.csv", ["Date,Description,Type,Amount", ...rows].join("\n")).statement.txns.map((t) => t.id);
    expect(ids[0]).toBe("t001");
    expect([...ids].sort((a, b) => a.localeCompare(b))).toEqual(ids);
  });
});
