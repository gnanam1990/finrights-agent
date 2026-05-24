# Product Brief

## Name

FinRights Agent

## Tagline

Turn bank statements into evidence-backed complaint workflows.

## Problem

Consumers miss recoverable charges because bank and card statements are hard to audit manually. Even when they notice an issue, the next steps are confusing: what happened, what evidence is needed, where to complain, when to follow up, and when escalation is allowed.

## Solution

FinRights Agent reads a statement, detects likely recoverable disputes, builds an evidence pack, drafts complaint letters, and tracks follow-ups until the case is resolved or eligible for escalation.

## Target User

- Indian bank account holders
- Credit-card users
- UPI users
- Students and professionals with recurring payments
- Anyone dealing with duplicate debits, failed refunds, unexplained fees, or unresolved bank replies

## Core Flow

```text
Upload PDF/image
-> parse transactions
-> detect suspicious or escalatable charges
-> generate evidence pack
-> draft complaint
-> user approves
-> send/file
-> follow up
-> escalate when eligible
```

## MVP Features

- Statement upload
- Transaction extraction
- Editable transaction table
- Rule-based dispute detection
- AI dispute reasoning with strict JSON output
- Verified regulation knowledge base
- Complaint letter generation
- Human approval before filing
- Email filing
- Case tracker
- Follow-up scheduler

## Non-Goals

- No guaranteed refund
- No legal advice
- No silent government portal submission
- No support for every bank format in the MVP
- No tax, insurance, investment, or court case workflow

## Demo Goal

Show one complete loop:

```text
Sample statement uploaded
-> suspicious charges found
-> evidence pack created
-> complaint drafted
-> user approves send
-> case tracker begins follow-up schedule
```

## Judging Angle

This is not only an AI letter writer. It is an autonomous financial redress workflow with evidence, safe approval gates, and persistent resolution tracking.
