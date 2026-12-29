import { expect, it, vi, beforeEach } from "vitest";
const { admin, budget } = vi.hoisted(() => ({ admin: vi.fn(), budget: vi.fn() }));
vi.mock("@/lib/supabase-admin", () => ({ supabaseAdmin: admin }));
vi.mock("@/lib/chat-limit", () => ({ consumeChatRequest: budget }));
import { POST, GET } from "../src/app/api/assistant/route";
import { POST as worker } from "../src/app/api/assistant/worker/route";
const question = { qai_processing_accepted: true, messages: [{ role: "user", content: "Salaan" }] };
function req(body: unknown, origin = "http://localhost:3000") {
  return new Request("http://localhost:3000/api/assistant", {
    method: "POST",
    headers: { origin },
    body: JSON.stringify(body),
  });
}
beforeEach(() => {
  vi.resetAllMocks();
  vi.stubEnv("APP_ORIGIN", "");
  budget.mockReturnValue({ allowed: true });
});
it("requires explicit processing consent and one short question", async () => {
  expect((await POST(req(question, "https://other.invalid"))).status).toBe(403);
  for (const body of [
    { ...question, qai_processing_accepted: false },
    { ...question, messages: [] },
    { ...question, messages: [...question.messages, ...question.messages] },
    { ...question, messages: [{ role: "user", content: "a".repeat(501) }] },
  ])
    expect((await POST(req(body))).status).toBe(400);
  expect((await POST(req("x".repeat(33000)))).status).toBe(413);
  expect((await worker(req({ poll: true }))).status).toBe(403);
  expect(admin).not.toHaveBeenCalled();
});
it("does not forward offline or limited questions", async () => {
  expect((await GET()).headers.get("cache-control")).toContain("no-store");
  expect((await POST(req(question))).status).toBe(503);
  budget.mockReturnValue({ allowed: false, retryAfter: 60 });
  expect((await POST(req(question))).status).toBe(429);
});
it("collects and clears only the submitted job", async () => {
  const db = {
    from: vi.fn(),
    update: vi.fn(),
    eq: vi.fn(),
    select: vi.fn(),
    gte: vi.fn(),
    lte: vi.fn(),
    maybeSingle: vi.fn(),
  };
  for (const fn of Object.values(db)) fn.mockReturnValue(db);
  admin.mockReturnValue(db);
  db.maybeSingle
    .mockResolvedValueOnce({ data: { slot: 1 } })
    .mockResolvedValueOnce({ data: { answer: "Nabad" } });
  expect((await (await POST(req(question))).json()).answer).toBe("Nabad");
  expect(db.eq).toHaveBeenLastCalledWith("job", db.update.mock.calls[0][0].job);
  expect(db.update).toHaveBeenLastCalledWith(
    expect.objectContaining({ question: null, answer: null, job: null }),
  );
});
