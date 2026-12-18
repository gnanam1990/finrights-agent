# FinRights Agent

FinRights Agent is an India-first financial redress agent that turns bank and credit-card statements into evidence-backed complaint workflows.

Upload a statement once. The agent extracts transactions, detects likely recoverable disputes, builds an evidence pack, drafts complaint letters, and tracks follow-ups until the case is resolved or ready for escalation.

## One-Line Pitch

FinRights Agent helps consumers recover money from wrong charges by converting statements into verified dispute cases, complaint letters, and follow-up workflows.

## What works today: Ask, with OpenUI

> **Not legal advice.** The demo uses one synthetic statement (`SYN-1001`, a made-up bank and a test card pattern). Do not enter real card, account or personal details. Nothing is sent, filed or paid.

Open `/statement/SYN-1001` (or the dashboard) and ask a question. Each question gets a different screen:

| Question | Screen |
|---|---|
| What charges look wrong? | A card for each detected dispute, then the flagged transactions |
| Why is the 1,500 fee disputable? | That dispute's card with its RBI rule, the evidence checklist and its transactions |
| Draft the complaint | The draft letter, the evidence checklist and a send button that stays disabled |
| Can I go to the RBI Ombudsman? | The escalation timeline: complaint date, follow-ups and the Ombudsman unlock date |

**What OpenUI does here.** The model only chooses which components to show (`DisputeCard`, `TxnTable`, `EvidenceChecklist`, `LetterPreview`, `EscalationTimeline`, `ApprovalGate`, `Note`), their order, a heading and at most one note. The heading and note are picked by key from fixed FinRights text in `src/lib/openui/copy.ts`, so the model writes no sentences of its own. The components are defined once in `src/lib/openui/spec.ts` with `@openuidev/lang-core`. The server prompt comes from `library.prompt()`, and the browser renders the program with `<Renderer>` from `@openuidev/react-lang`.

**What code does.** Everything with a number or a source:

- `src/lib/statement/parse.ts` parses the statement text and redacts card and account numbers to the last four digits.
- `src/lib/disputes/detect.ts` applies five fixed rules: duplicate debit, declined payment not reversed within T+5, annual fee on a lifetime-free card, late fee inside the three-day grace, and monthly autopay to check.
- `src/lib/rules/rbi.ts` is the only source of citations: RBI circulars and master directions by name, reference number and date. It also computes the escalation dates: day 3 and day 7 follow-ups (FinRights reminders), the Ombudsman step opening on day 31 (after the 30-day reply period), and the last date at one year plus 30 days.
- The letter is filled from a template in `src/lib/openui/facts.ts`.

**Guardrails.** `POST /api/ask` validates every model program with `createParser` and FinRights' own checks before the browser sees it:

- Only known components, ids and the one action are allowed.
- The program is capped at 12,000 characters, 40 nodes and depth 6.
- The model writes no free text. `Screen` takes a `titleKey` and `Note` a `noteKey`; anything else is rejected. So it cannot add figures, links, promises or legal advice.
- The escalation note is chosen by code from the computed lock state, so the screen never says the Ombudsman step is open early.
- A letter always comes with the disabled `ApprovalGate`.

The only generated action, `OpenDispute`, scrolls to the dispute on the statement page. The model sees ids and kinds only: no amounts, descriptions or card digits, and the question goes inside `<untrusted>` tags. If the output is invalid or the provider fails, the page shows a code-built screen labelled **Replay**.

**Run it.**

```bash
npm install
npm run dev            # replay mode, no key needed
```

Live mode (optional, uses paid inference): set these in `.env.local`:

```bash
GENERATION_MODE=live
THESYS_API_KEY=...
MODEL_NAME=...
# optional: MODEL_BASE_URL (defaults to https://api.thesys.dev/v1)
```

Checks: `npm run lint`, `npm run typecheck`, `npm test` (vitest), `npm run build`, and `npm run test:e2e` (Playwright, replay mode).

**Limits, honestly.**

- Upload (`/upload`) reads a CSV or text export in the browser only. Nothing is sent, uploaded or saved, and the case is gone on reload. A CSV needs Date, Description and either Amount with a Type (DR/CR) column or Debit and Credit columns; the text export uses the sample's `DATE|DESCRIPTION|DR/CR|AMOUNT` layout. A synthetic sample is at `public/samples/finrights-synthetic-statement.csv`.
- PDF and screenshots are not read: no small library makes PDF table extraction reliable, so a PDF gets a clear message and the synthetic sample instead.
- The Ask panel works on the built-in synthetic case (`SYN-1001`) only, not on an uploaded file.
- There is no database, no auth and no email. Nothing can be sent.
- The bank-reply state is not tracked. The timeline assumes no reply was received after the synthetic complaint date of 25 Nov 2026.
- Rule summaries are plain-language paraphrases of the cited RBI documents. Check the current text on rbi.org.in before relying on them. The source links go to RBI index pages; search them by reference number.
- FinRights cites the 2022 credit-card Master Direction and the 2026 e-mandate framework. RBI updates and consolidates its directions, so check whether a newer one applies.
- The duplicate-debit card cites the 2017 customer-liability circular only for debits you did not authorise.
- Without a key, the replay screen is picked by keywords in the question.
- Live mode has not been tested against Thesys in this repo.

