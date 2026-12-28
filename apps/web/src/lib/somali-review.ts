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
export const reviewSchema = z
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
export type Review = z.infer<typeof reviewSchema>;
export type ReviewRecord = Review & { created_at: string };
