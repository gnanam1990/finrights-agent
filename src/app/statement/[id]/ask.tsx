"use client";

import "@/lib/openui/privateRenderer";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Renderer, type ActionEvent } from "@openuidev/react-lang";
import { AskFactsContext, askLibrary } from "@/lib/openui/library";
import { askStream } from "@/lib/openui/askStream";
import type { AskFacts, AskMode, ReplayReason } from "@/lib/openui/types";

/*
 * The Ask bar. OpenUI picks and orders the components; FinRights code
 * supplies every amount, date, rule and letter. The only thing a generated
 * screen can do is scroll to a dispute on the statement page.
 */

const DEMO_QUESTIONS = [
  "What charges look wrong?",
  "Why is the 1,500 fee disputable?",
  "Draft the complaint",
  "Can I go to the RBI Ombudsman?",
] as const;

const REASON_LABEL: Record<ReplayReason, string> = {
  no_key: "no model key",
  provider_unavailable: "model unavailable",
  invalid_output: "model output rejected",
  busy: "model busy",
};

interface Answer {
  facts: AskFacts;
  mode: AskMode;
  reason?: ReplayReason;
}

function modeLabel(answer: Answer): string {
  if (answer.mode === "live") return "Live · the model picked this screen";
  return `Replay · code-built screen (${REASON_LABEL[answer.reason ?? "no_key"]})`;
}

export function AskPanel({ statementId, compact = false }: { statementId: string; compact?: boolean }) {
  const router = useRouter();
  const [question, setQuestion] = useState("");
  const [asked, setAsked] = useState<string | null>(null);
  const [answer, setAnswer] = useState<Answer | null>(null);
  const [program, setProgram] = useState("");
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const abort = useRef<AbortController | null>(null);
  const inputId = `ask-${statementId}${compact ? "-compact" : ""}`;

  useEffect(() => () => abort.current?.abort(), []);

  async function ask(text: string) {
    const q = text.trim();
    if (!q) return;
    abort.current?.abort();
    const controller = new AbortController();
    abort.current = controller;
    setAsked(q);
    setAnswer(null);
    setProgram("");
    setDone(false);
    setError(null);
    let finished = false;
    try {
      await askStream(
        { question: q, statementId },
        (e) => {
          if (e.event === "facts") setAnswer(e.data);
          else if (e.event === "delta") setProgram((p) => p + e.data.text);
          else {
            finished = true;
            setProgram(e.data.program);
            setDone(true);
          }
        },
        controller.signal,
      );
      if (!finished && !controller.signal.aborted) setError("The answer was cut off. Try again.");
    } catch {
      if (controller.signal.aborted) return;
      setError("Couldn't build an answer. Try again.");
    }
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    void ask(question);
  }

  /** Actions work only on the finished screen, and they only navigate. */
  function onAction(event: ActionEvent) {
    if (!done || !answer || event.type !== "OpenDispute") return;
    const id = (event.params as Record<string, unknown> | undefined)?.disputeId;
    const dispute = answer.facts.disputes.find((d) => d.id === id);
    if (!dispute) return;
    const anchor = `dispute-${dispute.id}`;
    const target = document.getElementById(anchor);
    if (target) {
      target.scrollIntoView({ behavior: "smooth", block: "center" });
      target.focus({ preventScroll: true });
    } else {
      router.push(`/statement/${encodeURIComponent(statementId)}#${anchor}`);
    }
  }

  const streaming = asked !== null && !done && error === null;

  return (
    <section aria-label="Ask FinRights" className="rounded-lg border border-[#d8d2c3] bg-[#fffdf8] p-5">
      <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[#7b4c38]">Ask</p>
      <h2 className="mt-1 text-xl font-semibold">Ask about this statement</h2>
      <p className="mt-1 text-sm text-[#5f5a50]">
        OpenUI picks the screen. FinRights code supplies every amount, date and RBI reference. Nothing here sends or files
        anything. Not legal advice.
      </p>
      <form className="mt-4 flex flex-wrap gap-2" onSubmit={onSubmit}>
        <label htmlFor={inputId} className="sr-only">
          Your question
        </label>
        <input
          id={inputId}
          className="min-w-[220px] flex-1 rounded-md border border-[#bdb5a4] bg-white px-3 py-2 text-sm"
          placeholder="Ask about a charge, a complaint letter or the Ombudsman"
          maxLength={500}
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
        />
        <button
          type="submit"
          disabled={!question.trim() || streaming}
          className="rounded-md bg-[#315d64] px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
        >
          Ask
        </button>
      </form>
      <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Example questions">
        {(compact ? DEMO_QUESTIONS.slice(0, 2) : DEMO_QUESTIONS).map((s) => (
          <button
            key={s}
            type="button"
            disabled={streaming}
            className="rounded-full border border-[#bdb5a4] px-3 py-1 text-xs"
            onClick={() => {
              setQuestion(s);
              void ask(s);
            }}
          >
            {s}
          </button>
        ))}
      </div>
      {error ? (
        <p role="alert" className="mt-4 text-sm text-[#8a3b2a]">
          {error}
        </p>
      ) : null}
      {asked && !error ? (
        <div className="mt-5 grid gap-3" aria-busy={streaming}>
          <p className="sr-only" aria-live="polite">
            {done ? "Answer ready." : "Building your answer."}
          </p>
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="text-[#666052]">You asked: “{asked}”</span>
            {answer ? (
              <span data-testid="mode-badge" className="rounded-full border border-[#bdb5a4] px-2 py-0.5 font-semibold uppercase tracking-[0.08em]">
                {modeLabel(answer)}
              </span>
            ) : null}
            <span className="rounded-full bg-[#f5ecd9] px-2 py-0.5 font-semibold uppercase tracking-[0.08em] text-[#7b5a1f]">
              Synthetic data
            </span>
          </div>
          <div data-testid="ask-answer">
            {!answer ? <p className="text-sm text-[#666052]">Building your answer…</p> : null}
            {answer && program ? (
              <AskFactsContext.Provider value={answer.facts}>
                <Renderer response={program} library={askLibrary} isStreaming={streaming} onAction={onAction} />
              </AskFactsContext.Provider>
            ) : null}
          </div>
          {done ? (
            <details className="text-xs text-[#5f5a50]">
              <summary className="cursor-pointer">View OpenUI Lang</summary>
              <pre className="mt-2 overflow-auto whitespace-pre-wrap rounded-md bg-[#f4f1e8] p-3 font-mono">{program}</pre>
            </details>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}
