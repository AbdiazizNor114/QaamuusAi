import { supabaseAdmin } from "@/lib/supabase-admin";
import { createHash } from "node:crypto";
import { z } from "zod";
const payload = z.union([
  z.strictObject({ poll: z.literal(true) }),
  z.strictObject({ job: z.uuid(), answer: z.string().min(1).max(4000) }),
]);
export async function POST(request: Request) {
  const auth = request.headers.get("authorization") ?? "";
  if (
    !auth.startsWith("Bearer ") ||
    createHash("sha256").update(auth.slice(7)).digest("hex") !==
      "290bf9986208933fd5e028f6f55ab975f06ced82d1f059b839376986fd87dc5a"
  )
    return new Response(null, { status: 403 });
  const parsed = payload.safeParse(await request.json().catch(() => null));
  const db = supabaseAdmin();
  if (!parsed.success || !db) return new Response(null, { status: 400 });
  const now = new Date().toISOString();
  if ("answer" in parsed.data) {
    const { error } = await db
      .from("qai_slot")
      .update({ answer: parsed.data.answer, question: null, heartbeat: now })
      .eq("job", parsed.data.job)
      .gt("expires", now);
    return new Response(null, { status: error ? 503 : 204 });
  }
  const { data, error } = await db
    .from("qai_slot")
    .update({ heartbeat: now })
    .eq("slot", 1)
    .select("job,question,expires")
    .single();
  if (error || !data) return new Response(null, { status: 503 });
  if (data.job && Date.parse(data.expires) <= Date.now()) {
    await db
      .from("qai_slot")
      .update({ job: null, question: null, answer: null })
      .eq("job", data.job);
    return Response.json({});
  }
  return Response.json(data.question ? { job: data.job, question: data.question } : {}, {
    headers: { "Cache-Control": "no-store" },
  });
}
