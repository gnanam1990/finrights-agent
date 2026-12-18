import Link from "next/link";
import { StatementUploader } from "./uploader";

const acceptedFiles = [
  "CSV export with Date, Description, Type (DR/CR) and Amount columns",
  "CSV export with Debit and Credit columns",
  "Text export in the sample's DATE|DESCRIPTION|DR/CR|AMOUNT layout",
];

export default function UploadPage() {
  return (
    <main className="min-h-screen bg-[#f7f5f0] px-6 py-8 text-[#171717]">
      <div className="mx-auto max-w-5xl">
        <Link className="text-sm font-medium text-[#315d64]" href="/">
          Back to home
        </Link>

        <header className="mt-8 border-b border-[#d8d2c3] pb-6">
          <p className="text-sm font-semibold uppercase tracking-[0.12em] text-[#7b4c38]">
            Upload
          </p>
          <h1 className="mt-3 text-3xl font-semibold">
            Upload statement for parsing
          </h1>
          <p className="mt-3 max-w-2xl text-[#5f5a50]">
            Pick a CSV or text export of a card statement. FinRights reads it in
            this browser tab, lists the transactions and runs the same fixed
            dispute rules as the demo case. PDF and screenshots are not read yet.
          </p>
        </header>

        <section className="mt-8 grid gap-6 lg:grid-cols-[1fr_320px]">
          <StatementUploader />

          <aside className="self-start rounded-lg border border-[#d8d2c3] bg-white p-5">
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
              Up to 256 KB and 500 transactions. Card and account numbers are
              cut to their last four digits. Not legal advice.
            </p>
            <p className="mt-3 text-sm leading-6 text-[#666052]">
              Official filings stay human-approved. This app assists with
              investigation, drafting, and tracking.
            </p>
          </aside>
        </section>
      </div>
    </main>
  );
}
