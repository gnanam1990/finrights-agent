import Link from "next/link";

type StatementPageProps = {
  params: Promise<{
    id: string;
  }>;
};

const columns = ["Date", "Description", "Type", "Amount", "Balance"];

export default async function StatementPage({ params }: StatementPageProps) {
  const { id } = await params;

  return (
    <main className="min-h-screen bg-[#f7f5f0] px-6 py-8 text-[#171717]">
      <div className="mx-auto max-w-6xl">
        <Link
          className="text-sm font-medium text-[#315d64]"
          href="/dashboard"
        >
          Back to dashboard
        </Link>

        <header className="mt-8 border-b border-[#d8d2c3] pb-6">
          <p className="text-sm font-semibold uppercase tracking-[0.12em] text-[#7b4c38]">
            Statement
          </p>
          <h1 className="mt-3 text-3xl font-semibold">Parsed transactions</h1>
          <p className="mt-3 text-[#5f5a50]">Statement ID: {id}</p>
        </header>

        <section className="mt-8 overflow-hidden rounded-lg border border-[#d8d2c3] bg-white">
          <div className="grid grid-cols-5 border-b border-[#eee8da] bg-[#faf8f1] text-sm font-semibold">
            {columns.map((column) => (
              <div className="px-4 py-3" key={column}>
                {column}
              </div>
            ))}
          </div>
          <div className="p-8 text-center text-sm text-[#666052]">
            Parsed transactions will appear here after the Day 1 parser is
            connected.
          </div>
        </section>
      </div>
    </main>
  );
}
