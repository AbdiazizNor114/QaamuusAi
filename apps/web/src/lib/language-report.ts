import { drafts } from "./catalog-drafts";
import { z } from "zod";
import { freeChatModel } from "./chat-contract";
import { technologyTerms } from "./technology-terms";
export const reportPacket = "05-Language-Report";
export const reportVersion = "b2fb44d3f1d3030cc66be71fce62c9d0c9d871be85f5eca2fe0030537edb7ba3";
export const issues = ["grammar", "translation", "spelling", "meaning"] as const;
const seeds = new Set(technologyTerms.map((t) => t.id));
const safe = z
  .string()
  .trim()
  .max(240)
  .refine(
    (v) =>
      !/[\p{Cc}\p{Cf}@]|https?:|www\.|(?:\d[ .()+-]*){7}|\b(?:password|secret|token)\s*[:=]/iu.test(
        v,
      ),
  );
const required = safe.refine((v) => /\p{L}/u.test(v));
export const standardReportSchema = z.strictObject({
  schema: z.literal("qaamuus-review-1"),
  synthetic: z.literal(false),
  receipt: z.uuidv4(),
  packet: z.literal(reportPacket),
  version: z.literal(reportVersion),
  consent: z.strictObject({ private_review: z.literal(true), future_training: z.boolean() }),
  fields: z
    .strictObject({
      target: z.union([z.literal(freeChatModel), z.string().refine((v) => seeds.has(v))]),
      excerpt: safe,
      issue: z.enum(issues),
      correction: required,
      notes: safe,
    })
    .refine((f) => (f.target === freeChatModel ? f.excerpt.length > 0 : f.excerpt === "")),
});

export const catalogReport = standardReportSchema
  .extend({
    fields: z.strictObject({
      target: z.string().max(100),
      issue: z.enum(["translation", "grammar"]),
      excerpt: z.literal(""),
      decision: z.enum(["accept", "correct", "reject"]),
      correction: required,
      notes: safe,
    }),
  })
  .refine(({ fields: f, consent }) => {
    const d = drafts.get(f.target);
    if (!d || f.issue !== (d.section === "grammar" ? "grammar" : "translation")) return false;
    return f.decision === "correct"
      ? f.correction.normalize() !== d.somali.normalize()
      : !consent.future_training && f.correction === d.somali;
  });
export const reportSchema = z.union([standardReportSchema, catalogReport]);
