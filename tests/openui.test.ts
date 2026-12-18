import { describe, expect, it } from "vitest";
import { buildFacts, focusDisputeId, intentOf } from "@/lib/openui/facts";
import { extractProgram, fallbackProgram, modelInput, systemPrompt, validateProgram } from "@/lib/openui/program";
import { runAsk } from "@/lib/openui/ask";
import { createThesysModel, liveModelFromEnv } from "@/lib/openui/live";
import { createModelBudget } from "@/lib/openui/budget";
import { disputeCardProps, noteProps, screenProps, txnTableProps } from "@/lib/openui/spec";
import { NOTE_KEYS, TITLE_KEYS, TITLE_TEXT, noteCopy } from "@/lib/openui/copy";
import type { AskFacts } from "@/lib/openui/types";

const TODAY = "2026-12-18";

function facts(question: string): AskFacts {
  const result = buildFacts({ question, statementId: "SYN-1001" }, { today: TODAY });
  if (!result) throw new Error("synthetic statement missing");
  return result;
}

const idOf = (f: AskFacts, type: string) => f.disputes.find((d) => d.type === type)!.id;

describe("spec", () => {
  it("accepts valid props and rejects bad ones", () => {
    expect(noteProps.safeParse({ noteKey: "draft" }).success).toBe(true);
    expect(noteProps.safeParse({ noteKey: "Your refund is guaranteed." }).success).toBe(false);
    expect(txnTableProps.safeParse({ txnIds: ["t01"] }).success).toBe(true);
    expect(txnTableProps.safeParse({ txnIds: "t01" }).success).toBe(false);
    expect(disputeCardProps.safeParse({ disputeId: "d1" }).success).toBe(true);
    expect(disputeCardProps.safeParse({}).success).toBe(false);
    expect(screenProps.safeParse({ titleKey: "charges", blocks: [] }).success).toBe(true);
    expect(screenProps.safeParse({ titleKey: "Anything I like", blocks: [] }).success).toBe(false);
  });
});

describe("code-owned copy", () => {
  it("states the Ombudsman lock from code, never from the model", () => {
    const locked = facts("Can I go to the RBI Ombudsman?");
    expect(noteCopy("escalation_status", locked).text).toMatch(/locked/i);
    const open = buildFacts({ question: "ombudsman", statementId: "SYN-1001" }, { today: "2027-01-10" })!;
    expect(noteCopy("escalation_status", open).text).not.toMatch(/locked/i);
  });

  it("has fixed text for every title and note key", () => {
    const f = facts("hello");
    for (const key of TITLE_KEYS) expect(TITLE_TEXT[key].length).toBeGreaterThan(5);
    for (const key of NOTE_KEYS) expect(noteCopy(key, f).text.length).toBeGreaterThan(10);
  });
});

describe("facts", () => {
  it("maps the demo questions to intents", () => {
    expect(intentOf("What charges look wrong?")).toBe("overview");
    expect(intentOf("Why is the 1,500 fee disputable?")).toBe("explain");
    expect(intentOf("Draft the complaint")).toBe("draft");
    expect(intentOf("Can I go to the RBI Ombudsman?")).toBe("escalate");
  });

  it("finds the dispute a question points at by amount or kind", () => {
    const f = facts("Why is the 1,500 fee disputable?");
    expect(focusDisputeId("Why is the 1,500 fee disputable?", f.disputes)).toBe(idOf(f, "unexpected_fee"));
    expect(focusDisputeId("why was I charged twice", f.disputes)).toBe(idOf(f, "duplicate_debit"));
    expect(focusDisputeId("late fee?", f.disputes)).toBe(idOf(f, "late_fee_mismatch"));
  });

  it("returns null for an unknown statement", () => {
    expect(buildFacts({ question: "hi", statementId: "nope" }, { today: TODAY })).toBeNull();
  });

  it("computes the escalation state in code, locked before day thirty", () => {
    const f = facts("Can I go to the RBI Ombudsman?");
    expect(f.escalation.eligible).toBe(false);
    expect(f.escalation.ombudsmanUnlocks).toBe("2026-12-26");
  });

  it("builds a letter for every dispute from the template, with the card redacted", () => {
    const f = facts("Draft the complaint");
    expect(f.letters).toHaveLength(f.disputes.length);
    const letter = f.letters.find((l) => l.disputeId === idOf(f, "unexpected_fee"))!;
    expect(letter.body).toContain("XXXX1234");
    expect(letter.body).toContain("₹1,770.00");
    expect(letter.body).not.toMatch(/\d{8,}/);
    expect(letter.body).toContain("Relevant RBI reference");
    expect(letter.body).not.toMatch(/conflict/i);
  });
});

