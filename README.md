# FinRights Agent

FinRights Agent is an India-first financial redress agent that turns bank and credit-card statements into evidence-backed complaint workflows.

Upload a statement once. The agent extracts transactions, detects likely recoverable disputes, builds an evidence pack, drafts complaint letters, and tracks follow-ups until the case is resolved or ready for escalation.

## One-Line Pitch

FinRights Agent helps consumers recover money from wrong charges by converting statements into verified dispute cases, complaint letters, and follow-up workflows.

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
