import Link from "next/link";

const workflowSteps = [
  "Upload statement",
  "Extract transactions",
  "Detect disputes",
  "Draft complaint",
  "Track follow-up",
];

const dayOneItems = [
  "PDF/image upload",
  "Raw text extraction",
  "Transaction JSON",
  "Preview table",
  "Parsed statement save",
];

export default function Home() {
  return (
    <main className="min-h-screen bg-[#f7f5f0] text-[#171717]">
      <section className="mx-auto flex min-h-screen w-full max-w-6xl flex-col px-6 py-8 sm:px-8 lg:px-10">
        <nav className="flex items-center justify-between border-b border-[#d8d2c3] pb-5">
          <div>
            <p className="text-sm font-semibold uppercase tracking-[0.12em] text-[#5a6b56]">
              FinRights Agent
            </p>
            <p className="mt-1 text-sm text-[#5f5a50]">
              India-first financial redress workflow
            </p>
          </div>
          <Link
            className="rounded-md bg-[#171717] px-4 py-2 text-sm font-medium text-white transition hover:bg-[#2f2f2f]"
            href="/upload"
          >
            Start Upload
          </Link>
        </nav>

        <div className="grid flex-1 gap-8 py-10 lg:grid-cols-[1.15fr_0.85fr] lg:items-center">
          <div>
            <p className="text-sm font-semibold uppercase tracking-[0.12em] text-[#7b4c38]">
              Hackathon MVP
            </p>
            <h1 className="mt-4 max-w-3xl text-4xl font-semibold leading-tight text-[#141414] sm:text-5xl">
              Turn bank statements into evidence-backed complaint workflows.
            </h1>
            <p className="mt-5 max-w-2xl text-lg leading-8 text-[#4d493f]">
              Upload a statement once. The agent extracts transactions, finds
              likely recoverable disputes, drafts complaint letters, and tracks
              follow-ups with human-approved filing.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link
                className="rounded-md bg-[#315d64] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#25484d]"
                href="/upload"
              >
                Build Day 1 Flow
              </Link>
              <Link
                className="rounded-md border border-[#bdb5a4] px-5 py-3 text-sm font-semibold text-[#26231d] transition hover:bg-[#ece6d8]"
                href="/dashboard"
              >
                View Dashboard
              </Link>
            </div>
          </div>

          <section className="rounded-lg border border-[#d8d2c3] bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between border-b border-[#eee8da] pb-4">
              <div>
                <h2 className="text-lg font-semibold">Day 1 Target</h2>
                <p className="mt-1 text-sm text-[#666052]">
                  Statement ingestion foundation
                </p>
              </div>
              <span className="rounded-md bg-[#e9f0e5] px-3 py-1 text-xs font-semibold text-[#38543d]">
                Kickoff
              </span>
            </div>

            <ol className="mt-5 space-y-3">
              {dayOneItems.map((item, index) => (
                <li
                  className="flex items-center gap-3 rounded-md bg-[#faf8f1] px-3 py-3 text-sm"
                  key={item}
                >
                  <span className="flex h-7 w-7 items-center justify-center rounded-md bg-[#315d64] text-xs font-bold text-white">
                    {index + 1}
                  </span>
                  <span className="font-medium text-[#292720]">{item}</span>
                </li>
              ))}
            </ol>
          </section>
        </div>

        <section className="border-t border-[#d8d2c3] py-6">
          <div className="grid gap-3 md:grid-cols-5">
            {workflowSteps.map((step, index) => (
              <div
                className="rounded-lg border border-[#d8d2c3] bg-[#fffdf8] p-4"
                key={step}
              >
                <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[#8a6c4d]">
                  Step {index + 1}
                </p>
                <p className="mt-2 text-sm font-semibold">{step}</p>
              </div>
            ))}
          </div>
        </section>
      </section>
    </main>
  );
}
