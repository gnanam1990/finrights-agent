import { describe, expect, it } from "vitest";
import { formatRupees, parseRupees } from "@/lib/money";
import { parseStatementText } from "@/lib/statement/parse";
import { redact } from "@/lib/statement/redact";
import { SYNTHETIC_STATEMENT_TEXT } from "@/lib/statement/samples";
import { detectDisputes } from "@/lib/disputes/detect";
import { DISPUTE_TYPES } from "@/lib/disputes/types";
import { RULES, escalationState, ruleFor } from "@/lib/rules/rbi";
import { getStatement, listStatements } from "@/lib/store";
import { todayIso } from "@/lib/dates";

describe("money", () => {
  it("parses rupee strings into whole paise", () => {
    expect(parseRupees("1,500.00")).toBe(150_000);
    expect(parseRupees("649")).toBe(64_900);
    expect(parseRupees("2,340.50")).toBe(234_050);
  });

  it("rejects text that is not an amount", () => {
    expect(() => parseRupees("12abc")).toThrow();
  });

  it("formats paise in Indian rupees", () => {
    expect(formatRupees(150_000)).toBe("₹1,500.00");
    expect(formatRupees(12_345_678)).toBe("₹1,23,456.78");
  });
});

describe("redaction", () => {
  it("keeps only the last four digits of card and account numbers", () => {
    expect(redact("Card: 4111 1111 1111 1234")).toBe("Card: XXXX1234");
    expect(redact("Account 123456789012 debited")).toBe("Account XXXX9012 debited");
  });

  it("leaves short numbers such as terminal ids alone", () => {
    expect(redact("CAFE POS 4821")).toBe("CAFE POS 4821");
  });

  it("catches numbers glued to letters, very long runs and other scripts' digits", () => {
    expect(redact("ORD4111111111111234")).toBe("ORDXXXX1234");
    expect(redact("REF 123456789012345678901234")).toBe("REF XXXX1234");
    expect(redact("४१११४१११४११११२३४")).toBe("XXXX१२३४");
  });
});

describe("statement parsing", () => {
  const statement = parseStatementText("SYN-1001", SYNTHETIC_STATEMENT_TEXT);

  it("reads header facts and every row of the synthetic statement", () => {
    expect(statement.bank).toBe("FinRights Demo Bank (synthetic)");
    expect(statement.cardLast4).toBe("1234");
    expect(statement.dueDate).toBe("2026-10-20");
    expect(statement.txns).toHaveLength(14);
    expect(statement.txns[0]).toMatchObject({ id: "t01", date: "2026-10-02", type: "debit", amount: 64_900 });
  });

  it("never keeps a full card or account number", () => {
    expect(JSON.stringify(statement)).not.toMatch(/\d{8,}/);
  });

  it("rejects a row with a bad date", () => {
    expect(() => parseStatementText("X", "DATE|DESCRIPTION|DR/CR|AMOUNT\n31-31-2026|X|DR|1.00")).toThrow(/row 1/);
  });
});

