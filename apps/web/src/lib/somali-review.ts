import packets from "./review-prompts";
import { z } from "zod";

export type Packet = (typeof packets)[number];
export function emptyRatings(packet: Packet): Record<string, string> {
  return Object.fromEntries(
    packet.items.flatMap(({ tag, answers }) => [
      [tag + "-note", ""],
      ...answers.flatMap(({ code }) => [
        [code + "-meaning", ""],
        [code + "-fluency", ""],
      ]),
    ]),
  );
}
const ratingSchema = z
  .strictObject({
    schema: z.literal("qaamuus-review-1"),
    synthetic: z.literal(false),
    receipt: z.uuidv4(),
    packet: z.string(),
    version: z.string(),
    consent: z.strictObject({ private_review: z.literal(true), future_training: z.boolean() }),
    fields: z.record(z.string().regex(/^[QT]\d+[A-Z]?-(meaning|fluency|note)$/), z.string()),
  })
  .refine((value) => {
    const packet = packets.find((p) => p.packet === value.packet && p.version === value.version);
    if (!packet || (packet === packets[0] && value.consent.future_training)) return false;
    const expected = Object.keys(emptyRatings(packet));
    return (
      Object.keys(value.fields).length === expected.length &&
      expected.every(
        (k) =>
          Object.hasOwn(value.fields, k) &&
          (k.endsWith("-note")
            ? value.fields[k].length <= 1200 &&
              !/[\p{Cc}]/u.test(value.fields[k].replaceAll("\n", ""))
            : ["", "0", "1", "2"].includes(value.fields[k])),
      ) &&
      expected.some((k) => Boolean(value.fields[k].trim()))
    );
  });
export const originalPacket = "03-Original-Translation";
export const originalVersion = "64a73361faf573cd5bb62868341fe266a74ad4340548f7c5bc5c3cd26417f0d0";
const sentence = z
  .string()
  .trim()
  .min(2)
  .max(400)
  .regex(/\p{L}/u)
  .refine((s) => !/[\p{Cc}\p{Cf}]/u.test(s));
const originalSchema = z.strictObject({
  schema: z.literal("qaamuus-review-1"),
  synthetic: z.literal(false),
  receipt: z.uuidv4(),
  packet: z.literal(originalPacket),
  version: z.literal(originalVersion),
  consent: z.strictObject({ private_review: z.literal(true), future_training: z.boolean() }),
  fields: z.strictObject({ english: sentence, somali: sentence }),
});
export const reviewSchema = z.union([ratingSchema, originalSchema]);
export type Review = z.infer<typeof ratingSchema>;
export type ReviewRecord = Review & { created_at: string };
