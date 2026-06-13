# FinRights Agent

> An India-first financial redress workflow that aims to turn bank and credit-card statements into evidence-backed complaint cases.

## Overview

FinRights Agent is a planned consumer-redress product for the Indian market. The intended workflow is: upload a bank or credit-card statement, extract its transactions, detect likely recoverable disputes (duplicate debits, failed refunds, unexpected fees, and similar), assemble an evidence pack, draft complaint letters, and track follow-ups under human-approved filing.

This repository currently contains the Day 1 foundation: a Next.js application scaffold with the core navigation and placeholder screens for the upload, dashboard, and statement-detail flows. The parsing, dispute-detection, drafting, and filing logic are not yet implemented.

## Features

The implemented surface today is the front-end scaffold only:

- Landing page describing the intended workflow and Day 1 target.
- Upload screen (`/upload`) with a static drop-zone placeholder and accepted-file list.
- Dashboard screen (`/dashboard`) with placeholder stat cards and an empty statements list.
- Statement-detail screen (`/statement/[id]`) with a placeholder transaction table.

> Status note: every screen is static UI. There is no file upload, statement parsing, OCR, dispute analysis, letter generation, persistence, or email/cron integration wired up yet. See [Status](#status).

## Tech stack

- [Next.js](https://nextjs.org) 16 (App Router)
- [React](https://react.dev) 19
- [TypeScript](https://www.typescriptlang.org)
- [Tailwind CSS](https://tailwindcss.com) v4
- ESLint (`eslint-config-next`)

The longer-term plan (see [docs/](docs/)) adds a database/storage/auth backend, an LLM provider for analysis and letter drafting, PDF text extraction with an OCR fallback, transactional email, and scheduled follow-up checks. None of those dependencies are installed or referenced in the code yet.

## Getting started

### Prerequisites

- Node.js 20 or newer
- npm

### Installation

```bash
npm install
```

### Configuration

Copy the environment template and fill in values as backend features are added:

```bash
cp .env.example .env.local
```

`.env.example` contains placeholder names for the planned integrations. None of these are read by the current code; they are reserved for upcoming work.

| Variable | Purpose |
| --- | --- |
| `NEXT_PUBLIC_APP_URL` | Base URL of the app (e.g. `http://localhost:3000`). |
| `OPENAI_API_KEY` | API key for the planned LLM provider. |
| `NEXT_PUBLIC_SUPABASE_URL` | Planned backend project URL. |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Planned backend anon/public key. |
| `SUPABASE_SERVICE_ROLE_KEY` | Planned backend service-role key (server only). |
| `RESEND_API_KEY` | Planned transactional-email API key. |
| `RESEND_FROM_EMAIL` | Planned sender address for complaint emails. |
| `CRON_SECRET` | Planned shared secret for scheduled follow-up checks. |

Never commit real secret values.

### Running

Start the development server:

```bash
npm run dev
```

Then open http://localhost:3000.

## Scripts

| Script | Description |
| --- | --- |
| `npm run dev` | Start the Next.js development server. |
| `npm run build` | Create a production build. |
| `npm run start` | Serve the production build. |
| `npm run lint` | Run ESLint. |

## Project structure

```
src/app/
  page.tsx                 Landing page
  layout.tsx               Root layout, fonts, metadata
  globals.css              Global styles
  upload/page.tsx          Statement upload screen (placeholder)
  dashboard/page.tsx       Case dashboard (placeholder)
  statement/[id]/page.tsx  Parsed-statement detail (placeholder)
docs/
  PRODUCT_BRIEF.md         Product vision and scope
  DAY_1_PLAN.md            Day 1 build plan and checklist
public/                    Static assets
```

## Status

Stage-0 scaffold (Day 1 foundation). The UI routes render as static placeholders and the product logic is not yet built. The following are planned but not implemented:

- File upload and statement storage
- PDF text extraction and OCR fallback
- Transaction normalization and preview table
- Rule-based and LLM-assisted dispute detection
- Regulation knowledge base and evidence packs
- Complaint-letter drafting and human-approved filing
- Email sending, case tracking, and scheduled follow-ups

The product brief and the staged build plan live in [docs/PRODUCT_BRIEF.md](docs/PRODUCT_BRIEF.md) and [docs/DAY_1_PLAN.md](docs/DAY_1_PLAN.md).

This software assists with consumer-redress workflows. It is not legal advice and does not guarantee any outcome.

## License

No license specified.
