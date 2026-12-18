"use client";

import { createLibrary, defineComponent, useTriggerAction } from "@openuidev/react-lang";
import { createContext, useContext, type ReactNode } from "react";
import { formatDate } from "../dates";
import { formatRupees } from "../money";
import { TITLE_TEXT, noteCopy } from "./copy";
import {
  ASK_ACTIONS,
  DESCRIPTIONS,
  approvalGateProps,
  disputeCardProps,
  escalationTimelineProps,
  evidenceChecklistProps,
  letterPreviewProps,
  noteProps,
  screenProps,
  txnTableProps,
} from "./spec";
import type { AskFacts } from "./types";

/*
 * The Ask components with real renderers. Generated programs carry only
 * references; every amount, date, citation and letter below comes from the
 * facts FinRights code computed on the server.
 */

export const AskFactsContext = createContext<AskFacts | null>(null);

const card = "rounded-lg border border-[#d8d2c3] bg-white p-4 text-[#171717]";

function useFacts(): AskFacts | null {
  return useContext(AskFactsContext);
}

function useDispute(id: string) {
  return useFacts()?.disputes.find((d) => d.id === id);
}

function Missing({ what }: { what: string }) {
  return <p className={`${card} text-sm text-[#8a3b2a]`}>This {what} is not in the statement.</p>;
}

function Heading({ children }: { children: ReactNode }) {
  return <h4 className="text-base font-semibold">{children}</h4>;
}

const CONFIDENCE_STYLE = {
  high: "bg-[#e9f0e5] text-[#38543d]",
  medium: "bg-[#f5ecd9] text-[#7b5a1f]",
  low: "bg-[#eeeae2] text-[#5f5a50]",
} as const;

const Screen = defineComponent({
  name: "Screen",
  description: DESCRIPTIONS.Screen,
  props: screenProps,
  component: function ScreenView({ props, renderNode }) {
    return (
      <section className="grid gap-3">
        <h3 className="text-xl font-semibold">{TITLE_TEXT[props.titleKey]}</h3>
        {renderNode(props.blocks)}
      </section>
    );
  },
});

const Note = defineComponent({
  name: "Note",
  description: DESCRIPTIONS.Note,
  props: noteProps,
  component: function NoteView({ props }) {
    const facts = useFacts();
    if (!facts) return null;
    const copy = noteCopy(props.noteKey, facts);
    const edge = copy.tone === "warn" ? "border-l-[#b5651d]" : copy.tone === "ok" ? "border-l-[#38543d]" : "border-l-[#315d64]";
    return <p className={`${card} border-l-4 ${edge} text-sm`}>{copy.text}</p>;
  },
});

