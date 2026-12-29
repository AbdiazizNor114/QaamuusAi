import { draftVersion } from "@/lib/everyday";
import { NextResponse } from "next/server";
import { createHmac } from "node:crypto";
import { isIP } from "node:net";
import { sameOrigin } from "@/lib/origin";
import { supabase } from "@/lib/supabase";
import { supabaseAdmin } from "@/lib/supabase-admin";
import { reviewSchema } from "@/lib/somali-review";

function reply(body: object, status = 200) {
  return NextResponse.json(body, {
    status,
    headers: {
      "Cache-Control": "private, no-store",
      ...(status === 429 ? { "Retry-After": "900" } : {}),
    },
  });
}
export async function POST(request: Request) {
  if (!sameOrigin(request)) return reply({ error: "Origin rejected" }, 403);
  if (request.headers.get("content-type")?.split(";")[0] !== "application/json")
    return reply({ error: "Expected JSON" }, 415);
  const max = 40000;
  if (Number(request.headers.get("content-length")) > max)
    return reply({ error: "Too large" }, 413);
  let value: unknown;
  try {
    const reader = request.body?.getReader();
    if (!reader) return reply({ error: "No ratings" }, 400);
    const decoder = new TextDecoder("utf-8", { fatal: true });
    let text = "",
      bytes = 0;
    while (true) {
      const chunk = await reader.read();
      if (chunk.done) break;
      bytes += chunk.value.byteLength;
      if (bytes > max) {
        await reader.cancel();
        return reply({ error: "Too large" }, 413);
      }
      text += decoder.decode(chunk.value, { stream: true });
    }
    value = JSON.parse(text + decoder.decode());
  } catch {
    return reply({ error: "Invalid JSON" }, 400);
  }
  const input = reviewSchema.safeParse(value);
  if (!input.success) return reply({ error: "Invalid review" }, 400);
  const db = supabaseAdmin();
  const key = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
  const ip = process.env.VERCEL === "1" ? request.headers.get("x-real-ip") : null;
  if (!db || !key || (process.env.VERCEL === "1" && (!ip || !isIP(ip))))
    return reply({ error: "Unavailable" }, 503);
  const client_hash = createHmac("sha256", key)
    .update("reviews:" + (ip || "shared"))
    .digest("hex");
  const { error } = await db.rpc("submit_somali_review", { payload: input.data, client_hash });
  if (error)
    return reply(
      { error: "Could not save" },
      error.code === "P0429" ? 429 : error.code === "23505" ? 409 : 503,
    );
  return reply({ receipt: input.data.receipt }, 201);
}
export async function GET(request: Request) {
  const db = await supabase();
  if (!db) return reply({ error: "Unavailable" }, 503);
  const {
    data: { user },
  } = await db.auth.getUser();
  if (!user) return reply({ error: "Sign in required" }, 401);
  const role = await db.rpc("has_role", { wanted: "technical_admin" });
  if (role.error || role.data !== true)
    return reply({ error: "Administrator access required" }, 403);
  const page = Number(new URL(request.url).searchParams.get("page") ?? 0);
  if (!Number.isSafeInteger(page) || page < 0 || page > 100000)
    return reply({ error: "Invalid page" }, 400);
  const pending = new URL(request.url).searchParams.get("pending") === "1";
  const reviews = db
    .from("somali_reviews")
    .select(
      "receipt,created_at,packet,version,fields,private_review,future_training,report_status",
    );
  const { data, error } = await (pending ? reviews.eq("report_status", "pending") : reviews)
    .order("created_at", { ascending: false })
    .order("receipt")
    .range(page * 20, page * 20 + 20);
  if (error || !data) return reply({ error: "Could not load reviews" }, 503);
  const progress = await db
    .from("everyday_progress")
    .select("id,approved,corrected,rejected")
    .eq("version", draftVersion);
  return reply({
    progress: progress.error ? null : progress.data,
    more: data.length > 20,
    rows: data.slice(0, 20).map(({ private_review, future_training, report_status, ...row }) => ({
      ...row,
      ...(report_status ? { report_status } : {}),
      consent: { private_review, future_training },
      schema: "qaamuus-review-1",
      synthetic: false,
    })),
  });
}

export async function PATCH(request: Request) {
  if (!sameOrigin(request)) return reply({ error: "Origin rejected" }, 403);
  const q = new URL(request.url).searchParams;
  const id = q.get("receipt"),
    decision = q.get("decision");
  if (
    !id ||
    !/^([a-f0-9]{8})-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(id) ||
    !(decision === "reviewed" || decision === "dismissed")
  )
    return reply({ error: "Invalid decision" }, 400);
  const db = await supabase();
  if (!db) return reply({ error: "Unavailable" }, 503);
  const {
    data: { user },
  } = await db.auth.getUser();
  if (!user) return reply({ error: "Sign in required" }, 401);
  const { data, error } = await db.rpc("resolve_language_report", { rid: id, decision });
  if (error || data !== true) return reply({ error: "Access denied or already handled" }, 403);
  return reply({ status: decision });
}
