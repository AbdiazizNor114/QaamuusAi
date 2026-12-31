import { z } from "zod";
export const freeChatModel = "QaamuusAI V5.3.3 · AfriqueQwen + dictionary";
export const chatInput = z.strictObject({
  qai_processing_accepted: z.literal(true),
  messages: z.tuple([
    z.strictObject({
      role: z.literal("user"),
      content: z
        .string()
        .trim()
        .min(1)
        .max(500)
        .refine((s) => !s.includes("<|") && !s.includes("|>")),
    }),
  ]),
});
export type ChatMessage = { role: "user" | "assistant"; content: string };
