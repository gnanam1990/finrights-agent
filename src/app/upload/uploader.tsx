"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type DragEvent } from "react";
import { formatDate } from "@/lib/dates";
import { formatRupees } from "@/lib/money";
import { ruleById } from "@/lib/rules/rbi";
import { SYNTHETIC_STATEMENT_TEXT } from "@/lib/statement/samples";
import { checkUploadFile, parseUploadedStatement, type UploadedCase } from "@/lib/statement/upload";

/*
 * The file is read with File.text() and parsed in this tab. Nothing is sent,
 * uploaded or saved: the case lives in React state and is gone on reload.
 */

type State =
  | { readonly status: "idle" }
  | { readonly status: "reading" }
  | { readonly status: "error"; readonly message: string }
  | { readonly status: "parsed"; readonly label: string; readonly result: UploadedCase };

const SAMPLE_CASE_HREF = "/statement/SYN-1001";

export function StatementUploader() {
  const input = useRef<HTMLInputElement>(null);
  const [state, setState] = useState<State>({ status: "idle" });
  const [dragging, setDragging] = useState(false);
  /** Bumped on every pick, so a slow earlier read can never overwrite a later one. */
  const latest = useRef(0);
  const outcome = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // Move focus to the error or result so keyboard and screen-reader users land on it.
    if (state.status === "error" || state.status === "parsed") outcome.current?.focus();
  }, [state]);

  async function readFile(file: File) {
    const token = ++latest.current;
    const check = checkUploadFile(file);
    if (!check.ok) {
      setState({ status: "error", message: check.error });
      return;
    }
    setState({ status: "reading" });
    let next: State;
    try {
      const parsed = parseUploadedStatement(file.name, await file.text());
      next = parsed.ok ? { status: "parsed", label: "your file", result: parsed.case } : { status: "error", message: parsed.error };
    } catch {
      next = { status: "error", message: "The file could not be read. Try exporting it again as CSV or text." };
    }
    if (token === latest.current) setState(next);
  }

  function loadSample() {
    latest.current += 1;
    const parsed = parseUploadedStatement("finrights-synthetic-statement.txt", SYNTHETIC_STATEMENT_TEXT);
    setState(parsed.ok ? { status: "parsed", label: "the synthetic sample", result: parsed.case } : { status: "error", message: parsed.error });
  }

  function onDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setDragging(false);
    const file = event.dataTransfer.files[0];
    if (file) void readFile(file);
  }

  return (
    <div className="grid gap-6">
      <div
        className={`rounded-lg border border-dashed bg-white p-8 ${dragging ? "border-[#315d64] bg-[#f1f6f5]" : "border-[#9f9788]"}`}
        onDragOver={(event) => {
          event.preventDefault();
          setDragging(true);
        }}
        onDragLeave={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setDragging(false);
        }}
        onDrop={onDrop}
      >
        <div className="flex min-h-56 flex-col items-center justify-center text-center">
          <p className="text-lg font-semibold">Drop statement here</p>
          <p className="mt-2 max-w-md text-sm leading-6 text-[#666052]">
            A CSV or text export of a credit-card statement. It is read in this browser tab only: nothing is uploaded,
            sent or saved. Use synthetic or test data.
          </p>
          <input
            ref={input}
            type="file"
            accept=".csv,.txt,text/csv,text/plain"
            aria-label="Statement file"
            className="sr-only"
            tabIndex={-1}
            onChange={(event) => {
              const file = event.target.files?.[0];
              event.target.value = "";
              if (file) void readFile(file);
            }}
          />
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <button
              type="button"
              className="rounded-md bg-[#315d64] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#25484d]"
              onClick={() => input.current?.click()}
            >
              Choose File
            </button>
            <button
              type="button"
              className="rounded-md border border-[#bdb5a4] px-5 py-3 text-sm font-semibold text-[#26231d] transition hover:bg-[#ece6d8]"
              onClick={loadSample}
            >
              Use the synthetic sample
            </button>
          </div>
          <a className="mt-4 text-sm font-medium text-[#315d64] underline" href="/samples/finrights-synthetic-statement.csv" download>
            Download the synthetic sample CSV
          </a>
        </div>
      </div>

      <div role="status" aria-live="polite" className="sr-only">
        {state.status === "reading" ? "Reading the file" : null}
        {state.status === "parsed" ? `Parsed ${state.result.statement.txns.length} transactions` : null}
      </div>

      <div ref={outcome} tabIndex={-1} className="outline-none">
        {state.status === "error" ? (
          <div data-testid="upload-error" role="alert" className="rounded-lg border border-[#c9a58f] bg-[#fbf3e6] p-5">
            <p className="font-semibold">{state.message}</p>
            <p className="mt-2 text-sm text-[#4d493f]">
              You can try the synthetic sample instead, or{" "}
              <Link className="font-medium text-[#315d64] underline" href={SAMPLE_CASE_HREF}>
                open the synthetic sample case
              </Link>
              .
            </p>
          </div>
        ) : null}

        {state.status === "parsed" ? <ParsedCase label={state.label} result={state.result} /> : null}
      </div>
    </div>
  );
}