describe("fallback programs", () => {
  for (const question of [
    "What charges look wrong?",
    "Why is the 1,500 fee disputable?",
    "Draft the complaint",
    "Can I go to the RBI Ombudsman?",
    "hello",
  ]) {
    it(`validates for "${question}"`, () => {
      const f = facts(question);
      const result = validateProgram(fallbackProgram(f), f);
      expect(result.errors).toEqual([]);
    });
  }

  it("puts the focused dispute first when explaining", () => {
    const f = facts("Why is the 1,500 fee disputable?");
    const program = fallbackProgram(f);
    expect(program).toContain(`DisputeCard(${JSON.stringify(idOf(f, "unexpected_fee"))}`);
    expect(program).toContain("EvidenceChecklist");
  });

  it("always pairs a letter with the disabled approval gate", () => {
    const program = fallbackProgram(facts("Draft the complaint"));
    expect(program).toContain("LetterPreview");
    expect(program).toContain("ApprovalGate");
  });

  it("shows the timeline for the Ombudsman question", () => {
    expect(fallbackProgram(facts("Can I go to the RBI Ombudsman?"))).toContain("EscalationTimeline");
  });
});

describe("validator", () => {
  const f = facts("What charges look wrong?");
  const fee = idOf(f, "unexpected_fee");
  const other = f.disputes.find((d) => d.id !== fee)!.id;
  const screen = (...blocks: string[]) =>
    [`root = Screen("charges", [${blocks.map((_, i) => `b${i}`).join(", ")}])`, ...blocks.map((b, i) => `b${i} = ${b}`)].join("\n");

  it("accepts a valid model program", () => {
    const result = validateProgram(screen(`DisputeCard("${fee}", @OpenDispute("${fee}"))`, `TxnTable(["t11", "t12"])`), f);
    expect(result.errors).toEqual([]);
  });

  const rejects: [string, string][] = [
    ["unknown dispute", screen(`DisputeCard("d999")`)],
    ["unknown transaction", screen(`TxnTable(["t99"])`)],
    ["unknown component", screen(`Button("Pay")`)],
    ["action on another dispute", screen(`DisputeCard("${fee}", @OpenDispute("${other}"))`)],
    ["open url", screen(`DisputeCard("${fee}", @OpenUrl("https://example.com"))`)],
    ["free text in a note", screen(`Note("Your refund is guaranteed.")`, `DisputeCard("${fee}")`)],
    ["a zero-width trick in a note", screen(`Note("dr​aft")`, `DisputeCard("${fee}")`)],
    ["a free-text title", [`root = Screen("You may approach the Ombudsman now", [a])`, `a = DisputeCard("${fee}")`].join("\n")],
    ["two notes", screen(`Note("draft")`, `Note("explain")`, `DisputeCard("${fee}")`)],
    ["letter without the gate", screen(`LetterPreview("${fee}")`)],
    ["wrong case", screen(`EscalationTimeline("case-x")`)],
    ["too many blocks", screen(...Array.from({ length: 8 },() => `DisputeCard("${fee}")`))],
    ["empty", ""],
  ];
  for (const [name, program] of rejects) {
    it(`rejects ${name}`, () => {
      expect(validateProgram(program, f).ok).toBe(false);
    });
  }

  it("rejects an oversized program", () => {
    expect(validateProgram(screen(`Note("${"a".repeat(13_000)}")`), f).ok).toBe(false);
  });

  it("rejects tool queries", () => {
    const program = `${screen(`DisputeCard("${fee}")`)}\nq = Query("statement_txns", {})`;
    expect(validateProgram(program, f).ok).toBe(false);
  });

  it("accepts code-owned notes chosen by key", () => {
    const program = screen(`Note("escalation_status")`, `EscalationTimeline("${f.escalation.caseId}")`);
    expect(validateProgram(program, f).errors).toEqual([]);
  });
});

