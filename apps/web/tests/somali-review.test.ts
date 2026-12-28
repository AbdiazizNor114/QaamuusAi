import { beforeEach, expect, it, vi } from "vitest";
import packets from "@/lib/review-prompts";
import { emptyRatings, originalPacket, originalVersion } from "@/lib/somali-review";
const { client, service } = vi.hoisted(() => ({ client: vi.fn(), service: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase", () => ({ supabase: client }));
vi.mock("@/lib/supabase-admin", () => ({ supabaseAdmin: service }));
import { POST, GET } from "@/app/api/somali-reviews/route";
const url = "http://localhost:3000/api/somali-reviews";
const submit = (data: unknown, origin = "http://localhost:3000") =>
  POST(
    new Request(url, {
      method: "POST",
      headers: { origin, "Content-Type": "application/json" },
      body: JSON.stringify(data),
    }),
  );
function make(i = 0) {
  const p = packets[i];
  return {
    receipt: crypto.randomUUID(),
    packet: p.packet,
    version: p.version,
    synthetic: false,
    schema: "qaamuus-review-1",
    consent: { private_review: true, future_training: !!i },
    fields: { ...emptyRatings(p), [p.items[0].tag + "-note"]: "Tijaabo" },
  };
}
beforeEach(() => {
  vi.resetAllMocks();
  vi.stubEnv("APP_ORIGIN", "");
  vi.stubEnv("VERCEL", "");
  vi.stubEnv("SUPABASE_SECRET_KEY", "test");
});
it("accepts either versioned packet and handles limits", async () => {
  const rpc = vi.fn().mockResolvedValue({ error: null });
  service.mockReturnValue({ rpc });
  for (const p of [make(), make(1)]) {
    const r = await submit(p);
    expect(r.status).toBe(201);
    expect(await r.json()).toEqual({ receipt: p.receipt });
    expect(rpc).toHaveBeenCalledWith("submit_somali_review", {
      payload: p,
      client_hash: expect.stringMatching(/^[a-f0-9]{64}$/),
    });
  }
  rpc.mockResolvedValue({ error: { code: "P0429" } });
  expect((await submit(make())).status).toBe(429);
});
it("rejects cross-origin, oversized, malformed and unconsented submissions", async () => {
  const r = make();
  expect((await submit(r, "https://other.invalid")).status).toBe(403);
  expect((await submit("a".repeat(40001))).status).toBe(413);
  for (const patch of [
    { synthetic: true },
    { version: "stale" },
    { fields: emptyRatings(packets[0]) },
    { fields: { ...r.fields, "Q01A-meaning": "3" } },
    { fields: { ...r.fields, "T745-note": "bad" } },
    { consent: { private_review: false, future_training: false } },
    { consent: { private_review: true, future_training: true } },
  ]) {
    expect((await submit({ ...r, ...patch })).status).toBe(400);
  }
  expect(service).not.toHaveBeenCalled();
});
it("keeps answers and key private and exports the original receipt", async () => {
  const get = () => GET(new Request(url));
  const db = {
    auth: { getUser: vi.fn() },
    rpc: vi.fn(),
    from: vi.fn(),
    eq: vi.fn().mockResolvedValue({ data: [] }),
    select: vi.fn(),
    order: vi.fn(),
    range: vi.fn(),
  };
  client.mockResolvedValue(db);
  db.auth.getUser.mockResolvedValue({ data: { user: null } });
  expect((await get()).status).toBe(401);
  db.auth.getUser.mockResolvedValue({ data: { user: { id: "A" } } });
  db.rpc.mockResolvedValue({ data: false });
  expect((await get()).status).toBe(403);
  expect(db.from).not.toHaveBeenCalled();
  db.rpc.mockResolvedValue({ data: true });
  db.from.mockReturnValue(db);
  db.select.mockReturnValue(db);
  db.order.mockReturnValue(db);
  const r = make();
  db.range.mockResolvedValue({
    data: [
      {
        receipt: r.receipt,
        fields: r.fields,
        version: r.version,
        packet: r.packet,
        ...r.consent,
        created_at: "today",
      },
    ],
  });
  const res = await get();
  expect(res.headers.get("cache-control")).toContain("no-store");
  const data = await res.json();
  expect(data.rows[0]).toMatchObject(r);
  expect(data.key).toBeUndefined();
  expect(db.rpc).toHaveBeenCalledWith("has_role", { wanted: "technical_admin" });
});

it("keeps original pairs separate and requires explicit privacy and training choices", async () => {
  const rpc = vi.fn().mockResolvedValue({ error: null });
  service.mockReturnValue({ rpc });
  const pair = {
    ...make(),
    packet: originalPacket,
    version: originalVersion,
    fields: { english: "Test sentence", somali: "Tijaabo" },
  };
  for (const future_training of [false, true])
    expect(
      (await submit({ ...pair, consent: { private_review: true, future_training } })).status,
    ).toBe(201);
  for (const patch of [
    { consent: { private_review: true } },
    { consent: { private_review: false, future_training: true } },
    { fields: { ...pair.fields, somali: "  " } },
    { fields: { ...pair.fields, english: "x".repeat(401) } },
    { fields: make().fields },
    { version: make().version },
  ])
    expect((await submit({ ...pair, ...patch })).status).toBe(400);
  expect(rpc).toHaveBeenCalledTimes(2);
});

import { byId, draftPacket, draftVersion, shuffle } from "@/lib/everyday";
it("validates the frozen collection and exact five decisions", async () => {
  const deck = shuffle();
  expect(new Set(deck.map((d) => d.id)).size).toBe(500);
  const rpc = vi.fn().mockResolvedValue({ error: null });
  service.mockReturnValue({ rpc });
  const fields = Object.fromEntries(deck.slice(0, 5).map((d) => [d.id, "approve"]));
  const r = { ...make(), packet: draftPacket, version: draftVersion, fields };
  expect((await submit(r)).status).toBe(201);
  const consent = { private_review: true, future_training: true };
  expect((await submit({ ...r, consent })).status).toBe(400);
  for (const v of ["correct:", "correct:" + byId.get(deck[0].id)?.somali, "bad"]) {
    expect((await submit({ ...r, fields: { ...fields, [deck[0].id]: v } })).status).toBe(400);
  }
  expect(
    (await submit({ ...r, fields: { ...fields, [deck[0].id]: "correct:Tijaabo" }, consent }))
      .status,
  ).toBe(201);
  expect((await submit({ ...r, fields: { ...fields, [deck[5].id]: "reject" } })).status).toBe(400);
  expect((await submit({ ...r, fields: { ...fields, "V52-ffffffffff": "reject" } })).status).toBe(
    400,
  );
});
