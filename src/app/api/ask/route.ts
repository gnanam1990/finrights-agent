import { NextRequest, NextResponse } from "next/server";
import { z } from "zod/v4";
import { todayIso } from "@/lib/dates";
import { runAsk } from "@/lib/openui/ask";
import { createModelBudget } from "@/lib/openui/budget";
import { liveModelFromEnv } from "@/lib/openui/live";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/*
 * POST /api/ask — read-only. Builds facts with FinRights code, lets the model
 * pick OpenUI components (or uses the code-built screen), validates the
 * program, then streams it as server-sent events: facts → delta… → done.
 * Nothing here sends, files, pays or writes.
 */

const RequestSchema = z.object({
  question: z.string().trim().min(1).max(500),
  statementId: z.string().regex(/^[A-Z0-9-]{1,32}$/),
});

/** All model calls from this server instance share one per-minute budget. */
const modelBudget = createModelBudget();

function sse(event: string, data: unknown): string {
  return `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
}

/** A question is at most 500 characters, so a real request is far below this. */
const MAX_BODY_BYTES = 4096;

async function readJson(req: NextRequest): Promise<unknown> {
  const text = await req.text();
  if (new TextEncoder().encode(text).length > MAX_BODY_BYTES) throw new RangeError("body too large");
  return JSON.parse(text);
}

export async function POST(req: NextRequest) {
  if (Number(req.headers.get("content-length") ?? 0) > MAX_BODY_BYTES) {
    return NextResponse.json({ error: "Request too large" }, { status: 413 });
  }
  let body: unknown = {};
  try {
    body = await readJson(req);
  } catch (err) {
    if (err instanceof RangeError) return NextResponse.json({ error: "Request too large" }, { status: 413 });
  }
  const parsed = RequestSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Invalid input" }, { status: 400 });

  const result = await runAsk(parsed.data, {
    today: todayIso(),
    live: liveModelFromEnv(),
    budget: modelBudget,
    signal: req.signal,
  });
  if (!result) return NextResponse.json({ error: "Unknown statement" }, { status: 404 });

  const { mode, reason, program, facts, digest } = result;
  const lines = program.split("\n");
  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      controller.enqueue(encoder.encode(sse("facts", { facts, mode, reason, digest })));
      lines.forEach((line, i) => {
        controller.enqueue(encoder.encode(sse("delta", { text: i < lines.length - 1 ? `${line}\n` : line })));
      });
      controller.enqueue(encoder.encode(sse("done", { program, mode, reason })));
      controller.close();
    },
  });

  return new Response(stream, {
    headers: {
      "content-type": "text/event-stream; charset=utf-8",
      "cache-control": "no-store",
      "x-mode": mode,
      "x-facts-digest": digest,
    },
  });
}