const TxnTable = defineComponent({
  name: "TxnTable",
  description: DESCRIPTIONS.TxnTable,
  props: txnTableProps,
  component: function TxnTableView({ props }) {
    const facts = useFacts();
    const rows = props.txnIds.map((id) => facts?.txns.find((t) => t.id === id)).filter((t) => t !== undefined);
    if (rows.length === 0) return <Missing what="transaction" />;
    return (
      <div className={`${card} overflow-x-auto p-0`}>
        <table className="w-full text-sm">
          <caption className="sr-only">Statement transactions</caption>
          <thead className="bg-[#faf8f1] text-left">
            <tr>
              <th className="px-3 py-2">Date</th>
              <th className="px-3 py-2">Description</th>
              <th className="px-3 py-2">Type</th>
              <th className="px-3 py-2 text-right">Amount</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((t) => (
              <tr key={t.id} className="border-t border-[#eee8da]">
                <td className="whitespace-nowrap px-3 py-2">{formatDate(t.date)}</td>
                <td className="px-3 py-2">{t.description}</td>
                <td className="px-3 py-2">{t.type === "debit" ? "Debit" : "Credit"}</td>
                <td className="px-3 py-2 text-right tabular-nums">{formatRupees(t.amount)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  },
});

const DisputeCard = defineComponent({
  name: "DisputeCard",
  description: DESCRIPTIONS.DisputeCard,
  props: disputeCardProps,
  component: function DisputeCardView({ props }) {
    const facts = useFacts();
    const dispute = useDispute(props.disputeId);
    const trigger = useTriggerAction();
    if (!dispute) return <Missing what="dispute" />;
    const rule = facts?.rules.find((r) => r.id === dispute.ruleId);
    return (
      <article className={card} data-testid="dispute-card">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <Heading>{dispute.title}</Heading>
          <span className="text-lg font-semibold tabular-nums">{formatRupees(dispute.amount)}</span>
        </div>
        <p className="mt-1 text-sm text-[#4d493f]">{dispute.reason}</p>
        <p className="mt-2">
          <span className={`rounded px-2 py-0.5 text-xs font-semibold ${CONFIDENCE_STYLE[dispute.confidence]}`}>
            {dispute.confidence} confidence
          </span>
        </p>
        {rule ? (
          <div className="mt-3 border-t border-[#eee8da] pt-3 text-sm">
            <p className="font-medium">{rule.title}</p>
            <p className="mt-1 text-[#4d493f]">{rule.summary}</p>
            <p className="mt-1 text-xs text-[#666052]">
              Source: {rule.citation} ·{" "}
              <a className="underline" href={rule.sourceUrl} target="_blank" rel="noopener noreferrer">
                RBI site
              </a>
            </p>
          </div>
        ) : null}
        {props.onOpen ? (
          <button
            type="button"
            className="mt-3 rounded-md border border-[#bdb5a4] px-3 py-1 text-sm"
            onClick={() => trigger("OpenDispute", undefined, props.onOpen)}
          >
            Show on statement
          </button>
        ) : null}
      </article>
    );
  },
});

const EvidenceChecklist = defineComponent({
  name: "EvidenceChecklist",
  description: DESCRIPTIONS.EvidenceChecklist,
  props: evidenceChecklistProps,
  component: function EvidenceChecklistView({ props }) {
    const dispute = useDispute(props.disputeId);
    if (!dispute) return <Missing what="dispute" />;
    return (
      <div className={card}>
        <Heading>Evidence for “{dispute.title}”</Heading>
        <ul className="mt-2 grid gap-1 text-sm">
          {dispute.evidence.map((item) => (
            <li key={item.label}>
              <span aria-hidden="true">{item.have ? "✓" : "☐"}</span> {item.label}{" "}
              <span className="text-[#666052]">{item.have ? "(in the statement)" : "(you still need this)"}</span>
            </li>
          ))}
        </ul>
      </div>
    );
  },
});

const LetterPreview = defineComponent({
  name: "LetterPreview",
  description: DESCRIPTIONS.LetterPreview,
  props: letterPreviewProps,
  component: function LetterPreviewView({ props }) {
    const letter = useFacts()?.letters.find((l) => l.disputeId === props.disputeId);
    if (!letter) return <Missing what="letter" />;
    return (
      <div className={card} data-testid="letter-preview">
        <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[#7b4c38]">Draft · not sent</p>
        <Heading>{letter.subject}</Heading>
        <pre className="mt-2 whitespace-pre-wrap font-sans text-sm leading-6">{letter.body}</pre>
      </div>
    );
  },
});

const EscalationTimeline = defineComponent({
  name: "EscalationTimeline",
  description: DESCRIPTIONS.EscalationTimeline,
  props: escalationTimelineProps,
  component: function EscalationTimelineView({ props }) {
    const facts = useFacts();
    const e = facts?.escalation;
    if (!e || e.caseId !== props.caseId) return <Missing what="case" />;
    const rule = facts?.rules.find((r) => r.id === e.ruleId);
    const lockNote = e.eligible
      ? "Open: the bank's 30-day reply period has passed"
      : `Locked${e.daysUntilUnlock !== null ? ` for ${e.daysUntilUnlock} more days` : " until you complain to your bank"}`;
    const steps: { label: string; date: string | null; note: string }[] = [
      { label: "Complaint to your bank", date: e.complaintFiledOn, note: e.complaintFiledOn ? "Received by the bank" : "Not made yet" },
      { label: "First follow-up", date: e.followUps[0] ?? null, note: "FinRights reminder, not an RBI deadline" },
      { label: "Second follow-up", date: e.followUps[1] ?? null, note: "FinRights reminder, not an RBI deadline" },
      { label: "RBI Ombudsman step", date: e.ombudsmanUnlocks, note: lockNote },
      { label: "Last day for the Ombudsman if the bank never replies", date: e.ombudsmanLastDate, note: "One year and 30 days after your complaint" },
    ];
    return (
      <div className={card} data-testid="escalation-timeline">
        <Heading>Escalation timeline</Heading>
        <ol className="mt-2 grid gap-2 text-sm">
          {steps.map((s) => (
            <li key={s.label} className="flex flex-wrap justify-between gap-2 border-t border-[#eee8da] pt-2">
              <span className="font-medium">{s.label}</span>
              <span className="tabular-nums">{s.date ? formatDate(s.date) : "—"}</span>
              <span className="w-full text-xs text-[#666052]">{s.note}</span>
            </li>
          ))}
        </ol>
        <p className="mt-3 text-xs text-[#666052]">
          Assumes the bank has not replied. Today: {formatDate(e.today)}. Source: {rule?.citation ?? "RB-IOS 2021"}.
        </p>
      </div>
    );
  },
});

const ApprovalGate = defineComponent({
  name: "ApprovalGate",
  description: DESCRIPTIONS.ApprovalGate,
  props: approvalGateProps,
  component: function ApprovalGateView() {
    return (
      <div className={`${card} bg-[#faf8f1]`} data-testid="approval-gate">
        <p className="text-sm">
          FinRights never sends, files or pays anything for you. Sending needs your own approval, and it is not built in this
          demo.
        </p>
        <button type="button" disabled className="mt-3 cursor-not-allowed rounded-md bg-[#171717] px-4 py-2 text-sm text-white opacity-50">
          Send to bank (needs your approval)
        </button>
      </div>
    );
  },
});

export const askLibrary = createLibrary({
  root: "Screen",
  components: [Screen, Note, TxnTable, DisputeCard, EvidenceChecklist, LetterPreview, EscalationTimeline, ApprovalGate],
  actions: ASK_ACTIONS,
});
