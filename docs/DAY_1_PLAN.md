# Day 1 Plan

## Outcome

By the end of Day 1, FinRights Agent should ingest a statement and turn it into structured transactions.

```text
Upload statement
-> extract raw text
-> normalize transactions
-> preview rows
-> save parsed result
```

## Checklist

- [x] Create local repository
- [x] Scaffold Next.js app
- [x] Add hackathon README
- [x] Add environment template
- [ ] Build upload screen
- [ ] Add PDF parser
- [ ] Add OCR fallback
- [ ] Add transaction normalization
- [ ] Add transaction preview table
- [ ] Save parsed statement
- [ ] Push to GitHub
- [ ] Deploy first preview

## Suggested Work Blocks

### Block 1: Repo and App

- Confirm repo runs locally
- Replace starter UI
- Add routes for upload, dashboard, and statement detail

### Block 2: Upload

- Add file dropzone
- Accept PDF, PNG, JPG, JPEG
- Show parse status
- Handle parsing errors clearly

### Block 3: Parser

- Extract text from normal PDFs with pdf-parse
- Fall back to OCR for screenshots/scanned PDFs
- Keep raw text for debugging

### Block 4: Transactions

- Normalize into:

```json
{
  "date": "2026-05-01",
  "description": "UPI-ZOMATO",
  "amount": 499,
  "type": "debit",
  "balance": 24500
}
```

### Block 5: Demo

- Upload sample statement
- Show extracted transaction table
- Explain that Day 2 adds dispute intelligence

## Do Not Build Today

- Complaint letters
- RBI escalation
- Email sending
- Cron follow-ups
- Full portal automation
- Broad bank coverage
