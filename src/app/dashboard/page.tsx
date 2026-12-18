import Link from "next/link";
import { formatRupees } from "@/lib/money";
import { listStatements } from "@/lib/store";
import { AskPanel } from "../statement/[id]/ask";

export default function DashboardPage() {
  const statements = listStatements();
  const stats = [
    { label: "Statements", value: String(statements.length) },
    { label: "Detected disputes", value: String(statements.reduce((n, s) => n + s.disputeCount, 0)) },
    { label: "Amount in question", value: formatRupees(statements.reduce((n, s) => n + s.disputedAmount, 0)) },
    { label: "Data", value: "Synthetic" },
  ];
  const first = statements[0];

  return (
    <main className="min-h-screen bg-[#f7f5f0] px-6 py-8 text-[#171717]">
      <div className="mx-auto max-w-6xl">
        <nav className="flex items-center justify-between border-b border-[#d8d2c3] pb-5">
          <Link className="text-sm font-medium text-[#315d64]" href="/">
            FinRights Agent
          </Link>
          <Link className="rounded-md bg-[#171717] px-4 py-2 text-sm font-medium text-white" href="/upload">
            Upload
          </Link>
        </nav>

        <header className="py-8">
          <p className="text-sm font-semibold uppercase tracking-[0.12em] text-[#7b4c38]">Dashboard</p>
          <h1 className="mt-3 text-3xl font-semibold">Case command center</h1>
          <p className="mt-3 max-w-2xl text-[#5f5a50]">
            Statements, detected disputes and escalation dates, computed by fixed rules from a synthetic demo statement.
          </p>
        </header>

        <section className="grid gap-4 md:grid-cols-4">
          {stats.map((stat) => (
            <div className="rounded-lg border border-[#d8d2c3] bg-white p-5" key={stat.label}>
              <p className="text-sm text-[#666052]">{stat.label}</p>
              <p className="mt-2 text-3xl font-semibold">{stat.value}</p>
            </div>
          ))}
        </section>

        <section className="mt-8 rounded-lg border border-[#d8d2c3] bg-white">
          <div className="border-b border-[#eee8da] p-5">
            <h2 className="text-lg font-semibold">Recent statements</h2>
          </div>
          <ul>
            {statements.map((s) => (
              <li key={s.id} className="flex flex-wrap items-center justify-between gap-2 border-b border-[#eee8da] p-5 last:border-b-0">
                <Link className="font-medium text-[#315d64] underline" href={`/statement/${s.id}`}>
                  {s.bank} · card ending XXXX{s.cardLast4}
                </Link>
                <span className="text-sm text-[#5f5a50]">
                  {s.txnCount} transactions · {s.disputeCount} disputes · {formatRupees(s.disputedAmount)}
                </span>
              </li>
            ))}
          </ul>
        </section>

        {first ? (
          <div className="mt-8">
            <AskPanel statementId={first.id} compact />
          </div>
        ) : null}
      </div>
    </main>
  );
}
