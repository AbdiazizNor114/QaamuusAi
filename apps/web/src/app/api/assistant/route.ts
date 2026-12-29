import { NextResponse } from "next/server";
import { createHash } from "node:crypto";

import { sameOrigin } from "@/lib/origin";
import { chatInput, freeChatModel } from "@/lib/chat-contract";
import { supabaseAdmin } from "@/lib/supabase-admin";
import { consumeChatRequest } from "@/lib/chat-limit";
export const runtime = "nodejs";
export const maxDuration = 60;
function reply(body: unknown, status = 200, headers: Record<string, string> = {}) {
  return NextResponse.json(body, {
    status,
    headers: { "Cache-Control": "private, no-store", ...headers },
  });
}

const recent = () => new Date(Date.now() - 35000).toISOString();
const clear = { job: null, question: null, answer: null, expires: new Date(0).toISOString() };
export async function GET() {
  const db = supabaseAdmin();
  if (!db) return reply({ configured: false, model: freeChatModel });
  const { data } = await db
    .from("qai_slot")
    .select("slot")
    .eq("slot", 1)
    .gte("heartbeat", recent())
    .maybeSingle();
  return reply({ configured: !!data, model: freeChatModel });
}
export async function POST(request: Request) {
  if (!sameOrigin(request)) return reply({ error: "Origin rejected." }, 403);
  const reader = request.body?.getReader();
  if (!reader) return reply({ error: "Enter a question." }, 400);
  const chunks: Uint8Array[] = [];
  let size = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > 32000) {
      await reader.cancel();
      return reply(
        { error: "This conversation is too long. Clear AI chat and try a shorter question." },
        413,
      );
    }
    chunks.push(value);
  }
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.length;
  }
  let body: unknown;
  try {
    body = JSON.parse(new TextDecoder().decode(bytes));
  } catch {
    return reply({ error: "Enter a valid question." }, 400);
  }
  const input = chatInput.safeParse(body);
  if (!input.success)
    return reply(
      {
        error:
          "Keep questions below 500 characters. Clear AI chat if the conversation is too long.",
      },
      400,
    );
  const ip = process.env.VERCEL === "1" ? request.headers.get("x-real-ip") : null;
  const budget = consumeChatRequest(ip ? createHash("sha256").update(ip).digest("hex") : "shared");

  if (!budget.allowed)
    return reply({ error: "Chat limit reached. Try later or use Project guide." }, 429, {
      "Retry-After": String(budget.retryAfter),
    });
  const db = supabaseAdmin();
  if (!db) return reply({ error: "QaamuusAI is offline." }, 503);
  const job = crypto.randomUUID();
  const { data } = await db
    .from("qai_slot")
    .update({
      job,
      question: input.data.messages[0].content,
      answer: null,
      expires: new Date(Date.now() + 47500).toISOString(),
    })
    .eq("slot", 1)
    .gte("heartbeat", recent())
    .lte("expires", new Date().toISOString())
    .select("slot")
    .maybeSingle();
  if (!data)
    return reply({ error: "QaamuusAI is busy or offline. Try again shortly." }, 503, {
      "Retry-After": "10",
    });
  try {
    const end = Date.now() + 44000;
    while (!request.signal.aborted && Date.now() < end) {
      await new Promise((resolve) => setTimeout(resolve, 1400));
      const result = await db.from("qai_slot").select("answer").eq("job", job).maybeSingle();
      if (!result.data) break;
      if (result.data.answer) return reply({ answer: result.data.answer, model: freeChatModel });
    }
    return reply({ error: "No reply in time. Try a shorter question." }, 504);
  } finally {
    await db.from("qai_slot").update(clear).eq("job", job);
  }
}
