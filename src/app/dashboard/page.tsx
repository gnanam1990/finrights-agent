import Link from "next/link";

const stats = [
  { label: "Statements", value: "0" },
  { label: "Detected disputes", value: "0" },
  { label: "Open cases", value: "0" },
  { label: "Follow-ups due", value: "0" },
];

export default function DashboardPage() {
  return (
    <main className="min-h-screen bg-[#f7f5f0] px-6 py-8 text-[#171717]">
      <div className="mx-auto max-w-6xl">
        <nav className="flex items-center justify-between border-b border-[#d8d2c3] pb-5">
          <Link className="text-sm font-medium text-[#315d64]" href="/">
            FinRights Agent
          </Link>
          <Link
            className="rounded-md bg-[#171717] px-4 py-2 text-sm font-medium text-white"
            href="/upload"
          >
            Upload
          </Link>
        </nav>

        <header className="py-8">
          <p className="text-sm font-semibold uppercase tracking-[0.12em] text-[#7b4c38]">
            Dashboard
          </p>
          <h1 className="mt-3 text-3xl font-semibold">Case command center</h1>
          <p className="mt-3 max-w-2xl text-[#5f5a50]">
            Once parsing and dispute detection are wired, this page will show
            statements, open disputes, filing status, and follow-up deadlines.
          </p>
        </header>

        <section className="grid gap-4 md:grid-cols-4">
          {stats.map((stat) => (
            <div
              className="rounded-lg border border-[#d8d2c3] bg-white p-5"
              key={stat.label}
            >
              <p className="text-sm text-[#666052]">{stat.label}</p>
              <p className="mt-2 text-3xl font-semibold">{stat.value}</p>
            </div>
          ))}
        </section>

        <section className="mt-8 rounded-lg border border-[#d8d2c3] bg-white">
          <div className="border-b border-[#eee8da] p-5">
            <h2 className="text-lg font-semibold">Recent statements</h2>
          </div>
          <div className="p-8 text-center text-sm text-[#666052]">
            No statements uploaded yet.
          </div>
        </section>
      </div>
    </main>
  );
}
