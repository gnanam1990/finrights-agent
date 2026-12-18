import { action, createLibrary, defineAction, defineComponent } from "@openuidev/lang-core";
import { z } from "zod/v4";
import { NOTE_KEYS, TITLE_KEYS } from "./copy";

/*
 * The Ask screen vocabulary without renderers. The server (prompt, parser,
 * validator) and the browser (library.tsx) share these schemas, so the model,
 * the validator and the page agree on one set of components.
 *
 * Components take references (transaction, dispute and case ids), never
 * figures, citations or letter text. FinRights code supplies all of those.
 */

/** The only action: jump to a dispute on the statement page. It never sends, files or pays. */
export const openDisputeAction = defineAction({
  name: "OpenDispute",
  description: "Scroll the statement page to one detected dispute. Navigation only; it never sends, files or pays.",
  params: z.object({ disputeId: z.string().describe("A dispute reference from the request") }),
});

export const ASK_ACTIONS = [openDisputeAction];

export const noteProps = z.object({
  noteKey: z
    .enum(NOTE_KEYS)
    .describe(
      "Which FinRights note to show: overview, explain, low_confidence (for a low-confidence dispute), draft, escalation_status, none_found or check_rules. FinRights writes the text.",
    ),
});

export const txnTableProps = z.object({
  txnIds: z.array(z.string()).describe("Transaction references to list, in statement order"),
});

export const disputeCardProps = z.object({
  disputeId: z.string().describe("A dispute reference from the request"),
  onOpen: action().optional().describe("@OpenDispute with the same dispute reference"),
});

export const evidenceChecklistProps = z.object({
  disputeId: z.string().describe("The dispute whose evidence to list"),
});

export const letterPreviewProps = z.object({
  disputeId: z.string().describe("The dispute whose draft complaint letter to show"),
});

export const escalationTimelineProps = z.object({
  caseId: z.string().describe("The case reference from the request"),
});

export const approvalGateProps = z.object({
  disputeId: z.string().describe("The dispute whose letter needs the holder's own approval"),
});

export const DESCRIPTIONS = {
  Screen: "The single root of an answer: a FinRights heading chosen by key and one to seven blocks, most relevant first.",
  Note: "One FinRights guidance sentence, chosen by key. The text is fixed by FinRights.",
  TxnTable: "Lists statement transactions by reference. FinRights shows the date, description and amount.",
  DisputeCard: "One detected dispute: kind, amount, why it was flagged and the RBI rule it rests on, all from FinRights.",
  EvidenceChecklist: "What evidence the holder already has and still needs for one dispute.",
  LetterPreview: "The draft complaint letter for one dispute, filled from FinRights' template. Always shown with ApprovalGate.",
  EscalationTimeline: "Complaint date, follow-up days and the date the RBI Ombudsman step unlocks, computed by FinRights.",
  ApprovalGate: "A fixed notice that nothing is sent without the holder's approval. Its send button stays disabled here.",
} as const;

const NoteSpec = defineComponent({ name: "Note", description: DESCRIPTIONS.Note, props: noteProps, component: null });
const TxnTableSpec = defineComponent({ name: "TxnTable", description: DESCRIPTIONS.TxnTable, props: txnTableProps, component: null });
const DisputeCardSpec = defineComponent({ name: "DisputeCard", description: DESCRIPTIONS.DisputeCard, props: disputeCardProps, component: null });
const EvidenceChecklistSpec = defineComponent({
  name: "EvidenceChecklist",
  description: DESCRIPTIONS.EvidenceChecklist,
  props: evidenceChecklistProps,
  component: null,
});
const LetterPreviewSpec = defineComponent({ name: "LetterPreview", description: DESCRIPTIONS.LetterPreview, props: letterPreviewProps, component: null });
const EscalationTimelineSpec = defineComponent({
  name: "EscalationTimeline",
  description: DESCRIPTIONS.EscalationTimeline,
  props: escalationTimelineProps,
  component: null,
});
const ApprovalGateSpec = defineComponent({ name: "ApprovalGate", description: DESCRIPTIONS.ApprovalGate, props: approvalGateProps, component: null });

export const screenProps = z.object({
  titleKey: z.enum(TITLE_KEYS).describe("Which FinRights heading to show: charges, explain, draft or escalation"),
  blocks: z
    .array(
      z.union([
        NoteSpec.ref,
        TxnTableSpec.ref,
        DisputeCardSpec.ref,
        EvidenceChecklistSpec.ref,
        LetterPreviewSpec.ref,
        EscalationTimelineSpec.ref,
        ApprovalGateSpec.ref,
      ]),
    )
    .describe("One to five blocks in reading order, the block that answers the question first"),
});

const ScreenSpec = defineComponent({ name: "Screen", description: DESCRIPTIONS.Screen, props: screenProps, component: null });

export const COMPONENT_NAMES = [
  "Screen",
  "Note",
  "TxnTable",
  "DisputeCard",
  "EvidenceChecklist",
  "LetterPreview",
  "EscalationTimeline",
  "ApprovalGate",
] as const;

/** Renderer-free library: prompt generation and the JSON schema for the parser. */
export const askSpec = createLibrary({
  root: "Screen",
  components: [
    ScreenSpec,
    NoteSpec,
    TxnTableSpec,
    DisputeCardSpec,
    EvidenceChecklistSpec,
    LetterPreviewSpec,
    EscalationTimelineSpec,
    ApprovalGateSpec,
  ],
  actions: ASK_ACTIONS,
});