function ParsedCase({ label, result }: { readonly label: string; readonly result: UploadedCase }) {
  const { statement, disputes } = result;
  const flagged = new Set(disputes.flatMap((d) => d.txnIds));
  const total = disputes.reduce((sum, d) => sum + d.amount, 0);

  return (
    <section data-testid="upload-result" aria-labelledby="upload-result-heading" className="grid gap-6">
      <header className="rounded-lg border border-[#d8d2c3] bg-white p-5">
        <p className="text-sm font-semibold uppercase tracking-[0.12em] text-[#7b4c38]">Parsed in your browser · {label}</p>
        <h2 id="upload-result-heading" className="mt-2 text-2xl font-semibold">
          {statement.bank}
        </h2>
        <p className="mt-2 text-sm text-[#5f5a50]">
          {statement.cardLast4 ? `Card ending XXXX${statement.cardLast4} · ` : ""}
          {formatDate(statement.periodStart)} to {formatDate(statement.periodEnd)} · {statement.txns.length} transactions
        </p>
        <p className="mt-3 text-sm text-[#4d493f]">
          Not legal advice. These are fixed-rule checks, not a finding. Nothing was uploaded or saved; reload the page and
          this case is gone.
        </p>
        <p className="mt-3 text-sm">
          <Link className="font-medium text-[#315d64] underline" href={SAMPLE_CASE_HREF}>
            Ask about the synthetic sample case
          </Link>
          <span className="text-[#5f5a50]"> · The Ask panel works on the synthetic sample only.</span>
        </p>
      </header>

      <section aria-labelledby="upload-disputes-heading">
        <h3 id="upload-disputes-heading" className="text-lg font-semibold">
          Detected disputes ({disputes.length}) · {formatRupees(total)}
        </h3>
        {disputes.length === 0 ? (
          <p className="mt-2 text-sm text-[#5f5a50]">The fixed rules found nothing to dispute in this file.</p>
        ) : (
          <ul className="mt-3 grid gap-3">
            {disputes.map((d) => (
              <li key={d.id} data-testid="upload-dispute" className="rounded-lg border border-[#d8d2c3] bg-white p-4">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <span className="font-semibold">{d.title}</span>
                  <span className="tabular-nums">{formatRupees(d.amount)}</span>
                </div>
                <p className="mt-1 text-sm text-[#4d493f]">{d.reason}</p>
                <p className="mt-1 text-xs text-[#666052]">Rule: {ruleById(d.ruleId)?.citation}</p>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="overflow-hidden rounded-lg border border-[#d8d2c3] bg-white">
        <table className="w-full text-sm">
          <caption className="p-4 text-left text-lg font-semibold">Parsed transactions</caption>
          <thead className="bg-[#faf8f1] text-left">
            <tr>
              <th className="px-4 py-3">Date</th>
              <th className="px-4 py-3">Description</th>
              <th className="px-4 py-3">Type</th>
              <th className="px-4 py-3">Amount</th>
            </tr>
          </thead>
          <tbody>
            {statement.txns.map((t) => (
              <tr key={t.id} className={`border-t border-[#eee8da] ${flagged.has(t.id) ? "bg-[#fbf3e6]" : ""}`}>
                <td className="whitespace-nowrap px-4 py-2">{formatDate(t.date)}</td>
                <td className="px-4 py-2">
                  {t.description}
                  {flagged.has(t.id) ? <span className="ml-2 text-xs font-semibold text-[#7b4c38]">flagged</span> : null}
                </td>
                <td className="px-4 py-2">{t.type === "debit" ? "Debit" : "Credit"}</td>
                <td className="px-4 py-2 text-right tabular-nums">{formatRupees(t.amount)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </section>
  );
}
