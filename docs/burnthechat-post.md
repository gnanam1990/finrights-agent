# Burn The Chat post draft: FinRights

> Draft only. Not posted. Replace the video placeholder and fill in teammates before posting.

**Name:** FinRights

**One-liner:** Ask about your card statement and get the right screen, not a chat reply: dispute cards with the RBI rule, an evidence checklist, a draft complaint you send yourself, and the date the Ombudsman step unlocks.

**Track:** Slow Burn (Application)

**Repo:** https://github.com/gnanam1990/finrights-agent

**Video:** https://youtu.be/VIDEO_ID_TO_COME (placeholder: replace with the YouTube or Loom link)

**Teammates:** [names and handles to come]

## Post text

FinRights reads an Indian credit-card statement and finds charges worth disputing: a double debit, a declined payment that was never reversed, an annual fee on a lifetime-free card, a late fee inside the three-day grace, and an autopay to check.

You ask a question, and OpenUI builds the screen for it. The model only picks and orders components. FinRights code supplies every amount, date and RBI citation, and fills the letter from a template. The model cannot send anything, promise a refund, or open the Ombudsman step early. Without a key, a labelled replay screen built in code takes its place.

Not legal advice. The demo uses synthetic data only.

## X post

FinRights: ask about your card statement and get a screen, not a chat reply: dispute cards citing the RBI rule, an evidence list and a draft complaint you send yourself. Built with @openuidev for #BurnTheChat. Synthetic data only.

https://github.com/gnanam1990/finrights-agent
https://youtu.be/VIDEO_ID_TO_COME

(Under 280 characters with X counting each link as 23. Replace the video placeholder before posting.)

## 1-minute video script

- **0–5 s:** "Wrong charges hide in card statements, and most people don't know which RBI rule applies."
- **5–20 s:** Type "What charges look wrong?". Five dispute cards stream in, each showing its amount and rule, then the flagged rows.
- **20–32 s:** Type "Why is the 1,500 fee disputable?". One card appears with the RBI card-charges direction, the evidence checklist and the two fee rows. Click "Show on statement" and the page scrolls to that dispute.
- **32–45 s:** Type "Draft the complaint". The letter appears, filled from the template, with the card redacted to XXXX1234.
- **45–55 s:** Show the guardrail: "Send to bank" stays disabled. Then type "Can I go to the RBI Ombudsman?". The timeline shows the step still locked, with its unlock date.
- **55–60 s:** "github.com/gnanam1990/finrights-agent. OpenUI picks the screen; code owns every number and citation."
