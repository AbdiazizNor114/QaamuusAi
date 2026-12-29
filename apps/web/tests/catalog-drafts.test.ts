import { expect, it } from "vitest";
import { drafts, termDrafts } from "@/lib/catalog-drafts";
import { reportSchema, reportPacket, reportVersion } from "@/lib/language-report";
import { technologyTerms } from "@/lib/technology-terms";
it("maps only the separate draft collection, keeping distinct senses", () => {
  const a = [...drafts.values()];
  expect(a.filter((x) => x.section === "grammar")).toHaveLength(452);
  expect(a.filter((x) => x.section === "vocabulary")).toHaveLength(161);
  expect(a.filter((x) => x.english === "milk").map((x) => x.somali)).toEqual(["caano", "lis"]);
  expect(termDrafts.size).toBe(5);
  expect(termDrafts.get("tech-navigation-overview")?.project).toBe(true);
  for (const x of a)
    if (!x.project) expect(x.section === "grammar" || x.example?.english).toBeTruthy();
  for (const k of termDrafts.keys()) expect(technologyTerms.some((t) => t.id === k)).toBe(true);
});
it("checks each original against the frozen target, separate consent and decision", () => {
  for (const d of drafts.values()) {
    const base = {
      schema: "qaamuus-review-1",
      synthetic: false,
      receipt: crypto.randomUUID(),
      packet: reportPacket,
      version: reportVersion,
    };
    const valid = (decision: string, correction: string, training = false, target = d.target) =>
      reportSchema.safeParse({
        ...base,
        fields: {
          target,
          decision,
          correction,
          issue: d.section === "grammar" ? "grammar" : "translation",
          excerpt: "",
          notes: "",
        },
        consent: { private_review: true, future_training: training },
      }).success;
    expect(valid("accept", d.somali)).toBe(true);
    expect(valid("reject", d.somali)).toBe(true);
    expect(valid("accept", d.somali, true)).toBe(false);
    expect(valid("correct", d.somali)).toBe(false);
    expect(valid("correct", "Tijaabada cusub", true)).toBe(true);
    expect(valid("accept", "Incorrect")).toBe(false);
    expect(valid("correct", "Tijaabo", false, "unlisted")).toBe(false);
  }
});
