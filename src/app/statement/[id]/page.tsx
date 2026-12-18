import Link from "next/link";
import { notFound } from "next/navigation";
import { formatDate } from "@/lib/dates";
import { formatRupees } from "@/lib/money";
import { ruleById } from "@/lib/rules/rbi";
import { getStatement } from "@/lib/store";
import { AskPanel } from "./ask";

type StatementPageProps = {
  params: Promise<{
    id: string;
  }>;
};

const columns = ["Date", "Description", "Type", "Amount"];

export default async function StatementPage({ params }: StatementPageProps) {
  const { id } = await params;
  const stored = getStatement(id);
  if (!stored) notFound();
  const { statement, disputes } = stored;
  const flagged = new Set(disputes.flatMap((d) => d.txnIds));

  return (
    <main className="min-h-screen bg-[#f7f5f0] px-6 py-8 text-[#171717]">
      <div className="mx-auto max-w-6xl">
        <Link className="text-sm font-medium text-[#315d64]" href="/dashboard">
          Back to dashboard
        </Link>

        <header className="mt-8 border-b border-[#d8d2c3] pb-6">
          <p className="text-sm font-semibold uppercase tracking-[0.12em] text-[#7b4c38]">
            Statement · synthetic demo data
          </p>
          <h1 className="mt-3 text-3xl font-semibold">{statement.bank}</h1>
          <p className="mt-3 text-[#5f5a50]">
            Statement ID: {statement.id} · Card ending XXXX{statement.cardLast4} · {formatDate(statement.periodStart)} to{" "}
            {formatDate(statement.periodEnd)}
          </p>
        </header>

        <div className="mt-8">
          <AskPanel statementId={statement.id} />
        </div>

        <section className="mt-8" aria-labelledby="disputes-heading">
          <h2 id="disputes-heading" className="text-lg font-semibold">
            Detected disputes ({disputes.length})
          </h2>
          <ul className="mt-3 grid gap-3">
            {disputes.map((d) => (
              <li
                key={d.id}
                id={`dispute-${d.id}`}
                tabIndex={-1}
                className="rounded-lg border border-[#d8d2c3] bg-white p-4 focus:outline-2 focus:outline-[#315d64]"
              >
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <span className="font-semibold">{d.title}</span>
                  <span className="tabular-nums">{formatRupees(d.amount)}</span>
                </div>
                <p className="mt-1 text-sm text-[#4d493f]">{d.reason}</p>
                <p className="mt-1 text-xs text-[#666052]">Rule: {ruleById(d.ruleId)?.citation}</p>
              </li>
            ))}
          </ul>
        </section>

        <section className="mt-8 overflow-hidden rounded-lg border border-[#d8d2c3] bg-white">
          <table className="w-full text-sm">
            <caption className="p-4 text-left text-lg font-semibold">Parsed transactions</caption>
            <thead className="bg-[#faf8f1] text-left">
              <tr>
                {columns.map((column) => (
                  <th className="px-4 py-3" key={column}>
                    {column}
                  </th>
                ))}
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
      </div>
    </main>
  );
}