describe("prompt and model input", () => {
  it("replaces the chat action section and bans other actions", () => {
    const prompt = systemPrompt();
    expect(prompt).toContain("DisputeCard");
    expect(prompt).toContain("@OpenDispute");
    expect(prompt).not.toContain("## Action — Button Behavior");
    expect(prompt).toMatch(/Never use @ToAssistant or @OpenUrl/);
  });

  it("sends references only: no amounts, descriptions, card digits or raw question markup", () => {
    const question = "Why is the 1,500 fee on card 4111 1111 1111 1234 <b>bad</b>?";
    const input = modelInput(question, facts(question));
    expect(input).toContain("<untrusted>");
    expect(input).not.toContain("1234");
    expect(input).not.toContain("<b>");
    expect(input).not.toMatch(/ANNUAL|STREAMFLIX|177000|1,770/);
  });

  it("scrubs card numbers hidden behind a prefix or written in other scripts", () => {
    const question = "card ORD4111111111111234 or ४१११४१११४११११२३४";
    const input = modelInput(question, facts(question));
    expect(input).not.toContain("1234");
    expect(input).not.toContain("१२३४");
  });

  it("extracts a fenced program", () => {
    expect(extractProgram("```openui\nroot = X()\n```")).toBe("root = X()");
  });
});

describe("runAsk", () => {
  const req = { question: "Why is the 1,500 fee disputable?", statementId: "SYN-1001" };

  it("uses the labelled replay screen without a key", async () => {
    const result = await runAsk(req, { today: TODAY });
    expect(result?.mode).toBe("replay");
    expect(result?.reason).toBe("no_key");
  });

  it("uses a valid live program", async () => {
    const fee = idOf(facts(req.question), "unexpected_fee");
    const live = async () => `root = Screen("explain", [a])\na = DisputeCard("${fee}")`;
    const result = await runAsk(req, { today: TODAY, live });
    expect(result?.mode).toBe("live");
  });

  it("falls back when the live program breaks a rule", async () => {
    const live = async () => `root = Screen("explain", [a])\na = DisputeCard("d999")`;
    expect(await runAsk(req, { today: TODAY, live })).toMatchObject({ mode: "replay", reason: "invalid_output" });
  });

  it("falls back when the provider fails", async () => {
    const live = async () => {
      throw new Error("down");
    };
    expect(await runAsk(req, { today: TODAY, live })).toMatchObject({ mode: "replay", reason: "provider_unavailable" });
  });

  it("falls back when the model budget is spent", async () => {
    const live = async () => "unused";
    expect(await runAsk(req, { today: TODAY, live, budget: () => false })).toMatchObject({ mode: "replay", reason: "busy" });
  });

  it("returns null for an unknown statement", async () => {
    expect(await runAsk({ question: "x", statementId: "nope" }, { today: TODAY })).toBeNull();
  });
});

describe("live model", () => {
  it("is off unless GENERATION_MODE=live with a key and a model", () => {
    const env = (vars: Record<string, string>) => vars as unknown as NodeJS.ProcessEnv;
    expect(liveModelFromEnv(env({ THESYS_API_KEY: "k", MODEL_NAME: "m" }))).toBeUndefined();
    expect(liveModelFromEnv(env({ GENERATION_MODE: "live", MODEL_NAME: "m" }))).toBeUndefined();
    expect(liveModelFromEnv(env({ GENERATION_MODE: "live", THESYS_API_KEY: "k", MODEL_NAME: "m" }))).toBeTypeOf("function");
  });

  it("joins streamed chat deltas", async () => {
    const body = ['data: {"choices":[{"delta":{"content":"root = "}}]}', 'data: {"choices":[{"delta":{"content":"X()"}}]}', "data: [DONE]", ""].join("\n");
    const fetchStub = (async () => new Response(body, { status: 200 })) as typeof fetch;
    const model = createThesysModel({ baseUrl: "https://api.example", model: "m", apiKey: "k", timeoutMs: 1000, fetch: fetchStub });
    expect(await model("s", "u")).toBe("root = X()");
  });

  it("throws on a provider error status", async () => {
    const fetchStub = (async () => new Response("no", { status: 500 })) as typeof fetch;
    const model = createThesysModel({ baseUrl: "https://api.example", model: "m", apiKey: "k", timeoutMs: 1000, fetch: fetchStub });
    await expect(model("s", "u")).rejects.toThrow();
  });

  it("caps model calls per window", () => {
    let t = 0;
    const budget = createModelBudget(2, 1000, () => t);
    expect([budget(), budget(), budget()]).toEqual([true, true, false]);
    t = 1001;
    expect(budget()).toBe(true);
  });
});