describe("dispute detection", () => {
  const statement = parseStatementText("SYN-1001", SYNTHETIC_STATEMENT_TEXT);
  const disputes = detectDisputes(statement);
  const byType = (type: string) => disputes.filter((d) => d.type === type);

  it("finds exactly one dispute of each of the five types", () => {
    expect(disputes.map((d) => d.type).sort()).toEqual([...DISPUTE_TYPES].sort());
  });

  it("flags the second identical debit, not the first", () => {
    const [dup] = byType("duplicate_debit");
    expect(dup.txnIds).toEqual(["t03", "t04"]);
    expect(dup.amount).toBe(118_000);
  });

  it("flags a declined card payment with no reversal after T+5 days", () => {
    const [failed] = byType("failed_reversal");
    expect(failed.txnIds).toEqual(["t06"]);
    expect(failed.amount).toBe(320_000);
  });

  it("flags a late fee charged inside the three-day grace period", () => {
    const [late] = byType("late_fee_mismatch");
    expect(late.amount).toBe(95_000);
    expect(late.reason).toMatch(/2 days after the due date/);
  });

  it("flags the annual fee on a lifetime-free card, with its GST", () => {
    const [fee] = byType("unexpected_fee");
    expect(fee.txnIds).toEqual(["t11", "t12"]);
    expect(fee.amount).toBe(177_000);
  });

  it("flags a monthly autopay charge for the holder to check", () => {
    const [sub] = byType("recurring_subscription");
    expect(sub.txnIds).toEqual(["t01", "t10"]);
    expect(sub.confidence).toBe("low");
  });

  it("groups three identical debits into one dispute with a unique id", () => {
    const text = [
      "Bank: X",
      "Card: 4111 1111 1111 1234",
      "Period: 01/10/2026 - 30/11/2026",
      "DATE|DESCRIPTION|DR/CR|AMOUNT",
      "08/10/2026|CAFE|DR|100.00",
      "08/10/2026|CAFE|DR|100.00",
      "08/10/2026|CAFE|DR|100.00",
    ].join("\n");
    const dups = detectDisputes(parseStatementText("X", text)).filter((d) => d.type === "duplicate_debit");
    expect(dups).toHaveLength(1);
    expect(dups[0].txnIds).toEqual(["t01", "t02", "t03"]);
    expect(dups[0].amount).toBe(20_000);
    expect(dups[0].confidence).toBe("medium");
  });

  it("does not flag the ordinary purchases", () => {
    const flagged = new Set(disputes.flatMap((d) => d.txnIds));
    expect(flagged.has("t02")).toBe(false);
    expect(flagged.has("t05")).toBe(false);
  });
});

describe("rule table", () => {
  it("gives every dispute type a cited rule from the table", () => {
    for (const type of DISPUTE_TYPES) {
      const rule = ruleFor(type);
      expect(rule.citation.length).toBeGreaterThan(10);
      expect(rule.sourceUrl).toMatch(/^https:\/\/(www\.)?rbi\.org\.in\//);
    }
  });

  it("has unique rule ids", () => {
    expect(new Set(RULES.map((r) => r.id)).size).toBe(RULES.length);
  });
});

describe("escalation dates", () => {
  const filed = "2026-11-25";

  it("computes follow-ups and the Ombudsman unlock date from the complaint date", () => {
    const state = escalationState(filed, "2026-12-18");
    expect(state.followUps).toEqual(["2026-11-28", "2026-12-02"]);
    expect(state.ombudsmanUnlocks).toBe("2026-12-26");
    expect(state.ombudsmanLastDate).toBe("2027-12-25");
    expect(state.ombudsmanEligible).toBe(false);
    expect(state.daysUntilUnlock).toBe(8);
  });

  it("unlocks only the day after the full thirty-day reply period", () => {
    expect(escalationState(filed, "2026-12-25").ombudsmanEligible).toBe(false);
    expect(escalationState(filed, "2026-12-26").ombudsmanEligible).toBe(true);
  });

  it("clamps a leap-day complaint to 28 February a year later", () => {
    expect(escalationState("2028-02-29", "2028-03-01").ombudsmanLastDate).toBe("2029-03-30");
  });

  it("reads today in India time, not UTC", () => {
    // 20:00 UTC on 17 Dec is 01:30 on 18 Dec in India.
    expect(todayIso(new Date("2026-12-17T20:00:00Z"))).toBe("2026-12-18");
  });

  it("stays locked when no complaint has been made to the bank", () => {
    const state = escalationState(null, "2026-12-25");
    expect(state.ombudsmanEligible).toBe(false);
    expect(state.ombudsmanUnlocks).toBeNull();
  });
});

describe("store", () => {
  it("serves only synthetic statements", () => {
    const list = listStatements();
    expect(list.length).toBeGreaterThan(0);
    expect(list.every((s) => s.synthetic)).toBe(true);
  });

  it("returns null for an unknown id", () => {
    expect(getStatement("nope")).toBeNull();
  });
});