## Hackathon Goal

Build a working product flow for the 7-day AI builders hackathon:

```text
Upload statement
-> parse transactions
-> detect suspicious or escalatable charges
-> map issue to verified rules
-> generate evidence pack
-> draft complaint letter
-> user approves filing
-> track follow-ups
-> prepare escalation if unresolved
```

## MVP Scope

The first version is intentionally narrow:

- India only
- Bank statements and credit-card statements
- PDF upload first, screenshot/image OCR second
- 5 dispute types:
  - duplicate debit
  - failed refund or reversal delay
  - unexpected annual/card fee
  - late fee or interest mismatch
  - suspicious recurring subscription
- Bank complaint email
- D+3 and D+7 follow-up tracking
- RBI Ombudsman draft locked until eligible
- Optional National Consumer Helpline / INGRAM draft

## Day 1 Target

Day 1 is about the ingestion layer, not the full agent.

By the end of Day 1, the app should do this:

```text
Upload PDF/image
-> extract raw statement text
-> normalize rows into transaction JSON
-> show transactions in a table
-> save the parsed statement
```

Success demo:

```text
Upload a sample HDFC-style statement.
The app extracts 50+ transactions.
The transactions appear in a clean table.
The data is ready for dispute analysis on Day 2.
```

## Product Principles

- Human-approved filing: no official complaint is sent without user approval.
- Verified references only: the AI must choose from a regulation knowledge base instead of inventing citations.
- Evidence-first workflow: every dispute needs transaction proof, confidence, and missing-evidence notes.
- Privacy by default: redact account/card numbers, store only what is needed, and allow statement deletion.
- Not legal advice: the product assists with consumer redress workflows but does not guarantee outcomes.

## Compliance Notes

RBI Ombudsman escalation should be gated. In the usual RBI flow, the customer first complains to the regulated entity, and Ombudsman escalation becomes relevant after rejection, unsatisfactory response, or no reply within 30 days.

Useful official references:

- RBI FAQ on the Integrated Ombudsman Scheme: https://www.rbi.org.in/scripts/FAQView.aspx/upload/Scripts/FAQView.aspx?Id=153
- RBI CMS portal: https://cms.rbi.org.in
- National Consumer Helpline: https://consumeraffairs.gov.in/index.php/pages/nch

## Tech Stack

- Next.js App Router
- TypeScript
- Tailwind CSS
- Supabase for database/storage/auth
- OpenAI API with structured outputs for analysis and letter generation
- pdf-parse for text-based PDFs
- Tesseract.js for OCR fallback
- Resend for approved complaint emails
- Vercel Cron for follow-up checks
- Playwright for assisted portal filling later

## Planned Data Model

```text
users
statements
transactions
disputes
regulation_references
evidence_items
letters
cases
follow_ups
bank_responses
bank_contacts
```

## Local Setup

Install dependencies:

```bash
npm install
```

Create local environment variables:

```bash
cp .env.example .env.local
```

Run the development server:

```bash
npm run dev
```

Open:

```text
http://localhost:3000
```

## Scripts

```bash
npm run dev
npm run build
npm run start
npm run lint
```

## Build Plan

### Day 1: Statement Ingestion

- Next.js scaffold
- Upload UI
- PDF parsing
- OCR fallback
- Transaction extraction
- Transaction preview table
- Save parsed statement

### Day 2: Dispute Intelligence

- Rule-based duplicate debit detector
- Recurring charge detector
- Failed refund heuristics
- OpenAI structured dispute classifier
- Regulation knowledge base seed
- Confidence scoring

### Day 3: Complaint Pack

- Dispute dashboard
- Evidence timeline
- Bank complaint draft
- Grievance escalation draft
- RBI Ombudsman draft locked until eligible
- MVP deployment

### Day 4: Filing and Tracker

- Human approval screen
- Resend email integration
- Case status timeline
- D+3 and D+7 follow-up drafts
- Vercel Cron follow-up checks

### Day 5: Polish and Go Live

- Sample statements
- Seed disputes
- Privacy copy
- README polish
- Demo video
- Production deployment

## Demo Script

```text
Upload statement
-> 72 transactions extracted
-> 4 disputes detected
-> INR 8,942 estimated recoverable amount
-> evidence pack generated
-> bank complaint letter drafted
-> user approves send
-> case tracker starts
-> follow-up scheduled
-> RBI escalation draft locked until eligible
```

## Repository Status

This repository is currently at the Day 1 foundation stage.
