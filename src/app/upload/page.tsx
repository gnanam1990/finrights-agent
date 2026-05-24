import Link from "next/link";

const acceptedFiles = ["PDF statement", "PNG screenshot", "JPG screenshot"];

export default function UploadPage() {
  return (
    <main className="min-h-screen bg-[#f7f5f0] px-6 py-8 text-[#171717]">
      <div className="mx-auto max-w-5xl">
        <Link className="text-sm font-medium text-[#315d64]" href="/">
          Back to home
        </Link>

        <header className="mt-8 border-b border-[#d8d2c3] pb-6">
          <p className="text-sm font-semibold uppercase tracking-[0.12em] text-[#7b4c38]">
            Day 1
          </p>
          <h1 className="mt-3 text-3xl font-semibold">
            Upload statement for parsing
          </h1>
          <p className="mt-3 max-w-2xl text-[#5f5a50]">
            This page is the Day 1 entry point. The next build step is wiring
            this interface to PDF parsing and OCR fallback.
          </p>
        </header>

        <section className="mt-8 grid gap-6 lg:grid-cols-[1fr_320px]">
          <div className="rounded-lg border border-dashed border-[#9f9788] bg-white p-8">
            <div className="flex min-h-72 flex-col items-center justify-center text-center">
              <p className="text-lg font-semibold">Drop statement here</p>
              <p className="mt-2 max-w-md text-sm leading-6 text-[#666052]">
                Upload a bank statement or credit-card statement. Parsed
                transactions will appear in a review table before dispute
                analysis begins.
              </p>
              <button className="mt-6 rounded-md bg-[#315d64] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#25484d]">
                Choose File
              </button>
            </div>
          </div>

          <aside className="rounded-lg border border-[#d8d2c3] bg-white p-5">
            <h2 className="text-base font-semibold">Accepted files</h2>
            <ul className="mt-4 space-y-3">
              {acceptedFiles.map((file) => (
                <li
                  className="rounded-md bg-[#faf8f1] px-3 py-2 text-sm font-medium"
                  key={file}
                >
                  {file}
                </li>
              ))}
            </ul>
            <p className="mt-5 text-sm leading-6 text-[#666052]">
              Official filings stay human-approved. This app assists with
              investigation, drafting, and tracking.
            </p>
          </aside>
        </section>
      </div>
    </main>
  );
}
